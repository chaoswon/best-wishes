// Estimate horizontal motion at low resolution while landmark recognition is starting.
export function earlyWaves(video, onWave) {
  const width=64, height=48;
  const canvas=document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if (!context) return () => {};
  let previous, travel=0, direction=0, lastMove=0, cooldown=0;
  function sample() {
    if (document.hidden || video.readyState<2) return;
    context.drawImage(video,0,0,width,height);
    const rgba=context.getImageData(0,0,width,height).data;
    const current=new Uint8Array(width*height);
    for(let i=0;i<current.length;i++) current[i]=(rgba[i*4]+2*rgba[i*4+1]+rgba[i*4+2])/4;
    const old=previous;
    previous=current;
    const now=performance.now();
    if(!old || now<cooldown) return;
    if(now-lastMove>650){direction=0;travel=0;}
    // Only score changing, textured pixels. Reject lighting changes and camera-wide sweeps.
    const errors=new Float32Array(9);
    let count=0;
    for(let y=3;y<height-3;y+=2) for(let x=5;x<width-5;x+=2) {
      const i=y*width+x;
      if(Math.abs(current[i]-old[i])<14 || Math.abs(current[i-1]-current[i+1])<10) continue;
      for(let shift=-4;shift<=4;shift++)errors[shift+4]+=Math.abs(current[i]-old[i-shift]);
      count++;
    }
    if(count<14 || count>235) return;
    const best=errors.indexOf(Math.min(...errors));
    if(best===4 || errors[best]>errors[4]*.67) return;
    lastMove=now;
    const dx=best-4;
    if(!direction && Math.abs(travel+dx)>=5) direction=Math.sign(travel+dx);
    if(direction && Math.sign(dx)!==direction) {
      if(Math.sign(travel)===direction)travel=0;
      travel+=dx;
      if(Math.abs(travel)>=5) {
        cooldown=now+3600;travel=direction=0;onWave();
      }
    } else travel+=dx;
  }
  const timer=setInterval(sample,75);
  return ()=>clearInterval(timer);
}
