// Four transparent diary illustrations. Draw in a 210 x 172 design grid;
// export at 4x the 105 x 86 display size. Optional proof on warm paper:
// node scripts/build-meal-plates.js --preview previews/meal-plates.png
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const assert=require('node:assert/strict')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas,Path2D}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const folder=path.resolve(__dirname,'../miniprogram/daily/plates')
const ink='#462d37',milk='#fffbed',leafInk='#355238'
const tau=Math.PI*2

function tools(c) {
  c.lineCap=c.lineJoin='round'
  function p(d,fill,edge=ink,width=2.7) {
    const art=typeof d==='string'?new Path2D(d):d
    if(fill){c.fillStyle=fill;c.fill(art)}
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(art)}
  }
  function e(x,y,rx,ry,fill,edge=null,width=2.5,angle=0) {
    const art=new Path2D()
    art.ellipse(x,y,rx,ry,angle,0,tau)
    p(art,fill,edge,width)
  }
  function l(d,color,width=1.8){p(d,null,color,width)}
  function fade(y0,y1,...colors) {
    const g=c.createLinearGradient(0,y0,0,y1)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    return g
  }
  function place(x,y,angle,scale,draw) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);draw();c.restore()
  }
  function flecks(mask,count,seed,colors) {
    c.save();c.clip(new Path2D(mask))
    const next=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
    for(let i=0;i<count;i++) {
      const r=.45+1.15*next()
      e(next()*210,next()*172,r,r*.69,colors[i%colors.length],null,0,next()*tau)
    }
    c.restore()
  }
  return {p,e,l,fade,place,flecks}
}

// Porcelain rim, painted bands, inset well and reflected light.
function dish(a,slope,theme) {
  const {e,p,l,place,fade}=a
  const [side,glaze,trim,detail]=theme
  e(107,142,74,16,'#7a45322d')
  e(106,140,58,14,'#76393635')
  place(105,94,slope,1,()=>{
    p('M-96 -1 C-97 31 -57 68 0 68 C60 68 96 35 96 -1 Z',fade(31,68,glaze,side),ink,3.2)
    e(0,0,96,59,fade(-53,58,glaze,milk,glaze),ink,3.3)
    e(0,0,90,53,null,trim,2.8)
    e(0,1,79,44,fade(-39,46,side,glaze,milk),trim,1.35)
    l('M-76 -30 Q-58 -48 -18 -51 M52 43 Q36 51 6 52',milk,2.3)
    for(let i=0;i<24;i++) {
      const t=tau*(i+.2)/24
      e(85*Math.cos(t),49*Math.sin(t),2.35,1.42,detail,null,0,t)
    }
    e(-1,7,78,40,'#72372926')
  })
}

function herb(a,x,y,angle,s) {
  const {place,p,l}=a
  place(x,y,angle,s,()=>{
    p('M0 0 C-19 -1 -20 -14 -19 -22 Q3 -20 0 0 M0 0 Q1 -25 20 -21 C19 -3 10 1 0 0','#67bc44',leafInk,2)
    p('M-17 -19 Q-5 -17 -3 -6 Q-12 -8 -17 -19 M4 -6 Q8 -18 18 -18 Q14 -8 4 -6','#cae954',null)
    l('M-11 -12 L0 1 L12 -13',leafInk,1.4)
  })
}

function tomato(a,x,y,angle,s) {
  const {e,p,l,place,fade}=a
  place(x,y,angle,s,()=>{
    e(2,3,17,13,'#8e332d66')
    e(0,0,16,14,fade(-14,14,'#ffab44','#ff4a29','#b01f32'),ink,2.5)
    p('M-10 -10 L-4 -11 L-6 -16 L0 -12 L7 -15 L5 -10 L12 -8 L3 -7 L-2 -3 L-3 -8 Z','#83c633',leafInk,1.7)
    l('M-11 1 Q-11 -3 -8 -4','#ffefd2',3)
    e(-7,4,1.5,1.4,milk)
  })
}

