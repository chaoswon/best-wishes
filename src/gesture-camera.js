import {earlyWaves} from './motion-wave.js';

const base = '/vendor/gesture-v1/';
const id = name => document.getElementById(name);
const simdProbe = new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,9,1,7,0,65,0,253,15,26,11]);

let authorize;
let stopPreview;
export function endCameraPreview() { stopPreview?.(); }
export function showCameraGuide(context='tree') {
  if (authorize) return authorize(context);
  const gate=id('guide-backdrop');
  id('camera-error').hidden=false;
  id('camera-error').textContent='当前页面无法启动手势识别，请刷新页面重试。';
  id('guide-start').disabled=true;
  id('guide-close').onclick=()=>gate.close();
  if (!gate.open) gate.showModal();
  return Promise.resolve(false);
}

export function cameraController(video, handleFrame, notice, demoMode) {
  const toggle = document.querySelector('.status');
  const status = id('status-text'), guide = id('guide-backdrop'), lesson = id('hand-lesson');
  let engine, script, stream, session = 0, busy = false, tutorial, warmed = false, inFlight;
  let ready=false, waiting, finish, previewSession=false;
  let stopMotion = () => {}, loadDeadline;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function warm() {
    if (warmed || !window.WebAssembly) return;
    warmed = true;
    const variant = WebAssembly.validate(simdProbe) ? 'simd_wasm_bin' : 'wasm_bin';
    for (const name of ['hand_landmark_full.tflite','hands_solution_packed_assets.data','hands_solution_'+variant+'.wasm']) {
      const link = document.createElement('link');
      link.rel='preload'; link.as='fetch'; link.crossOrigin='anonymous'; link.href=base+name;
      document.head.appendChild(link);
    }
  }
  function prepare() {
    if (engine) return engine;
    warm();
    if (!script) {
      script = new Promise((resolve,reject)=>{
        const tag = document.createElement('script');
        tag.src=base+'hands.js';
        tag.onload=resolve;
        tag.onerror=()=>{tag.remove();script=null;reject(new Error('script'));};
        document.head.appendChild(tag);
      });
    }
    engine = script.then(async()=>{
      const hands=new window.Hands({locateFile:file=>base+file});
      hands.setOptions({maxNumHands:1,modelComplexity:1,minDetectionConfidence:.62,minTrackingConfidence:.58});
      hands.onResults(handleFrame);
      try {await hands.initialize();return hands;}
      catch(error){await hands.close().catch(()=>{});throw error;}
    }).catch(error=>{engine=null;throw error;});
    return engine;
  }
  function endLesson() {
    clearInterval(tutorial);
    if (!lesson.hidden) demoMode('tree');
    lesson.hidden=true;
  }
  function teach() {
    const poses=[['张开手掌','星光向外绽放','bloom'],['轻轻握拳','星光聚成圣诞树','tree']];
    let i=0;
    lesson.hidden=false;
    function step(){
      const [pose,effect,mode]=poses[i++%poses.length];
      id('lesson-pose').textContent=pose+' · '+effect;
      lesson.dataset.pose=mode;
      if (!reduced) demoMode(mode);
    }
    step();
    tutorial=setInterval(step,2900);
  }
  function stop(text) {
    ++session;
    ready=false;
    previewSession=false;
    busy=false;
    clearTimeout(loadDeadline);
    stopMotion();
    endLesson();
    window.dispatchEvent(new Event('tree-camera-stop'));
    stream?.getTracks().forEach(track=>track.stop());
    stream=null;
    video.srcObject=null;
    status.textContent='开启手势感应';
    if (guide.open) {
      id('guide-start').disabled=false;
      id('guide-start').textContent='重试摄像头';
      id('camera-error').hidden=!text;
      id('camera-error').textContent=text || '';
    } else if (text) notice(text);
  }
  async function start() {
    if (busy) return;
    id('guide-start').disabled=true;
    id('guide-start').textContent='正在准备…';
    id('camera-error').hidden=true;
    const token=++session;
    busy=true;
    status.textContent='取消开启';
    id('lesson-status').textContent='等待摄像头授权 · 手势预演';
    teach();
    try {
      // Observe both promises immediately; late camera grants must release their tracks.
      const camera=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480}}}).then(async media=>{
        if(session!==token){media.getTracks().forEach(t=>t.stop());return;}
        stream=media;
        for (const track of media.getVideoTracks()) track.onended=()=>{
          if (session===token) stop('摄像头连接已中断，请重新开启。');
        };
        video.muted=true; video.srcObject=media;
        await video.play();
        if(session!==token) return;
        // The wave interaction is available from the first local camera frames.
        id('lesson-status').textContent='摄像头已连接 · 正在准备手势识别';
        stopMotion=earlyWaves(video,()=>window.dispatchEvent(new Event('tree-motion-wish')));
        loadDeadline=setTimeout(()=>{
          if(session===token) stop('识别资源加载超时，请检查网络后重试。');
        },100000);
      });
      const [hands]=await Promise.all([prepare(),camera]);
      let first=true;
      while (session===token) {
        if (inFlight) await inFlight;
        if (session!==token) break;
        const frame=hands.send({image:video});
        inFlight=frame.catch(()=>{});
        try { await frame; } finally { inFlight=null; }
        if (session!==token) break;
        if (first) {
          first=false;
          clearTimeout(loadDeadline);
          stopMotion();
          endLesson();
          busy=false;
          status.textContent='关闭手势感应';
          ready=true;
          if (guide.open) guide.close();
          finish?.(true);
          finish=null; waiting=null;
          notice('手势已就绪，把手掌放到镜头前');
        }
        await new Promise(requestAnimationFrame);
      }
    } catch(error) {
      if(session!==token) return;
      const reason={NotAllowedError:'摄像头未获授权',NotFoundError:'未找到摄像头'}[error?.name] || '手势启动失败';
      stop(error?.name==='NotAllowedError' ? '请在浏览器的网站权限中允许摄像头，然后重试。' : reason+'，请检查摄像头后重试。');
    }
  }
  // Use the time spent unwrapping a gift to populate the browser's HTTP cache.
  document.addEventListener('toggle',event=>{
    if (event.target.id==='story' && event.target.open && !navigator.connection?.saveData
        && !/2g/.test(navigator.connection?.effectiveType || '')) warm();
  },true);
  authorize = context => {
    if (ready && stream?.getVideoTracks().some(track=>track.readyState==='live')) return Promise.resolve(true);
    if (waiting) return waiting;
    warm();
    previewSession=context==='preview';
    id('camera-title').textContent=context!=='tree'?'用手势打开礼盒':'用手势点亮圣诞树';
    guide.querySelector('.gate-pose').textContent=context!=='tree'?'面向镜头，张开手掌片刻，缎带便会解开。':'张掌绽放，握拳聚拢。张开手掌向一侧挥动再挥回来，流星雨会带出你的祝福。';
    id('camera-error').hidden=true;
    id('guide-start').disabled=false;
    id('guide-start').textContent='开启摄像头';
    waiting=new Promise(resolve=>{finish=resolve;});
    guide.showModal();
    return waiting;
  };
  stopPreview=()=>{if(previewSession) stop();};
  id('guide-start').onclick=start;
  function cancel() {
    if (!waiting) return;
    finish(false);
    waiting=null;finish=null;
    stop();
    guide.close();
  }
  id('guide-close').onclick=cancel;
  guide.oncancel=e=>{e.preventDefault();cancel();};
  toggle.onfocus=warm;
  toggle.onclick=()=>{if (ready) stop('摄像头已关闭'); else authorize('tree');};
  window.addEventListener('pagehide',()=>{if(waiting)cancel();else stop();});
}
