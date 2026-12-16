// The return view runs from x=-1024 into the front view at x=0.
// Carry each shoreline, treeline and ridge across the turn as one path.
const {path,line,oval,poly,cubicPieces}=require('./ink')
const {sin,cos,PI}=Math
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
const disc=(c,x,y,r,color)=>oval(c,x,y,r,r,color,null)
function wash(c,top,bottom,colors){
  const ramp=c.createLinearGradient && c.createLinearGradient(0,top,0,bottom)
  if(!ramp || !ramp.addColorStop)return colors[0]
  colors.forEach((t,i)=>ramp.addColorStop(i/(colors.length-1),t))
  return ramp
}
function sunlight(c,x,y,r,ink){
  const glow=c.createRadialGradient && c.createRadialGradient(x,y,r*.7,x,y,r*3.4)
  if(glow && glow.addColorStop){
    glow.addColorStop(0,'rgba(255,255,196,.75)')
    glow.addColorStop(.35,'rgba(255,239,150,.28)')
    glow.addColorStop(1,'rgba(255,225,150,0)')
    disc(c,x,y,r*3.4,glow)
  }
  disc(c,x,y,r,ink)
}
function cloud(c,x,y,s,light,shade){
  c.save();c.translate(x,y);c.scale(s,s)
  path(c,['M',-93,1,'Q',-84,-7,-67,-6,'C',-66,-20,-47,-28,-33,-22,
    'C',-31,-52,20,-65,32,-29,'C',48,-34,61,-24,63,-12,
    'Q',84,-15,97,0,'Q',55,6,-93,1],light,null)
  path(c,['M',-62,2,'Q',-40,-11,-22,-6,'Q',0,-24,21,-14,'Q',36,-7,40,-10,
    'Q',53,-3,76,0,'Q',17,6,-62,2],shade,null)
  line(c,[-42,9,35,9],light,2.5)
  c.restore()
}
function palm(c,x,y,s,angle,far=false){
  if(!far){
    oval(c,x,y+1,40*s,5*s,'rgba(154,87,46,.19)',null)
    oval(c,x,y,21*s,3*s,'#bc8145',null)
  }
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(angle)
  const edge=far?'#427d72':'#383e46'
  path(c,['M',-9,2,'Q',4,-67,38,-113,'L',45,-111,'Q',13,-57,11,2,'Z'],
    far?'#46856f':'#a26342',edge,2)
  if(!far){
    path(c,['M',-7,1,'Q',9,-76,40,-112,'Q',17,-64,0,1], '#eca952',null)
    for(let i=1;i<9;i++){
      const t=i/9,u=1-t
      const left=-9*u*u+8*t*u+38*t*t,ly=2*u*u-134*t*u-113*t*t
      const right=11*u*u+26*t*u+45*t*t,ry=2*u*u-114*t*u-111*t*t
      path(c,['M',left,ly,'Q',(left+right)/2,ry+2,right,ry],null,'#693d35',1.35)
    }
  }
  c.translate(40,-111)
  c.rotate(-angle)
  // Let the tips droop towards the water, whichever way the trunk leans.
  for(const [dir,tilt,stretch] of [[-1,-1.08,.76],[1,-.83,.8],[-1,-.55,1.1],[1,-.28,1.04],
    [-1,-.02,1.15],[1,.16,.94],[-1,.48,.81],[1,.75,.73]]){
    c.save();c.scale(dir,1);c.rotate(tilt);c.scale(stretch,stretch)
    path(c,['M',-2,1,'C',18,-34,68,-30,81,21,'L',67,10,'L',60,-3,'L',61,7,
      'L',53,3,'L',48,-9,'L',48,1,'L',37,-2,'L',32,-12,'L',31,-3,'Q',15,-8,0,4],
      far?'#528e66':tilt<-.4?'#67bb50':'#188461',edge,1.35)
    if(!far)path(c,['M',0,0,'Q',44,-32,76,14,'Q',41,-24,0,0], '#b5df56',null)
    c.restore()
  }
  for(const [u,v] of [[-6,5],[5,7],[0,0]])oval(c,u,v,5,6,far?'#477768':'#c78438',edge,1.2)
  c.restore()
  if(!far){
    path(c,['M',x-28,y+4,'Q',x-24,y-4,x-12,y-3,'Q',x+5,y-9,x+11,y-3,
      'Q',x+27,y-3,x+30,y+5,'L',x+18,y+15,'L',x-18,y+15], '#f8d595',null)
    path(c,['M',x-22,y,'Q',x-12,y-6,x+3,y-5,'M',x+11,y-3,'Q',x+21,y-4,x+26,y+1],null,'#ffefb9',1.8)
  }
}
function sandbar(c){
  // Seen just beyond the tide pool. The low dune hides most of the
  // parallel surf at first, opening a view of the bay toward the palms.
  path(c,['M',-700,306,'C',-684,254,-681,151,-593,161,
    'C',-519,151,-476,223,-419,216,'C',-336,207,-314,289,-210,307,
    'Q',-506,338,-700,306],wash(c,164,306,['#ecb96c','#ffe7a1','#f8d595']),null)
  path(c,['M',-685,253,'C',-654,186,-582,172,-513,217,
    'Q',-567,208,-603,220,'Q',-654,236,-685,253],'#fff1bd',null)
  path(c,['M',-634,268,'C',-565,234,-501,195,-404,249,
    'Q',-346,283,-280,289,'Q',-359,297,-415,269,
    'C',-508,224,-547,252,-634,268],'#e9b96f',null)
  path(c,['M',-625,264,'Q',-488,189,-410,247,
    'Q',-495,207,-625,264],'#fff0b0',null)
  for(const [x,y,r] of [[-653,216,36],[-607,203,50],[-554,204,31],[-438,244,26],[-404,249,39]]){
    oval(c,x,y+3,r*1.2,r*.18,'#cb9656',null)
    canopy(c,x,y-r*.21,r,'#397657','#87b453')
  }
  path(c,['M',-484,223,'Q',-447,208,-410,218,'Q',-452,216,-484,223],'#fff0b0',null)
  for(const [x,y,s] of [[-592,267,1.33],[-549,272,.76],[-401,272,1.26],[-374,268,.77]]){
    stone(c,x,y,s,'#99705b','#e1b477')
  }
  fern(c,-562,279,.87,'#447b49','#95b440')
  fern(c,-420,275,.63,'#447b49','#95b440')
}
function beach(c){
  rect(c,-1024,0,1784,193,wash(c,0,184,['#369ed6','#69d6ed','#ffe9b4']))
  sunlight(c,457,102,33,'#fff9c0')
  for(const [x,y,s] of [[-864,68,1.12],[-572,114,.63],[-328,117,1.16],[-118,71,.84],[-25,124,.49],[106,82,.88],[242,119,.8],[330,66,.48],[612,130,1.55],[718,76,.55]]){
    cloud(c,x,y,s,'#fffded','#d5f4ec')
  }
  path(c,['M',95,184,'Q',190,169,228,157,'Q',262,151,284,165,'Q',315,150,347,171,
    'L',434,183,'M',468,183,'Q',540,162,562,146,'Q',590,123,621,162,'L',718,185], '#63b2b1',null)
  rect(c,-1024,180,1784,180,wash(c,180,318,['#2183ab','#1bbabf','#68dfcb','#adf0cd']))
  path(c,['M',-1024,181,'Q',-900,108,-782,163,'Q',-715,142,-637,172,'Q',-584,189,-512,181,'Q',-417,126,-360,157,'Q',-324,131,-233,181], '#63b2b1',null)
  path(c,['M',-153,194,'Q',-93,172,-62,186,'Q',-34,200,0,193,'Q',106,167,161,155,'Q',190,133,212,152,'C',237,150,236,175,296,182,
    'L',322,193,'Q',196,204,0,198], '#357e72',null)
  palm(c,217,181,.36,.19,true);palm(c,200,180,.23,-.78,true)
  palm(c,-79,187,.45,-.68,true);palm(c,-86,188,.33,.28,true)
  path(c,['M',-180,196,'Q',-135,189,0,190,'Q',167,181,246,187,'L',310,194,'Q',188,199,0,195], '#fdebab',null)
  for(let i=-103;i<76;i++){
    const x=i<0 ? i*653%1024 : (i*653)%750,y=183+Math.abs(i*31)%96
    if(y<199 && x>-168 && x<309)continue
    if(x>-642 && x<-500 && y>187 || x>-500 && x<-406 && y>225)continue
    const width=4+Math.abs((i*71)%45)
    line(c,[x,y,x+width,y-.65],i%5===0?'#fbffef':i%2?'#96f3da':'#3bb8bb',.65+Math.abs(i%4)*.45)
  }
  for(let i=0;i<12;i++){
    const y=181+4*i,x=459+sin(i*5)*10
    line(c,[x-i*.95-6,y,x+i+5,y],'#fff6bb',1.4)
  }
  // A lateen rig with two cloth panels and a small pennant.
  c.save();c.translate(361,191);c.scale(.86,.86);c.rotate(-.046)
  for(let i=0;i<5;i++){
    const span=15-i*2,dx=sin(i*8)*4,y=6+i*3.3
    line(c,[dx-span,y,dx+2,y],'rgba(255,240,196,.72)',1.5)
    line(c,[dx+4,y,dx+span,y],'rgba(255,133,82,.68)',1.5)
  }
  oval(c,0,2,33,2.6,'#3e98ad',null)
  line(c,[0,0,0,-57],'#5c4445',1.7)
  path(c,['M',-3,-50,'Q',-22,-30,-25,-10,'L',-3,-8,'Z'],'#fff6db','#59546a',1)
  path(c,['M',3,-42,'Q',22,-28,24,-8,'L',3,-11,'Z'],'#ff7450','#8a4850',1)
  path(c,['M',3,-40,'Q',8,-25,20,-12,'L',3,-14],'#e45243',null)
  path(c,['M',-4,-47,'Q',-17,-24,-20,-13,'L',-12,-12],'#f4cf93',null)
  poly(c,[[2,-57],[16,-54],[2,-50]],'#e6433a',null)
  poly(c,[[-31,-6],[31,-5],[22,2],[-20,2]],'#a84c3f','#45394e',1.3)
  line(c,[-31,3,32,3],'#fffbe2',1.75);c.restore()
  const coast=['M',-1027,273,'C',-879,234,-759,339,-515,264,'C',-304,200,-204,343,-8,269,'C',103,227,157,307,274,273,
    'C',371,246,423,277,484,269,'C',597,252,645,224,768,253]
  for(const [y,paint] of [[-19,'#63daca'],[-13,'#ddfff1'],[-8,'#9ae7cf'],[0,'#ffffe7'],[6,'#dcb071'],[17,'#f8d595']]){
    c.save();c.translate(0,y)
    path(c,[...coast,'L',770,405,'L',-1027,405,'Z'],paint,null);c.restore()
  }
  for(let i=0;i<34;i++){
    const x=i*23,y=275+sin(i*.63)*11
    oval(c,x,y-12,1+i%4,.9,'#fffce4',null)
  }
  sandbar(c)
  palm(c,-672,310,1.22,-.46);palm(c,-784,297,.82,.24)
  palm(c,-283,302,1.54,.08);palm(c,-307,306,1.01,-.8)
  palm(c,105,312,1.63,.01);palm(c,659,304,1.67,-.68)
}