function avocado(a) {
  const {e,p,l,place,fade}=a
  place(152,72,.34,1,()=>{
    p('M-33 14 C-39 -5 -20 -32 -16 -42 Q-3 -64 15 -47 Q29 -34 35 7 C45 52 -20 67 -33 14Z',
      fade(0,53,'#54882f','#195743'),ink,3)
    p('M-32 1 C-27 -21 -25 -43 -9 -50 C16 -62 22 -26 29 -7 C48 40 0 54 -21 36 Q-39 23 -32 1Z',
      fade(-52,34,'#9fd030','#d9ed48','#85c63a'),leafInk,2.4)
    p('M-27 2 Q-12 -63 7 -38 Q18 -27 24 3 C35 36 -10 50 -25 24 Q-31 14 -27 2',
      fade(-41,34,'#dcf05a','#ffed93','#e1e760'),null)
    l('M-18 -17 Q-14 -31 -8 -34','#fffca2',3.5)
    e(2,13,20,21,'#a3b747')
    e(-1,9,17.5,19,fade(-12,28,'#ef8c38','#c25a2a','#7e3431'),'#6a392a',2.3)
    p('M-13 14 Q4 28 14 3 Q16 26 -1 26 Q-11 24 -13 14','#87342c',null)
    l('M-12 6 Q-11 0 -6 -2','#ffc379',3.6)
    e(-2,-5,2.1,1.5,'#ffde95')
  })
}

function breakfast(a) {
  const {e,p,l,place,fade,flecks}=a
  dish(a,-.086,['#468e85','#b7eed1','#367f78','#33a38c'])
  avocado(a)
  place(77,81,-.235,1,()=>{
    const crust='M-51 -24 C-65 -34 -61 -55 -42 -60 C-30 -64 -19 -66 -3 -63 C15 -70 52 -61 55 -43 Q58 -33 48 -26 L48 37 Q48 48 35 49 L-38 52 Q-51 53 -51 41 Z'
    p('M-58 -37 L-56 -22 L-51 -13 L-51 46 Q-50 61 -38 62 L36 59 Q51 58 50 43 L50 -20 Q57 -29 55 -44 Z',
      fade(-23,64,'#a94221','#ef7c29','#9c392a'),ink,3.2)
    p(crust,fade(-65,52,'#ffd459','#ef8a29','#c2592a'),ink,3.1)
    l('M-54 -41 Q-50 -54 -34 -55 M-14 56 L14 54','#ffa947',2.3)
    const crumb='M-43 -27 Q-60 -47 -32 -52 Q-11 -52 -4 -55 C21 -57 64 -46 40 -28 L40 36 Q40 41 31 41 L-36 44 Q-43 45 -43 39 Z'
    p(crumb,fade(-53,43,'#ffdc82','#ffbe65','#ffe9a5'),'#b5582a',2)
    l('M-38 17 L-38 34 Q-38 39 -34 39 L-23 39 M18 -50 Q41 -47 43 -40','#fff2b1',2.8)
    for(const [x,y,r] of [[-32,-43,2.2],[-12,-48,1.5],[-6,35,1.7],[25,32,2.2],[31,25,1.6],[-34,29,2.3],[-29,34,1.6]])
      e(x,y,r,r*.76,'#d4843e')
  })
  // A crisp edge, folded white and high-domed yolk.
  const fried='M36 70 Q29 61 37 51 Q40 38 55 37 Q67 25 83 34 Q103 26 114 42 Q121 43 122 55 Q140 66 131 81 C141 99 125 111 109 108 Q92 124 78 116 Q60 132 41 118 Q26 111 34 98 Q19 80 36 70Z'
  place(2,5,0,1,()=>p(fried,'#b34722','#803324',2.2))
  p(fried,fade(27,120,'#fffef1','#fff5d1','#ffc361'),'#a34e25',3)
  p('M41 74 Q34 57 48 47 Q55 35 73 41 Q91 34 103 44 Q114 42 116 58 Q131 60 127 79 Q136 99 111 101 Q98 116 75 106 Q57 119 41 105 Q33 97 39 89 Q28 84 41 74','#fffdf1',null)
  flecks(fried,176,218,['#f3b548','#f8d28d','#c9662c'])
  e(84,78,33,28,'#eb993e')
  e(82,73,30,28,fade(43,101,'#fff145','#ffbe06','#f47818'),'#b84820',2.6)
  p('M58 82 Q85 106 108 68 C114 87 77 114 58 82','#fb8714',null)
  l('M62 67 Q64 59 75 56','#fff9b0',5.5)
  e(82,54,3.6,2.5,milk)
  for(const [x,y] of [[41,83],[97,43],[47,92],[105,100],[61,104],[52,49],[98,84],[103,79]])
    e(x,y,1.6,1.1,ink,null,0,x*.5)
  herb(a,132,129,-.83,.8)
  tomato(a,161,110,.35,.88)
  tomato(a,139,123,-.5,1.02)
  l('M46 104 L50 99 M106 53 L100 49 M97 109 L100 105','#609337',3.1)
}

