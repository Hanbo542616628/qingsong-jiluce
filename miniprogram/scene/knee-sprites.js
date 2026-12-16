const artwork=require('./knee-art-data')
const mountKnees=()=>require.async('../motion/knees/marker')
const mountLightKnees=()=>require.async('../motion/knees-low/marker')

// Apply horizontal runs to one side on the original camera grid. Unchanged
// runs leave the neutral reference intact, including fully transparent holes
// between the shirt, the jeans and the legs.
function paintRuns(art,bytes,colors,range,half,pixels){
  let p=range[0],x=0,at=half*art.width/2
  const width=art.width/2,end=range[1]
  while(p<end){
    const code=bytes[p++],count=(code&127)*256+bytes[p++]
    if(!count || x+count>width || at+count>pixels.length)throw Error('Invalid knee run')
    if(code&128){
      const tone=bytes[p++]*65536+bytes[p++]*256+bytes[p++]
      if(tone>=colors.length)throw Error('Invalid knee colour')
      const value=colors[tone]
      if(count===1)pixels[at]=value
      else pixels.fill(value,at,at+count)
    }
    x+=count;at+=count
    if(x===width){x=0;at+=width}
  }
  if(p!==end || x!==0 || at!==(art.height-art.top)*art.width+half*width)throw Error('Incomplete knee pose')
}

function makeKneeSprites(platform,mount=mountKnees,mountLight=mountLightKnees){
  if(!platform || !platform.createOffscreenCanvas || !platform.getFileSystemManager)return null
  let fs
  try{fs=platform.getFileSystemManager()}catch(_){return null}
  if(!fs || !fs.readCompressedFile)return null
  let art=artwork.normal,surface,ctx,image,pixels,base,colors,bytes,loading=false,serial=0,retryAt=0
  let lastLeft=-1,lastRight=-1
  function clear(){
    serial++;loading=false
    if(surface)try{surface.width=surface.height=1}catch(_){}
    surface=ctx=image=pixels=base=bytes=colors=null
    lastLeft=lastRight=-1
  }
  function failed(){clear();retryAt=Date.now()+5000}
  async function load(){
    const ticket=serial
    loading=true
    try{
      await (art===artwork.low ? mountLight() : mount())
      if(ticket!==serial)return
      const {data}=await new Promise((success,fail)=>fs.readCompressedFile({
        filePath:art.file.slice(1),compressionAlgorithm:'br',success,fail
      }))
      if(ticket!==serial)return
      if(!data || data.byteLength!==art.bytes)throw Error('Incomplete knee poses')
      colors=new Uint32Array(data,0,art.colors)
      bytes=new Uint8Array(data,art.colors*4)
      const height=art.height-art.top
      surface=platform.createOffscreenCanvas({type:'2d',width:art.width,height})
      ctx=surface.getContext('2d')
      image=ctx.createImageData ? ctx.createImageData(art.width,height) : ctx.getImageData(0,0,art.width,height)
      pixels=new Uint32Array(image.data.buffer,image.data.byteOffset,image.data.byteLength/4)
      base=new Uint32Array(pixels.length)
      for(let half=0;half<2;half++)paintRuns(art,bytes,colors,art.base[half],half,base)
    }catch(_){if(ticket===serial)failed()}
    finally{if(ticket===serial)loading=false}
  }
  function warm(f){
    if(!f)return
    if(f.phase!=='seated'){
      if(surface || loading)clear()
      return
    }
    // Most visits never need the five-minute fidget. Reserve its texture
    // only on a long visit, before the motion begins.
    if((f.elapsed>=275 || f.numb) && !surface && !loading && Date.now()>=retryAt &&
        !f.roomDrag && !f.heldPose && !f.pressed && !f.release && !f.impact)load()
  }
  function draw(target,cam,motion){
    if(!surface || !base)return false
    const index=v=>Math.round(Math.max(0,Math.min(1,(v+1)*.5))*art.steps)
    // The wearer's right knee appears to the right of screen centre.
    const left=index(motion.tremorRight),right=index(motion.tremorLeft)
    try{
      if(lastLeft!==left || lastRight!==right){
        pixels.set(base)
        paintRuns(art,bytes,colors,art.frames[0][left],0,pixels)
        paintRuns(art,bytes,colors,art.frames[1][right],1,pixels)
        ctx.putImageData(image,0,0)
        lastLeft=left;lastRight=right
      }
      const scale=cam.k/art.k
      target.drawImage(surface,(cam.w-art.width*scale)/2,
        (cam.h-art.height*scale)*.325+art.top*scale,art.width*scale,(art.height-art.top)*scale)
      return true
    }catch(_){failed();return false}
  }
  function budget(profile){
    const next=profile.tier==='low' ? artwork.low : artwork.normal
    if(next!==art){clear();art=next}
  }
  return {warm,draw,budget,trim(){clear();retryAt=Date.now()+5000},dispose:clear}
}
module.exports={makeKneeSprites,paintRuns}
