// Trajectories pass through a point inside the viewport, so even on narrow phones
// a complete wave contains visible heads and tails at several different depths.
const seconds = 8.2;
const palette = [[255,192,103], [169,213,255], [255,224,164]];
const between = (min,max) => min + Math.random()*(max-min);

function meteor(birth, depth, x, y) {
  return {
    birth, depth, x, y,
    angle:between(.46,.64),
    speed:between(.37,.55) + depth*.14,
    length:between(.12,.22) + depth*.13,
    lifetime:between(1.2,1.75),
    color:palette[Math.floor(Math.random()*palette.length)],
    grit:Array.from({length:6+Math.floor(depth*12)},()=>({
      along:between(.09,1.1), across:between(-1,1), size:between(.45,1.3)
    }))
  };
}

function makeSky(width) {
  const falling=[];
  const interval=width<600 ? .16 : .11;
  for(let i=0; i*interval<6.7; i++) {
    // The lead meteor begins in view; later showers are staggered across the sky.
    const lead=i===0 || i===17 || i===32;
    const star=meteor(i===0 ? -.3 : i*interval,lead?1.7:between(.12,1),
      lead?.54:between(.06,.96),lead?.36:between(.08,.82));
    if (lead) {star.lifetime=2.1; star.length=.46; star.color=palette[0];}
    falling.push(star);
  }
  return {falling, stars:Array.from({length:width<600?90:180},()=>({
    x:Math.random(),y:Math.random(),r:between(.45,1.4),phase:between(0,6.28)
  }))};
}

function streak(ctx,m,t,w,h,unit) {
  const age=t-m.birth;
  if(age<0 || age>=m.lifetime)return;
  const phase=age/m.lifetime;
  const distance=(phase-.5)*unit*m.speed*m.lifetime;
  const x=m.x*w-Math.cos(m.angle)*distance;
  const y=m.y*h+Math.sin(m.angle)*distance;
  const length=m.length*unit*Math.min(1,.35+phase*3);
  const radius=1.1+1.8*m.depth;
  const color=m.color.join(',');
  const opacity=Math.min(1,age/.18,(m.lifetime-age)/.32);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(-m.angle);
  ctx.globalAlpha=opacity;
  // A tapered luminous wake, its hot spine, and the fragments peeling away.
  const glow=ctx.createLinearGradient(0,0,length,0);
  glow.addColorStop(0,'rgba('+color+',.85)');
  glow.addColorStop(.18,'rgba('+color+',.37)');
  glow.addColorStop(.6,'rgba('+color+',.1)');
  glow.addColorStop(1,'rgba('+color+',0)');
  ctx.fillStyle=glow;
  ctx.beginPath();ctx.moveTo(-radius,0);ctx.quadraticCurveTo(length*.15,-radius*2.6,length,radius*.8);
  ctx.quadraticCurveTo(length*.12,radius*2.5,-radius,0);ctx.fill();
  const spine=ctx.createLinearGradient(0,0,length,0);
  spine.addColorStop(0,'#fffbea');spine.addColorStop(.14,'rgb('+color+')');spine.addColorStop(1,'rgba('+color+',0)');
  ctx.fillStyle=spine;
  ctx.beginPath();ctx.moveTo(-radius,0);ctx.lineTo(radius,-radius*.52);
  ctx.lineTo(length*.97,radius*.7);ctx.lineTo(radius,radius*.54);ctx.fill();
  for (const dust of m.grit) {
    const spread=dust.along*(5+11*m.depth);
    ctx.globalAlpha=opacity*(1-dust.along*.74)*(.72+.24*Math.sin(t*7+dust.along*19));
    ctx.fillStyle='rgb('+color+')';
    ctx.fillRect(dust.along*length,dust.across*spread+dust.along*dust.along*7,dust.size*(1+m.depth),dust.size);
  }
  ctx.globalAlpha=opacity;
  const halo=ctx.createRadialGradient(0,0,0,0,0,radius*6);
  halo.addColorStop(0,'#fff9db');halo.addColorStop(.12,'rgba('+color+',.96)');
  halo.addColorStop(.4,'rgba('+color+',.32)');halo.addColorStop(1,'rgba('+color+',0)');
  ctx.fillStyle=halo;
  ctx.fillRect(-radius*6,-radius*6,radius*12,radius*12);
  ctx.fillStyle='#fff7dd';ctx.beginPath();ctx.arc(0,0,radius*.73,0,Math.PI*2);ctx.fill();
  ctx.restore();
}

export function meteorShower(layer) {
  const canvas=layer.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let frame, endTimer;
  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(endTimer);
    layer.hidden=true;
    window.removeEventListener('resize',resize);
  }
  let w,h,scale,sky,start;
  function resize() {
    w=layer.clientWidth; h=layer.clientHeight;
    scale=Math.min(devicePixelRatio||1,1.5);
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    if(reduced.matches && ctx) draw(2.2);
  }
  function draw(t) {
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle='#eee4ce';
    for(const s of sky.stars) {
      ctx.globalAlpha=.4+.35*Math.sin(t*1.1+s.phase);
      ctx.beginPath();ctx.arc(s.x*w,s.y*h,s.r,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
    const unit=Math.min(Math.max(w,h*.84),1250);
    for(const m of sky.falling) streak(ctx,m,t,w,h,unit);
  }
  function animate(now) {
    const t=(now-start)/1000;
    draw(t);
    if(t<seconds) frame=requestAnimationFrame(animate);
  }
  function play() {
    if(!layer.hidden)return;
    layer.classList.toggle('sky-fallback',!ctx);
    layer.hidden=false;
    sky=makeSky(layer.clientWidth);
    resize();
    window.addEventListener('resize',resize);
    start=performance.now();
    if(ctx && !reduced.matches) animate(start);
    endTimer=setTimeout(stop,seconds*1000);
  }
  return {play,stop};
}
