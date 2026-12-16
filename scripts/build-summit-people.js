// Run with Node when the summit residents' poses, clothing or colours change.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const {residentArt}=require('../miniprogram/scene/summit-people')
const {drawLegs,drawTorso,bentArm,wardrobe,armPoses,tones,columns,
  tileW,tileH,density,torsoStart,armStart,tileCount}=residentArt
const width=tileW*columns,height=tileH*Math.ceil(tileCount/columns)
const canvas=createCanvas(width,height),g=canvas.getContext('2d')
g.lineJoin=g.lineCap='round'
for(let i=0;i<tileCount;i++){
  const x=(i%columns)*tileW,y=Math.floor(i/columns)*tileH
  g.setTransform(density,0,0,density,x+7*density,y+17*density)
  if(i<torsoStart) {
    const [,pants,hat]=wardrobe[i]
    drawLegs(g,pants,hat)
  }else{
    const variant=i<armStart ? i-torsoStart : Math.floor((i-armStart)/armPoses.length)
    const dress=Math.floor(variant/tones.length)
    const [coat,pants,hat]=wardrobe[dress],skin=tones[variant%tones.length]
    if(i<armStart)drawTorso(g,dress,coat,pants,hat,skin)
    else bentArm(g,armPoses[(i-armStart)%armPoses.length],coat,skin)
  }
}
// Leave transparent gutters for bilinear sampling at every animated angle.
const data=g.getImageData(0,0,width,height).data
const occupied=new Set()
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(!data[(y*width+x)*4+3])continue
  const tile=Math.floor(y/tileH)*columns+Math.floor(x/tileW)
  assert(x%tileW && x%tileW!==tileW-1 && y%tileH && y%tileH!==tileH-1,'Ink touches edge of tile '+tile)
  occupied.add(tile)
}
assert.equal(occupied.size,tileCount)
const png=canvas.toBuffer('image/png')
const dest=path.resolve(__dirname,'../miniprogram/assets/summit-residents.png')
fs.writeFileSync(dest,png)
console.log(tileCount+' resident parts, '+width+'x'+height+', '+png.length+' bytes')
