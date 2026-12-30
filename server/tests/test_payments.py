import base64
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import secrets
import sqlite3
import sys
import tempfile
import time
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlencode

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from gifts import snapshot
from channels import AlipayChannel, PaymentError, load_channels
from orders import Orders, box_body


class Gateway:
    def __init__(self):
        self.result = ('pending',None)
        self.refunds = []

    def start(self, attempt, method, order):
        return {'type':'url','url':'https://example.invalid/'+attempt}

    def query(self, attempt):
        return self.result

    def close(self, attempt):
        return True

    def refunded(self, refund_id, txn):
        return False

    def refund(self, attempt, txn, refund_id):
        self.refunds.append((txn,refund_id))
        return True


class LedgerTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path=Path(self.temp.name)/'orders.sqlite3'
        with sqlite3.connect(self.path) as db:
            db.execute('CREATE TABLE gifts (id TEXT PRIMARY KEY,digest TEXT UNIQUE,body BLOB NOT NULL)')
        self.gateway=Gateway()
        self.orders=Orders(self.path,{'wap':self.gateway,'page':self.gateway})
        self.owner=secrets.token_hex(32)
        self.draft=box_body({'to':'朋友','sender':'阿哲','wish':'圣诞快乐','photos':[],'captions':[]},snapshot)
        self.oid=self.orders.create(self.owner,self.draft)

    def test_retries_and_recovery(self):
        self.assertEqual(self.orders.create(self.owner,self.draft),self.oid)
        self.assertRaises(PaymentError,self.orders.create,self.owner,b'different')
        self.assertRaises(PermissionError,self.orders.access,self.oid,'bad')
        token=self.orders.token(self.oid,'checkout')
        self.assertEqual(self.orders.access(self.oid,token),'checkout')
        self.assertEqual(self.orders.access(self.oid,self.owner),'owner')
        old=self.orders.checkout(self.oid,'page')
        self.assertEqual(old,self.orders.checkout(self.oid,'page'))
        a=self.orders.active(self.oid)['id']
        self.gateway.result=('paid',(a,'ali-test'))
        self.orders.reconcile()
        stored=Orders(self.path,{}).status(self.oid)
        self.assertTrue(stored['gift'])
        self.assertEqual(stored['price'],690)
        self.assertEqual(self.orders.checkout(self.oid,'wap')['gift'],stored['gift'])

    def test_duplicate_and_cross_device_payment(self):
        self.orders.checkout(self.oid,'wap')
        a=self.orders.active(self.oid)['id']
        self.orders.checkout(self.oid,'page')
        b=self.orders.active(self.oid)['id']
        self.assertRaises(ValueError,self.orders.settle,'wechat',b,'wrong')
        with concurrent.futures.ThreadPoolExecutor() as pool:
            list(pool.map(lambda _:self.orders.settle('alipay',b,'txn-A'),range(8)))
        self.orders.settle('alipay',a,'txn-B')
        self.orders.reconcile()
        self.orders.reconcile()
        self.assertEqual(len(self.gateway.refunds),1)
        with self.orders.db() as db:
            self.assertEqual(db.execute('SELECT count(*) FROM gifts').fetchone()[0],1)
            self.assertEqual(db.execute("SELECT count(*) FROM box_receipts WHERE refund_state='success'").fetchone()[0],1)

    def test_free_payload_strips_paid_content(self):
        self.assertEqual(set(json.loads(snapshot(self.draft))),{'wish','photos'})


class SignedNotifications(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from Cryptodome.PublicKey import RSA
        cls.temp=tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.temp.cleanup)
        cls.private=RSA.generate(2048)
        priv=Path(cls.temp.name)/'test-only.pem'
        pub=Path(cls.temp.name)/'public.pem'
        priv.write_bytes(cls.private.export_key())
        pub.write_bytes(cls.private.public_key().export_key())
        env={'ALI_APPID':'ali-test','ALI_SELLER_ID':'ali-seller',
             'ALI_PRIVATE_KEY_FILE':str(priv),'ALI_PUBLIC_KEY_FILE':str(pub)}
        patcher=patch.dict(os.environ,env)
        patcher.start()
        cls.addClassCleanup(patcher.stop)

    def sign(self,text):
        from Cryptodome.Signature import pkcs1_15
        from Cryptodome.Hash import SHA256
        return base64.b64encode(pkcs1_15.new(self.private).sign(SHA256.new(text.encode()))).decode()

    def test_alipay(self):
        ali=AlipayChannel()
        for method,api in [('wap','alipay.trade.wap.pay'),('page','alipay.trade.page.pay')]:
            url=ali.start('attempt',method,'order')['url']
            self.assertEqual(parse_qs(url.split('?')[1])['method'],[api])
        fields={'app_id':'ali-test','seller_id':'ali-seller','total_amount':'6.90','trade_status':'TRADE_SUCCESS',
                'out_trade_no':'attempt','trade_no':'ali-trade'}
        def signed():
            signature=self.sign('&'.join(k+'='+v for k,v in sorted(fields.items())))
            return urlencode(dict(fields,sign_type='RSA2',sign=signature)).encode()
        self.assertEqual(ali.notify({},signed()),('attempt','ali-trade'))
        self.assertRaises(ValueError,ali.notify,{},signed().replace(b'6.90',b'8.90'))
        fields['total_amount']='0.01'
        self.assertRaises(ValueError,ali.notify,{},signed())

    def test_unsupported_channel_rejected(self):
        with patch.dict(os.environ, {'GIFT_PAY_METHODS':'native,wap'}), patch('channels.ORIGIN','https://example.com'):
            self.assertRaises(ValueError, load_channels)
