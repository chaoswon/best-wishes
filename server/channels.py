"""Direct merchant integrations. SDKs are loaded only for enabled products."""
from datetime import datetime, timezone, timedelta
from decimal import Decimal
import os
from pathlib import Path
from urllib.parse import parse_qsl

PRICE = 690
TITLE = '圣诞回忆礼盒'
ORIGIN = os.getenv('GIFT_ORIGIN', '').rstrip('/')


class PaymentError(Exception):
    pass


def key(name):
    return Path(os.environ[name]).read_text().strip()


class AlipayChannel:
    def __init__(self):
        from alipay import AliPay
        self.sdk = AliPay(appid=os.environ['ALI_APPID'], app_private_key_string=key('ALI_PRIVATE_KEY_FILE'),
            alipay_public_key_string=key('ALI_PUBLIC_KEY_FILE'), sign_type='RSA2')
        self.seller = os.environ['ALI_SELLER_ID']

    def start(self, attempt, method, order):
        create = self.sdk.api_alipay_trade_wap_pay if method == 'wap' else self.sdk.api_alipay_trade_page_pay
        signed = create(TITLE, attempt, '6.90', return_url=ORIGIN+'/?order='+order,
                        notify_url=ORIGIN+'/api/gifts/pay/notify/alipay',time_expire=(datetime.now(timezone(timedelta(hours=8)))+timedelta(minutes=15)).strftime('%Y-%m-%d %H:%M:%S'))
        return {'type':'url','url':'https://openapi.alipay.com/gateway.do?'+signed}

    @staticmethod
    def success(data):
        if data['trade_status'] not in ('TRADE_SUCCESS','TRADE_FINISHED') or Decimal(data['total_amount']) != Decimal('6.90'):
            raise ValueError()
        return data['out_trade_no'], data['trade_no']

    def notify(self, headers, raw):
        pairs = parse_qsl(raw.decode(), strict_parsing=True)
        data = dict(pairs)
        if len(data) != len(pairs) or data.get('sign_type') != 'RSA2' or not self.sdk.verify(data, data.pop('sign')):
            raise ValueError()
        if data['app_id'] != os.environ['ALI_APPID'] or data['seller_id'] != self.seller:
            raise ValueError()
        return self.success(data)

    def query(self, attempt):
        data = self.sdk.api_alipay_trade_query(out_trade_no=attempt)
        if data.get('sub_code') == 'ACQ.TRADE_NOT_EXIST':
            return 'missing', None
        if data['code'] != '10000':
            raise PaymentError('支付宝查单暂不可用')
        if data['trade_status'] in ('TRADE_SUCCESS','TRADE_FINISHED'):
            return 'paid', self.success(data)
        return ('closed' if data['trade_status'] == 'TRADE_CLOSED' else 'pending'), None

    def close(self, attempt):
        return self.sdk.api_alipay_trade_close(out_trade_no=attempt)['code'] == '10000'

    def refund(self, attempt, transaction, refund_id):
        data = self.sdk.api_alipay_trade_refund(refund_amount='6.90',trade_no=transaction,out_request_no=refund_id)
        return data.get('code') == '10000' and data.get('fund_change') == 'Y'

    def refunded(self, refund_id, txn):
        data = self.sdk.api_alipay_trade_fastpay_refund_query(out_request_no=refund_id,trade_no=txn)
        return data.get('code') == '10000' and data.get('refund_status') == 'REFUND_SUCCESS'


def load_channels():
    methods = set(filter(None,os.getenv('GIFT_PAY_METHODS','').split(',')))
    if not methods:
        return {}
    if not ORIGIN.startswith('https://') or not methods <= {'wap','page'}:
        raise ValueError('检查 GIFT_ORIGIN 及 GIFT_PAY_METHODS')
    gateway = AlipayChannel()
    return {method: gateway for method in methods}
