// Photograph the same closeup player used by the room page. Only the
// package mount and image file access are adapted for the desktop renderer.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {renderScene} = require('../miniprogram/scene')
const {makeWipeCloseup} = require('../miniprogram/scene/wipe-closeup')
const {beats,riseClock} = require('../miniprogram/exit-beats')
const bundled = path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas,Image} = require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const mini = path.join(__dirname,'../miniprogram')
const setSource = Object.getOwnPropertyDescriptor(Image.prototype,'src').set
const canvasAdapter = {createImage() {
  const image = new Image()
  Object.defineProperty(image,'src',{set(file){setSource.call(this,fs.readFileSync(path.join(mini,file.slice(1))))}})
  return image
}}

async function preview() {
  const width=440,height=956,density=2
  const canvas=createCanvas(width*density,height*density),scene=canvas.getContext('2d')
  scene.scale(density,density)
  const gap=10,cropWidth=350,cropHeight=260,title=27
  const sheet=createCanvas(gap+3*(gap+cropWidth),gap+2*(gap+title+cropHeight))
  const g=sheet.getContext('2d')
  g.fillStyle='#f5efe2';g.fillRect(0,0,sheet.width,sheet.height)
  g.fillStyle='#433635';g.font='bold 16px "Microsoft YaHei", sans-serif'
  for(const [row,tier] of ['low','balanced'].entries()) {
    const player=makeWipeCloseup(canvasAdapter,()=>Promise.resolve())
    player.budget({tier,cacheBytes:32000000})
    const theme=[0,1][row],range=beats.swingEnd-beats.swingStart
    const moments=[beats.leanEnd,beats.swingStart+range/12,beats.swingStart+range/4]
    for(const [col,progress] of moments.entries()) {
      const time=riseClock.timeAtPose(progress)/1000
      const f={phase:'exit',progress,phaseTime:time,time,roomId:theme,fixtureId:theme,
        orbitTime:0,timingVersion:12,interactiveStool:true,width,height}
      let frame=player.prepare(f)
      for(let attempt=0;!frame && attempt<60;attempt++) {
        await new Promise(resolve=>setTimeout(resolve,10))
        frame=player.prepare(f)
      }
      if(!frame)throw Error('Missing packaged wipe image for '+tier)
      renderScene(scene,frame)
      const x=gap+col*(gap+cropWidth),y=gap+row*(gap+title+cropHeight)
      g.fillText(['轻量档','清晰档'][row]+' · '+['俯身看向地面','摆向一侧','摆向另一侧'][col],x,y+18)
      g.drawImage(canvas,0,375*density,width*density,327*density,x,y+title,cropWidth,cropHeight)
    }
    player.dispose()
  }
  const file=path.join(__dirname,'../previews/v2/wipe-phone-frames.png')
  fs.writeFileSync(file,sheet.toBuffer('image/png'))
  console.log(file)
}

preview().catch(error=>{console.error(error);process.exitCode=1})
