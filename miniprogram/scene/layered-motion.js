// The compact atlas follows every gesture on a single clock. A detailed
// plate can replace it only if that exact pose was decoded before the gesture.
function layeredMotion(detail,atlas){
  if(!detail)return atlas
  if(!atlas)return detail
  let high=false,warming=false
  function parkLoads(){
    if(warming)detail.parkLoads()
    warming=false
  }
  return {
    setBudget(profile){
      const wasHigh=high
      high=profile.tier==='high'
      if(!high){
        if(wasHigh){parkLoads();detail.pause()}
        atlas.setBudget(profile)
        return
      }
      // Keep the ordinary PNG working set at its balanced size. Only the
      // additional high-tier allowance funds optional detailed images.
      const extra=Math.min(20*1024*1024,Math.floor(profile.cacheBytes/2))
      detail.setBudget({...profile,cacheBytes:extra,decodeConcurrency:1})
      atlas.setBudget({...profile,cacheBytes:profile.cacheBytes-extra,
        decodeConcurrency:Math.max(1,profile.decodeConcurrency-1)})
    },
    prepare(frame,warmOnly=false,exact=false,quiet=false){
      if(!high)return atlas.prepare(frame,warmOnly,exact)
      if(quiet && (frame.phase==='idle' || frame.phase==='seated')){
        warming=true
        atlas.prepare(frame,true)
        detail.prepare(frame,true)
        return null
      }
      parkLoads()
      const detailed=warmOnly ? null : detail.ready(frame,true)
      const ordinary=atlas.prepare(frame,warmOnly || !!detailed,true)
      return detailed || ordinary
    },
    parkDetail:parkLoads,
    trim(){detail.trim();atlas.trim()},
    pause(){warming=false;detail.pause();atlas.pause()},
    dispose(){warming=false;detail.dispose();atlas.dispose()}
  }
}
function makeStreamedMotion(canvas,packed){
  const {makeMotionPlayer}=require('./motion-player')
  const motionPlates=require('./motion-plates')
  const {makeDeviceMotionAtlas}=require('./lite-motion')
  const detail=packed ? makeMotionPlayer(canvas,{...motionPlates,windowPacksOnly:true},packed) : null
  return layeredMotion(detail,makeDeviceMotionAtlas(canvas))
}

module.exports={layeredMotion,makeStreamedMotion}
