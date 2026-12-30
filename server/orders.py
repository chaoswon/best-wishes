"""Immutable drafts, private order access and transactional payment fulfilment."""
from contextlib import closing, contextmanager
import hashlib
import json
import re
import secrets
import sqlite3
import threading
import time

from channels import PRICE, PaymentError
import manual

SCHEMA = """
CREATE TABLE IF NOT EXISTS box_orders (
 id TEXT PRIMARY KEY, owner TEXT UNIQUE NOT NULL, body BLOB NOT NULL, price INTEGER NOT NULL,
 gift TEXT UNIQUE, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS box_attempts (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL, channel TEXT NOT NULL, method TEXT NOT NULL,
 active INTEGER NOT NULL DEFAULT 1, action TEXT, created INTEGER NOT NULL, checked INTEGER DEFAULT 0);
CREATE UNIQUE INDEX IF NOT EXISTS box_active ON box_attempts(order_id) WHERE active=1;
CREATE TABLE IF NOT EXISTS box_receipts (
 channel TEXT, txn TEXT, attempt TEXT NOT NULL, refund TEXT, refund_state TEXT,
 PRIMARY KEY(channel,txn));
CREATE TABLE IF NOT EXISTS box_tokens (digest TEXT PRIMARY KEY, order_id TEXT, scope TEXT, expires INTEGER);
"""


def sha(value):
    return hashlib.sha256(value.encode()).hexdigest()


def box_body(data, snapshot):
    base = json.loads(snapshot(json.dumps(data).encode()))
    def label(name):
        val = data.get(name)
        if not isinstance(val, str) or not 1 <= len(val.strip()) <= 32:
            raise ValueError()
        return val.strip()
    captions = data.get('captions')
    if (not isinstance(captions,list) or len(captions) != len(base['photos']) or
            any(not isinstance(c,str) or len(c)>100 for c in captions)):
        raise ValueError()
    base.update(kind='box-v1', to=label('to'), sender=label('sender'), captions=captions)
    return json.dumps(base, ensure_ascii=False).encode()


