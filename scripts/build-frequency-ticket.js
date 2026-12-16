// Background only. The mini program typesets the account's live value.
const path=require('node:path'),os=require('node:os')
const {path:draw,poly,sparkle,TAU}=require('../miniprogram/scene/ink')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const load=name=>require(require.resolve(name,{paths:[process.cwd(),bundled]}))
const {createCanvas}=load('@napi-rs/canvas')
const canvas=createCanvas(780,564),c=canvas.getContext('2d')
c.scale(3,3)
c.lineJoin=c.lineCap='round'
const plum='#382238',vanilla='#fff4d2',coral='#ff5942',gold='#ffcc33'
const burst=Array.from({length:38},(_,i)=>{
  const a=TAU*i/38-.13
  const r=i%2 ? .837+.024*Math.sin(i*9) : 1+.04*Math.sin(i*2.2)
  return [130+111*Math.cos(a)*r,90+81*Math.sin(a)*r]
})
c.save();c.translate(1.6,4.5);poly(c,burst,plum,plum,7);c.restore()
poly(c,burst,coral,plum,6.5)
poly(c,burst,coral,vanilla,2.9)
c.save();c.clip()
for(let i=0;i<19;i++){
  const a=TAU*i/19-.13
  poly(c,[[130,91],[130+128*Math.cos(a-.072),91+96*Math.sin(a-.072)],
    [130+128*Math.cos(a+.073),91+96*Math.sin(a+.073)]],'#ff8051',null)
}
for(let i=0;i<=43;i++)for(let j=0;j<33;j++){
  const x=i*6+j%2*3,y=j*6
  const r=Math.min(1.75,Math.max(0,(Math.hypot(x-130,(y-89)*1.33)-51)/25))
  if(!r)continue
  c.fillStyle='#d33738';c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
}
c.restore()
// Two folded tails wrap behind the curved number ribbon.
for(const side of [-1,1]){
  c.save();c.translate(130,0);c.scale(side,1)
  draw(c,['M',66,129,'L',123,126,'L',111,144,'L',124,162,'L',69,164,'Z'],gold,plum,3.6)
  draw(c,['M',76,141,'L',91,148,'L',70,163,'Z'],'#e77726',plum,2.6)
  c.restore()
}
const ribbon=['M',41,117,'Q',130,124,219,117,'L',222,150,'Q',130,159,38,150,'Z']
c.save();c.translate(0,2.5);draw(c,ribbon,plum,plum,4);c.restore()
draw(c,ribbon,'#ffdb52',plum,3.5)
draw(c,['M',44,120,'Q',130,127,216,120],null,'#fff7a6',2.1)
for(const [x,y,s] of [[29,49,15],[227,94,12],[13,78,7],[240,42,8]]){
  sparkle(c,x,y,s,s>10?'#60e3ce':gold,plum)
}
for(const [x,y,s] of [[54,87,8],[201,54,6],[83,36,5],[190,105,5]])sparkle(c,x,y,s,vanilla,null)
load('sharp')(canvas.toBuffer('image/png')).png({palette:true,colours:144,dither:.08})
  .toFile(path.join(__dirname,'../miniprogram/assets/calendar/frequency.png'))
  .then(info=>console.log(info.size,'bytes')).catch(error=>{console.error(error);process.exitCode=1})
