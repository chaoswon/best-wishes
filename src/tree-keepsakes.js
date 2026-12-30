import {meteorShower} from './meteor-shower.js';
import {treeGestures} from './tree-gestures.js';
import './tree-keepsakes.css';

export function setupKeepsakes(getGift) {
  const el=id=>document.getElementById(id);
  const recognizer=treeGestures();
  const dialog=el('keepsake'), paper=el('keepsake-paper'), image=el('keepsake-photo');
  const sky=el('wish-sky'), motion=matchMedia('(prefers-reduced-motion: reduce)');
  let availableOnTree=false;
  const shower=meteorShower(sky);
  let cursor=0, lastAlbum='';
  function available() {
    return availableOnTree && !document.querySelector('#modal-backdrop.show,dialog[open]:not(#keepsake)');
  }
  const stopSky=shower.stop;
  function pluck(step=1) {
    if (!available()) return;
    const gift=getGift();
    const n=gift.photos.length;
    let source;
    if (n) {
      const selected=(cursor+(step===-1 ? -2 : 0)+2*n)%n;
      if (!dialog.open) window.dispatchEvent(new CustomEvent('memory-origin',{detail:{
        index:selected, receive(point) {source=point;}
      }}));
      const photo=gift.photos[selected];
      image.src=photo.src;
      image.alt='回忆照片 '+(selected+1);
      el('keepsake-line').textContent=photo.caption || gift.wish;
      el('keepsake-index').textContent=(selected+1)+' / '+n;
      cursor=(selected+1)%n;
    } else {
      image.removeAttribute('src');
      el('keepsake-line').textContent=gift.wish;
      el('keepsake-index').textContent='';
    }
    stopSky();
    image.hidden=!n;
    el('keepsake-star').hidden=Boolean(n);
    el('keepsake-title').textContent=n?'摘下一段回忆':'摘下一颗星愿';
    el('keepsake-sign').textContent=gift.sender?'—— '+gift.sender:'';
    if (!dialog.open) dialog.showModal();
    if (!motion.matches) {
      paper.getAnimations().forEach(animation=>animation.cancel());
      const bounds=paper.getBoundingClientRect();
      const dx=source ? source.x-bounds.left-bounds.width/2 : 0;
      const dy=source ? source.y-bounds.top-bounds.height/2 : 40;
      paper.animate([{opacity:.12,transform:`translate(${dx}px,${dy}px) rotate(-6deg) scale(.28)`},
        {opacity:1,transform:'translate(0,0) rotate(0) scale(1)'}],
        {duration:420,easing:'cubic-bezier(.16,.8,.2,1)'});
    }
  }
  function wish() {
    if (!available()) return;
    if (dialog.open) dialog.close();
    const gift=getGift();
    el('sky-wish').textContent=gift.wish;
    el('sky-to').textContent=gift.to?'给 '+gift.to:'';
    el('sky-sign').textContent=gift.sender?'—— '+gift.sender:'';
    shower.play();
  }
  el('keepsake-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{image.removeAttribute('src');});
  document.addEventListener('toggle',event=>{if(event.target.matches?.('dialog[open]')) stopSky();},true);
  window.addEventListener('tree-hand',event=>{
    const {hand,aspect,openCount}=event.detail;
    if (!available() || !sky.hidden) {recognizer.reset();return;}
    const action=recognizer.sample(hand,aspect,openCount,performance.now());
    if (action==='pluck') pluck();
    if (action==='wish') wish();
    if (dialog.open && action==='' && hand && openCount<=1) dialog.close();
    if (action==='pluck' || action==='hold') event.preventDefault();
  });
  window.addEventListener('tree-motion-wish',wish);
  window.addEventListener('pagehide',stopSky);
  window.addEventListener('tree-camera-stop',recognizer.reset);
  return function enable() {
    const gift=getGift();
    const first=gift.photos[0]?.src || '';
    if (first!==lastAlbum) {cursor=0;lastAlbum=first;}
    availableOnTree=true;
  };
}
