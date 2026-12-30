import './music.js';
import {setupKeepsakes} from './tree-keepsakes.js';
import {showCameraGuide} from './gesture-camera.js';
import {playBox} from './unboxing.js';
import {purchase, editAlbum, returnToOrder, setupRecovery} from './box.js';
const el = id => document.getElementById(id);
const pick = el('box-add-photo');
const input = el('photo-input');
const status = el('upload-feedback');
const wish = el('wish-input');
const send = el('send-button');
const modal = el('modal-backdrop');
const linkField = el('gift-link');
const photos = [];
const limit = 12;
const giftId = new URL(location.href).searchParams.get('gift');
const recipient = giftId !== null;
let previewOnly = import.meta.env.VITE_ENABLE_PAYMENTS !== 'true';
let savedURL = '';
let busy = false;
let receivedGift;
const enableKeepsakes = setupKeepsakes(() => ({
  photos,
  wish: wish.value.trim() || '愿你被温柔拥抱',
  sender: receivedGift?.sender || el('box-from').value.trim(),
  to: receivedGift?.to || el('box-to').value.trim(),
}));
if (!recipient) enableKeepsakes();

function lock(locked) {
  busy = locked;
  send.disabled = locked;
  pick.disabled = locked || photos.length >= limit;
  wish.disabled = locked;
  el('box-editor').disabled=locked;
  el('box-preview').disabled = locked;
  el('recover-order').disabled = locked;
  el('maker-next').disabled=el('maker-back').disabled=locked;
}

function renderSendAction() {
  send.firstChild.textContent = previewOnly ? '本地预览礼盒 ' : '前往付款 ';
}

function showPhotos() {
  enableKeepsakes();
  if (recipient) {
    el('photo-list').replaceChildren(...photos.map(({image},i) => {
      image.alt = '照片 ' + (i+1);
      return image;
    }));
    el('photo-status').textContent = photos.length ? '共 '+photos.length+' 张回忆' : '';
  } else {
    editAlbum(photos,showPhotos);
    el('album-count').textContent = photos.length+' / '+limit;
    document.querySelector('.album-pane').classList.toggle('filled',photos.length>0);
    if (step===1) el('maker-next').textContent=photos.length?'下一步：检查礼盒':'跳过照片，检查礼盒';
    pick.querySelector('span').textContent = photos.length===limit ? '照片已满' : photos.length ? '继续添加照片' : '添加照片';
  }
  window.dispatchEvent(new CustomEvent('gift-photos', {detail: photos.map(p => p.image)}));
  pick.disabled = busy || photos.length >= limit;

}

async function decode(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

async function preparePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const source = await decode(url);
    const ratio = Math.min(1, 720 / Math.max(source.width, source.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.width * ratio));
    canvas.height = Math.max(1, Math.round(source.height * ratio));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    for (const quality of [.82, .65, .45, .3]) {
      const src = canvas.toDataURL('image/jpeg', quality);
      if (src.length <= 320 * 1024) return {src, image: await decode(src)};
    }
    throw new Error('图片过大');
  } finally { URL.revokeObjectURL(url); }
}

pick.onclick = () => input.click();
input.onchange = async () => {
  const files = Array.from(input.files);
  input.value = '';
  if (!files.length || busy || recipient) return;
  lock(true);
  const capacity = limit - photos.length;
  let failed = 0;
  try {
    for (const file of files.slice(0, capacity)) {
      status.textContent = '正在添加 ' + file.name;
      try { photos.push(await preparePhoto(file)); }
      catch { failed++; }
    }
    showPhotos();
    status.textContent = '';
    if (failed) status.textContent += failed + ' 张无法读取，请选择 JPG 或 PNG';
    if (files.length > capacity) status.textContent += ' 最多可放 12 张，超出的照片已略过。';
  } finally { lock(false); }
};

function openShare() {
  linkField.value = savedURL;
  el('modal-copy').textContent = wish.value + ' · ' + photos.length + ' 张照片';
  modal.classList.add('show');
}

