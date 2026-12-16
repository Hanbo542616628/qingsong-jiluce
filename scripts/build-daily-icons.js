// Regenerate the transparent 3x assets used by the daily subpackage.
// Optional contact sheet: node scripts/build-daily-icons.js --preview previews/daily-icons.png
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas,Path2D}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const folder=path.resolve(__dirname,'../miniprogram/daily/icons')
const ink='#3b2844',white='#fffbea',coral='#ff654e',rose='#ff6989',orange='#ff913c'
const mint='#65dfbf',teal='#2aada8',gold='#ffd34d',sky='#63d7fd',blue='#5682e3'
const panels=new Map()
function icon(key,draw) {
  const canvas=createCanvas(72,72),c=canvas.getContext('2d')
  c.lineJoin=c.lineCap='round'
  function shape(d,fill,stroke=ink,width=4.3) {
    const p=typeof d==='string'?new Path2D(d):d
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
  }
  function dot(x,y,r,fill,stroke=null,width) {
    const p=new Path2D()
    p.arc(x,y,r,0,2*Math.PI)
    shape(p,fill,stroke,width)
  }
  draw(shape,dot,c)
  panels.set(key,canvas)
}

icon('walk',(p,d,c)=>{
  for(const side of [-1,1]) {
    c.save();c.translate(side>0?51:21,side>0?26:46)
    c.rotate(side*.29);c.scale(side,1)
    p('M-8 5 Q-15 -4 -10 -16 C-6 -26 10 -25 11 -11 Q13 -3 9 5 Z',mint)
    p('M-8 11 L9 11 Q10 22 1 22 Q-9 23 -8 11 Z',teal)
    p('M-5 -13 L2 -10 M-6 -5 L2 -2',null,white,3.7)
    c.restore()
  }
})

icon('run',p=>{
  p('M5 20 H17 M4 31 H11',null,ink,4.5)
  p('M9 43 L23 18 Q28 25 35 19 L40 15 Q43 13 47 22 L53 36 Q66 38 66 48 L64 53 L29 54 Z',coral)
  p('M15 34 L31 37 L43 30 L33 44 L12 41 Z',gold,null)
  p('M11 39 Q35 54 66 46 Q68 53 61 58 Q28 63 6 47 Z',white)
  p('M41 25 L46 22 M44 32 L49 29',null,ink,3.6)
  p('M17 57 H8',null,ink,4)
})

icon('ride',(p,d)=>{
  for(const x of [17,55]) {
    d(x,45,13.3,white,ink,4.5)
    d(x,45,4.1,teal)
  }
  const frame='M26 21 L17 45 L36 45 L49 27 H28 L36 45 M55 45 L46 15 H56'
  p(frame,null,ink,6.3)
  p(frame,null,orange,2.8)
  p('M19 19 H31 M52 15 H56',null,ink,5.5)
  d(36,45,4.2,gold,ink,3)
})

icon('strength',(p,d,c)=>{
  c.translate(36,36);c.rotate(-.55)
  p('M-32 -5 H32 V5 H-32 Z',white)
  for(const side of [-1,1]) {
    c.save();c.scale(side,1)
    p('M20 -15 H26 Q29 -15 29 -10 V11 Q29 15 25 15 H20 Z',blue)
    p('M11 -18 Q11 -22 15 -22 H19 Q23 -22 23 -18 V18 Q23 22 19 22 H15 Q11 22 11 18 Z',sky)
    p('M15 -14 V-6',null,white,3.6)
    c.restore()
  }
})

icon('yoga',p=>{
  p('M36 57 Q4 62 5 29 Q34 30 36 57 M36 57 Q68 62 67 29 Q38 30 36 57',mint)
  p('M36 56 Q10 51 15 17 Q33 21 36 43 Q39 21 57 17 Q62 51 36 56',rose)
  p('M36 56 Q15 35 36 7 Q57 35 36 56 Z','#be99ef')
  p('M32 31 Q32 25 36 21',null,white,3.5)
  p('M26 64 H46',null,ink,3.7)
})

