// Show the live sculpt and its matching, actual calendar stamp at every detent.
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const {renderScene}=require('../miniprogram/scene')

async function sheet() {
  const width=228,height=436,cardHeight=245,gap=8,label=72
  const board=createCanvas(label+3*(width+gap)+gap,52+3*(cardHeight+gap))
  const c=board.getContext('2d')
  c.fillStyle='#faf6ec';c.fillRect(0,0,board.width,board.height)
  c.font='bold 21px "Microsoft YaHei", sans-serif';c.textBaseline='middle';c.textAlign='center'
  const left=k=>label+gap+(width+gap)*k
  const levels=['一层','两层','三层']
  for(const [i,title] of ['标准成形','偏软','稀摊'].entries()) {
    c.fillStyle='#33263a';c.fillText(title,left(i)+width/2,26)
  }
  const images=path.resolve(__dirname,'../miniprogram/assets/stools-v3')
  for(let h=-1;h<=1;h++) {
    const y=52+(h+1)*(cardHeight+gap)
    c.fillStyle='#33263a';c.fillText(levels[h+1],label/2,y+cardHeight/2)
    for(let s=-1;s<=1;s++) {
      const x=left(s+1),view=createCanvas(width,height)
      renderScene(view.getContext('2d'),{width,height,phase:'sculpt',sculptReady:true,interactiveStool:true,
        progress:1,time:12,phaseTime:2,sculptHint:false,roomId:0,fixtureId:0,orbitTime:0,stool:{height:h,consistency:s,edition:3}})
      c.drawImage(view,0,Math.round(height*.465-cardHeight*.59),width,cardHeight,x,y,width,cardHeight)
      const icon=await loadImage(path.join(images,(h+1)+'-'+(s+1)+'.png'))
      const d=44
      c.fillStyle='#fff7df';c.fillRect(x+width-d-5,y+cardHeight-d-5,d,d)
      c.drawImage(icon,x+width-d-5,y+cardHeight-d-5,d,d)
    }
  }
  fs.writeFileSync(path.resolve(__dirname,'../previews/v2/stool-forms.png'),board.toBuffer('image/png'))
  const steps=[[0,'原有两层'],[.36,'上层落下'],[.67,'接近落点'],[1,'三层叠稳']]
  const cropHeight=276
  const strip=createCanvas(4*(width+gap)+gap,cropHeight+52)
  const ctx=strip.getContext('2d')
  ctx.fillStyle='#faf6ec';ctx.fillRect(0,0,strip.width,strip.height)
  ctx.font='bold 18px "Microsoft YaHei", sans-serif';ctx.textBaseline='middle';ctx.textAlign='center'
  for(const [index,[amount,title]] of steps.entries()) {
    const x=gap+index*(width+gap), view=createCanvas(width,height)
    renderScene(view.getContext('2d'),{width,height,phase:'sculpt',interactiveStool:true,
      time:12,phaseTime:2,roomId:0,heightMotion:1,stool:{height:amount,consistency:-1}})
    ctx.fillStyle='#33263a';ctx.fillText(title,x+width/2,24)
    ctx.drawImage(view,0,0,width,cropHeight,x,45,width,cropHeight)
  }
  fs.writeFileSync(path.resolve(__dirname,'../previews/v2/stool-stacking.png'),strip.toBuffer('image/png'))
}
sheet().catch(error=>{console.error(error);process.exitCode=1})
