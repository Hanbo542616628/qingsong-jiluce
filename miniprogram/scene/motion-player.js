const {wearerVersion,entryPace,returnTurnPose}=require('../entry-timing')
const {riseClock}=require('../exit-beats')
const {shot,projection,entryFrame}=require('./camera')
const {seatedMotion}=require('./anatomy')

// The seated portion of a return reuses the entry camera in reverse. Once
// the person has turned outward use the distinct departure animation clock.
function sourceMotionTime(frame,pace){
  if(frame.phase==='rewind' && 1-frame.progress>=returnTurnPose)
    return {name:'enter',sourceMs:Number.isFinite(frame.reverseSourceMs) ?
      frame.reverseSourceMs : pace.timeAtPose(1-frame.progress),reverse:true}
  return {name:frame.phase,sourceMs:frame.phaseTime*1000,reverse:false}
}

function indexAt(stream,ms,fps){
  const last=stream.frames.length-1
  const previous=stream.start+(last-1)*1000/fps
  // The bake samples the exact endpoint. Its final interval may be much
  // shorter than a nominal frame, including the instant of seat contact.
  if(last>0 && ms>=(previous+stream.end)/2)return last
  return Math.max(0,Math.min(last,Math.round((ms-stream.start)*fps/1000)))
}

// Date.now supplies whole milliseconds. A perfectly regular 60 Hz callback
// can alternate either side of the half-frame boundary, producing sequences
// like 164,164,165,167. Resolve near-ties in the direction of steady motion.
// A real stall, pause, 120 Hz duplicate or short final sample always uses the
// authored clock. The correction is bounded, so a delayed frame never queues.
function makeFrameSampler(fps){
  let previous,stamp,back,index
  const period=1000/fps
  return function sample(stream,ms,reverse){
    const same=previous===stream && back===reverse
    if(same && stamp===ms)return index
    const direction=reverse ? -1 : 1
    let next=indexAt(stream,ms,fps)
    if(same && Math.abs((ms-stamp)*direction-period)<period*.22){
      const expected=index+direction
      const last=stream.frames.length-1
      if(next!==expected && expected>=0 && expected<last && next<last &&
          !!stream.frames[next]===!!stream.frames[expected] &&
          Math.abs(ms-stream.start-expected*period)<=period*.64)
        next=expected
    }
    previous=stream;stamp=ms;back=reverse;index=next
    return index
  }
}

// Convert a crop from the authored camera to the current phone's viewport.
// Use the same transform for normal, reverse and resident transition plates.
function plateRect(manifest,sampled,t){
  const {width,height,scale}=manifest
  const canonical={...sampled,width,height,orbitTime:0}
  const src=projection(shot(canonical).cam,width,height)
  const dst=projection(shot(sampled).cam,sampled.width,sampled.height)
  const factor=dst.k/src.k,origin=src.p(0,0,0),target=dst.p(0,0,0)
  const x=target[0]-origin[0]*factor+t[2]*factor/scale
  const y=target[1]-origin[1]*factor+t[3]*factor/scale
  const w=t[4]*factor/scale,h=t[5]*factor/scale
  const pad=manifest.bleed || {x:0,y:0},tol=1
  if((t[2]<=-pad.x && x>tol) || (t[3]<=-pad.y && y>tol) ||
     (t[2]+t[4]>=Math.round(width*scale)+pad.x && x+w<sampled.width-tol) ||
     (t[3]+t[5]>=Math.round(height*scale)+pad.y && y+h<sampled.height-tol))return null
  return [x,y,w,h]
}

