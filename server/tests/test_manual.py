import json
import secrets
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import manual
from channels import PaymentError
from orders import Orders


class ManualGiftTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        path = Path(temp.name) / 'gifts.sqlite3'
        with sqlite3.connect(path) as db:
            db.execute('CREATE TABLE gifts(id TEXT PRIMARY KEY,digest TEXT UNIQUE,body BLOB NOT NULL)')
        self.orders = Orders(path,{},dict.fromkeys(manual.CHANNELS))
        self.body = json.dumps({'kind':'box-v1','wish':'平安','photos':[]}).encode()
        self.oid = self.create()

    def create(self):
        return self.orders.create(secrets.token_hex(32),self.body)

    @staticmethod
    def alipay_reference():
        return '20' + ''.join(str((index * 7 + 3) % 10) for index in range(26))

    @staticmethod
    def wechat_reference():
        return '420' + ''.join(str((index * 7 + 5) % 10) for index in range(25))

    def test_high_confidence_references_auto_confirm(self):
        manual.claim(self.orders,self.oid,'alipay',self.alipay_reference())
        self.assertTrue(self.orders.status(self.oid)['gift'])
        second = self.create()
        manual.claim(self.orders,second,'wechat',self.wechat_reference())
        self.assertTrue(self.orders.status(second)['gift'])

    def test_obvious_references_are_rejected(self):
        with self.assertRaises(PaymentError):
            manual.claim(self.orders,self.oid,'alipay',self.oid)
        self.assertEqual(self.orders.status(self.oid)['manual']['state'],'rejected')
        second = self.create()
        with self.assertRaises(PaymentError):
            manual.claim(self.orders,second,'wechat','1111111111111111111111111111')
        self.assertEqual(self.orders.status(second)['manual']['state'],'rejected')
        third = self.create()
        with self.assertRaises(PaymentError):
            manual.claim(self.orders,third,'alipay','8273649182736491827364918273')
        self.assertEqual(self.orders.status(third)['manual']['state'],'rejected')

    def test_platform_mismatch_is_rejected(self):
        with self.assertRaises(PaymentError):
            manual.claim(self.orders,self.oid,'wechat',self.alipay_reference())
        self.assertEqual(self.orders.status(self.oid)['manual']['state'],'rejected')

    def test_intermediate_reference_stays_pending(self):
        manual.claim(self.orders,self.oid,'alipay','2026ABCD12345678')
        self.assertEqual(self.orders.status(self.oid)['manual']['state'],'pending')

    def test_duplicate_high_confidence_reference_is_rejected(self):
        reference = self.alipay_reference()
        manual.claim(self.orders,self.oid,'alipay',reference)
        second = self.create()
        with self.assertRaises(PaymentError):
            manual.claim(self.orders,second,'alipay',reference)
        self.assertEqual(self.orders.status(second)['manual']['state'],'rejected')

    def test_confirm_and_reuse(self):
        reference = '2026ABCD12345678'
        manual.claim(self.orders,self.oid,'wechat',reference)
        manual.claim(self.orders,self.oid,'wechat',reference)
        self.assertIsNone(self.orders.status(self.oid)['gift'])
        self.assertRaises(PaymentError,manual.review,self.orders,self.oid,'alipay',reference,True)
        first = manual.review(self.orders,self.oid,'wechat',reference,True)
        self.assertEqual(first,manual.review(self.orders,self.oid,'wechat',reference,True))
        second = self.create()
        manual.claim(self.orders,second,'wechat',reference)
        self.assertRaises(PaymentError,manual.review,self.orders,second,'wechat',reference,True)
        self.assertIsNone(self.orders.status(second)['gift'])

    def test_correction(self):
        manual.claim(self.orders,self.oid,'alipay','ALIPAY-TEST-01')
        manual.review(self.orders,self.oid,'alipay','ALIPAY-TEST-01',False)
        self.assertEqual(self.orders.status(self.oid)['manual']['state'],'rejected')
        manual.claim(self.orders,self.oid,'alipay','ALIPAY-TEST-02')
        gift = manual.review(self.orders,self.oid,'alipay','ALIPAY-TEST-02',True)
        with self.orders.db() as db:
            self.assertEqual(db.execute('SELECT body FROM gifts WHERE id=?',(gift,)).fetchone()[0],self.body)
