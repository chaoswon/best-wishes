"""Authenticated receipt review endpoints under /api/gifts/admin/."""
import hashlib
from http import HTTPStatus
from http.cookies import CookieError, SimpleCookie
import json
import re
import secrets
import threading
import time
from urllib.parse import parse_qs, urlsplit

import manual

COOKIE = '__Host-starlit-review'
LIFETIME = 8 * 3600
PAGE_SIZE = 25


class Admin:
    def __init__(self, password_hash):
        self.password_hash = password_hash
        self.sessions = {}
        self.lock = threading.Lock()

    def logged_in(self, token):
        with self.lock:
            return self.sessions.get(token, 0) > time.monotonic()

    def handle(self, handler):
        route = urlsplit(handler.path)
        cookies = SimpleCookie()
        try:
            cookies.load(handler.headers.get('Cookie', ''))
        except (ValueError, CookieError):
            pass
        token = cookies[COOKIE].value if COOKIE in cookies else ''
        if not self.password_hash:
            return handler.reply(503, {'error':'管理后台尚未配置登录凭证'})
        if handler.command == 'POST':
            # Cross-origin forms cannot set this header; cross-origin JS has no CORS permission.
            if handler.headers.get('X-Starlit-Admin') != '1' or handler.headers.get_content_type() != 'application/json':
                return handler.reply(403, {'error':'请在本站后台操作'})
            size = int(handler.headers.get('Content-Length','0'))
            if not 0 < size <= 2048:
                return handler.reply(400, {})
            data = json.loads(handler.rfile.read(size))
            if not isinstance(data, dict):
                return handler.reply(400, {})
            if route.path == '/api/gifts/admin/login':
                password = data.get('password')
                if not isinstance(password, str) or not secrets.compare_digest(
                        hashlib.sha256(password.encode()).hexdigest(), self.password_hash):
                    return handler.reply(401, {'error':'管理员密码不正确'})
                now = time.monotonic()
                session = secrets.token_urlsafe(32)
                with self.lock:
                    self.sessions = {key:end for key,end in self.sessions.items() if end > now and key != token}
                    self.sessions[session] = now + LIFETIME
                return self.cookie_reply(handler, session, LIFETIME)
        if not self.logged_in(token):
            return handler.reply(401, {'error':'请登录核款后台'})
        if handler.command == 'POST' and route.path == '/api/gifts/admin/logout':
            with self.lock:
                self.sessions.pop(token, None)
            return self.cookie_reply(handler, '', 0)
        if handler.command == 'GET' and route.path == '/api/gifts/admin/orders':
            params = parse_qs(route.query)
            state = params.get('state',['pending'])[0]
            page = int(params.get('page',['1'])[0])
            if state not in ('pending','confirmed','rejected') or not 1 <= page <= 1000000:
                return handler.reply(400, {})
            with handler.server.orders.db() as db:
                db.execute('BEGIN')
                counts = dict(db.execute("SELECT state,count(*) FROM manual_payments WHERE state!='unpaid' GROUP BY state"))
                pages = max(1,(counts.get(state,0)+PAGE_SIZE-1)//PAGE_SIZE)
                page = min(page, pages)
                rows = db.execute("""
                    SELECT m.order_id,m.channel,m.reference,m.submitted,m.reviewed,o.price
                    FROM manual_payments m JOIN box_orders o ON o.id=m.order_id
                    WHERE m.state=? ORDER BY COALESCE(m.reviewed,m.submitted) DESC,m.order_id
                    LIMIT ? OFFSET ?""",(state,PAGE_SIZE,(page-1)*PAGE_SIZE))
                orders = [dict(row) for row in rows]
            return handler.reply(200, {'state':state,'orders':orders,'counts':counts,'page':page,'pages':pages})
        match = re.fullmatch('/api/gifts/admin/orders/([a-f0-9]{24})/(confirm|reject)',route.path)
        if handler.command == 'POST' and match:
            oid, action = match.groups()
            if action == 'confirm' and data.get('receivedFen') != 690:
                return handler.reply(400, {'error':'请核对实际到账金额'})
            manual.review(handler.server.orders, oid, data['channel'], data['reference'],
                          action=='confirm', expected_submission=int(data['submitted']))
            return handler.reply(200, {'ok':True})
        handler.reply(HTTPStatus.NOT_FOUND, {})

    @staticmethod
    def cookie_reply(handler, token, age):
        handler.send_response(200)
        handler.send_header('Set-Cookie', f'{COOKIE}={token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age={age}')
        handler.send_header('Content-Type','application/json')
        handler.send_header('Cache-Control','no-store')
        handler.end_headers()
        handler.wfile.write(b'{}')
