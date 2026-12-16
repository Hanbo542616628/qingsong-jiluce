const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const resolve=name=>require.resolve(name,{paths:[process.cwd(),bundled]})
const {createCanvas}=require(resolve('@napi-rs/canvas'))
const sharp=require(resolve('sharp'))
const {paintStock,paintGrip,paintThumb,paperW,paperH,grip,thumb}=require('../miniprogram/scene/calendar-paper')
const dest=path.resolve(__dirname,'../miniprogram/assets/calendar')
async function build() {
  fs.mkdirSync(dest,{recursive:true})
  for(const [name,width,height,scale,paint] of [
    ['paper',paperW,paperH,1,paintStock],['grip',grip.width,grip.height,3,paintGrip],['thumb',thumb.width,thumb.height,3,paintThumb]
  ]){
    if(process.argv.includes('--paper-only') && name!=='paper')continue
    const image=createCanvas(width*scale,height*scale),c=image.getContext('2d')
    c.scale(scale,scale);paint(c)
    await sharp(image.toBuffer('image/png')).png({palette:true,colours:160,dither:.12}).toFile(path.join(dest,name+'.png'))
  }
}
build().catch(e=>{console.error(e);process.exitCode=1})