function broccoli(a,x,y,angle,s) {
  const {p,l,e,place,fade}=a
  place(x,y,angle,s,()=>{
    p('M-15 -2 L-7 10 L-10 25 L6 25 Q4 13 13 2 L12 -9 Z',fade(-3,26,'#489837','#cced66'),leafInk,2)
    l('M-3 18 L-1 6 M-2 9 L-7 3','#277438',2)
    p('M-18 4 Q-30 -5 -20 -15 Q-19 -24 -7 -23 Q4 -31 12 -19 Q23 -20 23 -9 Q31 4 18 7 Q12 11 7 6 Q2 12 -6 6 Q-13 10 -18 4 Z',
      fade(-25,10,'#c4ed45','#58bd35','#218049'),leafInk,2.6)
    p('M-20 -7 Q-18 -18 -8 -15 Q-1 -25 7 -15 Q0 -18 0 -11 Q-7 -5 -12 -10 Q-18 -10 -20 -7','#b8e63b',null)
    l('M-21 -5 Q-16 1 -11 -3 Q-8 5 -2 0 M5 -11 Q11 -15 14 -8 Q19 -9 20 -4','#287441',2)
    for(const [x,y] of [[-15,-14],[-10,-17],[-7,-9],[3,-19],[8,-3],[12,0],[17,-13]])
      e(x,y,2.2,1.65,'#e6f97a')
  })
}

function chicken(a,x,y,angle,s) {
  const {p,l,e,fade,place}=a
  place(x,y,angle,s,()=>{
    p('M-17 -28 Q-7 -34 7 -29 Q14 -22 15 -13 Q23 9 8 27 Q-2 34 -19 28 Q-26 19 -18 4 Z',
      fade(-25,29,'#ffe8bb','#ffefbf','#ffcc7e'),'#8c4432',2.3)
    p('M-16 -26 Q-12 -36 0 -33 Q10 -33 12 -23 Q17 2 5 19 Q-3 24 -15 15 Q-19 9 -16 -2 Z',
      fade(-31,25,'#ffca55','#ed8a20','#c94c21','#a83a26'),'#7f301d',2.2)
    p('M-14 9 Q-5 16 9 6 L5 17 Q-3 22 -14 15 Z','#8c281c',null)
    l('M-11 -16 Q-9 -24 -2 -25 M-12 -11 L-12 -9','#ffdc73',3.6)
    l('M-18 19 L-13 24 M-9 22 L-6 25','#d18339',1.6)
    p('M-16 2 L10 -12 L-4 -1 Z M-14 9 L8 -1 L-5 8 Z','#a4451a',null)
    e(-7,5,3.3,1.4,'#ffefae',null,0,-.66)
    e(3,-19,2.7,1.25,'#fff2b6',null,0,.64)
  })
}

