// Artwork for the touch instructions, drawn at twice its on-screen size.
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas,Path2D}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const folder=path.resolve(__dirname,'../miniprogram/assets/controls')
fs.mkdirSync(folder,{recursive:true})
const ink='#30233d',mint='#8bf4cc',cream='#fff0cc',coral='#ff805e',gold='#ffd069'

function icon(name,draw) {
  const canvas=createCanvas(144,144),c=canvas.getContext('2d')
  c.scale(2,2)
  c.lineJoin='round';c.lineCap='round'
  const drawPath=(outline,fill,edge=ink,weight=2.8)=>{
    const p=new Path2D(outline)
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(edge){c.strokeStyle=edge;c.lineWidth=weight;c.stroke(p)}
  }
  draw(drawPath)
  fs.writeFileSync(path.join(folder,name+'.png'),canvas.toBuffer('image/png'))
}

icon('period',p=>{
  p('M32 7 Q35 2 39 9 C44 19 59 30 59 43 C59 57 48 66 35 66 C20 66 11 56 11 43 C11 30 27 18 32 7 Z','#ff5169',cream,3.4)
  p('M15 48 Q27 63 44 52 Q54 45 54 35 Q61 54 41 62 Q22 66 15 48 Z','#cd2c52',null)
  p('M20 37 Q20 32 30 22',null,'#ffd7c8',5)
  p('M24 43 L24 46 M43 43 L43 46',null,ink,3.7)
  p('M29 49 Q34 55 39 49',null,ink,3.1)
  p('M56 6 Q56 18 67 18 Q56 19 56 29 Q54 19 45 18 Q54 17 56 6 Z',gold,gold,2)
})
icon('toilet',p=>{
  p('M11 10 Q12 7 29 9 L32 36 L13 35 Z',cream)
  p('M10 9 L30 8 L32 15 L9 16 Z',mint)
  p('M18 22 H22',null,coral,4)
  p('M16 34 H61 Q60 47 45 53 L47 62 H18 L20 49 Q14 45 16 34 Z',cream)
  p('M18 39 H58 Q53 51 32 51 H21 L21 48 Z','#9ad8d2',null)
  p('M14 32 H62 Q66 35 61 40 H15 Q10 38 14 32 Z',mint)
  p('M42 10 L45 19 L53 22 L45 24 L42 29 L39 24 L33 22 L40 19 Z',gold,gold,1)
})

icon('fitness',p=>{
  p('M11 27 L17 36 L11 41 L4 32 Z M55 34 L63 30 L69 39 L60 45 Z','#6bd6ff',cream,2)
  p('M18 35 L49 20 L55 30 L22 47 Z',cream)
  p('M19 35 L55 20',null,mint,3)
  p('M8 33 Q4 27 10 25 L16 22 L29 50 L23 53 Q18 56 16 51 Z M44 15 L50 12 Q55 10 58 16 L68 35 Q69 41 61 43 L56 44 Z','#50c9f1')
  p('M12 23 Q10 18 16 16 L21 14 Q25 13 27 18 L41 47 Q43 51 38 53 L32 56 Q29 57 26 51 Z M35 14 Q33 10 39 8 L44 6 Q48 6 50 11 L65 39 Q67 44 63 46 L56 49 Q52 51 50 46 Z','#52dbc3',cream,2.6)
  p('M17 22 L22 20 M41 14 L46 12',null,'#efffdb',3.6)
  p('M50 39 L42 55 L50 54 L48 67 L64 46 L56 48 L60 38 Z',gold,ink,2)
})
icon('food',p=>{
  p('M50 27 L60 6 M56 28 L69 10',null,gold,4)
  p('M10 36 Q8 28 17 24 C18 16 28 12 35 17 Q47 11 53 23 Q61 25 60 36 Z',cream)
  p('M15 33 Q11 22 21 23 Q21 15 30 21 Q37 25 29 34 Z','#79db7b')
  p('M33 33 Q30 19 43 19 C54 18 63 27 55 35 Z','#fffdf2')
  p('M39 30 C38 19 53 21 51 31 Q44 37 39 30 Z','#ffac3e',null)
  p('M24 50 L47 50 L49 61 Q36 65 22 61 Z',mint)
  p('M7 33 Q8 56 35 58 Q59 56 63 33 Z',coral)
  p('M11 39 L57 39',null,cream,3.6)
  p('M25 45 L25 47 M44 45 L44 47 M31 47 Q35 52 39 47',null,ink,2.9)
  p('M6 32 H63',null,cream,4)
})