function canopy(c,x,y,r,shade,light) {
  c.save()
  c.translate(x,y)
  c.scale((sin(x)>.15?-1:1)*r/100,r/100)
  path(c,['M',-98,-7,'Q',-104,-29,-77,-39,'Q',-81,-60,-54,-59,'Q',-28,-88,-7,-64,
    'C',4,-89,40,-80,42,-60,'Q',73,-64,79,-31,'C',112,-25,110,19,80,16,
    'Q',68,38,35,23,'Q',14,37,-5,25,'Q',-38,43,-54,21,'Q',-93,29,-98,-7],shade,null)
  path(c,['M',-98,-4,'Q',-104,-29,-77,-39,'Q',-81,-60,-54,-59,'Q',-28,-88,-7,-64,
    'C',4,-89,40,-80,42,-60,'Q',73,-64,79,-31,'Q',67,-42,55,-33,'Q',39,-51,25,-31,
    'Q',-5,-40,-12,-19,'Q',-31,-33,-53,-10,'Q',-79,-21,-98,-4],light,null)
  path(c,['M',-75,-39,'Q',-61,-62,-38,-53,'Q',-59,-52,-75,-39,
    'M',-21,-51,'Q',-12,-65,7,-57,'Q',-7,-56,-21,-51], 'rgba(255,246,145,.32)',null)
  c.restore()
}
function fern(c,x,y,s,green,lit){
  oval(c,x,y-1,31*s,4*s,'rgba(25,61,41,.25)',null)
  c.save();c.translate(x,y);c.scale(s,s)
  c.rotate(.18*sin(x))
  for(let i=-3;i<4;i++){
    c.save();c.rotate(i*.42);c.scale(1,1-Math.abs(i)*.1+.16*sin(x+3*i))
    path(c,['M',0,0,'Q',-15,-28,3,-53,'Q',12,-25,0,0],i%2?green:lit,'#1c5747',1.1)
    path(c,['M',0,-3,'Q',-3,-26,3,-48],null,'#b6d668',.82)
    c.restore()
  }
  c.restore()
}
function mushrooms(c,x,y,s) {
  c.save();c.translate(x,y);c.scale(s,s)
  for(const [px,py,k] of [[-12,-3,.92],[9,0,.65],[20,3,.42]]){
    c.save();c.translate(px,py);c.scale(k,k)
    path(c,['M',-3,-21,'Q',-4,-9,-8,-1,'Q',-6,4,6,0,'L',2,-21],'#ffde94','#553727',1.4)
    path(c,['M',-20,-18,'C',-11,-44,12,-42,21,-18,'C',22,-10,-20,-10,-20,-18],
      '#e84e30','#633732',1.65)
    oval(c,1,-16,18.5,3.3,'#ffc57c','#77342d',1)
    for(const [u,v,r] of [[-10,-23,3],[2,-32,3.5],[9,-24,2]])disc(c,u,v,r,'#fff0ba')
    c.restore()
  }
  c.restore()
}
function tree(c,x,y,s,lean) {
  oval(c,x,y+1,77*s,9*s,'rgba(38,64,31,.22)',null)
  c.save();c.translate(x,y);c.scale(s,s);c.transform(1,0,lean,1,0,0)
  path(c,['M',-72,4,'Q',-27,-9,-30,-97,'L',-38,-241,'Q',-63,-280,-105,-302,
    'L',-97,-317,'L',-36,-275,'L',-47,-376,'L',42,-380,'L',28,-213,'L',89,-265,
    'L',98,-253,'L',24,-178,'Q',18,-18,64,-4,'L',31,-6,'L',42,10,
    'L',3,0,'Q',-25,8,-72,4], '#75452e','#343b2b',3)
  path(c,['M',-70,4,'Q',-20,-15,-29,-160,'L',-41,-362,'L',-14,-360,
    'Q',-2,-232,-15,-129,'L',-7,-23], '#493a31',null)
  path(c,['M',26,-320,'Q',15,-195,19,-169,'Q',8,-92,23,-37,'L',8,-50,'L',2,-157], '#ba7240',null)
  for(let i=0;i<7;i++){
    const u=i*7-24,v=-26-(i*43)%153
    path(c,['M',u,v,'Q',u-7,v-42,u+1,v-75],null,i%2?'#3d322a':'#97643d',1.8)
  }
  canopy(c,83,-252,49,'#397343','#79a440')
  canopy(c,-94,-309,53,'#326844','#82b441')
  canopy(c,0,-352,93,'#276444','#609c42')
  path(c,['M',-60,1,'Q',-19,-11,-18,-36,'Q',2,-53,4,-66,'Q',8,-25,35,-14,
    'Q',47,-16,63,1,'Q',31,-6,18,1,'L',-8,10], '#54702e','#314632',1.5)
  for(let i=0;i<9;i++)oval(c,-43+i*11,-5-16*sin(i*.43),9,4,'#8da734',null)
  c.restore()
}
function forest(c){
  rect(c,-1024,0,1784,360,wash(c,0,285,['#2e7771','#b7d975','#fff8ad','#99b951']))
  sunlight(c,374,127,45,'#fffccd')
  for(let i=-37;i<27;i++){
    const x=28*i+8*sin(i*4),w=Math.abs(i%4)+3
    c.save();c.globalAlpha*=.25+.12*cos(i)
    path(c,['M',x-2*w,275,'L',x+w,-10,'L',x+3*w,-4,'L',x+w,275], '#327468',null)
    c.restore()
  }
  for(let i=-16;i<13;i++)canopy(c,i*65,239+sin(i*3)*17,64,'#5a9854','#9ebe4a')
  rect(c,-1024,239,1784,121,wash(c,239,340,['#75a44a','#acc751','#99b54d']))
  // Break the strong horizontal boundary between the far hedge and the glade.
  for(let i=-14;i<11;i++){
    const x=75*i+19*cos(i)
    oval(c,x,240+sin(i*2)*4,57,6+cos(i)*3,'#649349',null)
  }
  for(const [x,y,w] of [[-690,263,70],[-384,276,88],[-56,279,123],[211,250,77],
    [353,266,108],[331,282,66],[429,296,81],[605,283,80]]){
    oval(c,x,y,w,6,'rgba(251,248,132,.38)',null)
  }
  for(const [x,s] of [[-936,.7],[-810,.46],[-711,.61],[-624,.47],[-558,.91],[-462,.58],[-198,.48],[-87,.66]]){
    tree(c,x,247+s*14,s,.16*sin(x))
  }
  for(let i=-12;i<0;i++)canopy(c,i*87,57+sin(i)*18,94,'#326647','#609b39')
  // A lighter break in the trees keeps the turn from reading as an
  // uninterrupted row of trunks moving sideways at the same depth.
  const clearing=wash(c,73,293,['rgba(254,249,155,0)','rgba(255,250,172,.45)','rgba(254,230,133,0)'])
  for(const [x,w] of [[-366,47],[-309,11]]){
    poly(c,[[x,50],[x+w,50],[x+w-58,305],[x-89,305]],clearing,null)
  }
  tree(c,-784,311,1.16,.091);mushrooms(c,-731,313,.86)
  tree(c,-248,303,1.24,-.095)
  mushrooms(c,-206,310,.73);mushrooms(c,-467,276,.56)
  for(const x of [-913,-826,-683,-552,-496,-287,-157,-28]){
    fern(c,x,303+15*sin(x),.89+.35*cos(x),'#235d3e','#548f38')
  }
  for(const [x,y,s,a] of [[72,281,.75,.19],[297,248,.43,-.04],[483,252,.5,.17],[690,255,.84,.1]]){
    tree(c,x,y,s,a)
  }
  for(let i=0;i<9;i++)canopy(c,87*i,59+29*sin(i*2),92,'#326647','#609b39')
  const sunbeam=wash(c,170,332,['rgba(255,247,165,.23)','rgba(255,247,165,.18)','rgba(255,247,165,0)'])
  for(const [x,w] of [[393,26],[433,7],[468,43]]){
    poly(c,[[x,0],[x+w,0],[x-124+w*1.8,333],[x-145,333]],sunbeam,null)
  }
  for(const [x,y,s,a] of [[220,298,1.08,.12],[553,292,1.2,-.16]]){
    const direction=x>400 ? 1 : -1
    path(c,['M',x-34,y-4,'L',x+39,y-3,'Q',x+direction*78,y+16,x+direction*126,y+26,
      'L',x+direction*79,y+26], 'rgba(44,78,35,.21)',null)
    tree(c,x,y,s,a)
    fern(c,x-48,y+8,.92,'#33844e','#76aa38')
    fern(c,x+36,y+12,.73,'#498633','#b1c637')
    mushrooms(c,x-direction*53,y+15,.77)
  }
  for(let i=-10;i<8;i++){
    canopy(c,i*105,21+29*cos(i*3),105,'#204e3f','#417d37')
  }
  for(const [x,y,s] of [[72,329,.8],[163,328,1.18],[620,332,1.5],[702,329,1.1]]){
    fern(c,x,y,s,'#235d3e','#438545')
  }
  for(let i=0;i<26;i++){
    const x=(i*173)%740,y=98+(i*719)%212
    disc(c,x,y,2.85,'rgba(254,243,127,.3)');disc(c,x,y,1.25,'#fffbb2')
  }
}
function stone(c,x,y,s,shade,top){
  oval(c,x+1,y+2*s,24*s,5.6*s,'rgba(21,64,59,.32)',null)
  c.save();c.translate(x,y);c.scale(s,s)
  path(c,['M',-21,0,'Q',-25,-8,-12,-17,'Q',-3,-24,10,-16,'Q',23,-12,23,0,
    'Q',11,7,-13,4,'Z'],shade,'#3f6258',1.15)
  path(c,['M',-20,-4,'Q',-15,-20,-5,-19,'Q',7,-19,15,-11,'Q',5,-5,-5,-9,'Z'],top,null)
  path(c,['M',-11,-16,'L',-5,-19,'L',5,-17,'L',-2,-14], 'rgba(244,249,181,.49)', null)
  path(c,['M',14,-11,'Q',21,-10,23,0,'L',12,3], 'rgba(20,51,53,.32)',null)
  c.restore()
}
// Concentric elliptical arcs keep every voussoir joint in the arch ring.
function bridge(c){
  c.save()
  c.translate(385,191)
  path(c,['M',-241,-27,'Q',0,-193,241,-27,'L',251,17,'L',99,15,
    'C',95,-87,-91,-89,-98,14,'L',-245,18,'Z'], '#504843','#423b36',2)
  path(c,['M',-241,-27,'Q',0,-193,241,-27,'L',251,17,'L',106,9,
    'C',101,-113,-102,-112,-106,9,'L',-245,18,'Z'], wash(c,-107,6,['#e2c183','#b49362','#827052']),'#494038',1.7)
  const arch=(a,outer)=>[Math.cos(a)*(outer?128:106),4-Math.sin(a)*(outer?104:83)]
  for(let i=0;i<15;i++){
    const start=PI*i/15,end=PI*(i+1)/15
    poly(c,[arch(start,true),arch(end,true),arch(end,false),arch(start,false)],
      ['#d3b882','#c8a573','#d9bc82','#be9d72'][i%4],'#735b48',1.15)
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    path(c,['M',112,-50,'L',192,-50,'M',127,-25,'L',218,-25,
      'M',143,-50,'L',143,-25,'M',169,-25,'L',169,0],null,'#816649',1.4)
    c.restore()
  }
  poly(c,[[-16,-102],[16,-102],[10,-73],[-10,-73]],'#f6d994','#79543c',1.6)
  path(c,['M',-241,-24,'Q',0,-189,241,-24],null,'rgba(91,51,32,.42)',9)
  for(let i=-10;i<=10;i++){
    const x=24*i,y=-110+83*(x/241)**2
    line(c,[x,y-30,x,y],'#5a4036',i%5===0?7:4)
    line(c,[x-1,y-29,x-1,y-3],'#edba6e',1.5)
    if(i%5===0)rect(c,x-4,y-36,8,4,'#955233')
  }
  for(const dy of [0,-17,-31]){
    const rail=['M',-241,-27+dy,'Q',0,-193+dy,241,-27+dy]
    path(c,rail,null,'#63362d',dy?4.5:7)
    c.save();c.translate(0,dy?-1.5:-2.8);path(c,rail,null,'#f3bd74',dy?1.35:2.4);c.restore()
  }
  c.restore()
}
function creekBank(c){
  // A projecting bank separates the pool at the feet from the upstream
  // curve and slopes away before the stone bridge comes into view.
  path(c,['M',-700,296,'Q',-684,287,-685,259,'Q',-692,237,-675,233,
    'Q',-666,194,-617,155,'C',-541,139,-501,190,-463,194,'C',-353,202,-332,284,-210,296,
    'Q',-355,334,-700,296],wash(c,169,294,['#386f50','#679957','#98c5aa']),null)
  path(c,['M',-697,272,'Q',-685,262,-691,249,'Q',-693,240,-682,232,
    'M',-400,219,'Q',-366,249,-342,255],null,'#c5f7dc',1.8)
  for(const [x,y,r] of [[-635,185,52],[-574,174,67],[-519,197,39],[-451,214,42]]){
    canopy(c,x,y,r,'#326c4e','#6da342')
  }
  path(c,['M',-671,248,'Q',-594,186,-491,221,
    'Q',-370,272,-347,283,'Q',-401,272,-467,251,
    'Q',-543,210,-671,248],'#9fc262',null)
  for(const [x,y,r] of [[-678,269,.85],[-632,257,1.88],[-579,245,1.05],[-445,248,1.6],
    [-406,261,1.13],[-354,278,1.71],[-301,286,.94]]){
    stone(c,x,y,r,'#44635c','#93b68b')
  }
  for(const [x,y,r] of [[-609,263,.91],[-539,247,.72],[-462,258,1.16],[-390,276,.84]]){
    fern(c,x,y,r,'#256744','#a2bb42')
  }
  oval(c,-529,269,43,3.6,'#bbd985',null)
  oval(c,-490,278,19,2.1,'#c7df91',null)
}
function creek(c){
  rect(c,-1024,0,1784,360,wash(c,0,160,['#7ccec0','#f9efb5','#c1e7bf']))
  path(c,['M',-1024,72,'L',-861,8,'L',-773,67,'L',-689,53,'L',-608,103,'L',-512,72,'L',-383,99,'L',-242,42,'L',-159,97,'L',-78,68,'L',0,140,'L',140,46,'L',228,78,'L',307,22,'L',421,104,
    'L',491,41,'L',579,58,'L',760,21,'L',760,260,'L',-1024,260], '#69aa8c',null)
  for(let i=-12;i<10;i++)canopy(c,i*88,124+sin(i*7)*19,81,'#3f8663','#74af57')
  rect(c,-1024,144,1784,216,wash(c,142,334,['#166b6d','#229895','#5bcbc2','#addfc4']))
  path(c,['M',195,142,'L',563,142,'Q',538,210,416,215,'Q',318,221,212,221],
    wash(c,144,216,['#14484b','#20665c','rgba(35,121,113,0)']),null)
  path(c,['M',326,145,'Q',381,138,440,145,'L',418,187,'Q',367,205,341,190],
    wash(c,145,195,['#8ccaaa','#398c7c','rgba(39,124,114,0)']),null)
  for(let i=-71;i<50;i++){
    const x=i*113%(i<0?1024:709),y=153+Math.abs(i*37)%142
    path(c,['M',x,y,'Q',x+10,y+3,x+29+i%17,y-1],null,i%3?'#8de0cb':'#dbfbda',1.1)
  }
  path(c,['M',-1024,119,'Q',-858,140,-707,106,'Q',-555,75,-465,122,'Q',-287,155,-112,118,
    'L',-95,165,'C',-325,211,-404,139,-652,173,'Q',-882,194,-1024,159],
    wash(c,121,181,['#367553','#58955f']),null)
  for(let i=-22;i<-1;i++){
    const x=i*47+sin(i)*12
    stone(c,x,167+11*sin(i*.97),1.34+.72*cos(4*i),'#355a50','#769277')
  }
  stone(c,307,175,1.84,'#355a50','#769277')
  stone(c,458,177,1.57,'#355a50','#769277')
  bridge(c)
  for(const side of [-1,1]){
    c.save();if(side===1){c.translate(760,8);c.scale(-1,1)}
    path(c,['M',-174,164,'Q',-115,100,-20,80,'Q',140,124,211,190,'Q',266,204,281,224,
      'Q',267,237,232,235,'Q',98,242,-20,284,'Q',-143,235,-174,164],
      wash(c,90,240,['#204d3e','#477943','#627c45']),null)
    for(const [x,y,s] of [[40,230,2],[102,224,1.5],[152,220,1.3],[213,222,1.35],[264,222,.96],[297,212,.66]]){
      stone(c,x,y,s,'#465f57','#95b282')
    }
    fern(c,211,215,.68,'#1d6d45','#9ab537')
    fern(c,104,220,1.07,'#1d6d45','#9ab537')
    path(c,['M',231,231,'Q',266,235,287,226,'M',278,218,'Q',303,220,320,211],null,'#cff4d6',1.6)
    for(let i=0;i<4;i++)canopy(c,62*i,30+21*sin(i),105-6*i,'#236248','#4c924d')
    c.restore()
  }
  for(const x of [-133,-82,-48,1]){
    stone(c,x,247+x*.26,1.57+.42*sin(x),'#546e65','#8eac81')
    if(x!==-48)fern(c,x,234+x*.26,.94+.27*cos(x),'#1d6d45','#9ab537')
  }
  for(const x of [-946,-829,-572,-489,-376,-102])canopy(c,x,29,118,'#236248','#4c924d')
  path(c,['M',-1027,277,'C',-327,243,-191,312,0,269,'Q',216,220,330,289,'C',476,331,577,217,760,262,
    'L',760,360,'L',-1027,360], '#8accc0','#dcffe3',4)
  path(c,['M',-1027,292,'C',-327,258,-191,327,0,285,'Q',216,238,330,299,'C',476,344,577,232,760,272,
    'L',760,360,'L',-1027,360], '#98c5aa',null)
  creekBank(c)
  for(const x of [-827,-784,-713,-498,-316,-269,-88,-45,-2])stone(c,x,286+sin(x)*10,1+.35*cos(x),'#507778','#adc3a1')
  for(const [x,y,s] of [[206,275,.82],[261,293,.6],[472,307,.8],[560,279,1.3],[596,269,.74]]){
    stone(c,x,y,s,'#507778','#adc3a1')
  }
}
function hillsideFarm(c,x,y,s){
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  for(const [u,r] of [[-57,36],[-75,22],[60,41],[75,29]]){
    oval(c,u,-r,9,r,'#345846',null)
    oval(c,u-2,-r*1.1,6,r*.87,'#72904d',null)
  }
  oval(c,0,1,103,6,'#777435',null)
  rect(c,-39,-34,67,35,'#ffdb8d')
  poly(c,[[28,-34],[51,-32],[51,-2],[28,1]],'#bb7141',null)
  poly(c,[[-39,-34],[51,-32],[51,-23],[28,-20],[-39,-25]],'#ab6036',null)
  rect(c,-28,-21,12,22,'#77452d')
  for(const u of [-5,12,35]){
    rect(c,u,-19,9,11,'#673e34')
    line(c,[u+4,-19,u+4,-9],'#f1af63',1.3)
  }
  rect(c,2,-67,9,20,'#a95130')
  rect(c,0,-69,13,4,'#622f28')
  poly(c,[[-48,-32],[-24,-58],[31,-58],[59,-31],[29,-27]],'#a4442f','#663729',1.8)
  poly(c,[[-48,-32],[-24,-58],[31,-58],[29,-27]],'#cf6039',null)
  line(c,[-42,-36,29,-32,55,-35],'#f3a257',1.9)
  c.restore()
}
function teaSpur(c){
  // The near slope crosses the old rows diagonally, revealing an orchard
  // against the middle distance instead of stacked parallel brush strokes.
  path(c,['M',-945,262,'C',-702,274,-567,151,-424,172,
    'C',-280,177,-225,241,-100,221,'Q',-21,216,96,289,
    'L',-379,321,'L',-931,277,'Z'],wash(c,165,305,['#849439','#b7be4a','#88a73e']),null)
  path(c,['M',-890,260,'C',-679,267,-482,150,-351,198,
    'Q',-227,251,-132,236,'Q',-263,263,-395,214,
    'C',-499,173,-670,273,-890,260],'#d8da68',null)
  path(c,['M',-711,264,'Q',-458,181,-317,246,'Q',-177,283,-63,245,
    'Q',-153,302,-332,274,'Q',-468,210,-711,264],'#647f37',null)
  path(c,['M',-609,240,'Q',-467,202,-358,240,'Q',-454,217,-609,248,
    'M',-379,248,'Q',-221,296,-78,257,'Q',-207,309,-365,259],'#93b544',null)
  path(c,['M',-478,175,'Q',-447,175,-413,188,'Q',-376,202,-449,230,
    'Q',-481,246,-423,298,'L',-339,306,'Q',-460,254,-413,225,
    'Q',-338,179,-478,175],wash(c,172,313,['#ffec98','#c89039']),null)
  for(const [x,y,s] of [[-581,208,22],[-552,200,25],[-523,193,14],[-355,210,30],[-309,227,22],[-276,237,34],[-102,251,24],[-61,256,31]]){
    oval(c,x,y,s*.61,s*.1,'#789035',null)
    path(c,['M',x-3,y,'L',x,y-s,'L',x+4,y],'#624e2d',null)
    canopy(c,x,y-s*.85,s*.74,'#476d3a','#94ad46')
  }
}
function tea(c){
  rect(c,-1024,0,1784,360,wash(c,0,162,['#9593b2','#efaf92','#ffda94','#fff6bb']))
  cloud(c,-713,86,.88,'#ffe9c0','#ffd3a5')
  cloud(c,-174,69,.95,'#ffe9c0','#ffd3a5')
  sunlight(c,418,101,37,'#fffdd7')
  cloud(c,267,93,.64,'#ffe9c0','#ffd3a5');cloud(c,589,124,.79,'#ffebba','#ffca96')
  for(let j=0;j<3;j++){
    const d=['M',-1024,104+28*j,'Q',-942,71+35*j,-844,112+23*j,'Q',-743,158+18*j,-687,101+27*j,'Q',-611,58+32*j,-512,104+28*j,'Q',-377,59+29*j,-318,97+29*j,
      'Q',-225,147+28*j,-148,98+22*j,'C',-78,63+20*j,-20,88+24*j+27*sin(3*j),29,107+24*j+27*sin(3*j)]
    for(let i=1;i<=12;i++){
      const x=i*70,y=107+24*j+27*sin(1.6*i+3*j)
      d.push('Q',x-20,y-19,x+29,y)
    }
    path(c,[...d,'L',800,300,'L',-1024,300],['#cb8e78','#a38170','#727961'][j],null)
    path(c,['M',-1024,120+25*j,'Q',-201,151+22*j,0,135+25*j,'Q',420,101+35*j,760,126+24*j,
      'L',760,168+28*j,'Q',350,135+24*j,0,170+23*j,'Q',-288,183+23*j,-1024,148+25*j], 'rgba(255,228,166,.48)',null)
  }
  // Nest the buildings on a spur above the uppermost row.
  path(c,['M',-1024,184,'Q',-794,165,-680,183,'Q',-422,154,-195,179,
    'Q',-55,198,102,149,'Q',228,101,376,173,'Q',483,126,559,136,
    'Q',673,149,760,167,'L',760,355,'L',-1024,355],
    wash(c,120,306,['#8c9d3c','#d0ac4a','#bc863c']),null)
  hillsideFarm(c,257,143,.81)
  hillsideFarm(c,521,146,.52)
  for(let row=0;row<8;row++){
    const y=174+10*row+1.55*row*row,rise=sin(row*.58)*35,w=8+1.9*row
    const terrace=['M',-1028,y-7,'C',-801,y+14,-702,y+75,-516,y-7,
      'C',-303,y-38,-155,y+39,-10,y,
      ...cubicPieces(8,-10,y,152,y-40,302,y+rise,411,y+10),
      ...cubicPieces(7,411,y+10,517,y+18,654,y-69,780,y+15)]
    for(const [dy,width,tone] of [[0,w,row<3?'#596036':'#355836'],[-.28*w,.64*w,row<3?'#909a37':'#719632'],[-.52*w,.18*w,'#d8dc59']]){
      c.save()
      c.translate(0,dy)
      path(c,terrace,null,tone,width)
      c.restore()
    }
    // Follow the hedge tangents with small, broken highlights. The nearer
    // rows get broader clumps of leaves and deeper notches in their shade.
    const light=[],shade=[]
    for(let i=0;i<16;i++){
      const t=(i+.6+.32*sin(11*i+row))/16,u=1-t
      const x=-10*u**3+456*u*u*t+906*u*t*t+411*t**3
      const top=y-120*u*u*t+3*rise*u*t*t+10*t**3-w*.47
      const r=w*(.38+.17*sin(17*i+row))
      light.push('M',x-r,top,'Q',x,top-r*.72,x+r,top,'Q',x,top-r*.1,x-r,top)
      if(i%2)shade.push('M',x-r,top+w*.48,'Q',x+r*.2,top+w*.59,x+r,top+w*.31,
        'Q',x+r*.38,top+w*.71,x-r,top+w*.48)
    }
    path(c,light,'#c7d652',null)
    path(c,shade,'rgba(49,74,36,.36)',null)
  }
  teaSpur(c)
  path(c,['M',391,179,'C',311,201,522,237,354,264,'Q',293,284,264,335,
    'L',344,334,'C',359,281,602,261,410,204,'Q',363,191,391,179],
    wash(c,181,320,['#ffe08a','#cd8d42']),null)
  path(c,['M',384,181,'C',329,200,497,230,388,257,'Q',322,274,304,290],
    null,'#ffe39a',2.3)
  path(c,['M',-1024,265,'C',-310,211,-238,330,0,281,'C',212,235,307,366,489,287,'Q',647,238,760,285,
    'L',760,360,'L',-1024,360], '#93ae41',null)
  path(c,['M',-1024,293,'C',-310,235,-238,352,0,302,'Q',210,269,290,301,
    'Q',324,314,362,302,'Q',581,275,760,307,'L',760,360,'L',-1024,360], '#b6bf61',null)
  for(const x of [-816,-758,-648,-571,-538,-324,-121,-77,163,212,551,615]){
    const y=300+sin(x)*7,s=29+11*cos(x)
    oval(c,x,y+8,s+4,s*.18,'#889b3f',null)
    canopy(c,x,y,s,'#476738','#809832')
    for(let i=0;i<3;i++){
      const u=x+(i-1)*s*.45,v=y-s*(.5+.2*cos(x+i))
      path(c,['M',u,v,'Q',u-9,v-2,u-10,v-9,'Q',u-1,v-9,u,v,
        'Q',u+3,v-12,u+12,v-11,'Q',u+9,v-2,u,v],'#c3cc51','#5f752f',.8)
    }
  }
}