function lunch(a) {
  const {p,l,e,fade,place,flecks}=a
  dish(a,.065,['#c46b4c','#ffdb98','#d9523c','#b13f39'])
  // Handfuls of off-white rice, with grains breaking the edge.
  const mound='M22 72 Q18 61 26 54 Q24 44 35 39 Q34 28 48 29 Q50 20 63 23 Q69 12 80 20 Q90 15 99 24 Q109 21 115 31 Q124 30 127 44 Q137 48 133 60 Q138 72 126 79 Q123 87 114 85 Q107 93 94 88 Q65 100 34 87 Q23 89 22 72 Z'
  p(mound,fade(19,94,'#fffdf2','#fff2ce','#e1a464'),'#814c39',2.6)
  p('M27 57 Q28 45 42 43 Q43 31 55 35 Q61 27 73 28 Q89 18 104 33 Q118 34 119 51 Q114 45 103 49 Q86 41 78 54 Q64 48 50 60 Q32 56 27 69','#fffdf5',null)
  flecks(mound,245,889,['#e9bb7d','#ecd0a7','#fffef6'])
  for(let i=0;i<37;i++) {
    const t=i*.974,r=Math.sqrt((i+1)/38)
    const x=76+Math.cos(t)*47*r,y=53+Math.sin(t)*30*r
    place(x,y,t*4,1,()=>{
      e(0,0,4.8,2.65,'#fffdeb')
      l('M-3 1 Q-1 4 3 1','#e7b680',1.4)
    })
  }
  for(const [x,y,b] of [[65,34,.35],[77,38,-.8],[58,46,1],[72,50,-.5],[87,30,.43],[86,46,.78]])
    e(x,y,3,1.38,ink,null,0,b)
  p('M89 80 Q162 44 179 95 Q195 123 133 131 L67 119 Z','#a64c21',null)
  broccoli(a,127,38,-.5,.99)
  tomato(a,161,57,.38,1.07)
  broccoli(a,170,85,.76,.92)
  broccoli(a,131,68,.18,.84)
  // Sliced roast chicken in a lacquer of caramelised sauce.
  e(94,113,64,23,'#993f23')
  e(83,124,39,11,'#b85e1e')
  place(95,103,.17,1,()=>{
    for(const [x,y,s] of [[-45,-4,.84],[-21,-4,1],[-1,-4,1.11],[22,-3,1.05],[45,1,.93]])
      chicken(a,x,y,.44+x*.003,s)
  })
  for(const [x,y,t] of [[71,92,.4],[82,96,-.7],[88,84,.4],[104,87,-.4],[107,104,.84],[120,92,1],[139,111,.8]])
    e(x,y,5,3,'#d7ee62','#3c842c',2.3,t)
  p('M27 97 Q45 128 82 133 Q40 134 27 97','#f29429',null)
  e(45,121,5.2,1.5,'#ffe282',null,0,.52)
  for(const [x,y,r] of [[83,111,.75],[66,86,-.64],[138,105,.6],[121,79,-.54],[122,115,.51],[143,98,-.3]])
    e(x,y,2.7,1.3,'#ffefb1',null,0,r)
  e(152,114,4,2.2,'#ffca75')
}

function wedge(a,x,y,t,s) {
  const {p,e,l,place,fade}=a
  place(x,y,t,s,()=>{
    p('M-24 -8 Q0 -13 24 -8 C25 26 -26 25 -24 -8 Z',
      fade(-9,17,'#ff6a30','#de2631','#ac1429'),'#7c2a21',2.4)
    p('M-19 -5 Q0 -10 19 -5 Q17 7 0 10 Q-15 9 -19 -5 Z','#ff9847',null)
    p('M-3 -4 Q-14 -7 -16 -3 Q-5 10 -3 -4 M5 -5 Q9 7 16 -3 Q10 -7 5 -5','#df3619',null)
    for(const d of [-1,1]) {
      e(d*8,-2,2.4,1.1,'#ffed81',null,0,.3*d)
      e(d*12,-.2,1.5,1,'#ffed81')
    }
    l('M-17 -7 Q-9 -9 -1 -8','#fff3a5',2)
  })
}

function bokChoy(a,x,y,slope,s) {
  const {p,l,fade,place}=a
  place(x,y,slope,s,()=>{
    p('M-8 -11 Q-25 -10 -18 -30 Q-22 -45 -5 -48 Q7 -57 13 -45 Q24 -43 19 -27 Q21 -4 1 -8 Z',
      fade(-52,-4,'#b2da2f','#4cb52d','#1b8144'),leafInk,2.5)
    p('M-10 10 Q-1 -15 -4 -39 Q6 -25 7 6 L4 12 Z',fade(-30,7,'#b6ec57','#fff5b4'),leafInk,1.8)
    l('M-11 -42 Q-15 -36 -12 -32 M6 -44 Q13 -39 11 -34','#def347',3.1)
    l('M-1 -24 L-13 -29 M-2 -18 L-10 -20 M4 -23 L13 -31',leafInk,1.65)
  })
}

