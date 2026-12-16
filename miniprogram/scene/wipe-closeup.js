const {beats}=require('../exit-beats')
const {wearerVersion}=require('../entry-timing')
const {shot}=require('./camera')
const {loadCanvasImage}=require('./packed-image')
const {canResize}=require('../services/render-budget')
const art=require('./wipe-closeup-data')

// Between the lean and rise the model and eye are stationary. The only
// changing projection is a roll around (width/2, height*.36), shared by the
// tiles, slippers and the wearer. One lossless image covers both swing limits.
function closeupRect(f,cam,tile){
  const ref=shot({...f,width:art.width,height:art.height,progress:beats.leanEnd}).cam
  const ratio=cam.k/ref.k,px=f.width/2,py=f.height*.36
  const x=px+(tile.x/tile.scale-art.width/2)*ratio
  const y=f.height*cam.center+(tile.y/tile.scale-art.height*cam.center)*ratio
  const w=tile.w*ratio/tile.scale,h=tile.h*ratio/tile.scale
  const co=Math.cos(cam.roll),si=Math.sin(cam.roll)
  // The source top is the transparent sky above the toes. On wide screens
  // check the two cropped sides and bottom in the unbanked coordinate system.
  for(const sx of [0,f.width])for(const sy of [0,f.height]){
    const X=px+(sx-px)*co+(sy-py)*si,Y=py-(sx-px)*si+(sy-py)*co
    if(X<x+1 || X>x+w-1 || Y>y+h-1)return null
  }
  return [x-px,y-py,w,h]
}

// The 8.5-degree swing only sees the centre of the oversized PNG. Keep a
// single integer source window for the whole swing. Its two-pixel gutter
// stays outside the viewport even when the bilinear taps cross a texel.
function sourceWindow(frame,cam,tile,[x,y,w,h]){
  const sx=w/tile.w,sy=h/tile.h
  const bank=Math.max(.15,Math.abs(Math.sin(cam.roll)))
  const half=frame.width*.5,below=frame.height*.64
  const reach=half+below*bank
  const left=Math.max(0,Math.floor((-reach-x)/sx)-2)
  const right=Math.min(tile.w,Math.ceil((reach-x)/sx)+2)
  const bottom=Math.min(tile.h,Math.ceil((below+half*bank-y)/sy)+2)
  return [left,0,right-left,bottom,x+left*sx,y,(right-left)*sx,bottom*sy]
}

function matches(image,tile){
  try{
    const {width,height}=image
    return (width==null || width===tile.w) && (height==null || height===tile.h)
  }catch(_){return false}
}

// A decoded image can be a black or transparent placeholder on first
// upload. Test the real 2D blend path only beneath a quiet opaque repaint.
// The first swatch calibrates readback, the next lies between the legs,
// the third is blue denim. No screen reads occur during camera movement.
function prime(ctx,image,tile){
  const x=tile.w>>1
  if(!ctx.getImageData || !ctx.setTransform || !ctx.fillRect || !ctx.save || !ctx.restore){
    ctx.drawImage(image,x,tile.h>>2,2,2,0,0,2,2)
    return true
  }
  ctx.save()
  try{
    ctx.setTransform(1,0,0,1,0,0)
    ctx.fillStyle='#ce4b87'
    ctx.fillRect(0,0,6,2)
    ctx.drawImage(image,x,tile.h>>1,2,2,2,0,2,2)
    ctx.drawImage(image,x,tile.h>>2,2,2,4,0,2,2)
    let data
    try{data=ctx.getImageData(0,0,6,2).data}catch(_){return true}
    if(!data || data.length<24 || data[0]<170 || data[1]>112 || data[3]<230)return false
    return Math.abs(data[8]-data[0])<16 && Math.abs(data[9]-data[1])<16 &&
      Math.abs(data[10]-data[2])<16 && data[19]>230 && data[18]>data[16]+12 && data[17]>32
  }finally{ctx.restore()}
}

function makeWipeCloseup(canvas,mount=()=>require.async('../motion/wipe/marker')){
  let tile=null,ready=null,primed=false,loading=false,disposed=false,retryAt=0,request=0
  function load(){
    if(!tile || ready || loading || disposed || Date.now()<retryAt)return
    loading=true
    const ticket=request,selected=tile
    Promise.resolve().then(mount).then(()=>{
      if(ticket!==request || disposed)return null
      return loadCanvasImage(canvas,selected.src)
    }).then(image=>{
      if(ticket!==request || disposed)return
      loading=false
      if(matches(image,selected))ready=image
      else retryAt=Date.now()+3000
    },()=>{if(ticket===request){loading=false;retryAt=Date.now()+3000}})
  }
  function trim(){
    request++
    ready=null;primed=false;loading=false;retryAt=0
  }
  function rejectTexture(){
    trim()
    retryAt=Date.now()+3000
  }
  function budget(profile){
    const next=profile.tier==='low' ? art.low : art.normal
    if(tile!==next){trim();tile=next}
    return {...profile,cacheBytes:Math.max(4*1024*1024,profile.cacheBytes-next.w*next.h*4)}
  }
  function prepare(frame,underpaint){
    if(disposed)return null
    if(frame.phase==='idle' || frame.phase==='seated' ||
      (frame.phase==='exit' && frame.progress<=beats.swingEnd))load()
    // Native image.onload need not upload a texture until its first draw.
    // Prime the small swatches underneath a full opaque, stationary room
    // repaint, never in the middle of the moving lean or a held swipe.
    if(ready && !primed && underpaint && (frame.phase==='idle' || frame.phase==='seated') &&
        !frame.departure && frame.fixtureHop==null && canResize(frame,false)){
      try{primed=prime(underpaint,ready,tile)}catch(_){primed=false}
      if(!primed)rejectTexture()
    }
    if(!ready || frame.phase!=='exit' || frame.progress<beats.leanEnd || frame.progress>beats.swingEnd ||
        wearerVersion(frame.timingVersion)!==art.version || frame.roomDrag || frame.heldPose)return null
    // A late decode (or a restore in mid-swing) must not replace the
    // running resident track with a texture that has never been tested.
    if(!primed && underpaint && underpaint.getImageData)return null
    const cam=shot(frame).cam,rect=closeupRect(frame,cam,tile)
    if(!rect)return null
    const image=ready,crop=sourceWindow(frame,cam,tile,rect)
    return {...frame,paintPlate(ctx){
      if(image!==ready)return false
      if(!matches(image,tile)){rejectTexture();return false}
      ctx.save()
      try{
        ctx.translate(frame.width/2,frame.height*.36)
        ctx.rotate(cam.roll)
        ctx.drawImage(image,...crop)
        return true
      }catch(_){rejectTexture();return false}
      finally{ctx.restore()}
    }}
  }
  return {prepare,budget,trim,dispose(){disposed=true;trim()}}
}
module.exports={makeWipeCloseup,closeupRect}
