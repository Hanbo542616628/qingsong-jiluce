const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const {projection}=require('../miniprogram/scene/camera')
const {closeHand}=require('../miniprogram/scene/actor')
const {toilet,cover,tank,shadow}=require('../miniprogram/scene/fixtures')
const {names}=require('../miniprogram/scene/rooms')
const root=path.join(__dirname,'../previews/v2')

// Check the opaque silica/metal silhouettes side-on throughout the swing.
// Tests include the entry overshoot beyond the nominal fully open position.
const width=360,height=320
const side=projection({a:Math.PI/2,tilt:0,roll:0,x:0,y:110,z:0,k:1.2,lens:0,center:.47},width,height)
const body=createCanvas(width,height).getContext('2d'),lid=createCanvas(width,height).getContext('2d')
let clearances=0
for(let id=0;id<names.length;id++) {
  body.clearRect(0,0,width,height);tank(body,side,id)
  const d=body.getImageData(0,0,width,height).data,occupied=[]
  for(let i=3;i<d.length;i+=4)if(d[i]>205)occupied.push(i)
  assert.ok(occupied.length>40,'no flush assembly '+id)
  for(let k=0;k<=180;k++) {
    lid.clearRect(0,0,width,height);cover(lid,side,1.025*k/180,id)
    const mask=lid.getImageData(0,0,width,height).data
    assert.ok(!occupied.some(p=>mask[p]>205),'hinge intersects cistern '+id+' at step '+k)
    clearances++
  }
}
console.log(clearances+' perpendicular lid-to-cistern clearance samples')

function makeSheet(ids,poses,file) {
  const cw=254,ch=306,gap=6,columns=5,rows=Math.ceil(ids.length*poses.length/columns)
  const sheet=createCanvas(columns*(cw+gap)+gap,rows*(ch+gap)+gap),g=sheet.getContext('2d')
  g.fillStyle='#f7efdd';g.fillRect(0,0,sheet.width,sheet.height)
  const tile=createCanvas(cw,ch),c=tile.getContext('2d')
  for(let i=0;i<ids.length*poses.length;i++) {
    const id=ids[i%ids.length],open=poses[Math.floor(i/ids.length)]
    const x=gap+(i%columns)*(cw+gap),y=gap+Math.floor(i/columns)*(ch+gap)
    c.fillStyle='#cdc7b8';c.fillRect(0,0,cw,ch)
    c.fillStyle='#eae1ca';c.fillRect(0,0,cw,ch*.55)
    c.lineJoin=c.lineCap='round'
    const cam=projection({a:.39,tilt:.49,roll:0,x:0,y:71,z:-15,
      lens:0,k:open===1?.89:1.11,center:open===1?.625:.56},cw,ch)
    shadow(c,cam,id);toilet(c,cam,open,id)
    if(poses.length>1 && open===.44)closeHand(c,cam,open,1,id)
    c.fillStyle='#433e3c';c.font='bold 15px "Microsoft YaHei", sans-serif'
    c.fillText(String(id+1).padStart(2,'0')+'  '+names[id],10,22)
    g.drawImage(tile,x,y)
  }
  fs.writeFileSync(path.join(root,file),sheet.toBuffer('image/png'))
}
const destinations=names.map((_,index)=>index).slice(1)
makeSheet(destinations,[0],'porcelain-fixtures.png')
makeSheet(destinations,[.44,1],'porcelain-hinges.png')
