const rest=Object.freeze({tension:0,relax:0,rub:0,legTremor:0,scratch:0,scratchStroke:0,
  tremorLeft:0,tremorRight:0,kneadOffset:0,handShake:0})
const keys=Object.keys(rest)
const immediate=Object.freeze({duration:0})
// A departure starts from the last pose that reached the canvas. The touch
// that became a swipe may have begun and ended between two display callbacks.
function captureDeparture(motion){
  if(!motion)return immediate
  const strength=Math.min(1,Math.max(motion.tension,motion.relax,motion.rub,motion.legTremor,
    motion.scratch,Math.abs(motion.scratchStroke),Math.abs(motion.handShake)))
  const duration=Math.round(160*Math.sqrt(strength))
  return duration ? {duration,motion:{...motion}} : immediate
}
function restoreDeparture(value){
  if(!value || !Number.isInteger(value.duration) || value.duration<0 || value.duration>160)return null
  if(value.duration===0)return immediate
  return value.motion && keys.every(k=>Number.isFinite(value.motion[k])) ? value : null
}
function departingView(departure,elapsed){
  if(elapsed>=departure.duration)return {handMotion:rest}
  const t=elapsed/departure.duration,weight=1-t*t*(3-2*t)
  const handMotion={}
  for(const key of keys)handMotion[key]=departure.motion[key]*weight
  return {phase:'seated',handMotion}
}
module.exports={captureDeparture,restoreDeparture,departingView}
