// Isolated dated demos use the shipping calendar and room renderer.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {festivalAt}=require('../miniprogram/services/festivals')
const {renderScene}=require('../miniprogram/scene')
const {names}=require('../miniprogram/scene/rooms')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas,GifEncoder}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const out=path.resolve(__dirname,'../previews/v2/festivals')
fs.mkdirSync(out,{recursive:true})
const events=[
  ['christmas','圣诞','12 月 24–26 日',11,'点开雪人的礼盒看雪球飞出'],
  ['spring','春节','除夕至正月初七',12,'点一下踩鼓的舞狮收元宝'],
  ['valentine','情人节','2 月 14 日',13,'触碰湖面上的飞信，让爱心飘出来'],
  ['lantern','元宵','正月十五',2,'鱼灯与成对的游鱼地纹'],
  ['dragon','端午','农历五月初五',7,'艾草香囊与青绿色编纹'],
  ['moon','中秋','农历八月十五',6,'玉兔月灯与桂花圆月'],
  ['newyear','元旦','1 月 1 日',9,'午夜挂钟与金色星芒']
]
const year=new Date().getUTCFullYear()+1,dates={}
for(let t=Date.UTC(year,0,1,4);t<Date.UTC(year+5,0,1,4);t+=86400000){
  const festival=festivalAt(t)
  if(festival && !dates[festival])dates[festival]=new Date(t).toISOString().slice(0,10)
}
function view(width,height,frame) {
  const image=createCanvas(width,height),ctx=image.getContext('2d')
  renderScene(ctx,{phase:'idle',progress:0,phaseTime:4,orbitTime:4,time:4,
    timingVersion:12,roomDrag:0,width,height,...frame})
  return image
}
const gap=12,caption=48
const sheet=createCanvas(996,1362),g=sheet.getContext('2d')
g.fillStyle='#f6f1e5';g.fillRect(0,0,sheet.width,sheet.height)
const cards=[]
for(const [i,[key,name,when,id,details]] of events.entries()){
  if(!dates[key])throw Error('Missing festival '+key+' for '+year)
  const image=view(390,844,{festival:key,roomId:id,fixtureId:id,guestTap:{id,number:0,at:3.58}})
  fs.writeFileSync(path.join(out,key+'.png'),image.toBuffer('image/png'))
  const tileW=i<3?316:231,tileH=Math.round(tileW*844/390)
  const x=gap+(i<3?i:i-3)*(tileW+gap),y=i<3?gap:758
  g.fillStyle='#244b40';g.font='bold 18px "Microsoft YaHei",sans-serif'
  g.fillText(name,x,y+18)
  g.fillStyle='#554e46';g.font='13px "Microsoft YaHei",sans-serif'
  g.fillText(when,x,y+36)
  g.drawImage(image,0,0,390,844,x,y+caption,tileW,tileH)
  cards.push('<article><a href="'+key+'.png"><img src="'+key+'.png" alt="'+name+' · '+names[id]+'"></a><h2>'+name+'</h2><p>'+when+' · '+details+'</p><a class="play" href="../interactive.html?day='+dates[key]+'&amp;room='+id+'">在「'+names[id]+'」里体验</a></article>')
}
fs.writeFileSync(path.join(out,'seven.jpg'),sheet.toBuffer('image/jpeg',93))
fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>节日场景</title><style>*{box-sizing:border-box}body{margin:0;background:#f6f1e5;color:#28372f;font:16px/1.55 "Microsoft YaHei",sans-serif}main{max-width:1080px;margin:auto;padding:24px}h1{font-size:clamp(2rem,5vw,3rem);margin:0}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr));gap:26px 18px}h2,p{margin:4px 0}header{padding:0 0 18px}img{width:100%;border-radius:9px;display:block}a{color:#245849}.play{display:inline-block;margin-top:6px}</style><main><header><h1>节日场景</h1><p>前三间全年可左右滑入，其他四个节日会给常规地点添上挂饰和地垫。点击下方链接就能进入指定日期，试试轻点角色。</p></header><section>'+cards.join('')+'</section></main></html>')

const w=260,h=485,gif=new GifEncoder(w,h,{repeat:0,quality:7}),n=42
for(let i=0;i<=n;i++){
  const t=i/n,canvas=view(w,h,{roomId:11,fixtureId:11,fixtureHop:t,roomDrag:t,orbitTime:4})
  const data=canvas.getContext('2d').getImageData(0,0,w,h).data
  gif.addFrame(new Uint8Array(data.buffer,data.byteOffset,data.byteLength),w,h,{delay:i===0?750:i===n?950:20})
}
fs.writeFileSync(path.join(out,'fixture-hop.gif'),gif.finish())
console.log(out,dates)