const makeBox = () => ({
  wish:wish.value.trim() || '愿你被温柔拥抱', photos:photos.map(p=>p.src),
  captions:photos.map(p=>p.caption || ''), to:el('box-to').value.trim(), sender:el('box-from').value.trim()
});
function validBox() {
  const box=makeBox();
  const error = el('editor-error');
  error.hidden = Boolean(box.to && box.sender);
  const to=el('box-to'), from=el('box-from');
  to.setAttribute('aria-invalid',String(!box.to));
  from.setAttribute('aria-invalid',String(!box.sender));
  if (!error.hidden) {
    error.textContent = box.to ? '请写下送礼人的署名。' : '请填写收礼人的称呼。';
    el(box.to ? 'box-from' : 'box-to').focus();
    return null;
  }
  return box;
}
function countWish() {
  el('wish-count').textContent = wish.value.length+' / '+wish.maxLength;
}
wish.addEventListener('input',countWish);
countWish();
for (const field of [el('box-to'),el('box-from')]) {
  field.addEventListener('input',()=>{
    field.removeAttribute('aria-invalid');
    el('editor-error').hidden=true;
  });
}
const maker=el('maker');
const panes=[maker.querySelector('.letter-paper'), maker.querySelector('.album-pane'), el('box-summary')];
const stepTitles=['写一张圣诞贺卡','编排你的照片','检查这份礼盒'];
let step=0;
function renderStep(number) {
  step=number;
  maker.dataset.step=String(number);
  panes.forEach((pane,i)=>{pane.hidden=i!==number;});
  maker.querySelectorAll('.maker-steps li').forEach((label,i)=>{
    if (i===number) label.setAttribute('aria-current','step');
    else label.removeAttribute('aria-current');
    label.classList.toggle('complete',i<number);
  });
  el('composer-title').textContent=stepTitles[number];
  el('maker-back').hidden=number===0;
  el('maker-next').hidden=number===2;
  el('maker-next').textContent=number===0?'下一步：添加照片':photos.length?'下一步：检查礼盒':'跳过照片，检查礼盒';
  send.hidden=number!==2;
  if(number===2) {
    const gift=makeBox();
    el('summary-to').textContent='送给 '+gift.to;
    el('summary-wish').textContent=gift.wish;
    el('summary-from').textContent='—— '+gift.sender;
    el('summary-photos').replaceChildren(...photos.map((p,i)=>{
      const thumb=p.image.cloneNode();thumb.alt='第 '+(i+1)+' 张回忆';return thumb;
    }));
    el('summary-count').textContent=photos.length?'共 '+photos.length+' 张照片，按以上顺序拆阅。':'这份礼盒将以祝福信送出。';
  }
  el('editor-error').hidden=true;
  maker.scrollTop=0;
  if(maker.open) el('composer-title').focus({preventScroll:true});
}
el('composer-title').tabIndex=-1;
el('maker-next').onclick=()=>{
  if (step===0 && !validBox()) return;
  renderStep(Math.min(2,step+1));
};
el('maker-back').onclick=()=>renderStep(Math.max(0,step-1));
el('maker-close').onclick=()=>maker.close();
el('box-preview').onclick=()=>{const box=validBox();if(box)playBox(box,true,initCheckout);};
send.onclick = async () => {
  if (busy) return;
  if (recipient) {
    if (savedURL) openShare();
    return;
  }
  const box = validBox();
  if (!box) return;
  if (previewOnly) {
    playBox(box, true, initCheckout);
    return;
  }
  lock(true);
  const idleLabel = send.textContent;
  send.textContent = '正在准备订单…';
  try {
    await purchase(box);
  } catch (error) {
    el('editor-error').hidden = false;
    el('editor-error').textContent = error.message;
  } finally {
    send.textContent = idleLabel;
    lock(false);
  }
};

