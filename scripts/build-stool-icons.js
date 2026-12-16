// Calendar stamps use the editor's settled macro-pixels. Optical compensation
// keeps the thinnest liquid sample and its contour legible at calendar size.
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {stoolForm,drawForm}=require('../miniprogram/scene/stool-form')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const folder=path.resolve(__dirname,'../miniprogram/assets/stools-v3')
fs.mkdirSync(folder,{recursive:true})
for(let height=-1;height<=1;height++)for(let consistency=-1;consistency<=1;consistency++){
  const canvas=createCanvas(96,96),c=canvas.getContext('2d')
  c.translate(48,48)
  const form=stoolForm({height,consistency})
  // Centre each impression in the date cell. A fixed scale per material
  // keeps the three quantities comparable at the small printed size.
  const [sx,sy]=[[18.8,12.2],[16.4,15.1],[12.2,17.7]][consistency+1]
  c.scale(sx,sy)
  c.translate(0,-(form.top+form.base)/2)
  drawForm(c,form,0,.085)
  fs.writeFileSync(path.join(folder,(height+1)+'-'+(consistency+1)+'.png'),canvas.toBuffer('image/png'))
}
