const el = id => document.getElementById(id);
const base = '/api/gifts/pay/';
const params = new URLSearchParams(location.search);
const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const wechat = /MicroMessenger/i.test(navigator.userAgent);
const till = el('checkout');
const message = el('pay-message');
const recordsKey = 'starlit.orders.v1';
let current, draftKey, draftSignature, paying = false, timer, checking=false;
let methods = [];

function records() {
  return JSON.parse(localStorage.getItem(recordsKey) || '{}');
}

function remember(order, token) {
  const all = records();
  all[order] = token;
  localStorage.setItem(recordsKey, JSON.stringify(all));
}

async function api(path, token, data) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer '+token;
  if (data) headers['Content-Type'] = 'application/json';
  const response = await fetch(base+path, {
    method:data ? 'POST' : 'GET', headers, body:data ? JSON.stringify(data) : undefined
  });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || '请求失败，请重试');
  return value;
}

function orderAPI(action,data) {
  return api('orders/'+current.id+'/'+action,current.token,data);
}

const platforms = {alipay:'支付宝', wechat:'微信'};
function showCode() {
  const channel = el('manual-channel').value;
  const img = el('receipt-code');
  img.hidden = !channel;
  if (channel) {
    img.alt = platforms[channel]+'收款码';
    img.src = base+'qr/'+channel;
  }
}
function paymentStep(index) {
  document.querySelectorAll('.payment-step').forEach((step, i) => {
    step.classList.toggle('active', i === index);
    if (i === index) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  });
}
let fillingReference = false;
let lastState = '';
function showReference(show) {
  fillingReference = show;
  el('scan-pane').hidden = show;
  el('manual-claim').hidden = !show;
  paymentStep(show ? 1 : 0);
}
el('enter-reference').onclick = () => {
  showReference(true);
  el('manual-reference').focus();
};
el('back-scan').onclick = () => {
  showReference(false);
  el('enter-reference').focus();
};
el('copy-order').onclick = async () => {
  try {
    await navigator.clipboard.writeText(current.id);
    el('copy-order').textContent = '已复制';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(el('manual-order'));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
};
el('manual-channel').onchange = showCode;
el('manual-claim').onsubmit = async event => {
  event.preventDefault();
  if (paying) return;
  const order = current;
  const button = el('manual-claim').querySelector('[type=submit]');
  paying = true;
  button.disabled = true;
  button.textContent = '正在提交…';
  try {
    const status = await orderAPI('claim', {channel:el('manual-channel').value,reference:el('manual-reference').value.trim()});
    if (order === current) present(status);
  } catch (error) {if (order === current) message.textContent=error.message;}
  finally {paying=false; button.disabled=false; button.textContent='提交交易单号';}
};

function present(status) {
  methods=status.methods;
  el('pay-ali').disabled = !methods.includes(mobile || wechat ? 'wap':'page');
  el('manual-pay').hidden = !status.manual || Boolean(status.gift);
  if (status.manual && !status.gift) {
    el('pay-actions').hidden = true;
    el('manual-order').textContent = '礼盒订单号 '+status.order;
    const pending = status.manual.state === 'pending';
    el('progress').hidden=false;
    const rejected = status.manual.state === 'rejected';
    if (rejected && lastState !== 'rejected') showReference(true);
    lastState = status.manual.state;
    paymentStep(pending || fillingReference ? 1 : 0);
    el('pay-title').textContent = pending ? '付款确认中' : rejected ? '请更新付款信息' : '付款 ¥6.90';
    const channels = status.qr || [];
    el('manual-form').hidden = pending || !channels.length;
    const select = el('manual-channel');
    if (Array.from(select.options,o=>o.value).join() !== channels.join()) {
      select.replaceChildren(...channels.map(c=>new Option(platforms[c],c)));
      showCode();
    }
    if (pending) message.textContent='交易单号已收到，无需重复付款。稍后可在此订单领取礼盒。';
    else if (status.manual.state==='rejected') message.textContent='暂未匹配到这笔付款，请检查支付平台和完整交易单号后重新提交。';
    else if (!channels.length) message.textContent='扫码收款暂不可用，请稍后再试。';
  }
  if (status.gift) {
    paymentStep(2);
    el('pay-title').textContent='你的礼盒已准备好';
    clearInterval(timer);
    el('pay-actions').hidden=true;
    el('open-paid').hidden=false;
    el('open-paid').href='/?gift='+encodeURIComponent(status.gift);
    message.textContent='打开礼盒即可查看和分享。';
  }
}

async function check() {
  if (checking || paying || !till.open) return;
  checking=true;
  const order = current;
  try { const status=await orderAPI('status'); if (current===order && !paying) present(status); } catch (e) { message.textContent=e.message; }
  finally { checking=false; }
}

function openTill(order,token,handoff=false) {
  current={id:order,token,handoff};
  lastState='';
  el('copy-order').textContent='复制订单号';
  el('pay-title').textContent='付款 ¥6.90';
  el('progress').hidden=true;
  showReference(false);
  el('manual-pay').hidden=true;
  el('manual-reference').value='';
  el('manual-channel').replaceChildren();
  el('pay-actions').hidden=false;
  el('pay-ali').disabled=true;
  el('open-paid').hidden=el('private-link').hidden=true;
  el('save-recovery').hidden=handoff;
  message.textContent='';
  if (!till.open) till.showModal();
  clearInterval(timer);
  timer=setInterval(check,5000);
}
till.onclose=()=>clearInterval(timer);
el('pay-close').onclick=()=>till.close();
el('save-recovery').onclick=()=>{
  const field=el('private-link');
  field.hidden=false;
  field.value=location.origin+'/?order='+current.id+'#owner='+current.token;
  field.select();
  message.textContent='保存此私密找回链接。送给朋友时请使用支付完成后的礼物链接。';
};

async function pay(method) {
  if (paying) return;
  paying=true;
  try {
    if (wechat && method==='wap') {
      const {token}=await orderAPI('handoff',{});
      el('private-link').hidden=false;
      el('private-link').value=location.origin+'/?order='+current.id+'#checkout='+token;
      el('private-link').select();
      message.textContent='复制这个链接到系统浏览器，用支付宝继续付款。链接 15 分钟有效。';
      return;
    }
    const action=await orderAPI('checkout',{method});
    if (action.gift) {present(action);return;}
    if (action.type==='url') location.assign(action.url);
  } catch(e) { message.textContent=e.message; }
  finally { paying=false; }
}
el('pay-ali').onclick=()=>pay(mobile || wechat?'wap':'page');

function keyFor(gift) {
  return JSON.stringify([gift.to,gift.sender,gift.wish,gift.photos,gift.captions]);
}

export async function purchase(gift) {
  const signature=keyFor(gift);
  if (signature!==draftSignature) {
    draftSignature=signature;
    draftKey=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
  }
  const order=await api('orders',draftKey,gift);
  remember(order.order,draftKey);
  try { localStorage.setItem('starlit.to.'+order.order,'送给'+gift.to+'的礼盒'); } catch { /* The recovery token already identifies the order. */ }
  openTill(order.order,draftKey);
  present(order);
  setupRecovery();
}

export function setupRecovery() {
  const trigger=el('recover-order');
  const library=el('order-library');
  trigger.hidden=false;
  trigger.onclick=()=>{
    const items=el('library-items');
    items.replaceChildren();
    const saved=records();
    for (const id of Object.keys(saved).reverse()) {
      if (!/^[a-f0-9]{24}$/.test(id) || typeof saved[id]!=='string') continue;
      const button=document.createElement('button');
      const name=document.createElement('strong');
      name.textContent=localStorage.getItem('starlit.to.'+id) || '圣诞回忆礼盒';
      const number=document.createElement('small');
      number.textContent='订单尾号 '+id.slice(-8);
      button.append(name,number);
      button.onclick=()=>{
        library.close();
        openTill(id,saved[id]);
        check();
      };
      items.append(button);
    }
    if (!items.childElementCount) items.textContent='还没有礼盒订单。制作完成并前往付款后，可在这里找回。';
    library.showModal();
    el('library-close').focus();
  };
  el('library-close').onclick=()=>library.close();
}

export async function returnToOrder(restore) {
  const id=params.get('order');
  if (!id) return;
  const fragment=new URLSearchParams(location.hash.slice(1));
  const owner=fragment.get('owner') || records()[id];
  if(fragment.has('owner')) remember(id,owner);
  const storage='starlit.checkout.'+id;
  if(fragment.has('checkout')) sessionStorage.setItem(storage,fragment.get('checkout'));
  const token=owner || sessionStorage.getItem(storage);
  history.replaceState(null,'','/?order='+encodeURIComponent(id));
  openTill(id,token,!owner);
  if (!token) {message.textContent='请在制作时的浏览器打开，或使用私密找回链接。';clearInterval(timer);return;}
  try {
    if (owner) {
      const draft=await orderAPI('draft');
      await restore(draft);
      draftSignature=keyFor(draft);
      draftKey=owner;
    }
    await check();
  } catch(e) {message.textContent=e.message;}
}

let selectedPhoto;
export function editAlbum(photos, refresh) {
  const album=el('box-album');
  album.replaceChildren();
  if (!photos.includes(selectedPhoto)) selectedPhoto=photos[0];
  if (!selectedPhoto) return;

  const index=photos.indexOf(selectedPhoto);
  const strip=document.createElement('div');
  strip.className='album-index';
  photos.forEach((photo,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-label','编辑第 '+(i+1)+' 张照片');
    button.setAttribute('aria-pressed',String(photo===selectedPhoto));
    const image=photo.image.cloneNode();
    image.alt='';
    const number=document.createElement('span');
    number.textContent=String(i+1);
    button.append(image,number);
    button.onclick=()=>{
      selectedPhoto=photo;
      editAlbum(photos,refresh);
      album.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    };
    strip.append(button);
  });
  const editor=document.createElement('div');
  editor.className='album-edit';
  const label=document.createElement('label');
  label.htmlFor='photo-caption';
  label.textContent='第 '+(index+1)+' 张照片的配文';
  const caption=document.createElement('input');
  caption.id='photo-caption';
  caption.maxLength=100;
  caption.placeholder='写下这张照片的故事（选填）';
  caption.value=selectedPhoto.caption || '';
  caption.oninput=()=>{selectedPhoto.caption=caption.value;};
  const actions=document.createElement('div');
  for(const [title,step] of [['前移',-1],['后移',1],['移除照片',0]]) {
    const button=document.createElement('button');
    button.type='button';
    button.textContent=title;
    button.disabled=index+step<0 || index+step>=photos.length;
    button.onclick=()=>{
      const [photo]=photos.splice(index,1);
      if (step) photos.splice(index+step,0,photo);
      else selectedPhoto=photos[Math.min(index,photos.length-1)];
      refresh();
      (album.querySelector('[aria-pressed=true]') || el('box-add-photo')).focus({preventScroll:true});
    };
    actions.append(button);
  }
  editor.append(label,caption,actions);
  album.append(strip,editor);
}
