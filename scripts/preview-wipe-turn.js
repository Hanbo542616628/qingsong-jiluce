// Render a silent review of the phone assets. Pass the assembled preview
// folder to catch a missing package, rather than relying on the live rig.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),zlib=require('node:zlib')
const root=path.resolve(__dirname,'..')
const mini=path.resolve(process.argv.slice(2).find(arg=>arg!=='--check') || root,'miniprogram')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas,GifEncoder,Image}=require(require.resolve('@napi-rs/canvas',{paths:[root,bundled]}))
const {renderScene,createPoseCache}=require(path.join(mini,'scene'))
const {makeResidentMotion}=require(path.join(mini,'scene/resident-motion'))
const {makeWipeCloseup}=require(path.join(mini,'scene/wipe-closeup'))
const {names}=require(path.join(mini,'scene/rooms'))
const manifest=require(path.join(mini,'scene/resident-motion-data'))
const {riseClock,EXIT_MS,beats}=require(path.join(mini,'exit-beats'))

const native={
  getFileSystemManager:()=>({readCompressedFile({filePath,success}){
    const data=zlib.brotliDecompressSync(fs.readFileSync(path.join(mini,filePath)))
    success({data})
  }}),
  createOffscreenCanvas:({width,height})=>createCanvas(width,height),
  createImage(){
    const image=new Image(),set=Object.getOwnPropertyDescriptor(Image.prototype,'src').set
    Object.defineProperty(image,'src',{set(src){set.call(this,fs.readFileSync(path.join(mini,src)))}})
    return image
  }
}
// Exercise both sides of the two texture handoffs and the pivot at three
// portrait sizes. Clear the canvas every time so a previous frame cannot
// mask missing pixels. Run with --check against the assembled phone build.
async function checkAllRooms(){
 for(const [width,height,tier] of [[320,568,'low'],[390,844,'balanced'],[440,956,'high']]){
  const c=createCanvas(width,height).getContext('2d'),cache=createPoseCache(createCanvas,1)
  const resident=makeResidentMotion(native,{...manifest,loadPack:async()=>{}})
  const close=makeWipeCloseup(native,async()=>{})
  resident.budget(close.budget({tier,cacheBytes:60*1024**2}))
  let frames=0,swings=0
  const base={width,height,timingVersion:12,interactiveStool:true,plateApproach:true,pressed:false,hasPressed:true,orbitTime:0,handMotion:{},fixtureId:0}
  for(let roomId=0;roomId<names.length;roomId++){
    base.fixtureId=roomId
    const seat={...base,phase:'seated',time:3.6,phaseTime:2,progress:0,roomId}
    for(let i=0;i<(roomId===0?22:6);i++){
     close.prepare(seat,c);resident.warm(seat);await new Promise(r=>setTimeout(r,4))
    }
    renderScene(c,seat,null,cache)
    for(const ms of [0,84,274,575,735,780,799,800,811,902,940,1100,1400,1600,1910,2300,2590,2700,2719,2720,2721,2740,2790,2820,2940,3160,3260,3350,3510,3690,3720,3890,4040,4120]){
     const f={...seat,time:3.6+ms/1000,phase:'exit',phaseTime:ms/1000,progress:riseClock.poseAtTime(ms)}
     const swing=close.prepare(f,c)
     resident.warm(f,!!swing)
     await new Promise(r=>setImmediate(r))
     const frame=swing || resident.prepare(f)
     if(f.progress<=beats.turnEnd)assert.ok(frame&&frame.paintPlate,'missing actor at '+ms+' '+tier+' room '+roomId)
     if(f.progress>=beats.leanEnd&&f.progress<=beats.swingEnd){assert.ok(swing);swings++}
     c.clearRect(0,0,width,height)
     renderScene(c,frame||f,null,cache)
     const d=c.getImageData(0,0,width,height).data
     for(let i=0;i<d.length;i+=4)if(d[i+3]!==255 || (d[i]|d[i+1]|d[i+2])===0)
         throw Error(tier+' black or hole at '+ms+' pixel '+i/4+' room '+roomId)
     frames++
    }
  }
  resident.dispose();close.dispose()
  console.log('PASS',tier,width,height,frames,'frames',swings,'actual closeups, all',names.length,'locations, no black or unfilled pixels')
 }
}
async function main(){
  if(process.argv.includes('--check'))return checkAllRooms()
  const width=360,height=780,roomId=4
  const scene=createCanvas(width,height),c=scene.getContext('2d'),cache=createPoseCache(createCanvas,1)
  const gif=new GifEncoder(width,height,{repeat:0,quality:6})
  const resident=makeResidentMotion(native,{...manifest,loadPack:async()=>{}})
  const close=makeWipeCloseup(native,async()=>{})
  resident.budget(close.budget({tier:'low',cacheBytes:20*1024**2}))
  const base={width,height,roomId,fixtureId:roomId,timingVersion:12,interactiveStool:true,
    plateApproach:true,pressed:false,hasPressed:true,orbitTime:0,handMotion:{}}
  const seat={...base,phase:'seated',time:9,phaseTime:5}
  resident.warm(seat);close.prepare(seat)
  // Use the phone's upload validation on an idle seat, before the swing.
  for(let i=0;i<30;i++){
    await new Promise(resolve=>setTimeout(resolve,4))
    close.prepare(seat,c)
    resident.warm(seat)
  }
  renderScene(c,seat,null,cache)
  for(let ms=0;ms<=4160;ms+=40){
    const f={...base,phase:'exit',phaseTime:ms/1000,time:9+ms/1000,progress:riseClock.poseAtTime(ms)}
    const swing=close.prepare(f,c)
    resident.warm(f,!!swing)
    await new Promise(resolve=>setImmediate(resolve))
    const frame=swing || resident.prepare(f)
    if(ms<=beats.turnEnd*EXIT_MS)assert.ok(frame && frame.paintPlate,'missing phone pose at '+ms)
    if(f.progress>=beats.leanEnd && f.progress<=beats.swingEnd)assert.ok(swing,'missing closeup at '+ms)
    renderScene(c,frame || f,null,cache)
    const data=c.getImageData(0,0,width,height).data
    for(let i=0;i<data.length;i+=4)if(data[i+3]!==255 || (data[i]|data[i+1]|data[i+2])===0)
      assert.fail('black or missing pixel at '+ms+' ms, '+i/4)
    gif.addFrame(new Uint8Array(data.buffer,data.byteOffset,data.byteLength),width,height,
      {delay:ms===0 ? 400 : ms===4160 ? 700 : 40})
  }
  resident.dispose();close.dispose()
  const target=path.join(root,'previews/v2/visitors-wipe-turn.gif')
  fs.writeFileSync(target,gif.finish())
  console.log(target)
}
main().catch(error=>{console.error(error);process.exitCode=1})
