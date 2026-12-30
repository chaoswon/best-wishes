import {showCameraGuide, endCameraPreview} from './gesture-camera.js';
import {treeGestures} from './tree-gestures.js';
const dialog = document.getElementById('story');
const find = selector => dialog.querySelector(selector);

// Stars are painted over the entire stage. The burst originates at the lid.
function starlight(reduced) {
  const canvas = find('.stardust');
  const ctx = canvas.getContext('2d');
  if (!ctx) return { burst() {}, stop() {} };
  const stars = Array.from({length:100}, () => ({
    x:Math.random(), y:Math.random(), size:.45 + Math.random()*1.25, phase:Math.random()*6.28
  }));
  const sparks = [];
  let frame, start, origin;
  function paint(t) {
    const w=canvas.clientWidth, h=canvas.clientHeight, scale=Math.min(devicePixelRatio,1.5);
    if (canvas.width!==Math.round(w*scale) || canvas.height!==Math.round(h*scale)) {
      canvas.width=Math.round(w*scale); canvas.height=Math.round(h*scale);
    }
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle='#ffe8b9';
    for (const star of stars) {
      ctx.globalAlpha=.55+.38*Math.sin(t*.0008+star.phase);
      ctx.beginPath();
      ctx.arc(star.x*w,star.y*h,star.size,0,Math.PI*2);
      ctx.fill();
    }
    const progress=(t-start)/1650;
    if (progress>=0 && progress<1) {
      const distance=1-Math.pow(1-progress,3);
      for (const spark of sparks) {
        const x=origin.x+spark.dx*distance, y=origin.y+spark.dy*distance+progress*progress*42;
        ctx.globalAlpha=(1-progress)*spark.opacity;
        ctx.strokeStyle=spark.color;
        ctx.lineWidth=spark.width;
        ctx.beginPath();
        ctx.moveTo(x-spark.dx*.04*(1-progress),y-spark.dy*.04*(1-progress));
        ctx.lineTo(x,y); ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
    if (!reduced) frame=requestAnimationFrame(paint);
  }
  paint(performance.now());
  return {
    burst() {
      if (reduced) return;
      start=performance.now();
      const stage=find('.reveal-stage').getBoundingClientRect(), field=canvas.getBoundingClientRect();
      origin={x:stage.left-field.left+stage.width*.5,y:stage.top-field.top+stage.height*.44};
      for(let i=0;i<160;i++) {
        const angle=Math.random()*Math.PI*2, radius=stage.width*(.2+Math.random()*.97);
        sparks.push({dx:Math.cos(angle)*radius,dy:Math.sin(angle)*radius*.88-45,
          width:.8+Math.random()*1.8,opacity:.55+Math.random()*.45,color:i%3?'#ffdf91':'#c2ffee'});
      }
    },
    stop(){cancelAnimationFrame(frame);}
  };
}

export async function playBox(gift, preview=false, onCollect) {
  if (dialog.open) return;
  if (!preview && !await showCameraGuide('box')) return;
  const box=find('#wrapped'), progress=find('#palm-progress');
  const print=find('.memory-print'), image=find('#story-image'), letter=find('.wish-letter');
  const title=find('#story-title'), from=find('#story-from'), status=find('#story-copy');
  const previewNext=find('#story-preview-next');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index=-1, timer;
  function phase(value) {
    dialog.dataset.phase=value;
    box.hidden=!['sealed','opening'].includes(value);
    print.hidden=value!=='memory';
    letter.hidden=value!=='letter';
  }
  phase('sealed');
  progress.hidden=preview;
  progress.style.setProperty('--hold','0');
  image.removeAttribute('src');
  find('#story-caption').textContent='';
  title.textContent='给'+gift.to+'的圣诞礼盒';
  from.textContent='来自 '+gift.sender;
  status.textContent=preview?'点击“开始预览”查看礼盒流程':'面向镜头张开手掌，保持片刻';
  previewNext.hidden=!preview;
  previewNext.disabled=false;
  previewNext.textContent='开始预览';
  dialog.showModal();
  find('#story-close').focus({preventScroll:true});
  const sky=starlight(reduced);
  function reveal(i) {
    index=i;
    const final=i===gift.photos.length;
    phase(final?'letter':'memory');
    from.textContent=final?'最后一封信':'给 '+gift.to;
    title.textContent=final?'圣诞快乐':'星光里的回忆';
    if (final) {
      progress.hidden=preview;
      find('#letter-to').textContent=gift.to+'：';
      find('#letter-wish').textContent=gift.wish;
      find('#letter-from').textContent='—— '+gift.sender;
      status.textContent=preview?'点击“完成预览”返回制作':'握拳片刻，收下星愿';
      previewNext.textContent='完成预览';
    } else {
      image.src=gift.photos[i];
      image.alt='第 '+(i+1)+' 张回忆';
      find('#story-caption').textContent=gift.captions?.[i] || '';
      print.classList.remove('revealing');
      void print.offsetWidth;
      print.classList.add('revealing');
      status.textContent=(i+1)+' / '+gift.photos.length+' · '+(preview?(i+1===gift.photos.length?'点击下一步打开祝福信':'点击下一张回忆'):(i+1===gift.photos.length?'轻捏打开祝福信':'轻捏翻到下一张'));
      previewNext.textContent='下一张';
    }
  }
  function unseal() {
    if (dialog.dataset.phase!=='sealed') return;
    phase('opening');
    status.textContent=preview?'正在打开礼盒…':'';
    progress.hidden=true;
    previewNext.disabled=preview;
    sky.burst();
    timer=setTimeout(()=>{
      reveal(0);
      previewNext.disabled=false;
    },reduced?0:1220);
  }
  function advancePreview() {
    if (!preview || previewNext.disabled) return;
    const state=dialog.dataset.phase;
    if (state==='sealed') unseal();
    else if (state==='memory') reveal(index+1);
    else if (state==='letter') {dialog.close();onCollect?.();}
  }
  const recognizer=treeGestures();
  let heldSince=null, lastFrame=0;
  function handFrame(event) {
    const {hand,openCount,aspect}=event.detail;
    const now=performance.now();
    if (!hand || now-lastFrame>450) heldSince=null;
    lastFrame=now;
    const gesture=recognizer.sample(hand,aspect,openCount,now);
    const state=dialog.dataset.phase;
    const pose=hand && ((state==='sealed' && openCount>=3 && gesture!=='hold' && gesture!=='pluck') ||
                        (state==='letter' && openCount<=1));
    heldSince=pose?(heldSince ?? now):null;
    const fraction=heldSince===null?0:Math.min(1,(now-heldSince)/550);
    progress.style.setProperty('--hold',String(fraction));
    if (state==='sealed' && fraction===1) {heldSince=null;unseal();}
    else if (state==='memory' && gesture==='pluck') {reveal(index+1);heldSince=null;}
    else if (state==='letter' && fraction===1) {dialog.close();onCollect?.();}
  }
  function interrupted(){if(dialog.open) dialog.close();}
  window.addEventListener('tree-camera-stop',interrupted);
  window.addEventListener('tree-hand',handFrame);
  find('#story-close').onclick=()=>dialog.close();
  previewNext.onclick=advancePreview;
  dialog.addEventListener('close',()=>{
    window.removeEventListener('tree-hand',handFrame);
    window.removeEventListener('tree-camera-stop',interrupted);
    clearTimeout(timer);
    sky.stop();
    if(preview) endCameraPreview();
    previewNext.hidden=true;
    previewNext.disabled=false;
    image.removeAttribute('src');
  },{once:true});
}