icon('swim',p=>{
  p('M5 15 L13 27 H59 L67 15',null,ink,5)
  p('M35 26 Q44 18 60 21 Q68 23 65 33 Q57 47 47 42 Q40 41 35 31 Q31 41 24 42 Q11 46 6 30 Q5 18 16 20 Q25 20 35 26 Z',sky)
  p('M24 31 L17 37 M54 26 L47 34',null,white,4.7)
  p('M7 56 Q13 60 21 51 Q36 62 51 51 Q59 59 65 55',null,ink,8)
  p('M7 56 Q13 60 21 51 Q36 62 51 51 Q59 59 65 55',null,mint,4)
})

icon('ball',(p,d)=>{
  d(36,36,28,orange,ink,4.6)
  p('M14 51 Q47 67 61 27 Q67 50 45 60 Q26 66 14 51','#e65839',null)
  p('M10 46 L62 26 M26 10 L46 62 M10 26 Q37 29 45 9 M27 63 Q35 42 62 46',null,ink,3.9)
  p('M17 21 L21 17',null,'#ffebb4',4)
})

icon('other',(p,d)=>{
  p('M32 9 Q36 2 40 9 L47 23 L62 25 Q70 26 64 33 L53 44 L55 59 Q56 67 49 63 L36 56 L22 63 Q14 67 16 58 L19 43 L8 33 Q1 26 11 25 L25 23 Z',gold)
  p('M24 58 L37 46 L50 44 L51 59 L36 51 Z',orange,null)
  for(const x of [26,36,46])d(x,36,3.1,ink)
})

icon('grain',p=>{
  p('M9 35 Q5 23 16 21 Q19 12 29 14 Q35 5 44 14 Q55 11 56 22 Q66 23 63 35 Z',white)
  p('M22 23 L25 21 M34 25 L37 23 M46 19 L49 22',null,'#d78c52',3.6)
  p('M25 52 H47 V62 H25 Z',mint)
  p('M6 33 Q36 29 66 33 Q64 57 36 57 Q10 57 6 33 Z',coral)
  p('M11 39 Q35 36 61 39',null,'#ffde7a',3.7)
  p('M19 44 L24 48',null,white,3.4)
})

icon('veg',p=>{
  p('M26 41 L16 26 L32 24 L36 39 L47 24 L59 29 Q44 44 44 60 L27 64 Q29 50 26 41 Z','#bfe859')
  p('M35 54 L36 45',null,'#47964f',4)
  p('M29 34 C10 48 -4 25 16 20 Q16 11 27 13 Q39 -2 50 14 Q64 11 63 25 Q72 40 53 41 Q42 44 38 35 Q31 41 29 34 Z','#68d67a')
  p('M23 26 Q28 28 28 22 M34 16 Q37 11 42 16',null,'#ebff9c',4.3)
  p('M47 24 Q49 29 54 27',null,'#309361',3.9)
})

icon('fruit',p=>{
  p('M35 26 Q36 15 29 9',null,ink,5)
  p('M37 20 Q39 3 57 6 Q56 20 37 20 Z','#8ddd63')
  p('M36 25 C10 10 1 36 17 57 Q26 69 36 62 Q48 69 56 56 C69 36 62 10 36 25 Z',coral)
  p('M22 56 Q44 62 58 35 Q56 67 36 58 Q28 63 22 56','#d52d50',null)
  p('M20 41 Q19 34 26 32',null,white,5)
})

icon('protein',(p,d,c)=>{
  p('M30 43 L18 57 Q17 69 9 63 Q2 57 9 52 Q5 42 17 48 L26 35 Z',white)
  p('M17 40 C22 28 22 10 41 8 C65 5 68 36 49 41 L27 51 Z','#ef8a44')
  p('M24 42 Q43 40 54 21 Q56 37 41 39 L28 47 Z','#c24c43',null)
  p('M32 21 Q34 16 41 16',null,'#ffdd89',4)
  c.translate(51,48);c.rotate(.5)
  const egg=new Path2D()
  egg.ellipse(0,0,13.6,17,0,0,Math.PI*2)
  p(egg,white,ink,3.8)
  d(0,0,7.6,'#ffac21')
})

icon('dairy',p=>{
  p('M21 9 H52 V15 L60 25 V58 L45 65 H12 V25 L21 15 Z',white)
  p('M45 26 L52 15 L60 25 V58 L45 65 Z',sky)
  p('M12 25 L21 15 H52 L45 26 Z',blue)
  p('M16 53 L42 56 V62 H16 Z',sky,null)
  p('M29 31 Q13 49 29 50 Q45 49 29 31 Z',sky,ink,3)
})

