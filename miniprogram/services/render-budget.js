const {seatedMotion}=require('../scene/anatomy')
const MiB=1024*1024
const profiles=[
  {tier:'low',maxScale:1.3,pixelCap:750000,cacheBytes:20*MiB,decodeConcurrency:1,lookAhead:6},
  {tier:'balanced',maxScale:1.7,pixelCap:1250000,cacheBytes:36*MiB,decodeConcurrency:2,lookAhead:9},
  {tier:'high',maxScale:2,pixelCap:1900000,cacheBytes:56*MiB,decodeConcurrency:3,lookAhead:12}
].map(Object.freeze)

// Only Android exposes a meaningful benchmarkLevel. In particular, iOS can
// return a sentinel. Start unknown hardware in the middle and measure it.
function initialLevel(device) {
  if(String(device.platform).toLowerCase()!=='android')return 1
  const level=device.benchmarkLevel
  if(!Number.isFinite(level))return 1
  if(level===-2 || level===0 || (level>=1 && level<=10))return 0
  return level>=24 ? 2 : 1
}

function action(frame) {
  if(frame.phase==='enter' || frame.phase==='rewind')return frame.phase
  if(frame.phase==='exit' && frame.progress<.635)return 'exit'
  return frame.phase==='seated' && frame.pressed ? 'press' : ''
}

function canResize(frame,interacting) {
  if(interacting || frame.roomDrag || frame.heldPose)return false
  if(frame.phase==='seated'){
    if(frame.pressed || frame.impact || frame.release || frame.idleInterrupted)return false
    const pose=seatedMotion(frame)
    return !pose.scratch && !pose.legTremor && !pose.rub && !pose.tension && !pose.relax
  }
  return frame.phase==='idle' || (frame.phase==='summary' && frame.progress>=1)
}

function createRenderBudget(device={}) {
  const memory=Number(device.memorySize)
  const ceiling=memory>=128 && memory<=2048 ? 0 : memory>2048 && memory<=3072 ? 1 : 2
  let level=Math.min(initialLevel(device),ceiling),requested=level
  // Small and balanced canvases use the same native PNG pipeline. Their
  // timings cannot qualify the independent high-resolution decoding path.
  // Once a tier has failed on this page, later visits keep the safer bound.
  let recoveryCeiling=Math.min(ceiling,1)
  let previousAction='',previousTime=null
  let count=0,elapsed=0,slow=0,severe=0,late=0,transitionMs=0
  let severeStreak=0,slowWindows=0,cleanMs=0,recoveryMs=8000

  function resetWindow(){count=elapsed=slow=severe=late=transitionMs=0}
  function resetClock(){
    previousTime=null;previousAction='';severeStreak=0
    resetWindow()
  }

  function reduce(){
    requested=Math.min(requested,Math.max(0,level-1))
    recoveryCeiling=Math.min(recoveryCeiling,requested)
    cleanMs=0
  }
  function measure(delta,moving) {
    // A normal 90 ms HD decode can cost multiple refreshes with no vector
    // fallback at all. Stop scheduling HD work during this very gesture.
    severeStreak=delta>48 ? severeStreak+1 : 0
    if(severeStreak===3)reduce()
    count++;elapsed+=delta
    if(delta>25)slow++
    if(delta>48)severe++
    if(delta>20)late++
    if(moving)transitionMs+=delta

    // A single decode or GC stall is insufficient evidence. On a heavily
    // loaded device collect enough samples even at single-digit frame rates.
    if(count<10 || elapsed<480)return
    if(slow>=count*.2){
      slowWindows++;cleanMs=0
      requested=Math.min(requested,level)
      if(slowWindows>=2 || severe>=count*.3)reduce()
    } else if(late<=count*.07){
      slowWindows=0
      // Holding a finished fist is cheap. Use moving shots to establish
      // that a more detailed tier can run smoothly again.
      if(requested===level){
        cleanMs+=transitionMs
        if(cleanMs>=recoveryMs && level<recoveryCeiling)requested=level+1
      }
    } else {slowWindows=0;cleanMs=0;requested=Math.min(level,requested)}
    resetWindow()
  }

  function observe(frame,now,interacting=false){
    const currentAction=action(frame)
    if(previousTime!==null && currentAction && currentAction===previousAction){
      const delta=now-previousTime
      if(delta>0 && delta<1000)measure(delta,currentAction!=='press')
      else severeStreak=0
    }else severeStreak=0
    previousAction=currentAction;previousTime=now
    if(requested===level || !canResize(frame,interacting))return false
    if(requested<level)recoveryMs=Math.min(60000,Math.max(8000,recoveryMs*2))
    level=requested;slowWindows=0;cleanMs=0
    resetClock()
    return true
  }

  function memoryWarning(){
    requested=0;slowWindows=0;cleanMs=0
    // Allow the caller to trim decoded images immediately; a visible canvas
    // should only change backing size once the hands and camera have settled.
    recoveryMs=Math.max(30000,recoveryMs)
    resetClock()
    return profiles[0]
  }

  function scaleFor(width,height,pixelRatio){
    const p=profiles[level],pixels=width*height
    const ratio=pixelRatio>0 && Number.isFinite(pixelRatio) ? pixelRatio : 1
    if(!(pixels>0) || !Number.isFinite(pixels))return Math.min(ratio,p.maxScale)
    return Math.min(ratio,p.maxScale,Math.sqrt(p.pixelCap/pixels))
  }
  return {get profile(){return profiles[level]},
    get motionProfile(){return profiles[Math.min(level,requested)]},
    observe,scaleFor,memoryWarning,resetClock}
}

module.exports={createRenderBudget,canResize}
