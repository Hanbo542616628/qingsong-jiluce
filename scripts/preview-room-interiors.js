// Render the same native scene code as the room page, with no offline art substitution.
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const assert=require('node:assert/strict')
const {renderScene}=require('../miniprogram/scene')
const {names}=require('../miniprogram/scene/rooms')
const {createFlow,ENTER_MS}=require('../miniprogram/flow')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const target=path.join(__dirname,'../previews/v2/room-interiors')
fs.mkdirSync(target,{recursive:true})

const flow=createFlow()
const width=390,height=844
const idle=flow.frame(0)
flow.start(0)
const entry=flow.frame(ENTER_MS*.32)
const seated=flow.frame(ENTER_MS+300)
for(const [key,base] of [['idle',idle],['enter',entry],['seated',seated]]){
  assert.equal(base.phase,key)
  const w=236,h=511,gap=12,label=30
  const sheet=createCanvas((w+gap)*5+gap,(h+label+gap)*2+gap)
  const g=sheet.getContext('2d')
  g.fillStyle='#eff0e6';g.fillRect(0,0,sheet.width,sheet.height)
  g.font='bold 17px "Microsoft YaHei", sans-serif'
  for(let id=0;id<names.length;id++){
    const canvas=createCanvas(width,height),c=canvas.getContext('2d')
    renderScene(c,{...base,width,height,roomId:id,fixtureId:id,festival:null})
    const n=String(id).padStart(2,'0')
    const alpha=c.getImageData(0,0,width,height).data
    for(let y=2;y<height;y+=19)for(let x=2;x<width;x+=19)assert.equal(alpha[(y*width+x)*4+3],255,'missing room pixel '+key+n)
    fs.writeFileSync(path.join(target,n+'-'+key+'.png'),canvas.toBuffer('image/png'))
    if(!id)continue // The original room has its own reference frame.
    const x=gap+((id-1)%5)*(w+gap),y=gap+Math.floor((id-1)/5)*(h+label+gap)
    g.drawImage(canvas,x,y,w,h)
    g.fillStyle='#324844';g.fillText(n+'  '+names[id],x,y+h+22)
  }
  const file=path.join(target,key+'.jpg')
  fs.writeFileSync(file,sheet.toBuffer('image/jpeg',92))
  console.log(file)
}

const orbitSheet=createCanvas(754,780)
const g=orbitSheet.getContext('2d')
g.fillStyle='#eff0e6';g.fillRect(0,0,754,780)
g.font='bold 13px "Microsoft YaHei", sans-serif'
const sampleRooms=[0,4,5,10]
for(let i=0;i<sampleRooms.length;i++){
  const id=sampleRooms[i],col=i*184+10
  for(let j=0;j<2;j++){
    const cam=createCanvas(390,844),c=cam.getContext('2d')
    const orbitTime=(Math.PI/2+j*Math.PI-.46)*52/(2*Math.PI)
    renderScene(c,{...idle,roomId:id,fixtureId:id,width:390,height:844,orbitTime,festival:null})
    const y=8+j*385
    g.drawImage(cam,col,y,167,362)
    g.fillStyle='#324844';g.fillText(names[id]+' · '+(j?'左侧':'右侧'),col,y+379)
  }
}
fs.writeFileSync(path.join(target,'orbit.jpg'),orbitSheet.toBuffer('image/jpeg',92))

// Keep all ten suites in the same four camera positions for review. Each
// half-sheet can be read without reducing the individual frames to icons.
const festivalKeys=['spring','lantern','dragon','moon','christmas','newyear']
const shots=[['左端',(Math.PI*1.5-.46)*52/(2*Math.PI)],['正面',(Math.PI-.46)*52/(2*Math.PI)],
  ['首页',0],['右端',(Math.PI*.5-.46)*52/(2*Math.PI)]]
for(const seasonal of [false,true])for(const first of [1,6]){
  const thumbW=160,thumbH=346,m=10,caption=24
  const sheet=createCanvas((thumbW+m)*4+m,(thumbH+caption+m)*5+m)
  const c=sheet.getContext('2d')
  c.fillStyle='#f1eee5';c.fillRect(0,0,sheet.width,sheet.height)
  c.font='bold 13px "Microsoft YaHei", sans-serif';c.fillStyle='#324844'
  for(let id=first;id<first+5;id++)for(let i=0;i<shots.length;i++){
    const [label,orbitTime]=shots[i],canvas=createCanvas(width,height)
    renderScene(canvas.getContext('2d'),{...idle,width,height,roomId:id,fixtureId:id,orbitTime,
      festival:seasonal?festivalKeys[id%festivalKeys.length]:null})
    const x=m+i*(thumbW+m),y=m+(id-first)*(thumbH+caption+m)
    c.drawImage(canvas,x,y,thumbW,thumbH);c.fillText(names[id]+' · '+label,x,y+thumbH+17)
  }
  const group=first===1?'01-05':'06-10'
  fs.writeFileSync(path.join(target,(seasonal?'festival-':'rooms-')+group+'.jpg'),sheet.toBuffer('image/jpeg',92))
}
