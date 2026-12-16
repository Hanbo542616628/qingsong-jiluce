const {wearerVersion,entryPace,returnTurnPose}=require('../entry-timing')
const {riseClock,beats}=require('../exit-beats')
const {entryFrame}=require('./camera')
const {seatedMotion}=require('./anatomy')
const {sourceMotionTime,indexAt,makeFrameSampler,plateRect}=require('./motion-player')

// The stream keeps palette indices in runs. Expand just the current pose into
// one reusable native surface. No bitmap decoding or file IO is on this path.
function unpackPose(bytes,frame,pixels,stride,palette){
  const [,offset,,,w,h,,length]=frame
  const end=offset+length
  let p=offset
  const colors=bytes[p++]+1
  if(end>bytes.length || p+colors*4>end || w>stride || h*stride>pixels.length)return false
  for(let i=0;i<colors;i++,p+=4)
    palette[i]=bytes[p] | bytes[p+1]<<8 | bytes[p+2]<<16 | bytes[p+3]<<24
  let x=0,row=0,total=w*h
  // The near-camera frames occupy the full source width. Their encoded
  // runs can cross scanlines: expand them once, without splitting every run
  // at a row boundary or dispatching a native fill for just a few pixels.
  if(w===stride){
    let at=0
    while(p<end){
      const code=bytes[p++],next=at+(code&127)+1
      if(next>total || p+(code>=128 ? 1 : next-at)>end)return false
      if(code>=128){
        const color=palette[bytes[p++]]
        if(code<192)while(at<next)pixels[at++]=color
        else {pixels.fill(color,at,next);at=next}
      }else while(at<next)pixels[at++]=palette[bytes[p++]]
    }
    return at===total && p===end
  }
  while(total>0 && p<end){
    const cmd=bytes[p++],repeat=cmd>=128
    let n=(cmd&127)+1
    if(n>total || p+(repeat ? 1 : n)>end)return false
    total-=n
    const color=repeat ? palette[bytes[p++]] : 0
    while(n>0){
      const count=Math.min(n,w-x),to=row*stride+x
      if(!repeat)for(let i=0;i<count;i++)pixels[to+i]=palette[bytes[p++]]
      else if(count<64)for(let i=to;i<to+count;i++)pixels[i]=color
      else pixels.fill(color,to,to+count)
      n-=count;x+=count
      if(x===w){row++;x=0}
    }
  }
  return total===0 && p===end
}

// Start the first download while the page is measuring its native canvases.
// The player joins that same request when it opens its decode window.
function preloadEntry(manifest){
  const first=manifest.streams.enter.frames.find(Boolean)
  if(!first)return manifest
  const id=first[0]
  let pending=Promise.resolve().then(()=>manifest.loadPack(id))
  pending.catch(()=>{pending=null})
  return {...manifest,loadPack(next){
    return next===id && pending ? pending : manifest.loadPack(next)
  }}
}