async function copyLink() {
  try {
    await navigator.clipboard.writeText(savedURL);
    el('copy-link').textContent = '链接已复制';
  } catch { linkField.select(); el('modal-copy').textContent = '请复制下方专属礼物链接'; }
}
el('copy-link').onclick = copyLink;
el('modal-share').onclick = async () => {
  if (!navigator.share) return copyLink();
  try { await navigator.share({title:'送你一棵圣诞树', text:wish.value, url:savedURL}); }
  catch (error) { if (error.name !== 'AbortError') el('modal-copy').textContent = '请复制链接分享这份礼物'; }
};
el('modal-close').onclick = () => modal.classList.remove('show');
modal.onclick = event => { if (event.target === modal) modal.classList.remove('show'); };

async function receive() {
  document.body.classList.add('recipient');
  const heading = document.querySelector('h1');
  heading.textContent = '正在拆开礼物…';
  const subtitle = document.querySelector('.hero-copy');
  subtitle.textContent = '';
  el('received-album').hidden = false;
  send.disabled = true;
  status.textContent = '';
  try {
    if (!/^[A-Za-z0-9_-]{24}$/.test(giftId)) throw new Error();
    const access = showCameraGuide('box');
    const response = await fetch('/api/gifts/' + giftId);
    if (!response.ok) throw new Error();
    const gift = await response.json();
    const album = await Promise.all(gift.photos.map(async (src,i) => ({src, image:await decode(src), caption:gift.captions?.[i] || ''})));
    photos.push(...album);
    wish.value = gift.wish;
    savedURL = new URL('/?gift=' + giftId, location.origin).href;
    function lightTree() {
      receivedGift=gift;
      heading.textContent = gift.wish;
      document.title = gift.wish + ' · 星光圣诞礼物';
      subtitle.textContent = '面向镜头张开手掌，左右挥动一次，让这句祝福随流星出现。';
      showPhotos();
    }
    if (gift.kind === 'box-v1') {
      const replay = el('box-replay');
      heading.textContent = '给' + gift.to + '的圣诞礼盒';
      subtitle.textContent = gift.sender + ' 送来了一份礼物。';
      replay.hidden = false;
      replay.textContent = '拆开礼盒';
      replay.onclick = () => playBox(gift, false, () => {
        lightTree();
        replay.textContent = '再次拆开礼盒';
      });
      if (await access) replay.onclick();
    } else {
      const replay=el('box-replay');
      replay.textContent='打开礼物';
      replay.hidden=false;
      replay.onclick=async()=>{if(await showCameraGuide('tree')){lightTree();replay.hidden=true;}};
      if(await access){lightTree();replay.hidden=true;}
    }
    el('reshare').onclick = openShare;
    el('reshare').disabled = false;
  } catch {
    if (el('guide-backdrop').open) el('guide-close').click();
    heading.textContent = '礼物暂时无法打开';
    subtitle.textContent = '请刷新重试，或向送礼人确认完整链接。';
    send.hidden = true;
  }
}
if (recipient) {
  receive();
} else if (location.hostname === 'thanks.loc.cc') {
  location.replace('https://best-wishes.chaoswon.club/');
} else {
  el('box-offer').hidden = false;
  el('box-editor').hidden = false;
  renderSendAction();
  el('try-box').onclick = () => {
    renderStep(step);
    maker.showModal();
    el('composer-title').focus({preventScroll:true});
  };
  lock(false);
  initCheckout();
}
async function initCheckout() {
  try {
    const res = await fetch('/api/gifts/pay/options');
    const options = res.ok ? await res.json() : {};
    if (options.methods?.length || options.qr?.length) {
      previewOnly = false;
      renderSendAction();
      el('offer-copy').textContent = '排列照片、配上文字，再写下称呼与署名。支付确认后即可领取礼盒，生成专属分享链接。';
      lock(busy);
    }
  } catch { /* Preview is available while checkout is offline. */ }
  setupRecovery();
  returnToOrder(async gift=>{
    const album=await Promise.all(gift.photos.map(async(src,i)=>({src,image:await decode(src),caption:gift.captions[i]})));
    photos.splice(0,photos.length,...album);
    el('box-to').value=gift.to;
    el('box-from').value=gift.sender;
    wish.value=gift.wish;
    countWish();
    showPhotos();
    renderStep(2);
  });

}