function dinner(a) {
  const {e,p,l,fade}=a
  e(104,149,63,15,'#70362d2b')
  e(102,150,42,11,'#77312b36')
  e(102,149,34,9,'#258597',ink,3)
  p('M10 78 Q25 152 101 152 Q183 153 194 78 Z',fade(78,155,'#207180','#6bd3c3','#1e9396','#20557b'),ink,3.5)
  p('M24 103 Q91 156 182 104 Q157 139 90 136 Q44 134 24 103','#d0edc8',null)
  l('M39 120 Q99 158 165 120','#254c74',2.7)
  for(let i=-3;i<=3;i++) {
    const x=102+i*16,y=132-i*i*1.1
    e(x,y,3.1,1.9,'#227a7a',null,0,-.083*i)
  }
  e(102,76,92,44,fade(34,120,'#fffbe3','#b0efd6','#fffee7'),ink,3.5)
  e(102,76,85,38,'#bf511d','#71312a',2.6)
  e(102,79,83.5,34.8,fade(42,114,'#cf3921','#ff6721','#ec4724'))
  l('M23 77 Q25 65 42 61 M145 104 Q164 100 172 92','#ffb13a',3)
  // Chinese porcelain soup spoon, partly submerged at the far rim.
  p('M143 65 L181 13 C190 3 206 13 199 24 L166 62 Q169 82 141 86 Q115 87 125 73 Z',
    fade(10,86,milk,'#e4f7df','#73c6ba'),ink,2.8)
  l('M157 57 L185 26','#319ea9',2.9)
  e(191,18,3,3,'#2c8ba3')
  p('M130 76 Q153 53 160 74 Q157 85 130 76','#63bcc1',null)
  bokChoy(a,126,72,-.06,1.07)
  bokChoy(a,140,77,.7,.9)
  p('M139 68 Q159 48 178 63 Q184 73 166 81 Q153 83 139 68',fade(60,84,'#e2f8dc','#6acbb8'),'#305865',2)
  p('M151 68 Q167 55 176 66 Q180 73 164 77 Z','#f3732b',null)
  l('M161 65 Q168 61 172 65','#ffcc55',2.8)
  // Separate ribbons of noodles loop over each other in the broth.
  const noodles=[
    'M50 68 C57 34 96 33 117 60 S142 85 158 74',
    'M45 75 C52 42 87 37 112 65 Q144 99 167 83',
    'M48 84 C71 41 87 48 105 68 Q138 104 156 93',
    'M48 92 C76 42 100 98 128 99 Q141 100 148 97',
    'M53 71 C70 61 87 90 106 96 Q112 101 122 103',
    'M73 99 Q101 94 114 69 C125 51 149 66 144 76',
    'M69 92 Q91 95 108 66 C129 36 162 68 150 80',
    'M53 81 Q79 107 98 64 C106 43 132 40 139 50',
    'M100 91 Q87 51 57 61 Q42 67 54 87',
    'M93 94 Q84 56 54 70',
    'M76 83 Q93 108 111 103'
  ]
  for(const strand of noodles) {
    l(strand,'#ac4318',8)
    l(strand,'#ffc439',5.7)
    l(strand,'#fff08b',2.45)
  }
  wedge(a,50,63,-.55,1.07)
  wedge(a,59,88,.25,1.15)
  wedge(a,153,88,-.25,.79)
  for(const [x,y] of [[90,56],[105,73],[113,62],[89,83],[124,86],[119,76],[135,91],[81,71],[93,69]])
    e(x,y,4.2,2.7,'#d9fd73','#41852c',2.4,x*.89)
  l('M68 103 Q98 112 124 107 M172 69 L176 72 M27 85 L34 89','#ffbd4d',2.7)
  for(const [x,y] of [[107,105],[36,76],[123,98],[78,50],[96,99],[100,61],[131,71],[156,65]])
    e(x,y,2,1.4,'#ffeb90')
  for(const curl of ['M49 40 C26 30 59 21 43 9','M72 31 Q60 23 72 16']) {
    l(curl,'#e9a570',6)
    l(curl,milk,3.5)
  }
}

