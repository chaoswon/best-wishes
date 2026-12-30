"""Owner-only tools for checking fixed-QR payments against the merchant's ledger."""
import argparse
import os
from pathlib import Path
import re
import time

from channels import PRICE, PaymentError

SCHEMA = """
CREATE TABLE IF NOT EXISTS manual_payments (
 order_id TEXT PRIMARY KEY REFERENCES box_orders(id),
 state TEXT NOT NULL DEFAULT 'unpaid',
 channel TEXT, reference TEXT, submitted INTEGER, reviewed INTEGER);
CREATE UNIQUE INDEX IF NOT EXISTS manual_confirmed_reference
 ON manual_payments(channel, reference) WHERE state='confirmed';
"""
CHANNELS = {'alipay':'支付宝', 'wechat':'微信'}
HIGH_CONFIDENCE = {
    'alipay': re.compile(r'^20\d{26}$'),
    'wechat': re.compile(r'^420\d{25}$'),
}


def _looks_sequential(reference):
    if len(reference) < 8 or not reference.isdigit():
        return False
    forward = ''.join(str((int(reference[0]) + offset) % 10) for offset in range(len(reference)))
    backward = ''.join(str((int(reference[0]) - offset) % 10) for offset in range(len(reference)))
    return reference in (forward, backward)


def classify_reference(channel, reference, order_id):
    """Classify a submitted platform transaction number conservatively."""
    if channel not in CHANNELS or not isinstance(reference, str):
        return 'reject', '收款平台或交易单号无效'
    reference = reference.strip()
    if not re.fullmatch(r'[0-9A-Za-z_-]{8,80}', reference):
        return 'reject', '交易单号格式不符合要求'
    if reference.lower() == order_id.lower():
        return 'reject', '不能提交礼盒订单号作为支付交易单号'
    if reference.isdigit() and (len(set(reference)) == 1 or _looks_sequential(reference)):
        return 'reject', '交易单号明显不符合平台流水号特征'
    if HIGH_CONFIDENCE[channel].fullmatch(reference):
        return 'auto', ''
    if reference.isdigit() and len(reference) == 28:
        other = 'wechat' if channel == 'alipay' else 'alipay'
        if HIGH_CONFIDENCE[other].fullmatch(reference):
            return 'reject', '交易单号与所选支付平台不匹配'
    if reference.isdigit():
        return 'reject', '纯数字交易单号必须符合所选平台的完整流水号格式'
    return 'pending', ''


def qr_files():
    files = {}
    for channel in CHANNELS:
        name = os.getenv('GIFT_QR_' + channel.upper())
        if name:
            path = Path(name)
            if not path.is_file() or path.suffix.lower() not in ('.png','.jpg','.jpeg'):
                raise ValueError('收款码图片配置无效: ' + channel)
            files[channel] = path
    return files


def claim(orders, oid, channel, reference):
    if channel not in orders.qr or not isinstance(reference,str):
        raise ValueError()
    reference = reference.strip()
    decision, reason = classify_reference(channel, reference, oid)
    rejection = None
    with orders.db() as db:
        db.execute('BEGIN IMMEDIATE')
        row = db.execute('SELECT * FROM manual_payments WHERE order_id=?',(oid,)).fetchone()
        if not row:
            raise PaymentError('此订单不支持扫码付款')
        if row['state'] in ('pending','confirmed'):
            if (channel,reference) == (row['channel'],row['reference']):
                return
            raise PaymentError('交易单号已提交，请查看订单状态')
        if decision == 'reject':
            db.execute("UPDATE manual_payments SET state='rejected',channel=?,reference=?,submitted=?,reviewed=? WHERE order_id=?",
                       (channel,reference,max(int(time.time()),(row['submitted'] or 0)+1),int(time.time()),oid))
            rejection = reason
        else:
            db.execute("""UPDATE manual_payments SET state='pending',channel=?,reference=?,submitted=?,reviewed=NULL
                          WHERE order_id=?""",(channel,reference,max(int(time.time()),(row['submitted'] or 0)+1),oid))
    if rejection:
        raise PaymentError(rejection)
    if decision == 'auto':
        try:
            return review(orders, oid, channel, reference, True)
        except PaymentError as error:
            if '已用于其他订单' in str(error):
                with orders.db() as db:
                    db.execute("UPDATE manual_payments SET state='rejected',reviewed=? WHERE order_id=?",(int(time.time()),oid))
            raise


def review(orders, oid, channel, reference, approve, expected_submission=None):
    with orders.db() as db:
        db.execute('BEGIN IMMEDIATE')
        row = db.execute("""SELECT m.*,o.gift,o.price,o.body FROM manual_payments m JOIN box_orders o
                            ON m.order_id=o.id WHERE order_id=?""",(oid,)).fetchone()
        if not row or (row['channel'],row['reference']) != (channel,reference):
            raise PaymentError('订单、收款平台或交易单号不一致')
        if expected_submission is not None and row['submitted'] != expected_submission:
            raise PaymentError('买家已重新提交，请刷新后核对')
        if row['state']=='confirmed' and approve:
            return row['gift']
        if row['state']!='pending':
            raise PaymentError('仅能处理待核款订单')
        if not approve:
            db.execute("UPDATE manual_payments SET state='rejected',reviewed=? WHERE order_id=?",(int(time.time()),oid))
            return
        if row['price']!=PRICE:
            raise PaymentError('订单金额不匹配')
        used=db.execute("SELECT order_id FROM manual_payments WHERE channel=? AND reference=? AND state='confirmed'",
                        (channel,reference)).fetchone()
        if used:
            raise PaymentError('该平台交易单号已用于其他订单')
        gift=orders.publish(db,oid,row['body'])
        db.execute("UPDATE manual_payments SET state='confirmed',reviewed=? WHERE order_id=?",(int(time.time()),oid))
        return gift


if __name__=='__main__':
    from orders import Orders
    parser=argparse.ArgumentParser(description='扫码收款人工核对')
    commands=parser.add_subparsers(dest='command', required=True)
    commands.add_parser('list')
    for command in ('confirm','reject'):
        action=commands.add_parser(command)
        action.add_argument('order')
        action.add_argument('channel',choices=CHANNELS)
        action.add_argument('reference')
        if command=='confirm':
            action.add_argument('--received-yuan',required=True,choices=['6.90'])
    args=parser.parse_args()
    path=Path(os.environ.get('GIFT_DB','.gifts/gifts.sqlite3'))
    if not path.is_file(): parser.error('找不到订单数据库')
    orders=Orders(path,{})
    if args.command=='list':
        with orders.db() as db:
            for row in db.execute("""SELECT order_id,channel,reference,datetime(submitted,'unixepoch','localtime')
                                     FROM manual_payments WHERE state='pending' ORDER BY submitted"""):
                print(*row,sep='  ')
    else:
        try:
            gift=review(orders,args.order,args.channel,args.reference,args.command=='confirm')
            print('已发放 '+gift if gift else '已退回，买家可更正单号')
        except PaymentError as e:
            parser.exit(1,str(e)+'\n')
