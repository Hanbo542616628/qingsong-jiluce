'use strict'
const {pose,seatedMotion}=require('./anatomy')
const {seatedArtLayer,armAnchors}=require('./actor')
const atlas=require('./seated-art-data')
const {makeKneeSprites}=require('./knee-sprites')

const {loadCanvasImage}=require('./packed-image')
const loadGripPackage=()=>require.async('../motion/grip/marker')
const loadDetailPackage=()=>require.async('../motion/grip-detail/marker')
function makeAdaptiveSeatedSprites(canvas,platform,loadImage,loadCompactPack=loadGripPackage,loadDetailPack=loadDetailPackage,
    knees=makeKneeSprites(platform)) {
  const scratch={}
  let compact=null,parts=[],detail=[],loadingCompact=false,loadingDetail=false
  let compactRetry=0,detailRetry=0,compactAllowed=true,compactPackageReady=false
  let disposed=false,high=false,quiet=false,generation=0
  let detailPackageReady=false
  let canBlend=!!(platform && platform.createOffscreenCanvas)
  const sprites={get ready(){return !!compact || detail.length===atlas.images},supports,draw,trim,dispose,setBudget,allowWarm}
  if(!canvas || typeof canvas.createImage!=='function')return sprites

  // Both resolutions use the same joints, crops and scratch surfaces. Keep
  // the native PNGs resident even after a complete HD set is available.
  async function loadCompact(){
    if(disposed || compact || !compactAllowed || loadingCompact || Date.now()<compactRetry)return
    loadingCompact=true
    try{
      if(!compactPackageReady){await loadCompactPack();compactPackageReady=true}
      // Hold completed pages across gestures. Only one native PNG is being
      // decoded at once; don't start the next one during a moving camera.
      while(!disposed && compactAllowed && parts.length<atlas.compactImages){
        const image=await loadCanvasImage(canvas,'/motion/grip/motion-'+parts.length+'.png')
        if(!disposed)parts.push(image)
      }
      if(parts.length===atlas.compactImages)compact=parts
    }catch(_){compactRetry=Date.now()+3000}
    finally{loadingCompact=false;warmDetail()}
  }
  function setBudget(profile){
    if(knees)knees.budget(profile)
    const next=profile.tier==='high'
    if(next===high || disposed)return
    high=next
    if(!high){generation++;detail=[];detailRetry=0}
    else warmDetail()
  }
  function allowWarm(allowed,frame){
    if(disposed)return
    if(knees)knees.warm(frame)
    compactAllowed=frame ? (frame.phase==='idle' || frame.phase==='seated') && !frame.pressed &&
      !frame.release && !frame.impact && !frame.roomDrag && !frame.heldPose && !frame.departure : allowed
    if(compactAllowed && !compact && !loadingCompact)loadCompact()
    if(allowed===quiet){
      if(quiet && detailRetry && Date.now()>=detailRetry)warmDetail()
      return
    }
    quiet=allowed
    if(!quiet)generation++
    else warmDetail()
  }
  async function warmDetail(){
    if(disposed || !high || !quiet || !loadImage || loadingCompact || loadingDetail || Date.now()<detailRetry || detail.length===atlas.images)return
    const ticket=generation
    const active=()=>!disposed && generation===ticket
    loadingDetail=true
    try{
      if(!detailPackageReady){await loadDetailPack();detailPackageReady=true}
      while(active() && detail.length<atlas.images){
        const image=await loadImage('/motion/grip-detail/motion-'+detail.length+'.br',active)
        if(!active())break
        if(!image){detailRetry=Date.now()+3000;break}
        detail.push(image)
        detailRetry=0
      }
    }catch(_){if(active())detailRetry=Date.now()+3000}
    finally{
      loadingDetail=false
      // The previous native read may finish after a second quiet window opens.
      if(ticket!==generation)warmDetail()
    }
  }
  loadCompact()
  function supports(f) {
    if(!sprites.ready || f.phase!=='seated' || f.heldPose || f.roomDrag)return false
    const k=Math.min(f.width/137,f.height/211)
    // Leave an overscan margin around every moving hand and sleeve.
    return k>0 && f.width/k<=atlas.w/atlas.k-5 && f.height/k<=atlas.h/atlas.k-5
  }
  function imagePart(ctx,part){
    if(detail.length===atlas.images){
      ctx.drawImage(detail[part.p],part.u,part.v,part.w,part.h,part.x,part.y,part.w,part.h)
    }else{
      const [page,x,y,w,h]=part.compact
      ctx.drawImage(compact[page],x,y,w,h,part.x,part.y,part.w,part.h)
    }
  }
  function trim(){
    for(const id of Object.keys(scratch))delete scratch[id]
    if(knees)knees.trim()
  }
  function dispose(){disposed=true;generation++;compact=null;parts=[];detail=[];trim()}
  function armTransform(part,to){
    const a=part.anchors
    const ux=a[1][0]-a[0][0],uy=a[1][1]-a[0][1],vx=a[2][0]-a[0][0],vy=a[2][1]-a[0][1]
    const det=ux*vy-uy*vx
    const dx=to[1][0]-to[0][0],dy=to[1][1]-to[0][1],ex=to[2][0]-to[0][0],ey=to[2][1]-to[0][1]
    const xx=(dx*vy-ex*uy)/det,yx=(dy*vy-ey*uy)/det
    const xy=(ex*ux-dx*vx)/det,yy=(ey*ux-dy*vx)/det
    return [xx,yx,xy,yy,to[0][0]-xx*a[0][0]-xy*a[0][1],to[0][1]-yx*a[0][0]-yy*a[0][1]]
  }
  function painted(ctx,part,m) {
    ctx.save()
    try {ctx.transform(...m);imagePart(ctx,part)}
    finally {ctx.restore()}
  }
  function include(bounds,part,m){
    for(const x of [part.x,part.x+part.w])for(const y of [part.y,part.y+part.h]){
      const px=m[0]*x+m[2]*y+m[4],py=m[1]*x+m[3]*y+m[5]
      bounds[0]=Math.min(bounds[0],px);bounds[1]=Math.min(bounds[1],py)
      bounds[2]=Math.max(bounds[2],px);bounds[3]=Math.max(bounds[3],py)
    }
  }
  // Combine two adjacent poses in premultiplied alpha. The small working
  // rectangles keep fingers and cloth opaque over the changing stall.
  // Neither steady pressure nor the release tail needs an intermediate.
  function layer(ctx,cam,id,variants,t,transform) {
    const pos=t*(variants.length-1),n=Math.floor(pos),mix=pos-n
    const first=variants[n],a=transform(first)
    if(mix<.001 || n===variants.length-1){painted(ctx,first,a);return}
    const next=variants[n+1],b=transform(next)
    if(mix>.999){painted(ctx,next,b);return}
    if(canBlend){
      try{
        const bounds=[Infinity,Infinity,-Infinity,-Infinity]
        include(bounds,first,a);include(bounds,next,b)
        const ratio=canvas.width/cam.w || 1
        const left=Math.max(0,Math.floor(bounds[0]*ratio)-1)
        const top=Math.max(0,Math.floor(bounds[1]*ratio)-1)
        const width=Math.min(canvas.width,Math.ceil(bounds[2]*ratio)+1)-left
        const height=Math.min(Math.round(cam.h*ratio),Math.ceil(bounds[3]*ratio)+1)-top
        if(width<=0 || height<=0)return
        let tile=scratch[id]
        if(!tile || tile.image.width<width || tile.image.height<height){
          const image=platform.createOffscreenCanvas({type:'2d',width:Math.ceil(width/64)*64,height:Math.ceil(height/64)*64})
          tile=scratch[id]={image,ctx:image.getContext('2d')}
        }
        const g=tile.ctx
        g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,width,height)
        g.setTransform(ratio,0,0,ratio,-left,-top)
        g.globalCompositeOperation='source-over';g.globalAlpha=1-mix;painted(g,first,a)
        g.globalCompositeOperation='lighter';g.globalAlpha=mix;painted(g,next,b)
        ctx.drawImage(tile.image,0,0,width,height,left/ratio,top/ratio,width/ratio,height/ratio)
        return
      }catch(_){canBlend=false}
    }
    // Old native canvases with no 2D intermediate still follow the live joints.
    painted(ctx,mix<.5 ? first : next,mix<.5 ? a : b)
  }
  function draw(ctx,cam,state,f,r) {
    if(!supports(f))return false
    try {paint(ctx,cam,state,f,r)}
    catch(_){
      // A native texture may be evicted between the last draw and this one.
      if(detail.length===atlas.images){
        detailRetry=Date.now()+3000;detail=[]
        if(!compact)return false
        try{paint(ctx,cam,state,f,r);return true}catch(_){/* Rebuild the compact pages too. */}
      }
      compact=null;parts=[];compactRetry=Date.now()+3000;return false
    }
    return true
  }
  function paint(ctx,cam,state,f,r){
    r=r || pose(state,f)
    const t=r.tension,s=cam.k/atlas.k,motion=seatedMotion(f)
    const fixed=[s,0,0,s,(cam.w-atlas.w*s)/2,(cam.h-atlas.h*s)*.325]
    for(let side=0;side<2;side++)layer(ctx,cam,'foot'+side,atlas.feet[side],t,()=>fixed)
    if(r.legTremor){
      if(knees && knees.draw(ctx,cam,motion)){
        // The middle of the T-shirt bridges both moving thighs. Give its
        // front edge both live knee positions on every display frame.
        seatedArtLayer(ctx,cam,r,'hem')
      }else{
        // A restored five-minute visit can resume during a shake, before
        // its package has mounted. Keep the exact heels and knee silhouette.
        for(let side=0;side<2;side++)seatedArtLayer(ctx,cam,r,'foot',side)
        seatedArtLayer(ctx,cam,r,'lap')
      }
    }else painted(ctx,atlas.lap,fixed)
    if(t>.3 || r.rub>.3)seatedArtLayer(ctx,cam,r,'lines')
    for(let side=0;side<2;side++){
      const arm=r.arms[side]
      if(arm.scratch || arm.stroke || arm.rub){
        // Follow the actual fingertip rake and elbow bend. The opposite
        // hand, feet and the lap stay on the existing native textures.
        seatedArtLayer(ctx,cam,r,'hand',side)
        seatedArtLayer(ctx,cam,r,'sleeve',side)
        continue
      }
      const hand=armAnchors(cam,r,r.arms[side],'hand'),cuff=armAnchors(cam,r,r.arms[side],'sleeve')
      layer(ctx,cam,'hand'+side,atlas.hands[side],t,part=>armTransform(part,hand))
      layer(ctx,cam,'sleeve'+side,atlas.sleeves[side],t,part=>armTransform(part,cuff))
    }
  }
  return sprites
}
module.exports={makeAdaptiveSeatedSprites}