const painters={1:beach,2:desert,4:forest,5:creek,9:tea}
function paint(c,id){painters[id](c)}
module.exports={paint}
function camel(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s)
  const fur='#7f4341'
  oval(c,4,4,28,2.6,'rgba(101,47,45,.34)',null)
  for(const [start,knee,end] of [[-15,-17,-20],[-12,-9,-8],[6,10,6],[13,14,18]]){
    line(c,[start,-13,knee,-5,end,3,end+2,3],fur,2.25)
  }
  path(c,['M',-20,-15,'Q',-18,-24,-11,-21,'Q',-6,-35,2,-24,'Q',6,-20,11,-19,
    'Q',17,-12,19,-29,'Q',19,-37,27,-34,'L',32,-30,'Q',31,-26,25,-29,
    'C',24,-22,23,-5,12,-9,'Q',3,-5,-6,-11,'Q',-17,-7,-20,-15],fur,null)
  path(c,['M',-16,-19,'Q',-22,-19,-23,-10],null,fur,1.8)
  poly(c,[[-11,-21],[6,-20],[3,-13],[-10,-14]],'#da6e36',null)
  line(c,[-10,-16,3,-15],'#ffce70',1.2)
  c.restore()
}
function desert(c){
  rect(c,-1024,0,1784,360,wash(c,0,226,['#a35069','#f28a55','#ffc777','#ffe6a0']))
  sunlight(c,351,134,58,'#fff3b3')
  for(const [x,y,w] of [[-818,94,124],[-556,68,159],[89,84,151],[240,119,95],[436,136,112],[478,77,163],[281,154,132]]){
    path(c,['M',x,y,'Q',x+w*.43,y-9,x+w,y-3,'Q',x+w*.6,y+3,x,y], '#ffd599',null)
  }
  path(c,['M',-1024,166,'L',-819,104,'L',-773,146,'L',-719,136,'L',-666,177,'L',-540,151,'L',-356,143,'L',-249,188,'L',-171,155,'L',-134,157,'L',-96,121,'L',-68,125,'L',0,183,'L',108,151,'L',155,170,'L',235,135,'L',349,195,'L',509,165,
    'L',539,149,'L',617,177,'L',760,147,'L',760,270,'L',-1024,260], '#d17a55',null)
  poly(c,[[-819,104],[-773,146],[-719,136],[-680,169],[-755,151]],'#a45245',null)
  poly(c,[[-96,121],[-68,125],[0,183],[-65,167]],'#a45245',null)
  for(const [x,y,s] of [[200,212,.76],[510,202,1.14],[598,210,.56]]){
    c.save()
    if(x<351){c.translate(2*x,0);c.scale(-1,1)}
    const peak=y-103*s
    poly(c,[[x-89*s,y],[x,peak],[x+104*s,y]],wash(c,peak,y,['#ffbb53','#e17a3c']),'#ba6242',.9)
    poly(c,[[x,peak],[x+104*s,y],[x-8*s,y]],wash(c,peak,y,['#c35938','#974039']),null)
    poly(c,[[x,y-103*s],[x-22*s,y-77*s],[x-1*s,y-81*s]],'#ffdc77',null)
    for(let i=0;i<10;i++){
      const q=27+i*7.4,level=peak+q*s
      const left=x-q*.86*s,mid=x-q*.077*s
      line(c,[left,level,mid,level+s,x+q*s*.95,level-2*s],'rgba(110,45,35,.28)',.85)
      line(c,[left,level,left+(7+i*.8)*s,level],'#ffce66',1.2)
      if(i%2)line(c,[mid-13*s,level,mid-12*s,level-5*s],'#d8753c',1)
    }
    c.restore()
  }
  rect(c,-1024,202,1784,158,'#fab361')
  path(c,['M',-1024,201,'Q',-411,131,-271,193,'Q',-129,262,0,213,'Q',163,153,302,214,'Q',406,256,760,166,'L',760,268,'L',-1024,307], '#e9803e',null)
  path(c,['M',-1024,226,'C',-292,158,-197,266,0,260,'C',207,259,300,192,464,207,'Q',532,214,760,264,'L',760,350,'L',-1024,350], '#ffc065',null)
  path(c,['M',234,231,'Q',464,162,655,249,'C',472,202,438,273,234,231],
    wash(c,198,246,['#ce5e36','#f1904e']),null)
  path(c,['M',233,231,'Q',464,162,655,249,'Q',468,171,233,231],'#ffda83',null)
  path(c,['M',-1024,277,'C',-322,222,-221,314,-5,235,'C',128,186,304,280,440,266,'Q',619,246,765,213,'L',765,360,'L',-1024,360], '#f59f50',null)
  for(const [x,s] of [[-221,.48],[-212,.34],[-178,.56]])palm(c,x,235,s,x===-212?-.59:.09,true)
  oval(c,-194,237,73,5,'#7ca889',null);oval(c,-187,236,52,1.5,'#f7de8b',null)
  c.save();c.translate(-30,-5)
  path(c,['M',294,212,'Q',298,224,305,224,'M',344,214,'Q',349,228,360,227],null,'#934f3b',.9)
  camel(c,274,231,.64);camel(c,319,238,.81);camel(c,375,242,.88)
  c.restore()
  path(c,['M',-1024,242,'Q',-236,200,0,305,'Q',137,226,273,272,'Q',437,313,552,279,'Q',638,249,760,245,'L',760,360,'L',-1024,360], '#ffbf65',null)
  path(c,['M',-1024,308,'C',-285,208,-183,341,0,292,'C',200,238,268,333,428,292,'Q',620,236,760,283,'L',760,360,'L',-1024,360], '#ed9852',null)
  path(c,['M',-1024,331,'C',-303,252,-160,388,0,317,'C',140,242,235,342,426,299,'C',580,258,606,304,760,310,'L',760,360,'L',-1024,360], '#f6b76c',null)
  for(let i=0;i<5;i++){
    const y=274+i*5
    path(c,['M',464+i*21,y+20,'Q',541+i*9,y-16,685-i*6,y+13,
      'Q',550+i*9,y-11,464+i*21,y+20],'#ffce7c',null)
  }
}