function hand(p) {
  p('M27 56 L19 44 Q15 38 18 35 Q22 32 26 36 L30 40 L26 18 Q25 13 29 12 Q34 11 35 16 L39 32 L39 29 Q39 25 43 25 Q46 25 48 30 Q49 25 53 27 Q56 27 57 34 Q60 29 63 34 Q66 38 65 47 Q64 53 59 61 L35 65 Z',cream)
  p('M29 57 Q45 57 58 53 L58 62 L35 65 Z','#eabb93',null)
  p('M34 61 L58 56 L62 64 L37 70 Z',mint)
  p('M31 42 L35 47 M40 33 L41 38 M48 32 L49 37 M56 34 L57 38',null,'#bb957e',1.8)
}
icon('calendar',p=>{
  p('M10 16 L60 14 L64 58 L13 63 Z',cream)
  p('M10 16 L60 14 L61 27 L11 30 Z',coral)
  p('M22 10 L23 21 M46 8 L47 20',null,mint,6)
  for(const x of [22,36,50])for(const y of [36,47])
    p('M'+x+' '+y+'h5v5h-5z',y===47&&x===36?coral:ink,null)
})
for(const muted of [false,true])icon(muted?'mute':'sound',p=>{
  p('M8 29 L20 29 L35 15 Q38 13 39 17 L39 56 Q38 60 34 56 L21 44 L8 44 Z',mint)
  p('M13 33 L18 33 L18 39 L13 39 Z',cream,null)
  if(muted)p('M47 27 L62 44 M62 27 L47 44',null,coral,5)
  else {p('M46 27 Q57 36 46 45',null,gold,4);p('M53 18 Q71 36 53 55',null,gold,4)}
})
icon('swipe-down',p=>{
  p('M10 6 L18 6 L18 25 L24 25 L14 40 L4 26 L10 26 Z',coral)
  hand(p)
})
icon('hold',p=>{
  p('M16 15 Q28 2 41 9 M12 21 Q8 28 10 35',null,gold,3.7)
  p('M18 22 Q20 14 28 12',null,mint,3.2)
  hand(p)
})
icon('confirm',p=>{
  hand(p)
  p('M6 32 L13 39 L25 23',null,ink,8)
  p('M6 32 L13 39 L25 23',null,mint,4.8)
})
icon('timer',p=>{
  p('M29 8 H43 V16 H29 Z',coral)
  p('M51 20 L56 15',null,mint,5)
  p('M36 16 C61 16 68 43 53 58 C34 76 6 59 10 36 Q13 17 36 16 Z',cream)
  p('M35 24 L36 41 L48 34',null,ink,4)
  p('M32 41 Q34 36 39 39 Q43 44 38 46 Q33 48 32 41 Z',coral,null)
})
icon('fist',p=>{
  p('M14 43 L11 29 Q12 23 17 23 Q18 16 25 18 Q29 11 35 17 Q40 10 47 18 Q55 15 58 21 L63 33 Q65 42 59 49 L52 56 L24 57 Z',cream)
  p('M14 25 Q19 20 24 30 L28 36 Q29 40 25 42 M25 19 L33 33 M36 18 L43 32 M47 20 L52 31',null,'#ae7b70',2.4)
  p('M51 30 Q56 27 60 31 L63 37 Q60 48 52 51 L40 46 Q35 42 40 37 L48 32 Z','#edbc93')
  p('M23 53 L53 50 L58 61 L29 66 Z',coral)
})
icon('check',p=>{p('M8 36 L27 55 L64 15 L54 9 L26 39 L16 28 Z',mint)})
icon('arrow-y',p=>{p('M34 8 L21 23 L30 23 L30 49 L21 49 L35 65 L51 49 L42 49 L42 23 L50 23 Z',mint)})
icon('arrow-x',p=>{p('M7 36 L24 21 L24 30 L48 30 L48 21 L65 36 L48 51 L48 42 L24 42 L24 51 Z',mint)})
