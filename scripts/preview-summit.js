const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const { createCanvas } = require(require.resolve('@napi-rs/canvas', { paths:[process.cwd(), bundled] }))
const { renderScene,createPoseCache } = require('../miniprogram/scene')
const clock = require('../miniprogram/summit-clock')

const summitTime = p => clock.launchMs + clock.summitBeats.durationMs*p
const descent=process.argv.includes('--descent')
const shots = descent ? [[0,'点击确认时的塑形视角'],
  [clock.roomBlendStart-70,'镜头回拉'],[clock.roomStart+100,'回到同一高度 · 悬停'],
  [clock.fallStart+760,'随下落的镜头回望坐便'],[clock.contact+110,'溅起水花'],[clock.press+190,'手压盖板']]
  : [[clock.launchMs+350,'落在山脚'],[clock.launchMs+1580,'贴山起步'],
  [clock.launchMs+3210,'沿山壁加速'],[clock.launchMs+3740,'穿过层云'],
  [clock.launchMs+5280,'在山尖前减速'],[summitTime(clock.summitBeats.reportFull),'云朵蹲报']]
const width=258,height=488,gap=10,header=35
const scene=createCanvas(width,height),ctx=scene.getContext('2d')
const cache=createPoseCache(createCanvas,1,1)
const sheet=createCanvas(3*(width+gap)+gap,2*(height+header+gap)+gap)
const board=sheet.getContext('2d')
board.fillStyle='#f6f1e7';board.fillRect(0,0,sheet.width,sheet.height)
board.font='bold 17px "Microsoft YaHei",sans-serif';board.textBaseline='middle'
for(const [i,[ms,label]] of shots.entries()) {
  const f={width,height,time:10+ms/1000,phase:ms===0?'sculpt':'confirm',phaseTime:ms/1000,
    progress:ms/clock.duration,timingVersion:12,interactiveStool:true,visibleClosure:true,
    elapsed:17,effortCount:2,meanMs:680,orbitTime:0,roomId:0,fixtureId:0,
    stool:{height:0,consistency:-1},stoolSelection:{height:0,consistency:-1}}
  renderScene(ctx,f,null,cache)
  const x=gap+(i%3)*(width+gap),y=gap+Math.floor(i/3)*(height+header+gap)
  board.fillStyle='#483b42';board.fillText(label,x,y+header/2)
  board.drawImage(scene,x,y+header)
}
const filename=path.join(__dirname,'../previews/v2/',descent?'summit-descent.png':'summit-sequence.png')
fs.writeFileSync(filename,sheet.toBuffer('image/png'));console.log(filename)
