"""Print a daily local payment ledger and outstanding exceptions as JSON."""
import argparse
from contextlib import closing
from datetime import date, datetime, timedelta, timezone
import json
import os
from pathlib import Path
import sqlite3


def report(database, day):
    zone = timezone(timedelta(hours=8))
    start = datetime.combine(day, datetime.min.time(), zone)
    end = start + timedelta(days=1)
    with closing(sqlite3.connect(database.resolve().as_uri() + '?mode=ro', uri=True)) as db:
        db.row_factory = sqlite3.Row
        orders = db.execute("""
            SELECT count(*) AS created, count(gift) AS delivered
              FROM box_orders WHERE created>=? AND created<?
        """, (start.timestamp(), end.timestamp())).fetchone()
        pending = db.execute("""
            SELECT a.order_id,a.channel,a.id AS attempt_id,a.created,a.checked AS last_check
              FROM box_attempts a WHERE a.active=1 AND a.created<?
             ORDER BY a.created
        """, (end.timestamp(),)).fetchall()
        refunds = db.execute("""
            SELECT a.order_id,r.channel,r.txn,r.refund AS refund_id
              FROM box_receipts r JOIN box_attempts a ON a.id=r.attempt
             WHERE r.refund_state='pending' ORDER BY a.created
        """).fetchall()
    return {'date':day.isoformat(),'created_orders':orders['created'],
            'delivered_orders':orders['delivered'],'unclosed_attempts':[dict(r) for r in pending],
            'pending_refunds':[dict(r) for r in refunds]}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    yesterday = datetime.now(timezone(timedelta(hours=8))).date() - timedelta(days=1)
    parser.add_argument('--date',type=date.fromisoformat,default=yesterday)
    args = parser.parse_args()
    print(json.dumps(report(Path(os.getenv('GIFT_DB','.gifts/gifts.sqlite3')),args.date),ensure_ascii=False))