// The source plates contain only the wearer. Their original shot clock and
// camera are used for both the wearer and the live room on every sampled frame.
function makeMotionPlayer(canvas,manifest,loadImage,profile) {
  if(!canvas || typeof canvas.createImage!=='function')return null
  const {fps,streams}=manifest
  const sample=makeFrameSampler(fps)
  const pace=entryPace(manifest.version)
  const firstEntry=streams.enter.frames.findIndex(Boolean)
  const returnJoin=indexAt(streams.enter,pace.timeAtPose(returnTurnPose),fps)
  const images=new Map(),packs=new Map()
  const warmed=new Set(),background=[]
  let warming=false
  let lastPackageWindow=''
  let wanted=new Map(),queue=[],inFlight=0,clock=0,lastPlan='',disposed=false,parked=false
  let lastSample=null
  let lastLead=null
  let residentBytes=0
  let limit=manifest.cacheBytes || 56*1024*1024
  let concurrency=manifest.maxParallel || 3,lookAhead=manifest.lookahead || 12
  let generation=0
  let startsLeft=Infinity
  const assetRoot=manifest.assetRoot || 'motion'
  const textureBytes=manifest.textureBytes || (t=>t[4]*t[5]*4)
  function keyOf(t){return t[0]+'/'+t[1]}
  function frameAhead(name,index,step,ahead){
    const next=index+ahead*step
    // On an empty return the original sit plays backwards only up to the
    // waistband turn. Then the wearer walks outward on a different track.
    if(name==='enter' && step<0 && next<returnJoin && streams.rewind)
      return streams.rewind.frames[returnJoin-next-1]
    return streams[name].frames[next]
  }
  function release(key,value){
    images.delete(key);residentBytes-=value.bytes
    if(manifest.releaseTexture)manifest.releaseTexture(value.image)
  }
  function evict(target=limit) {
    for(const [key,value] of images){
      if(residentBytes<=target)break
      if(wanted.has(key))continue
      release(key,value)
    }
  }
  function packageReady(index) {
    let job=packs.get(index)
    if(!job){
      job=Promise.resolve().then(()=>{
        if(disposed || parked)throw Error('Motion loading paused')
        return manifest.loadPack(index)
      }).catch(error=>{
        packs.delete(index);throw error
      })
      packs.set(index,job)
    }
    return job
  }
  function warmStream(name) {
    if(manifest.windowPacksOnly || warmed.has(name))return
    warmed.add(name)
    for(const t of streams[name].frames){
      if(t && !packs.has(t[0]) && !background.includes(t[0]))background.push(t[0])
    }
    startDownloads()
  }
  function startDownloads(){
    if(warming)return
    warming=true
    function next(){
      if(disposed || parked || !background.length){warming=false;return}
      packageReady(background.shift()).then(next,next)
    }
    next()
  }
  function warmAhead(positions){
    // The transfer takes longer than decoding a local atlas. Fetch the next
    // package(s) on this route while keeping decoded textures in the short
    // memory window. A seated user can choose either direction.
    const window=positions.map(([name,i,step])=>name+Math.floor(i/12)+'/'+step).join('|')
    if(window===lastPackageWindow)return
    lastPackageWindow=window
    for(const [name,i,step] of positions){
      for(let n=0;n<fps*1.6;n++){
        const t=frameAhead(name,i,step,n)
        if(t && !packs.has(t[0]) && !background.includes(t[0]))background.push(t[0])
      }
    }
    startDownloads()
  }
  const pending=new Set(),retryAt=new Map()
  function pump() {
    while(!disposed && !parked && startsLeft>0 && inFlight<concurrency && queue.length){
      const t=queue.shift(),key=keyOf(t)
      if(images.has(key) || pending.has(key) || !wanted.has(key) || (retryAt.get(key)||0)>Date.now())continue
      const ticket=generation
      const active=()=>!disposed && ticket===generation && wanted.has(key)
      pending.add(key);inFlight++
      packageReady(t[0]).then(()=>{
        if(!active())return
        if(startsLeft===0){
          // Several unread pages may share one just-downloaded package.
          // Leave the next native decode for the following display callback.
          queue.unshift(t)
          return
        }
        startsLeft--
        const path='/'+assetRoot+'/pack'+String(t[0]).padStart(2,'0')+'/'+t[1]
        const decoded=loadImage ? loadImage(path,active) : new Promise((resolve,reject)=>{
          const image=canvas.createImage()
          image.onload=()=>{image.onload=image.onerror=null;resolve(image)}
          image.onerror=()=>{image.onload=image.onerror=null;reject(Error('Motion image unavailable'))}
          image.src=path
        })
        return decoded.then(image=>{
          if(!image)return
          if(!active()){
            if(manifest.releaseTexture)manifest.releaseTexture(image)
            return
          }
          const bytes=textureBytes(t)
          images.set(key,{image,bytes});residentBytes+=bytes
          if(residentBytes>limit)evict()
        })
      }).catch(()=>{if(!disposed && ticket===generation)retryAt.set(key,Date.now()+3000)}).then(()=>{
        pending.delete(key);inFlight--
        // A memory warning or resume can request the same page while its old
        // decode still owns the slot. Start the replacement when it completes.
        if(!disposed && ticket!==generation && wanted.has(key) && !images.has(key))
          queue.unshift(wanted.get(key))
        pump()
      })
    }
  }
  function plan(positions) {
    const next=positions.map(p=>p[0]+','+p[1]+','+p[2]).join('|')
    if(next===lastPlan && ++clock%45!==0)return
    lastPlan=next
    if(manifest.demandOnly && !manifest.windowPacksOnly && positions.length)warmAhead(positions)
    const desired=new Map()
    let bytes=0
    function want(t){
      if(!t)return
      const key=keyOf(t)
      if(desired.has(key))return
      const size=textureBytes(t)
      if(bytes+size>limit)return
      desired.set(key,t);bytes+=size
    }
    const lead=positions[0]
    if(lead && lastLead && lead[0]===lastLead[0] && lead[2]===lastLead[2]){
      const frames=streams[lead[0]].frames
      const delta=(lead[1]-lastLead[1])*lead[2]
      // A slow live draw can skip several whole pages. Prioritize the page
      // that will still be visible at the next measured refresh. Repeatedly
      // decoding the missed one leaves a single decoder chasing the clock.
      const current=frames[lead[1]]
      if(delta>2 && current && !images.has(keyOf(current))){
        // Package resolution and native Image.onload each return to the JS
        // event loop. A slow frame can elapse on both sides of that handoff.
        const offset=Math.min(lookAhead-1,delta*2)
        want(frameAhead(lead[0],lead[1],lead[2],offset))
      }
    }
    lastLead=lead
    for(let ahead=0;ahead<lookAhead;ahead++)for(const [name,i,step] of positions)
      want(frameAhead(name,i,step,ahead))
    wanted=desired;queue=Array.from(desired.values())
    // Make room before starting a native decode, whose output already takes
    // the full RGBA texture size even while its Promise is still in flight.
    let missing=0
    for(const [key,t] of desired)if(!images.has(key))missing+=textureBytes(t)
    evict(limit-missing)
    pump()
  }
  function select(f,viewOnly=false,exact=false,remember=true) {
    if(wearerVersion(f.timingVersion)!==manifest.version || f.roomDrag || f.heldPose)return null
    const ms=f.phaseTime*1000,phase=f.phase
    const {name,sourceMs,reverse}=sourceMotionTime(f,pace)
    const stream=streams[name]
    if(!stream || !Number.isFinite(sourceMs))return null
    let index=sample(stream,sourceMs,reverse)
    const direction=reverse?-1:1
    if(viewOnly)return [name,index,direction]
    if(sourceMs<stream.start || sourceMs>stream.end)return null
    let t=stream.frames[index]
    if(t){
      const previous=remember && lastSample && lastSample.phase===phase && lastSample.stream===name &&
        ms>=lastSample.ms ? lastSample.index : null
      const goal=index
      // A late decoder can miss one refresh. Choose a nearby ready pose only
      // if its matching room camera can advance monotonically at the same time.
      for(const offset of (exact ? [0] : [0,-direction,direction,-2*direction,2*direction])){
        const i=goal+offset,candidate=stream.frames[i]
        if(previous!==null && (i-previous)*direction<0)continue
        if(candidate && images.has(keyOf(candidate))){index=i;t=candidate;break}
      }
      if(!images.has(keyOf(t)) || (previous!==null && (index-previous)*direction<0)){
        if(remember)lastSample={phase,stream:name,index:goal,ms}
        return null
      }
    }
    const at=Math.min(stream.end,stream.start+index*1000/fps)
    const q=t && Number.isFinite(t[6])?t[6]:name==='enter'?pace.poseAtTime(at):name==='exit'?riseClock.poseAtTime(at):
      1-pace.poseAtTime(pace.enterMs*(1-at/pace.rewindMs))
    const sampled={...f,progress:reverse?1-q:q}
    // During a fresh scratch, release or tremor keep the responsive live rig
    // until the existing transition has completely faded out that gesture.
    if(phase==='rewind' || (phase==='exit' && ms<280)){
      const motion=seatedMotion(entryFrame(sampled))
      for(const k in motion)if(motion[k])return null
    }
    if(!t){
      if(remember)lastSample={phase,stream:name,index,ms}
      return {...sampled,emptyWearer:true,paintPlate:()=>true}
    }
    const bitmap=images.get(keyOf(t)).image
    const rect=plateRect(manifest,sampled,t)
    if(!rect)return null
    const [x,y,w,h]=rect
    if(remember)lastSample={phase,stream:name,index,ms}
    return {...sampled,paintPlate:ctx=>{
      try {
        if(t.length>8)ctx.drawImage(bitmap,t[7],t[8],t[4],t[5],x,y,w,h)
        else ctx.drawImage(bitmap,x,y,w,h)
        return true
      }
      catch (_) {
        const key=keyOf(t),cached=images.get(key)
        if(cached)release(key,cached)
        retryAt.set(key,Date.now()+3000)
        return false
      }
    }}
  }
  function prepare(f,warmOnly=false,exact=false) {
    if(disposed)return null
    parked=false
    const position=select(f,true)
    startsLeft=manifest.nativePNG && (position || f.pressed) ? 1 : Infinity
    if(position){
      // Most of an empty return rewinds entry images; the outward walk lives
      // in a separate package. Start its network request well before the turn.
      if(manifest.demandOnly && f.phase==='enter' && f.progress>=.72)warmStream('rewind')
      const positions=[position]
      if(position[0]==='enter' && position[2]===1 && position[1]<firstEntry)positions[0]=['enter',firstEntry,1]
      plan(positions)
      // On a high-refresh display two callbacks can share one sampled
      // pose, so plan() may have reused the preceding window.
      pump()
      return warmOnly ? null : select(f,false,exact)
    }
    if(f.phase==='idle'){if(!manifest.demandOnly)warmStream('enter');plan([['enter',firstEntry,1]])}
    else if(f.phase==='seated'){
      // Before a press the next swipe retraces the sit; after a completed
      // press it can only take the exit route. A finger still down can do
      // either. Give the known direction the full existing texture budget.
      const positions=[]
      if(!f.hasPressed){
        warmStream('rewind')
        positions.push(['enter',streams.enter.frames.length-1,-1])
      }
      if(f.hasPressed!==false || f.pressed){
        // Mount later exit packages while the user is resting after a
        // completed press. The first turn must not have to mount the next
        // package and draw a large texture on the same refresh. Only
        // package modules are warmed; image decoding stays in plan's window.
        const settled=f.hasPressed && !f.pressed && !f.release && !f.impact &&
          !f.roomDrag && !f.heldPose && !f.departure
        if(!manifest.demandOnly || settled)warmStream('exit')
        positions.push(['exit',0,1])
      }
      plan(positions)
      pump()
    }
    else if(lastPlan){plan([]);for(const [k,v] of images)release(k,v)}
    return null
  }
  function ready(f,exact=true){
    return disposed ? null : select(f,false,exact,false)
  }
  // Keep finished textures available for the moving camera. A read that
  // completes after this point cannot start another native decode.
  function parkLoads(){
    if(parked || disposed)return
    parked=true;generation++;queue=[];wanted.clear()
    lastPlan='';lastLead=null;lastSample=null
    lastPackageWindow='';background.length=0;warmed.clear()
  }
  function setBudget(p){
    if(!p)return
    limit=Math.min(manifest.cacheBytes || Infinity,p.cacheBytes)
    concurrency=Math.min(manifest.maxParallel || Infinity,p.decodeConcurrency)
    // A single atlas key spans multiple consecutive samples. Limit those
    // decodes in bytes and pages, not by the HD player's one-image frame count.
    lookAhead=manifest.textureBytes ? manifest.lookahead : Math.min(manifest.lookahead || Infinity,p.lookAhead)
    lastPlan=''
  }
  function trim(){
    generation++;lastPlan='';queue=[];wanted.clear()
    const s=lastSample,frame=s && streams[s.stream].frames[s.index]
    const current=frame && keyOf(frame)
    for(const [key,value] of images)if(key!==current)release(key,value)
  }
  function pause(){
    parked=true;generation++
    lastPlan='';lastSample=null;wanted.clear();for(const [k,v] of images)release(k,v)
    residentBytes=0;queue=[]
    lastLead=null;lastPackageWindow='';background.length=0;warmed.clear()
  }
  function dispose(){disposed=true;pause();packs.clear()}
  setBudget(profile)
  return {prepare,ready,parkLoads,pause,trim,setBudget,dispose}
}
module.exports={makeMotionPlayer,plateRect,sourceMotionTime,indexAt,makeFrameSampler}
