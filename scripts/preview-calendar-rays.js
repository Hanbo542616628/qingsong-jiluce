// Render the packaged home-control artwork over three live room views,
// cropped to the HUD at two device pixels per logical pixel.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const assert=require('node:assert/strict')
const {renderScene,createPoseCache}=require('../miniprogram/scene')
const {makeHomeControls}=require('../miniprogram/scene/home-controls')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas,Image,GifEncoder}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const mini=path.resolve(__dirname,'../miniprogram'),out=path.resolve(__dirname,'../previews/v2')
const setSource=Object.getOwnPropertyDescriptor(Image.prototype,'src').set

async function main(){
  const loads=[],controls=makeHomeControls({createImage(){
    const image=new Image()
    Object.defineProperty(image,'src',{set(file){
      loads.push(new Promise((resolve,reject)=>{
        const onload=this.onload
        this.onload=()=>{onload();resolve()}
        this.onerror=reject
        setSource.call(this,fs.readFileSync(path.join(mini,file)))
      }))
    }})
    return image
  }})
  await Promise.all(loads)
  assert.equal(loads.length,7)
  const views=[7,4,6],caches=views.map(()=>createPoseCache(createCanvas,2))
  const w=450,h=208,gap=6,width=w*views.length+gap*(views.length-1)
  const crop=createCanvas(w,h),c=crop.getContext('2d')
  const sheet=createCanvas(width,h),s=sheet.getContext('2d')
  const compare=createCanvas(width,2*h+gap),pair=compare.getContext('2d')
  const gif=new GifEncoder(width,h,{repeat:0,quality:5})
  s.fillStyle=pair.fillStyle='#f8ecd4'
  pair.fillRect(0,0,width,compare.height)
  c.scale(2,2)
  function paint(time,unread){
    s.fillRect(0,0,width,h)
    views.forEach((roomId,i)=>{
      const frame={width:390,height:844,phase:'idle',progress:0,roomId,fixtureId:roomId,
        orbitTime:2.5+.25*Math.sin(time*Math.PI/1.1),time,phaseTime:time,timingVersion:12}
      renderScene(c,frame,null,caches[i])
      controls.draw(c,frame,{top:30,muted:false,unread})
      s.drawImage(crop,i*(w+gap),0)
    })
  }
  for(let i=0;i<55;i++){
    paint(i*.04,true)
    const data=s.getImageData(0,0,width,h).data
    gif.addFrame(new Uint8Array(data.buffer,data.byteOffset,data.byteLength),width,h,{delay:40})
  }
  paint(1.1,true);pair.drawImage(sheet,0,0)
  paint(1.1,false);pair.drawImage(sheet,0,h+gap)
  fs.writeFileSync(path.join(out,'calendar-rays.gif'),gif.finish())
  fs.writeFileSync(path.join(out,'calendar-rays.png'),compare.toBuffer('image/png'))
  controls.dispose()
  console.log('Calendar light, 55 frames and three room crops, '+out)
}
main().catch(err=>{console.error(err);process.exitCode=1})