function makeResidentMotion(platform,manifest){
  if(!platform || typeof platform.getFileSystemManager!=='function' || typeof platform.createOffscreenCanvas!=='function')return null
  let fs
  try{fs=platform.getFileSystemManager()}catch(_){return null}
  if(!fs || typeof fs.readCompressedFile!=='function')return null
  const pace=entryPace(manifest.version),pages=new Map(),mounted=new Set(),mounting=new Set()
  const sample=makeFrameSampler(manifest.fps)
  const retryAfter=[],palette=new Uint32Array(256)
  let reading=false,disposed=false,surfaceRetry=0,desired=[],nearby=[]
  const packOrder={}
  for(const [name,stream] of Object.entries(manifest.streams))
    packOrder[name]=Array.from(new Set(stream.frames.filter(Boolean).map(row=>row[0])))
  const enter=manifest.streams.enter,exit=manifest.streams.exit
  const leanRows=exit.frames.filter(row=>row && row[6]<=beats.leanEnd)
  const leanPacks=Array.from(new Set(leanRows.map(row=>row[0])))
  const afterSwing=exit.frames.find(row=>row && row[6]>beats.swingEnd)
  const risePacks=afterSwing ? packOrder.exit.slice(packOrder.exit.indexOf(afterSwing[0])) : []
  const join=indexAt(enter,pace.timeAtPose(returnTurnPose),manifest.fps)
  // An empty return leaves the entry film at the turn. It never plays the
  // earlier walk-in packs backwards. Keep the waist / turn ready at the seat.
  const reversePacks=Array.from(new Set(enter.frames.slice(join).reverse().filter(Boolean).map(row=>row[0])))
  const returnRoute=reversePacks.concat(packOrder.rewind)
  const homeRoute=Array.from(new Set([...packOrder.enter,...returnRoute,...packOrder.exit]))
  const firstPose=enter.frames.find(Boolean),seatPose=enter.frames.filter(Boolean).pop(),exitPose=exit.frames.find(Boolean)
  let capacity=manifest.packs.length,previousPlan=''
  let surface=null,ctx=null,image=null,pixels=null,last=null
  const leanHeight=Math.max(0,...leanRows.map(row=>row[5]))
  const pivotHeight=Math.max(0,...exit.frames.filter(row=>row && row[6]>=.5).map(row=>row[5]))
  let maxWidth=0,maxHeight=0
  for(const stream of Object.values(manifest.streams))for(const row of stream.frames)if(row){
    maxWidth=Math.max(maxWidth,row[4]);maxHeight=Math.max(maxHeight,row[5])
  }
  // Some native bridges transfer every pixel in the backing ImageData,
  // even for a small dirty rect. Keep the original native canvas, but feed
  // it a shorter buffer once the legs have nearly left the frame.
  const pivot={w:maxWidth,h:pivotHeight},lean={w:maxWidth,h:leanHeight}
  const walk={w:Math.ceil(maxWidth*.70),h:maxHeight}
  let narrow=true
  function pump(){
    if(disposed)return
    const now=Date.now()
    // A slow package transfer must not monopolise the file inflater. A mounted
    // package on the new route can be read as soon as the previous read ends.
    for(const id of nearby){
      if(mounted.has(id) || mounting.has(id) || retryAfter[id]>now)continue
      if(mounting.size>=2 && (id!==desired[0] || mounting.size>=3))break
      mounting.add(id)
      Promise.resolve().then(()=>{
        if(!disposed && nearby.includes(id))return Promise.resolve(manifest.loadPack(id)).then(()=>mounted.add(id))
      }).catch(()=>{retryAfter[id]=Date.now()+3000}).then(()=>{mounting.delete(id);pump()})
    }
    if(reading)return
    const id=desired.find(i=>mounted.has(i) && !pages.has(i) && !(retryAfter[i]>now))
    if(id===undefined)return
    prune(capacity-1)
    reading=true
    new Promise((resolve,reject)=>fs.readCompressedFile({
      filePath:manifest.packs[id].file.replace(/^\//,''),compressionAlgorithm:'br',success:resolve,fail:reject
    })).then(res=>{
      if(disposed || !desired.includes(id))return
      if(!res.data || res.data.byteLength!==manifest.packs[id].bytes)throw Error('Incomplete motion pack')
      pages.set(id,new Uint8Array(res.data))
      prune()
    }).catch(()=>{retryAfter[id]=Date.now()+3000}).then(()=>{reading=false;pump()})
  }
  function prune(limit=capacity){
    // Keep outgoing poses until a mounted replacement can be inflated. One
    // slot is released before starting that read, including on small devices.
    for(const cached of pages.keys()){
      if(pages.size<=limit)break
      if(!desired.includes(cached))pages.delete(cached)
    }
  }
  function warm(f,closeup=false){
    if(disposed)return
    let route='home',id=homeRoute[0]
    if(f && ['enter','rewind','exit'].includes(f.phase)){
      const source=sourceMotionTime(f,pace),stream=manifest.streams[source.name]
      if(!stream)return
      const index=sample(stream,source.sourceMs,source.reverse),row=stream.frames[index]
      if(row){route=source.reverse ? 'return' : source.name;id=row[0]}
      // Once the separate swing image is actually drawable, use that time
      // to inflate the first rise poses. Without it the full track stays live.
      if(f.phase==='exit' && afterSwing && risePacks.length<=capacity &&
          (closeup || (row && row[6]>beats.swingEnd) || (!row && f.progress>=beats.swingEnd && f.progress<=beats.turnEnd))){
        route='rise';id=afterSwing[0]
      }
      else if(route==='exit' && row[6]<=beats.leanEnd && leanPacks.length<=capacity)route='lean'
    }else if(f && f.phase==='seated'){
      route=f.hasPressed ? 'exit' : 'return'
      id=f.hasPressed ? packOrder.exit[0] : reversePacks[0]
    }
    const nearSeat=f && (f.phase==='seated' || (f.phase==='enter' && f.progress>=.6))
    const key=route+','+(route==='lean' ? leanPacks[0] : id)+','+capacity+','+!!nearSeat
    if(previousPlan!==key){
      previousPlan=key
      const order=route==='enter' ? packOrder.enter.concat(returnRoute) : route==='return' ? returnRoute :
        route==='home' ? homeRoute : packOrder[route]
      // Keep both halves of the bend pinned. Crossing their boundary used
      // to start a 2 MiB swing decompression in the fastest part of the lean.
      // Both rise pages fit even on small devices. Once the close-up takes
      // over, pin them through the pivot. Do not start decoding the next
      // visit's walk-in merely because the last few pixels of shoe remain.
      const ranked=route==='lean' ? leanPacks : route==='rise' ? risePacks :
        route==='rewind' && order.length<=capacity ? order : Array.from(new Set(order.slice(order.indexOf(id)).concat(homeRoute)))
      desired=ranked.slice(0,capacity)
      // Mount the rise packages while still seated. This does not inflate
      // them or evict either lean pose page. On a cold visit the first
      // close-up must not also trigger two native package mounts.
      const other=route==='lean' || (nearSeat && route==='exit') ? risePacks :
        nearSeat ? [...leanPacks,packOrder.rewind[0]] : []
      nearby=Array.from(new Set([...desired,...other,...ranked.slice(0,capacity+2)]))
      prune()
    }
    pump()
    if(!f || f.roomDrag || f.heldPose)return
    const leaving=f.phase==='seated' && f.hasPressed && f.departure
    if(!leaving && (f.pressed || f.release || f.impact || f.departure))return
    // The first native putImageData also allocates the shared raster surface.
    // Prime the exact next contact pose while the person or the room is still.
    const prime=f.phase==='idle' ? firstPose : f.phase==='seated' ? (f.hasPressed ? exitPose : seatPose) : null
    if(prime && prime!==last && pages.has(prime[0]) && !(surfaceRetry>Date.now())){
      try{bitmap(prime,prime===exitPose)}catch(_){resetSurface();surfaceRetry=Date.now()+3000}
    }
    if(ctx && (f.phase==='seated' || f.phase==='idle')){
      // At most one optional allocation per quiet callback, including on
      // resume. A device that refuses one keeps using the full buffer.
      const order=f.phase==='seated' ? [lean,pivot,walk] : [walk,lean,pivot]
      for(const buffer of order)if(buffer.image===undefined && (buffer!==walk || narrow)){
        prepareBuffer(buffer);break
      }
    }
  }
  function prepareBuffer(buffer){
    buffer.image=false
    if(!ctx.createImageData || !buffer.h || buffer.h>maxHeight)return
    try{
      const tile=ctx.createImageData(buffer.w,buffer.h),data=tile.data
      if(data.byteLength!==buffer.w*buffer.h*4)return
      buffer.pixels=new Uint32Array(data.buffer,data.byteOffset,data.byteLength/4)
      buffer.image=tile
    }catch(_){/* Unavailable compact uploads are optional. */}
  }
  function bitmap(row,leaning=false){
    if(!surface){
      surface=platform.createOffscreenCanvas({type:'2d',width:maxWidth,height:maxHeight})
      ctx=surface.getContext('2d')
      image=typeof ctx.createImageData==='function' ? ctx.createImageData(maxWidth,maxHeight) :
        ctx.getImageData(0,0,maxWidth,maxHeight)
      const data=image.data
      pixels=new Uint32Array(data.buffer,data.byteOffset,data.byteLength/4)
    }
    if(last!==row){
      if(leaning && lean.image===undefined)prepareBuffer(lean)
      const buffer=pivot.image && row[5]<=pivot.h ? pivot :
        narrow && walk.image && row[4]<=walk.w ? walk :
        lean.image && row[5]<=lean.h ? lean : null
      if(!unpackPose(pages.get(row[0]),row,buffer ? buffer.pixels : pixels,buffer ? buffer.w : maxWidth,palette)){
        pages.delete(row[0]);retryAfter[row[0]]=Date.now()+3000
        return false
      }
      ctx.putImageData(buffer ? buffer.image : image,0,0,0,0,row[4],row[5])
      last=row
    }
    return true
  }
  function lookup(f){
    if(disposed || wearerVersion(f.timingVersion)!==manifest.version || f.roomDrag || f.heldPose)return null
    const {name,sourceMs,reverse}=sourceMotionTime(f,pace),stream=manifest.streams[name]
    if(!stream || sourceMs<stream.start || sourceMs>stream.end)return null
    const index=sample(stream,sourceMs,reverse),row=stream.frames[index]
    if(row)return pages.has(row[0]) && !(surfaceRetry>Date.now()) ? {row,reverse} : null
    // An authored clear frame means the cropped wearer is already offscreen.
    // Preserve its shot time without submitting the entire invisible rig.
    const at=Math.min(stream.end,stream.start+index*1000/manifest.fps)
    const q=name==='enter' ? pace.poseAtTime(at) : name==='exit' ? riseClock.poseAtTime(at) :
      1-pace.poseAtTime(pace.enterMs*(1-at/pace.rewindMs))
    return {row:null,reverse,progress:q}
  }
  function prepare(f,found=lookup(f)){
    if(!found)return null
    const {row,reverse}=found,q=row ? row[6] : found.progress
    const sampled={...f,progress:reverse ? 1-q : q}
    if(f.phase==='rewind' || (f.phase==='exit' && f.phaseTime<.28)){
      const motion=seatedMotion(entryFrame(sampled))
      for(const k in motion)if(motion[k])return null
    }
    if(!row)return {...sampled,emptyWearer:true,paintPlate:()=>true}
    const density=row[8] || manifest.scale
    const local=density===manifest.scale ? manifest : {...manifest,scale:density,bleed:{
      x:Math.round(manifest.bleed.x*density/manifest.scale),y:Math.round(manifest.bleed.y*density/manifest.scale)}}
    const rect=plateRect(local,sampled,row)
    if(!rect)return null
    return {...sampled,residentPose:true,paintPlate(target){
      try{
        if(!bitmap(row,f.phase==='exit' && q<=beats.leanEnd))return false
        target.drawImage(surface,0,0,row[4],row[5],...rect)
        return true
      }catch(_){resetSurface();surfaceRetry=Date.now()+3000;return false}
    }}
  }
  function resetSurface(){
    if(surface)try{surface.width=1;surface.height=1}catch(_){/* The native context may already be gone. */}
    surface=ctx=image=pixels=last=null
    for(const buffer of [lean,pivot,walk])buffer.image=buffer.pixels=undefined
  }
  function trim(){
    resetSurface()
    for(const cached of pages.keys())if(cached!==desired[0])pages.delete(cached)
    desired=[];nearby=[];previousPlan=''
  }
  function dispose(){disposed=true;trim();pages.clear();desired=[]}
  // Budget both the native surface and all optional ImageData. A low-memory
  // client still gets the highest-return pivot optimization.
  function budget(profile){
    capacity=profile.tier==='low' ? 2 : profile.tier==='balanced' ? 5 : manifest.packs.length
    narrow=profile.tier!=='low'
    if(!narrow)walk.image=walk.pixels=undefined
    const sizes=manifest.packs.map(p=>p.bytes).sort((a,b)=>b-a)
    const bytes=sizes.slice(0,capacity).reduce((sum,n)=>sum+n,0)+maxWidth*maxHeight*8+
      maxWidth*(leanHeight+pivotHeight)*4+(narrow ? walk.w*walk.h*4 : 0)
    return {...profile,cacheBytes:Math.max(4*1024*1024,profile.cacheBytes-bytes)}
  }
  return {warm,prepare,lookup,trim,dispose,budget}
}
module.exports={makeResidentMotion,unpackPose,preloadEntry}
