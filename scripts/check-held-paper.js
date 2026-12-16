const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const {drawPaperFlight,paperLayout}=require('../miniprogram/scene/calendar-paper')
const {shot,projection}=require('../miniprogram/scene/camera')
const {paperBeats}=require('../miniprogram/calendar-paper-clock')
const root=path.resolve(__dirname,'..'),art=path.join(root,'miniprogram/assets/calendar')
const out=path.join(root,'previews/v2')
const ink=(c,w,h)=>c.getImageData(0,0,w,h).data

async function run() {
  const [stock,grip,thumb]=await Promise.all(['paper','grip','thumb'].map(n=>loadImage(path.join(art,n+'.png'))))
  // Transparent margins on both sides of the image must follow the folded
  // stock rather than revealing a square fill behind the curved outline.
  const sw=stock.width,sh=stock.height,stockView=createCanvas(sw,sh).getContext('2d')
  stockView.drawImage(stock,0,0)
  const texture=ink(stockView,sw,sh)
  for(const side of [0,1]){
    const indents=[]
    for(let y=14;y<sh-14;y++){
      let x=0
      while(x<sw && texture[4*(y*sw+(side?sw-x-1:x))+3]<150)x++
      indents.push(x)
      assert.ok(x<sw*.04,'paper crease reaches the printed grid')
    }
    assert.ok(Math.max(...indents)-Math.min(...indents)>=6,'paper edge lost its folds')
  }
  const sheet=createCanvas(1016,382),board=sheet.getContext('2d')
  board.fillStyle='#f8f1e4';board.fillRect(0,0,sheet.width,sheet.height)
  board.fillStyle='#503e35';board.font='bold 16px "Microsoft YaHei", sans-serif'
  const sizes=[[320,480],[320,568],[390,844],[440,956],[844,390]]
  for(const [i,[w,h]] of sizes.entries()) {
    const layout=paperLayout(w,h),left=layout.left-layout.handOffset,cy=layout.top+layout.handTop
    const f={width:w,height:h,phase:'calendarLid',progress:paperBeats.flat,orbitTime:0}
    const cam=projection(shot(f).cam,w,h)
    const live=createCanvas(w,h),c=live.getContext('2d')
    drawPaperFlight(c,cam,f,createCanvas)
    const a=ink(c,w,h)
    // The last three-band fold must meet the single bitmap without moving
    // any paper fibre or exposing a one-frame seam in either direction.
    c.clearRect(0,0,w,h)
    drawPaperFlight(c,cam,{...f,progress:paperBeats.flat-1e-5},createCanvas)
    const lastFold=ink(c,w,h)
    let maxJump=0
    for(let j=0;j<a.length;j++)maxJump=Math.max(maxJump,Math.abs(a[j]-lastFold[j]))
    assert.ok(maxJump<=4,'fold moved when the sheet became flat at '+w+'×'+h+': '+maxJump)
    c.clearRect(0,0,w,h)
    drawPaperFlight(c,cam,f,createCanvas)
    const held=createCanvas(w,h),g=held.getContext('2d')
    g.fillStyle='rgba(31,30,34,.14)';g.fillRect(0,0,w,h)
    function hands(image,x,y,width,height){
      g.drawImage(image,x,y,width,height)
      g.save();g.translate(w,0);g.scale(-1,1);g.drawImage(image,x,y,width,height);g.restore()
    }
    hands(grip,left,cy,layout.handWidth,layout.handHeight)
    g.drawImage(stock,layout.left,layout.top,layout.width,layout.height)
    hands(thumb,layout.left+layout.thumbLeft,layout.top+layout.thumbTop,layout.thumbWidth,layout.thumbHeight)
    assert.ok(layout.left>0 && layout.top>0 && layout.width<=w*.75 && layout.height<=h*.75)
    const b=ink(g,w,h)
    let changed=0,handChanged=0,handPixels=0
    for(let j=0;j<a.length;j+=4) {
      const x=(j/4)%w,y=Math.floor(j/4/w)
      const hand=(x<left+layout.handWidth || x>w-left-layout.handWidth) && y>cy
      if(x<layout.left/2 && y<layout.top/2){
        assert.ok(a[j+3]<50,'the room must remain visible outside the sheet')
        assert.ok(b[j+3]<50)
      }
      if(hand)handPixels++
      if(Math.max(...[0,1,2,3].map(k=>Math.abs(a[j+k]-b[j+k])))>45) {
        changed++
        if(hand)handChanged++
      }
    }
    assert.ok(changed/(w*h)<.001,'paper edge shifted sharply at '+w+'×'+h+': '+changed)
    assert.ok(handChanged/handPixels<.004,'grip shifted sharply during handoff at '+w+'×'+h+': '+handChanged)
    // The last approaching hand frame and the first attached frame must
    // project the same fingertip and sleeve silhouettes at the catch.
    const catchFrames=[-1e-6,1e-6].map(offset=>{
      const stage=createCanvas(w,h),ctx=stage.getContext('2d')
      drawPaperFlight(ctx,cam,{...f,progress:paperBeats.catch+offset},createCanvas)
      return ink(ctx,w,h)
    })
    let silhouette=0,instantChange=0
    for(let j=0;j<a.length;j+=4) {
      const [one,two]=catchFrames
      if((one[j+3]>127)!==(two[j+3]>127))silhouette++
      if(Math.max(...[0,1,2].map(k=>Math.abs(one[j+k]-two[j+k])))>40)instantChange++
    }
    assert.ok(silhouette<=1,'a fingertip or sleeve moved its outline at the catch')
    assert.ok(instantChange/(w*h)<.0035,'contact changed the sheet or hands abruptly: '+instantChange/(w*h))
    console.log(w+' × '+h+' · terminal frame → reading: '+(100*changed/(w*h)).toFixed(3)+'% strongly changed pixels; hand '+(100*handChanged/handPixels).toFixed(3)+'%')
    const area=layout.handWidth*.65,x=9+201*i,cropX=Math.max(0,layout.left-area*.55),cropY=layout.top+layout.height-area*.5
    board.fillText(w+' × '+h,x,23)
    board.drawImage(live,cropX,cropY,area,area,x+16,35,155,155)
    board.drawImage(held,cropX,cropY,area,area,x+16,198,155,155)
    board.fillText('飞纸终帧 / 阅读首帧',x,374)
  }
  fs.writeFileSync(path.join(out,'held-paper-handoff.png'),sheet.toBuffer('image/png'))
  const w=440,h=956,dpr=3,f={width:w,height:h,phase:'calendarLid',progress:1,orbitTime:0}
  const source=createCanvas(w*dpr,h*dpr),c=source.getContext('2d')
  c.scale(dpr,dpr);drawPaperFlight(c,projection(shot(f).cam,w,h),f,createCanvas)
  const terminal=paperLayout(w,h)
  const cropW=115*dpr,cropH=115*dpr
  const detail=createCanvas(2*cropW+30,cropH+48),g=detail.getContext('2d')
  g.fillStyle='#f8f1e4';g.fillRect(0,0,detail.width,detail.height)
  g.fillStyle='#503e35';g.font='bold 16px "Microsoft YaHei", sans-serif'
  for(const [i,label] of ['左手 · 拇指压住纸角','右手 · 纸边进入虎口'].entries()) {
    g.fillText(label,10+i*(cropW+10),23)
    g.drawImage(source,(i?w-terminal.left:terminal.left)*dpr-cropW*.5,(terminal.top+terminal.height)*dpr-cropH*.5,cropW,cropH,10+i*(cropW+10),34,cropW,cropH)
  }
  fs.writeFileSync(path.join(out,'held-paper-pinch.png'),detail.toBuffer('image/png'))
}
run().catch(e=>{console.error(e);process.exitCode=1})
