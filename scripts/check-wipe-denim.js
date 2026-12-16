// Inspect the shipped alpha channel from the waistband all the way past the
// hem. A detached stitch beyond a transparent gap is visible on dyed tiles.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {brotliDecompressSync}=require('node:zlib')
const {shot,projection}=require('../miniprogram/scene/camera')
const {pose}=require('../miniprogram/scene/anatomy')
const {jeanWaist}=require('../miniprogram/scene/garment')
const {beats}=require('../miniprogram/exit-beats')
const {unpackPose}=require('../miniprogram/scene/resident-motion')
const {closeupRect}=require('../miniprogram/scene/wipe-closeup')
const art=require('../miniprogram/scene/wipe-closeup-data')
const root=path.join(__dirname,'../miniprogram')
// A compact preview uses per-pose densities; validate its actual bytes too.
const residentRoot=process.argv[2] ? path.resolve(process.argv[2]) : root
const deps=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const sharp=require(require.resolve('sharp',{paths:[root,deps]}))
const pad=n=>String(n).padStart(2,'0')
const sources=['motion-plates','clear-motion-data','resident-motion-data']
const manifests=sources.map((name,i)=>require(path.join(i===2?residentRoot:root,'scene',name)))

function garmentRays(f){
  const s=shot(f),cam=projection(s.cam,f.width,f.height),r=pose(s.actor,f)
  const p=cam.forActor(r.world([0,0,0]),r.yaw),waist=jeanWaist(r),rays=[]
  // Cover the entire visible width of the central panel into both rolled
  // cuffs, including the outer edge where a too-long stitch used to float.
  for(let i=0;i<=300;i++){
    const u=-.58+1.16*i/300,near=waist.panel(u,-1,1)
    near[2]-=.8+2.1*u*u
    rays.push([p(waist.rim(u,1)),p(near)])
  }
  return rays
}
function probe(rays,alpha){
  let missing=0,detached=0,samples=0
  for(const [a,b] of rays){
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
    if(length<5)continue
    let leftFabric=false
    for(let d=2;d<=length+8;d+=.5){
      const value=alpha(a[0]+dx*d/length,a[1]+dy*d/length)
      samples++
      if(d<length-2 && value<112)missing++
      if(value<72)leftFabric=true
      else if(leftFabric && value>210)detached++
    }
  }
  return {samples,missing,detached}
}
function pixel(bytes,w,h,x,y){
  // Canvas filters between adjacent texel centres. A nearest-neighbour
  // diagonal ray can jump back across a perfectly solid staircase edge.
  x-=.5;y-=.5
  const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
  if(a<0 || b<0 || a+1>=w || b+1>=h)return 0
  const at=(b*w+a)*4+3
  return (bytes[at]*(1-u)+bytes[at+4]*u)*(1-v)+
    (bytes[at+w*4]*(1-u)+bytes[at+w*4+4]*u)*v
}
async function pixels(i,row,stores){
  const m=manifests[i],folder='pack'+pad(row[0])
  if(i===2){
    const file=path.join(residentRoot,m.packs[row[0]].file.slice(1))
    if(!stores.has(file)){stores.clear();stores.set(file,brotliDecompressSync(fs.readFileSync(file)))}
    const raw=new Uint8Array(row[4]*row[5]*4)
    if(!unpackPose(stores.get(file),row,new Uint32Array(raw.buffer),row[4],new Uint32Array(256)))
      throw Error('Incomplete resident pose')
    const density=row[8] || m.scale
    return (x,y)=>pixel(raw,row[4],row[5],x*density-row[2],y*density-row[3])
  }
  const file=path.join(root,i===0?'motion':m.assetRoot,folder,row[1])
  if(!stores.has(file)){
    stores.clear()
    const input=i===0?brotliDecompressSync(fs.readFileSync(file)):file
    stores.set(file,await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true}))
  }
  const {data,info}=stores.get(file)
  return (x,y)=>pixel(data,info.width,info.height,x*m.scale-row[2]+(i===1?row[7]:0),
    y*m.scale-row[3]+(i===1?row[8]:0))
}
async function run(){
  const caches=manifests.map(()=>new Map()),score=new Map()
  const native=await Promise.all([art.low,art.normal].map(async tile=>({tile,data:
    await sharp(path.join(root,tile.src.slice(1))).ensureAlpha().raw().toBuffer()})))
  for(const [id,row] of manifests[0].streams.exit.frames.entries()){
    if(!row || row[6]>beats.swingEnd)continue
    const f={width:440,height:956,timingVersion:12,phase:'exit',progress:row[6],phaseTime:id/60}
    const rays=garmentRays(f),checks=[]
    for(const [i,m] of manifests.entries()){
      const alpha=await pixels(i,m.streams.exit.frames[id],caches[i])
      checks.push([sources[i],alpha])
    }
    if(f.progress>=beats.leanEnd){
      const cam=shot(f).cam,co=Math.cos(cam.roll),si=Math.sin(cam.roll)
      for(const {tile,data} of native){
        const [rx,ry,w,h]=closeupRect(f,cam,tile)
        checks.push([tile.src,(x,y)=>{
          x-=f.width/2;y-=f.height*.36
          return pixel(data,tile.w,tile.h,(x*co+y*si-rx)*tile.w/w,(-x*si+y*co-ry)*tile.h/h)
        }])
      }
    }
    for(const [name,alpha] of checks){
      const result=probe(rays,alpha),tot=score.get(name)||{poses:0,samples:0,missing:0,detached:0}
      for(const key of Object.keys(result))tot[key]+=result[key]
      tot.poses++;score.set(name,tot)
      if(result.missing||result.detached)throw Error(name+' pose '+id+' '+JSON.stringify(result))
    }
  }
  console.table(Object.fromEntries(score))
}
run().catch(error=>{console.error(error);process.exitCode=1})
