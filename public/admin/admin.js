'use strict';
const el = id => document.getElementById(id);
const names = {pending:'待核款', confirmed:'已发放', rejected:'已退回'};
const channels = {wechat:'微信', alipay:'支付宝'};
const dates = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
let state = 'pending', page = 1, revision = 0, selection = null;

function signedIn(ok) {
  el('login').hidden = ok;
  el('ledger').hidden = el('logout').hidden = !ok;
  if (!ok) {
    revision++;
    el('orders').replaceChildren();
    el('decision').close();
    selection = null;
    el('password').focus();
  }
}

async function api(path, data) {
  const response = await fetch('/api/gifts/admin/'+path, data === undefined ? {cache:'no-store'} : {
    method:'POST', headers:{'Content-Type':'application/json','X-Starlit-Admin':'1'},body:JSON.stringify(data)
  });
  const result = await response.json();
  if (!response.ok) {
    if (response.status===401) signedIn(false);
    throw new Error(result.error || '请求失败，请刷新后重试');
  }
  return result;
}

function text(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}
function fields(row) {
  const dl = document.createElement('dl');
  for (const [label,value] of [
    ['礼盒订单号',row.order_id],['交易单号',row.reference],
    ['提交时间',dates.format(row.submitted*1000)],
    ...(row.reviewed ? [['处理时间',dates.format(row.reviewed*1000)]] : [])
  ]) dl.append(text('dt',label),text('dd',value));
  return dl;
}
function decide(row,action) {
  selection = {row, action};
  const confirm = action==='confirm';
  el('decision-title').textContent = confirm?'确认到账并发放':'退回交易单号';
  el('instructions').textContent = confirm?'请打开'+channels[row.channel]+'收款账单，核对以下单号与实际到账金额。':'买家将收到更正提示，可以重新提交平台和交易单号。';
  el('details').replaceChildren(...fields(row).children);
  el('received').value = '';
  el('amount-label').hidden = el('received').hidden = !confirm;
  el('received').required = confirm;
  el('submit').textContent = confirm?'确认发放':'退回更正';
  el('dialog-error').textContent = '';
  el('decision').showModal();
}
function card(row) {
  const item = document.createElement('article');
  const head = document.createElement('div');
  head.className = 'row-head';
  head.append(text('strong','¥'+(row.price/100).toFixed(2)),text('span',channels[row.channel] || row.channel));
  item.append(head,fields(row));
  if (state==='pending') {
    const actions=document.createElement('div');
    actions.className='actions';
    for (const [label,action] of [['退回更正','reject'],['确认到账并发放','confirm']]) {
      const btn=text('button',label);
      if(action==='confirm') btn.className='primary';
      btn.onclick=()=>decide(row,action);
      actions.append(btn);
    }
    item.append(actions);
  }
  return item;
}
async function load(notice='') {
  const request=++revision;
  el('feedback').textContent='正在获取订单…';
  try {
    const result=await api('orders?state='+state+'&page='+page);
    if (request!==revision) return;
    page=result.page;
    signedIn(true);
    for(const btn of document.querySelectorAll('[data-state]')) {
      btn.setAttribute('aria-pressed',String(btn.dataset.state===state));
      btn.querySelector('b').textContent=result.counts[btn.dataset.state] || 0;
    }
    const rows=el('orders');
    rows.replaceChildren(...result.orders.map(card));
    if (!result.orders.length) {
      const empty=document.createElement('div');
      empty.className='empty';
      empty.append(text('strong','暂无'+names[state]+'订单'));
      if (state==='pending') empty.append(text('p','买家提交交易单号后，订单会出现在这里。'));
      rows.append(empty);
    }
    el('pages').hidden=result.pages===1;
    el('page').textContent=page+' / '+result.pages;
    el('prev').disabled=page===1;
    el('next').disabled=page===result.pages;
    el('feedback').textContent=notice;
  } catch(e) {
    el('feedback').textContent=e.message;
    el('orders').replaceChildren();
  }
}
el('login-form').onsubmit=async e=>{
  e.preventDefault();
  try {
    await api('login',{password:el('password').value});
    el('password').value='';
    state='pending'; page=1;
    await load();
  } catch(error){el('feedback').textContent=error.message;}
};
el('logout').onclick=async()=>{
  try {await api('logout',{});signedIn(false);el('feedback').textContent='已退出';}
  catch(error){el('feedback').textContent=error.message;}
};
document.querySelector('nav').onclick=e=>{
  const btn=e.target.closest('[data-state]');
  if(btn){state=btn.dataset.state;page=1;load();}
};
el('refresh').onclick=()=>load();
el('prev').onclick=()=>{page--;load();};
el('next').onclick=()=>{page++;load();};
el('cancel').onclick=()=>el('decision').close();
el('review-form').onsubmit=async e=>{
  e.preventDefault();
  if (!selection || el('submit').disabled) return;
  const {row,action}=selection;
  if(action==='confirm' && !/^6\.9(?:0)?$/.test(el('received').value.trim())) {
    el('dialog-error').textContent='实际到账金额与订单 ¥6.90 不一致。';return;
  }
  el('submit').disabled=true;
  try {
    await api('orders/'+row.order_id+'/'+action,{
      channel:row.channel, reference:row.reference, submitted:row.submitted,
      ...(action==='confirm'?{receivedFen:690}:{})
    });
    el('decision').close();
    await load(action==='confirm'?'礼盒已发放，买家可在原订单领取。':'已退回，买家可更正交易单号。');
  } catch(error){
    (el('decision').open?el('dialog-error'):el('feedback')).textContent=error.message;
  } finally {el('submit').disabled=false;}
};
load();
