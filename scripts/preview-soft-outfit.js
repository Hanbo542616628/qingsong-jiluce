// Render the original and revised garments at matching visit times.
// node scripts/preview-soft-outfit.js <extracted previous project>
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const root=path.resolve(__dirname,'..')
if(!process.argv[2])throw Error('Pass the previous project directory')
const width=390,height=844,panel=236,portrait=Math.round(panel*height/width),gap=10,bar=32
const sheet=createCanvas(3*(panel+gap)+gap,2*(portrait+bar+gap))
const ctx=sheet.getContext('2d')
ctx.fillStyle='#f4efe3';ctx.fillRect(0,0,sheet.width,sheet.height)
ctx.font='bold 16px "Microsoft YaHei",sans-serif';ctx.fillStyle='#362e40'
for(const [row,source] of [path.resolve(process.argv[2]),root].entries()){
  const {createFlow,ENTER_MS}=require(path.join(source,'miniprogram/flow'))
  const {entryTimeAtPose}=require(path.join(source,'miniprogram/entry-timing'))
  const {renderScene}=require(path.join(source,'miniprogram/scene'))
  const flow=createFlow(),scene=createCanvas(width,height),ink=scene.getContext('2d')
  const down=ENTER_MS+1200
  assert.ok(flow.start(0))
  const poses=[['弯腰拉裤',entryTimeAtPose(.69)],['坐稳',down-500],['长按用力',down+400]]
  for(const [col,[title,time]] of poses.entries()){
    if(col===2)assert.ok(flow.press(down))
    ink.reset()
    renderScene(ink,{...flow.frame(time),width,height,roomId:5,fixtureId:5})
    const x=gap+col*(panel+gap),y=row*(portrait+bar+gap)
    ctx.fillText((row?'本版':'上一版')+' · '+title,x,y+22)
    ctx.drawImage(scene,x,y+bar,panel,portrait)
  }
}
const out=path.join(root,'previews/v2/soft-outfit.png')
fs.writeFileSync(out,sheet.toBuffer('image/png'))
console.log(out)
