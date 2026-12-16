// Sample the same camera, offscreen blur and cloud lettering as the phone.
const path=require('node:path')
const fs=require('node:fs')
const os=require('node:os')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas,GifEncoder}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const {renderScene,createPoseCache}=require('../miniprogram/scene')
const {createFlow,ENTER_MS,SCULPT_AT_MS}=require('../miniprogram/flow')
const {forHeight}=require('../miniprogram/summit-clock')
const out=path.join(__dirname,'../previews/v2')
const w=252,h=520,gap=10

function take(size,consistency){
  const flow=createFlow(),finish=ENTER_MS+3000,tap=finish+SCULPT_AT_MS+600
  flow.start(0)
  for(const at of [ENTER_MS+50,ENTER_MS+1350]){flow.press(at);flow.lift(at+620)}
  flow.finish(finish)
  flow.setStool({height:size,consistency},tap-600);flow.confirm(tap)
  const canvas=createCanvas(w,h),ctx=canvas.getContext('2d'),cache=createPoseCache(createCanvas,1)
  return ms=>{
    const f=flow.frame(tap+forHeight(size).reportAt+ms)
    renderScene(ctx,{...f,width:w,height:h,roomId:4,fixtureId:4},null,cache)
    return canvas
  }
}

const board=createCanvas(4*(w+gap)+gap,2*(h+gap)+gap)
const c=board.getContext('2d')
c.fillStyle='#f8f2e6';c.fillRect(0,0,board.width,board.height)
const shot=take(0,-1)
for(const [i,ms] of [-1380,-1000,-760,-565,-390,-120,440,1650].entries())
  c.drawImage(shot(ms),gap+(i%4)*(w+gap),gap+Math.floor(i/4)*(h+gap))
fs.writeFileSync(path.join(out,'summit-peak-exit.png'),board.toBuffer('image/png'))

const frame=take(0,-1),gif=new GifEncoder(w,h,{quality:5,repeat:0})
for(let ms=-1750;ms<=1750;ms+=50) {
  const pixels=frame(ms).getContext('2d').getImageData(0,0,w,h).data
  gif.addFrame(new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength),w,h,
    {delay:ms===1750 ? 820 : 50})
}
fs.writeFileSync(path.join(out,'summit-peak-exit.gif'),gif.finish())
