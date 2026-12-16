// node scripts/build-period-icons.js [--preview previews/period-icons.png]
// Rows are quantities 0–3. Columns are pigment levels 0–3.
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const assert=require('node:assert/strict')
const {drawPeriodIcon}=require('../miniprogram/scene/period-icon')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const sharp=require(require.resolve('sharp',{paths:[process.cwd(),bundled]}))
const folder=path.resolve(__dirname,'../miniprogram/assets/period')
const width=60,height=48

async function build(preview) {
  const sheet=createCanvas(432,280),g=sheet.getContext('2d')
  g.fillStyle='#fff3d7';g.fillRect(0,0,216,280)
  g.fillStyle='#91dcc7';g.fillRect(216,0,216,280)
  const files=new Map()
  let total=0
  for(let level=0;level<=3;level++)for(let color=0;color<=3;color++) {
    const name='d'+level+'p'+color+'.png'
    const canvas=createCanvas(width,height),c=canvas.getContext('2d')
    drawPeriodIcon(c,width/2,height/2,width,level,color)
    const rgba=c.getImageData(0,0,width,height).data
    for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
      if(!x||!y||x===width-1||y===height-1)
        assert.equal(rgba[(y*width+x)*4+3],0,name+' touches the edge')
    }
    assert.equal(rgba[(height/2*width+width/2)*4+3],level===0||level===2?0:255,name)
    const png=await sharp(canvas.toBuffer('image/png')).png({compressionLevel:9,adaptiveFiltering:false}).toBuffer()
    files.set(name,png)
    total+=png.length
    g.drawImage(canvas,12+color*54,23+level*70,30,24)
    g.drawImage(canvas,218+color*54,15+level*70,50,40)
  }
  assert.equal(new Set([...files.values()].map(data=>data.toString('base64'))).size,16)
  const bolt=createCanvas(24,40),ink=bolt.getContext('2d')
  ink.beginPath()
  ink.moveTo(10,2);ink.lineTo(21,2);ink.lineTo(15,16);ink.lineTo(22,16)
  ink.lineTo(6,38);ink.lineTo(9,23);ink.lineTo(2,23);ink.closePath()
  ink.lineJoin='round';ink.lineWidth=3;ink.strokeStyle='#632b40';ink.fillStyle='#ffbd18'
  ink.fill();ink.stroke()
  const lightning=await sharp(bolt.toBuffer('image/png')).png({compressionLevel:9}).toBuffer()
  files.set('bolt.png',lightning)
  total+=lightning.length
  assert.ok(total<35000,'Period icons exceed the 35 KB budget: '+total)
  fs.mkdirSync(folder,{recursive:true})
  for(const [name,data] of files)fs.writeFileSync(path.join(folder,name),data)
  if(preview) {
    fs.mkdirSync(path.dirname(preview),{recursive:true})
    fs.writeFileSync(preview,sheet.toBuffer('image/png'))
  }
  console.log('Period icons: '+files.size+' PNGs, '+total+' bytes.')
  return sheet
}
if(require.main===module)build(process.argv[2]==='--preview' && process.argv[3]).catch(error=>{
  console.error(error)
  process.exitCode=1
})
module.exports={build}