class Orders:
    def __init__(self, path, methods, qr=None):
        self.qr = qr or {}
        self.path, self.methods = path, methods
        self.locks = [threading.Lock() for _ in range(32)]
        with self.db() as db:
            db.executescript(SCHEMA + manual.SCHEMA)

    @contextmanager
    def db(self):
        with closing(sqlite3.connect(self.path, timeout=10)) as db, db:
            db.execute("PRAGMA max_page_count=524288")
            db.row_factory = sqlite3.Row
            yield db

    def create(self, owner, body):
        if not re.fullmatch('[0-9a-f]{64}',owner):
            raise ValueError()
        with self.db() as db:
            db.execute('BEGIN IMMEDIATE')
            row = db.execute('SELECT id,body FROM box_orders WHERE owner=?',(sha(owner),)).fetchone()
            if row:
                if row['body'] != body:
                    raise PaymentError('此订单的内容已锁定')
                return row['id']
            oid = secrets.token_hex(12)
            db.execute('INSERT INTO box_orders(id,owner,body,price,created) VALUES(?,?,?,?,?)',(oid,sha(owner),body,PRICE,int(time.time())))
            if self.qr:
                db.execute("INSERT INTO manual_payments(order_id) VALUES(?)",(oid,))
            return oid

    def access(self, oid, token):
        with self.db() as db:
            row=db.execute('SELECT owner FROM box_orders WHERE id=?',(oid,)).fetchone()
            if row and secrets.compare_digest(row['owner'],sha(token)):
                return 'owner'
            row=db.execute('SELECT scope FROM box_tokens WHERE order_id=? AND digest=? AND expires>?',
                           (oid,sha(token),time.time())).fetchone()
            if row and row[0]=='checkout':
                return row[0]
        raise PermissionError()

    def token(self,oid,scope):
        token=secrets.token_urlsafe(32)
        with self.db() as db:
            db.execute('DELETE FROM box_tokens WHERE expires<=?',(time.time(),))
            db.execute('INSERT INTO box_tokens VALUES(?,?,?,?)',(sha(token),oid,scope,int(time.time())+900))
        return token

    def status(self,oid):
        with self.db() as db:
            row=db.execute('SELECT gift,price FROM box_orders WHERE id=?',(oid,)).fetchone()
            payment=db.execute('SELECT state,channel FROM manual_payments WHERE order_id=?',(oid,)).fetchone()
        status = {'order':oid,'price':row['price'],'gift':row['gift'],'methods':sorted(self.methods)}
        if payment:
            status.update(methods=[], manual=dict(payment), qr=list(self.qr))
        return status

    @staticmethod
    def publish(db, oid, body):
        gift = secrets.token_urlsafe(18)
        db.execute('INSERT INTO gifts VALUES(?,?,?)',(gift,'order:'+oid,body))
        db.execute('UPDATE box_orders SET gift=? WHERE id=?',(gift,oid))
        return gift

    def draft(self,oid):
        with self.db() as db:
            return db.execute('SELECT body FROM box_orders WHERE id=?',(oid,)).fetchone()[0]

    def settle(self,channel,attempt,txn):
        if not isinstance(txn,str) or not txn:
            raise ValueError()
        with self.db() as db:
            db.execute('BEGIN IMMEDIATE')
            row=db.execute('SELECT o.* FROM box_attempts a JOIN box_orders o ON a.order_id=o.id WHERE a.id=? AND a.channel=?',
                           (attempt,channel)).fetchone()
            if not row or row['price'] != PRICE: raise ValueError()
            prior=db.execute('SELECT attempt FROM box_receipts WHERE channel=? AND txn=?',(channel,txn)).fetchone()
            if prior:
                if prior[0]!=attempt: raise ValueError()
                return
            duplicate = bool(row['gift'])
            if not duplicate:
                self.publish(db,row['id'],row['body'])
            db.execute('INSERT INTO box_receipts VALUES(?,?,?,?,?)',(channel,txn,attempt,
                       secrets.token_hex(14) if duplicate else None,'pending' if duplicate else None))
            db.execute('UPDATE box_attempts SET active=0 WHERE id=?',(attempt,))

    def check(self,a):
        gateway=self.methods[a['method']]
        state, receipt=gateway.query(a['id'])
        if state=='paid':
            if receipt[0]!=a['id']: raise ValueError()
            self.settle(a['channel'],*receipt)
        with self.db() as db:
            db.execute('UPDATE box_attempts SET checked=? WHERE id=?',(time.time(),a['id']))
            if state=='closed':
                db.execute('UPDATE box_attempts SET active=0 WHERE id=?',(a['id'],))
        return state

    def active(self,oid):
        with self.db() as db:
            return db.execute('SELECT * FROM box_attempts WHERE order_id=? AND active=1',(oid,)).fetchone()

    def checkout(self,oid,method):
        if method not in self.methods: raise PaymentError('此支付方式尚未开通')
        with self.locks[int(oid[:4],16)%len(self.locks)]:
            status=self.status(oid)
            if status['gift']: return status
            if 'manual' in status: raise PaymentError('请扫码付款，并填写交易单号')
            a=self.active(oid)
            now=int(time.time())
            if a and a['method']==method and a['action'] and now-a['created']<840:
                return json.loads(a['action'])
            if a:
                if a['method'] not in self.methods:
                    raise PaymentError('原支付方式已停用，请联系商家查询订单状态')
                state=self.check(a)
                if state=='paid': return self.status(oid)
                if state!='closed' and (a['method']!=method or a['action']):
                    if not self.methods[a['method']].close(a['id']):
                        # A signed Alipay URL may still create a trade after a missing query.
                        if not (state=='missing' and now-a['created']>960):
                            raise PaymentError('原支付尚未确认关闭，请使用原方式或稍后重试')
                    state='closed'
                if state=='closed':
                    with self.db() as db:
                        db.execute('UPDATE box_attempts SET active=0 WHERE id=?',(a['id'],))
                    a=None
            with self.db() as db:
                db.execute('BEGIN IMMEDIATE')
                order=db.execute('SELECT gift FROM box_orders WHERE id=?',(oid,)).fetchone()
                if order['gift']: return {'gift':order['gift']}
                attempt=a['id'] if a else secrets.token_hex(14)
                if not a:
                    db.execute('INSERT INTO box_attempts(id,order_id,channel,method,created) VALUES(?,?,?,?,?)',
                               (attempt,oid,'alipay',method,now))
            action=self.methods[method].start(attempt,method,oid)
            with self.db() as db:
                db.execute('UPDATE box_attempts SET action=? WHERE id=?',(json.dumps(action),attempt))
            return action

    def refresh(self,oid):
        a=self.active(oid)
        if a and a['method'] in self.methods and time.time()-a['checked']>=5:
            self.check(a)
        return self.status(oid)

    def reconcile(self):
        now=time.time()
        with self.db() as db:
            rows=db.execute("SELECT * FROM box_attempts WHERE channel='alipay' AND active=1 AND checked<? ORDER BY checked LIMIT 50",(now-60,)).fetchall()
            refunds=db.execute("""SELECT r.*,a.method FROM box_receipts r JOIN box_attempts a ON a.id=r.attempt
                               WHERE refund_state='pending' AND r.channel='alipay'""").fetchall()
        for a in rows:
            try:
                state=self.check(a)
                if now-a['created']>3600 and state in ('missing','pending'):
                    closed=state=='missing' or self.methods[a['method']].close(a['id'])
                    if closed:
                        with self.db() as db:
                            db.execute('UPDATE box_attempts SET active=0 WHERE id=?',(a['id'],))
            except Exception:
                with self.db() as db:
                    db.execute('UPDATE box_attempts SET checked=? WHERE id=?',(now,a['id']))
        for r in refunds:
            try:
                gateway=self.methods[r['method']]
                done=gateway.refunded(r['refund'],r['txn']) or gateway.refund(r['attempt'],r['txn'],r['refund'])
                if done:
                    with self.db() as db:
                        db.execute("UPDATE box_receipts SET refund_state='success' WHERE refund=?",(r['refund'],))
            except Exception:
                print('退款待核实',r['refund'],flush=True)