icon('extra',(p,d)=>{
  p('M37 25 L44 9 L60 7',null,ink,7.5)
  p('M37 25 L44 9 L60 7',null,mint,3.2)
  p('M14 25 H57 L50 62 H21 Z',rose)
  p('M20 31 H51 L49 40 Q36 45 21 37 Z',orange,null)
  p('M10 29 L12 21 H59 L61 29 Z',white)
  d(51,38,13,gold,ink,3.7)
  p('M43 34 L58 42 M47 46 L55 30 M43 42 L59 34',null,white,2.6)
  p('M26 37 L28 51',null,white,3.5)
})

icon('breakfast',p=>{
  p('M15 44 Q15 22 36 22 Q57 22 57 44 Z',orange)
  p('M21 42 Q24 32 32 31',null,'#fff0a2',4)
  p('M36 8 V14 M14 16 L20 22 M58 16 L52 22 M5 33 L9 34 M67 33 L63 34',null,ink,4.8)
  p('M14 53 H57 M28 62 H43',null,teal,4.5)
  p('M5 44 H67',null,ink,4.8)
})

icon('lunch',(p,d,c)=>{
  c.translate(36,36)
  for(let i=0;i<8;i++){
    p('M0 -31 L0 -25',null,ink,5.2)
    c.rotate(Math.PI/4)
  }
  d(0,0,18.8,gold,ink,4.5)
  p('M-15 2 Q2 17 15 -3 Q16 10 5 15 Q-10 19 -15 2',orange,null)
  p('M-11 -3 Q-10 -9 -4 -11',null,white,4.2)
})

icon('dinner',(p,d)=>{
  p('M34 8 C-3 13 0 65 38 64 Q57 62 64 44 C40 55 21 28 34 8 Z','#bb93ed')
  p('M17 36 Q19 53 40 55 L49 54 Q27 71 17 36','#8168d3',null)
  p('M17 29 L20 23',null,white,4)
  p('M51 6 Q52 20 64 21 Q53 23 51 36 Q48 23 38 21 Q50 19 51 6 Z',gold,ink,3.8)
  d(62,34,2.8,ink)
})

icon('snack',(p,d)=>{
  p('M43 8 Q38 21 50 21 Q48 31 63 31 C74 67 22 78 10 47 Q-1 17 32 8 Q38 7 43 8 Z','#ffbe64')
  p('M13 42 Q29 62 60 39 Q54 61 33 61 Q17 59 13 42','#e37f44',null)
  for(const [x,y,r] of [[25,24,4.4],[41,34,4.4],[23,44,3.7],[41,52,3.9],[60,12,3.6]])
    d(x,y,r,'#693752')
  p('M19 34 L22 32 M33 43 L35 43 M33 17 H35',null,'#ffed9a',3.6)
})

function preview() {
  const sheet=createCanvas(6*94,3*128),ctx=sheet.getContext('2d')
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
  let i=0
  ctx.fillStyle='#ffefd1';ctx.fillRect(0,0,sheet.width,sheet.height)
  for(const image of panels.values()) {
    const x=i%6*94,y=Math.floor(i/6)*128
    ctx.drawImage(image,x+11,y+7)
    ctx.drawImage(image,x+35,y+89,24,24)
    i++
  }
  return sheet
}

function verify(key,image) {
  const rgba=image.getContext('2d').getImageData(0,0,72,72).data
  for(let i=0;i<72;i++)for(const p of [i,71*72+i,i*72,i*72+71])
    if(rgba[p*4+3])throw new Error(key+' is clipped')
}

for(const [key,canvas] of panels)verify(key,canvas)
fs.mkdirSync(folder,{recursive:true})
for(const [key,canvas] of panels)
  fs.writeFileSync(path.join(folder,key+'.png'),canvas.toBuffer('image/png'))
if(process.argv[2]==='--preview' && process.argv[3]){
  fs.mkdirSync(path.dirname(process.argv[3]),{recursive:true})
  fs.writeFileSync(process.argv[3],preview().toBuffer('image/png'))
}
console.log('Daily icons: '+panels.size+' PNGs.')