function strawberry(a,x,y,angle,s) {
  const {e,p,l,place,fade}=a
  place(x,y,angle,s,()=>{
    p('M0 24 C-13 20 -31 1 -24 -13 Q-18 -27 0 -22 Q18 -26 24 -12 C28 0 13 23 0 24 Z',
      fade(-21,24,'#ff9d73','#ff3a37','#ca1546'),'#722437',2.6)
    p('M-20 3 Q4 18 21 -7 Q22 6 2 21 Q-13 16 -20 3','#d71e3e',null)
    p('M-2 -21 Q-12 -32 -20 -28 L-12 -20 L-23 -19 Q-16 -10 -6 -16 L-10 -9 Q-3 -8 2 -16 Q9 -10 18 -13 L11 -19 Q21 -18 22 -25 L8 -24 L11 -32 Q0 -30 -2 -21 Z','#71c53f',leafInk,2.2)
    l('M-6 -19 L-1 -19 L4 -24','#ddf65f',2.7)
    for(const [u,v] of [[-17,-5],[-8,1],[2,-4],[12,-6],[17,1],[9,7],[-2,10],[2,16]]) {
      e(u+.5,v+1,1.9,2.8,'#be1f31',null,0,-u*.033)
      e(u,v,1.2,1.95,'#ffdc76',null,0,-u*.033)
    }
    l('M-17 -9 Q-15 -12 -12 -12','#fff6c7',3.7)
  })
}

function swirl(a,x,y,s) {
  const {p,l,place,fade}=a
  place(x,y,0,s,()=>{
    p('M-20 -5 Q-18 -13 -13 -15 Q-17 -24 -5 -29 Q-1 -31 -2 -38 Q9 -35 11 -26 Q20 -23 17 -13 Q26 -8 21 0 Q18 9 -1 9 Q-25 9 -20 -5 Z',
      fade(-36,8,'#fffdf1','#fff1ca','#ffc6b5'),'#9f5244',2)
    p('M-15 -8 Q-8 -2 7 -12 Q14 -14 15 -19 Q14 1 -14 2 Z M-11 -19 Q0 -20 6 -29 Q7 -17 -11 -16 Z','#fffef0',null)
    l('M-14 -13 Q-5 -10 3 -17 M17 -13 L12 -12','#e58674',2)
  })
}

