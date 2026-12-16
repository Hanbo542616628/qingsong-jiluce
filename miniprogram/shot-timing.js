// Move a few authored pose cues in wall time. Interpolate the original shot
// clock monotonically, so camera, body, cloth and audio still share every pose.
// Offsets at the first and last cues are zero. Outside that window the two
// clocks coincide. The harmonic mean joins adjacent speeds without a stop.
function retimeShot(base, offsets) {
  const knots=offsets.map(([pose,delay])=>{
    const source=base.timeAtPose(pose)
    return {source,time:source+delay,speed:1}
  })
  const spans=[]
  for(let i=1;i<knots.length;i++) {
    const a=knots[i-1],b=knots[i]
    const duration=b.time-a.time,travel=b.source-a.source
    spans.push({a,b,duration,travel,rate:travel/duration})
  }
  for(let i=1;i<spans.length;i++){
    const before=spans[i-1].rate,after=spans[i].rate
    knots[i].speed=2*before*after/(before+after)
  }
  for(const s of spans) {
    s.linear=s.a.speed*s.duration
    const end=s.b.speed*s.duration
    s.quadratic=3*s.travel-end-2*s.linear
    s.cubic=end+s.linear-2*s.travel
  }
  const sample=(s,t)=>t*(s.linear+t*(s.quadratic+t*s.cubic))
  function poseAtTime(ms) {
    if(ms<=knots[0].time || ms>=knots[knots.length-1].time)return base.poseAtTime(ms)
    const s=spans.find(span=>ms<=span.b.time)
    return base.poseAtTime(s.a.source+sample(s,(ms-s.a.time)/s.duration))
  }
  function timeAtPose(pose) {
    const ms=base.timeAtPose(pose)
    if(ms<=knots[0].source || ms>=knots[knots.length-1].source)return ms
    const s=spans.find(span=>ms<=span.b.source)
    if(ms===s.b.source)return s.b.time
    // The sound scheduler asks for event times only when crossing a cue.
    const distance=ms-s.a.source
    let lo=0,hi=1
    for(let i=0;i<32;i++) {
      const mid=(lo+hi)/2
      if(sample(s,mid)<distance)lo=mid
      else hi=mid
    }
    return s.a.time+s.duration*(lo+hi)/2
  }
  return {...base,poseAtTime,timeAtPose}
}

module.exports={retimeShot}
