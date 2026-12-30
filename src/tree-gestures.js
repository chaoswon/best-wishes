// Distances are relative to the current hand, corrected for the video aspect ratio.
export function treeGestures() {
  let pinched = false, nearSince = null, releasedSince = null;
  let waveAnchor = null, waveTurn = null, waveRestUntil = 0, lastSeen = -Infinity;
  function reset() {
    pinched = false;
    nearSince = releasedSince = waveAnchor = waveTurn = null;
    lastSeen = -Infinity;
  }
  function sample(hand, aspect, openCount, now) {
    if (!hand) {
      if (now-lastSeen > 300) reset();
      return '';
    }
    if (now-lastSeen > 300) reset();
    lastSeen = now;
    const distance = (a,b) => Math.hypot((hand[a].x-hand[b].x)*aspect, hand[a].y-hand[b].y);
    const palm = Math.max(distance(5,17), distance(0,9), .02);
    const gap = distance(4,8) / palm;
    // A folded index resting against the palm is common in a fist.
    const pinchPose = openCount >= 2 || distance(0,8) > distance(0,5)*1.12;
    // When the index curls toward the camera, overlapping fingertips are harder
    // to localize. Allow a larger gap only with the other fingers extended.
    const curledIndex = openCount >= 3 && distance(5,8) < .76 * distance(9,12)
      && distance(6,8) < .34 * palm;
    const enterGap = curledIndex ? .61 : .29;
    const exitGap = curledIndex ? .76 : .43;
    if (pinched) {
      if (gap>exitGap || !pinchPose) {
        releasedSince ??= now;
        if (now-releasedSince >= 95) { pinched=false; nearSince=null; }
      } else releasedSince=null;
      if (pinched) return 'hold';
    }
    if (gap < enterGap && pinchPose) {
      nearSince ??= now;
      waveAnchor=waveTurn=null;
      if (now-nearSince < 85) return 'hold';
      pinched=true; releasedSince=null;
      return 'pluck';
    }
    nearSince=null;
    if (openCount<3 || now<waveRestUntil) {
      waveAnchor=waveTurn=null;
      return '';
    }
    const x=hand[9].x, y=hand[9].y;
    if (!waveAnchor || now-waveAnchor.time>1100 || Math.abs(y-waveAnchor.y)>.22) {
      waveAnchor={x,y,time:now}; waveTurn=null;
    }
    const span=Math.min(.23,Math.max(.12,palm/aspect*.85));
    if (!waveTurn && Math.abs(x-waveAnchor.x)>=span) {
      waveTurn={x,direction:Math.sign(x-waveAnchor.x)};
    } else if (waveTurn) {
      const delta=(x-waveTurn.x)*waveTurn.direction;
      if (delta>0) waveTurn.x=x;
      if (delta < -span && now-waveAnchor.time>=170) {
        waveRestUntil=now+3600; waveAnchor=waveTurn=null;
        return 'wish';
      }
    }
    return '';
  }
  return {sample,reset};
}
