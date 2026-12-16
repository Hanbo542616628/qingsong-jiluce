// Render the actual automatic gesture preview, cropped to compare the five
// surfaces side by side. No journal or real user data is used here.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const paths=[process.cwd(),path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
const {Image,createCanvas,GifEncoder}=require(require.resolve('@napi-rs/canvas',{paths}))
const {portraits}=require('../miniprogram/scene/period-portraits')
const {cue,CUE_DELAY}=require('../miniprogram/scene/period-pond')
const {names}=require('../miniprogram/scene/period-themes')
const art=require('../miniprogram/periodArt/marker')
const setSource=Object.getOwnPropertyDescriptor(Image.prototype,'src').set
const node={createImage(){
  const img=new Image()
  Object.defineProperty(img,'src',{set(src){
    setSource.call(this,fs.readFileSync(path.join(__dirname,'../miniprogram',src)))
  }})
  return img
}}

async function main(){
  const panels=['08','13','14','15','16'].map(name=>
    portraits(node,390,844,names.indexOf(name),()=>art,()=>true))
  for(let i=0;!panels.every(p=>p.ready());i++){
    if(i>200)throw Error('Could not load all portraits')
    await new Promise(resolve=>setTimeout(resolve,10))
  }
  const w=234,h=258
  const strip=createCanvas(panels.length*w,h),c=strip.getContext('2d')
  const gif=new GifEncoder(strip.width,h,{repeat:0,quality:8})
  const output=path.join(__dirname,'../previews/v2/period-motifs.gif')
  for(let i=0;i<89;i++){
    const t=i*.06-CUE_DELAY
    panels.forEach((p,j)=>{
      c.save()
      c.beginPath();c.rect(j*w,0,w,h);c.clip()
      // Include the full width so the guidance beside the print stays in view.
      c.translate(j*w,0);c.scale(.6,.6);c.translate(0,-212)
      p.paint(c,{time:CUE_DELAY+t,burst:0,pain:0,amount:2,color:2,lift:0,dx:0,dy:0,hint:cue(t)})
      c.restore()
    })
    const bytes=c.getImageData(0,0,strip.width,h).data
    gif.addFrame(new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength),strip.width,h,{delay:60})
  }
  panels.forEach(p=>p.close())
  fs.writeFileSync(output,gif.finish())
  console.log(output)
}
main().catch(e=>{console.error(e);process.exitCode=1})
