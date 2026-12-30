"""Same-origin storage for immutable Starlit Gift snapshots."""
import base64
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import sqlite3
import threading
import time

from channels import PaymentError, load_channels
from orders import Orders, box_body
import manual
from admin import Admin

DB = Path(os.getenv("GIFT_DB", ".gifts/gifts.sqlite3"))
MAX_BODY = 4 * 1024 * 1024
PREFIX = "data:image/jpeg;base64,"
GIFT_PATH = re.compile(r"/api/gifts/([a-zA-Z0-9_-]{24})")


def snapshot(raw):
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError()
    wish, photos = data.get("wish"), data.get("photos")
    if not isinstance(wish, str) or not 1 <= len(wish.strip()) <= 24:
        raise ValueError()
    if not isinstance(photos, list) or len(photos) > 12:
        raise ValueError()
    for photo in photos:
        if not isinstance(photo, str) or not photo.startswith(PREFIX):
            raise ValueError()
        image = base64.b64decode(photo[len(PREFIX):], validate=True)
        if len(image) > 240 * 1024 or not image.startswith(b"\xff\xd8\xff") or not image.endswith(b"\xff\xd9"):
            raise ValueError()
    return json.dumps({"wish": wish.strip(), "photos": photos}, ensure_ascii=False).encode()


class Gifts(BaseHTTPRequestHandler):
    def reply(self, status, data):
        body = data if isinstance(data, bytes) else json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def payments(self):
        try:
            if self.path.startswith('/api/gifts/admin/'):
                self.server.admin.handle(self)
            else:
                self.payment_request()
        except PermissionError:
            self.reply(403, {"error":"订单凭证无效或已过期"})
        except PaymentError as error:
            self.reply(409, {"error":str(error)})
        except (ValueError, KeyError, TypeError, UnicodeError, AttributeError):
            self.reply(400, {"error":"支付请求或交易数据无效"})
        except Exception as error:
            print('Payment service:',type(error).__name__,flush=True)
            self.reply(503, {"error":"支付服务暂不可用，请稍后查询原订单"})

    def payment_request(self):
        orders = self.server.orders
        path = self.path.removeprefix('/api/gifts/pay/')
        if self.command == 'GET' and path == 'options':
            return self.reply(200, {'methods': sorted(orders.methods), 'qr':list(orders.qr)})
        if self.command == 'GET' and path.startswith('qr/'):
            image = orders.qr.get(path[3:])
            if not image: return self.reply(404,{})
            blob=image.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type','image/png' if image.suffix.lower()=='.png' else 'image/jpeg')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length',str(len(blob)))
            self.end_headers()
            self.wfile.write(blob)
            return
        raw = b''
        if self.command == 'POST':
            size = int(self.headers.get('Content-Length','0'))
            if not 0 < size <= MAX_BODY:
                return self.reply(413, {})
            raw = self.rfile.read(size)
        if self.command == 'POST' and path == 'notify/alipay':
            gateway = next(iter(orders.methods.values()), None)
            if not gateway: raise PaymentError('支付宝尚未配置')
            orders.settle('alipay', *gateway.notify(self.headers,raw))
            self.send_response(200)
            self.send_header('Content-Type','text/plain')
            self.end_headers()
            self.wfile.write(b'success')
            return
        token = self.headers.get('Authorization','').removeprefix('Bearer ')
        data = {}
        if self.command == 'POST':
            if self.headers.get_content_type() != 'application/json': return self.reply(415,{})
            data = json.loads(raw)
            if not isinstance(data,dict): raise ValueError()
        if path == 'orders' and self.command == 'POST':
            if not (orders.methods or orders.qr): raise PaymentError('支付尚未开通，可先免费预览礼盒')
            oid = orders.create(token, box_body(data,snapshot))
            return self.reply(201,orders.status(oid))
        match = re.fullmatch(r'orders/([0-9a-f]{24})/(status|draft|handoff|checkout|claim)',path)
        if not match: return self.reply(404,{})
        oid,action = match.groups()
        scope = orders.access(oid,token)
        if action=='draft' and self.command=='GET' and scope=='owner':
            return self.reply(200,orders.draft(oid))
        if action=='status' and self.command=='GET':
            return self.reply(200,orders.refresh(oid))
        if self.command!='POST': return self.reply(405,{})
        if action=='handoff' and scope=='owner':
            return self.reply(200,{'token':orders.token(oid,'checkout')})
        if action=='claim' and scope=='owner':
            manual.claim(orders,oid,data['channel'],data['reference'])
            return self.reply(200,orders.status(oid))
        if action=='checkout':
            return self.reply(200,orders.checkout(oid,data['method']))
        raise PermissionError()

    def do_POST(self):
        if self.path.startswith(("/api/gifts/pay/", "/api/gifts/admin/")): return self.payments()
        if self.path == "/api/gifts":
            return self.reply(410, {"error":"请刷新页面，通过已付款订单送出礼盒"})
        return self.reply(404, {})

    def do_GET(self):
        if self.path.startswith(("/api/gifts/pay/", "/api/gifts/admin/")): return self.payments()
        match = GIFT_PATH.fullmatch(self.path)
        if not match:
            return self.reply(404, {})
        try:
            with closing(sqlite3.connect(DB)) as db:
                row = db.execute("SELECT body FROM gifts WHERE id=?", match.groups()).fetchone()
        except sqlite3.Error:
            return self.reply(503, {})
        self.reply(200, row[0]) if row else self.reply(404, {})


if __name__ == "__main__":
    DB.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(DB)) as db:
        db.execute("CREATE TABLE IF NOT EXISTS gifts (id TEXT PRIMARY KEY, digest TEXT UNIQUE, body BLOB NOT NULL)")
    server = ThreadingHTTPServer(("127.0.0.1", int(os.getenv("GIFT_PORT", "18641"))), Gifts)
    server.admin = Admin(os.getenv('GIFT_ADMIN_PASSWORD_SHA256',''))
    server.orders = Orders(DB,load_channels(),manual.qr_files())
    def reconcile():
        while True:
            try:
                server.orders.reconcile()
            except sqlite3.Error:
                print("订单补偿任务稍后重试",flush=True)
            time.sleep(60)
    if server.orders.methods:
        threading.Thread(target=reconcile,daemon=True).start()
    server.serve_forever()