function snack(a) {
  const {e,p,l,place,fade,flecks}=a
  place(5,22,.012,.952,()=>{
    e(108,135,74,14,'#99433336')
    p('M6 88 Q14 147 109 147 Q197 145 204 88 Z',fade(104,149,'#ffa192','#b24960'),ink,3)
    e(105,88,99,51,fade(35,137,'#ffa2ae','#ffcebd','#ffb8af'),ink,3.4)
    e(105,88,92,45,'#fff2d7','#bc455c',2.2)
    e(105,90,83,38,'#ffdac9','#e49182',1.6)
    for(let i=0;i<29;i++) {
      const t=i*tau/29
      e(105+95*Math.cos(t),88+48*Math.sin(t),2.1,1.45,milk)
    }
    e(107,99,81,34,'#9c385333')
  })

  // The cut side keeps its layers parallel to the plate in perspective.
  const cake='M31 82 L128 28 Q166 28 179 58 L178 113 Q177 119 169 120 L38 142 Q30 143 30 136 Z'
  p(cake,fade(66,139,'#ed8e37','#ffcf75','#ffc260'),ink,3.4)
  p('M32 128 L174 105 L172 115 L33 138 Z','#ffdd85',null)
  flecks(cake,760,9281,['#ca7739','#fff0b2','#f98832'])
  p('M32 96 L177 73 V104 L32 130 Z','#af443d',null)
  p('M32 100 L177 77 L177 101 L32 126 Z','#fffae5',null)
  for(const [x,y,s] of [[54,121,.81],[84,116,.92],[117,110,.97],[151,104,1]]) {
    place(x,y,-.16,s,()=>{
      p('M-13 0 Q-15 -13 0 -23 Q13 -17 13 0 Z',fade(-23,0,'#ff3e35','#ff8981'),'#b53742',1.6)
      p('M-7 -1 Q-4 -11 1 -15 Q5 -12 7 -1 Z','#ffd4ae',null)
      l('M-8 -6 L-9 -4 M7 -11 L8 -10','#fff1c3',1.6)
    })
  }
  p('M162 65 L177 55 L177 113 Q175 119 166 119 Q170 100 162 65','#9734493d',null)
  l('M46 138 L63 135 M76 133 L82 132','#ffeb9a',2.2)
  p('M30 82 L119 28 Q159 24 179 55 Q186 69 170 71 Q155 72 146 76 Q144 90 133 87 Q125 86 127 77 L87 83 Q80 92 69 87 L51 91 Q40 104 30 94 Q24 87 30 82 Z',
    fade(30,92,'#fff4e7','#ffdecd','#ffbcb2'),'#6d343d',2.8)
  p('M33 82 L121 31 Q156 28 176 56 Q137 69 35 86 Z','#fffef1',null)
  l('M53 87 L111 78 M145 73 L171 67','#feeeca',2.6)
  swirl(a,156,57,.87)
  strawberry(a,136,47,.18,.77)
  swirl(a,84,65,.79)
  swirl(a,113,63,1.07)
  herb(a,101,43,-.43,1.2)
  strawberry(a,105,41,-.34,1.06)
  swirl(a,56,78,.54)
  p('M89 138 Q98 133 113 133 L136 128 Q152 125 145 132 Q131 139 116 140 Q95 144 89 138','#dd3850',null)
  l('M96 138 L112 136 M121 135 L127 134','#ff8f7e',2)
  e(78,142,4.6,2.1,'#dc4259')
  // Blueberries and fresh mint at the base of the slice.
  herb(a,171,123,.34,.95)
  for(const [x,y,r] of [[178,111,9],[165,121,11],[186,124,8]]) {
    e(x,y,r,r,fade(y-r,y+r,'#aa90d2','#55499a','#382b56'),ink,2)
    place(x,y,0,1,()=>p('M-4 -3 l2 -4 l4 3 l-2 4 Z','#443066',null))
    e(x+3,y-4,r*.24,r*.14,milk)
  }
}

function render(name,draw) {
  const image=createCanvas(420,344),c=image.getContext('2d')
  c.scale(2,2)
  draw(tools(c))
  const rgba=c.getImageData(0,0,420,344).data
  for(let y=0;y<344;y++)for(let x=0;x<420;x++) {
    if(!x || !y || x===419 || y===343)
      assert.equal(rgba[(y*420+x)*4+3],0,name+' touches the crop')
  }
  return {name,image,bytes:image.toBuffer('image/png')}
}

function proof(plates,file) {
  const sheet=createCanvas(840,876),g=sheet.getContext('2d')
  g.fillStyle='#fff4db';g.fillRect(0,0,840,876)
  plates.forEach(({image},i)=>{
    const x=i%2*420,y=Math.floor(i/2)*438
    g.drawImage(image,x,y)
    g.drawImage(image,x+157,y+344,105,86)
  })
  fs.mkdirSync(path.dirname(file),{recursive:true})
  fs.writeFileSync(file,sheet.toBuffer('image/png'))
}

const plates=Object.entries({breakfast,lunch,dinner,snack}).map(([name,draw])=>render(name,draw))
const total=plates.reduce((sum,p)=>sum+p.bytes.length,0)
assert.ok(total<500000,'Meal plates exceed the 500 KB budget')
fs.mkdirSync(folder,{recursive:true})
for(const {name,bytes} of plates)fs.writeFileSync(path.join(folder,name+'.png'),bytes)
if(process.argv[2]==='--preview' && process.argv[3])proof(plates,process.argv[3])
console.log('Meal plates: '+plates.length+' PNGs, '+total+' bytes.')
