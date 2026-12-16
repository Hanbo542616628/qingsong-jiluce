const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const load=name=>require(require.resolve(name,{paths:[process.cwd(),bundled]}))
const {createCanvas}=load('@napi-rs/canvas')
const sharp=load('sharp')
const {drawSummit}=require('../miniprogram/scene/summit')
const {drawSkyReport}=require('../miniprogram/scene/summit-report')
const {summitBeats:b}=require('../miniprogram/summit-clock')
const folder=path.resolve(__dirname,'../previews/v2')
const frame={width:390,height:844,phase:'confirm',elapsed:17,effortCount:5,meanMs:840,
  stool:{height:0,consistency:0}}
const progress=ms=>b.reportIn+ms/b.durationMs

// Read the actual raster rows against a transparent background so the clouds
// that remain in motion behind the score cannot cause false differences.
const isolated=createCanvas(frame.width,frame.height).getContext('2d')
function pixels(age) {
  isolated.clearRect(0,0,frame.width,frame.height)
  drawSkyReport(isolated,frame,progress(age),createCanvas)
  return [[304,95],[401,72],[475,75]].map(([y,h])=>
    Buffer.from(isolated.getImageData(0,y,frame.width,h).data))
}
for(const [a,b,changed] of [[210,378,[true,true,true]],[810,980,[false,true,true]],
  [1240,1440,[false,false,true]],[1650,6149,[false,false,false]]]) {
  const old=pixels(a),next=pixels(b)
  assert.deepEqual(old.map((v,i)=>!v.equals(next[i])),changed,'unexpected movement at '+a+' / '+b+' ms')
}
console.log('The actual raster rows stopped independently; the final score is pixel-stable for 4.5 seconds.')

const view=createCanvas(frame.width,frame.height),ctx=view.getContext('2d')
function draw(age) {
  const p=progress(age)
  drawSummit(ctx,{...frame,time:10+p*b.durationMs/1000},p,createCanvas)
}
async function writePreviews() {
  const shots=[[210,'时长揭晓中'],[865,'时长定格 · 揭晓次数'],[1280,'次数定格 · 揭晓平均'],[1680,'全部定格']]
  const sheet=createCanvas(shots.length*290+10,334),g=sheet.getContext('2d')
  g.fillStyle='#f0eade';g.fillRect(0,0,sheet.width,sheet.height)
  g.font='bold 16px "Microsoft YaHei", sans-serif';g.textBaseline='middle'
  for(const [i,[age,title]] of shots.entries()){
    draw(age)
    const x=10+i*290
    g.fillStyle='#443d42';g.fillText((age/1000).toFixed(2)+' 秒 · '+title,x,24)
    g.drawImage(view,0,212,390,390,x,44,280,280)
  }
  fs.writeFileSync(path.join(folder,'summit-score-roll.png'),sheet.toBuffer('image/png'))
  const size=320,frameCount=61,frames=[]
  const crop=createCanvas(size,size),out=crop.getContext('2d')
  for(let i=0;i<frameCount;i++) {
    draw(i*1000/24)
    out.drawImage(view,0,212,390,390,0,0,size,size)
    frames.push(Buffer.from(out.getImageData(0,0,size,size).data))
  }
  await sharp(Buffer.concat(frames),{raw:{width:size,height:size*frameCount,pageHeight:size,channels:4}})
    .gif({loop:0,delay:Array.from({length:frameCount},(_,i)=>i===frameCount-1?1600:40),
      effort:4,dither:0.35}).toFile(path.join(folder,'summit-score-roll.gif'))
}
writePreviews().catch(error=>{console.error(error);process.exitCode=1})
