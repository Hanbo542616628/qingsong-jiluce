const {line,oval,path,sparkle}=require('./ink')

const ink='#462d47',milk='#fff6d2'
function wash(c,y,z,...stops) {
  const g=c.createLinearGradient && c.createLinearGradient(0,y,0,z)
  if(!g || !g.addColorStop)return stops[0]
  stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color))
  return g
}

function cloud(c,x,y,s) {
  c.save();c.translate(x,y);c.scale(s,Math.abs(s))
  path(c,['M',-91,1,'Q',-97,0,-86,-2,'L',-61,-4,'C',-40,-5,-49,-23,-27,-19,
    'C',-20,-39,8,-38,13,-16,'Q',29,-20,34,-9,'C',38,-2,52,-5,67,-2,
    'Q',71,1,61,1,'L',29,1,'Q',25,2,32,4,'Q',38,8,23,8,
    'L',-45,7,'Q',-62,6,-50,3,'Q',-45,1,-54,1,'Z'],milk,'#ea986f',1.2)
  path(c,['M',-32,-11,'Q',-15,-27,-6,-10,'Q',8,-18,16,-6,
    'L',27,-4,'Q',-2,-1,-42,-4,'Q',-19,-6,-32,-11],'#ffdfad',null)
  line(c,[42,6,77,6],'#fffadf',2.3)
  line(c,[-27,13,4,13],'#fff9d8',1.5)
  c.restore()
}

function daybreak(c,h) {
  c.fillStyle=wash(c,0,h*.51,'#fff0d2','#ffe2bb','#ffb59a')
  c.fillRect(0,0,390,h*.52)
  const x=303,y=h*.351,r=Math.min(h*.068,53)
  const glow=c.createRadialGradient && c.createRadialGradient(x,y,0,x,y,r*2)
  if(glow && glow.addColorStop) {
    glow.addColorStop(.36,'#fff7ad');glow.addColorStop(1,'rgba(255,232,147,0)')
    c.fillStyle=glow;c.fillRect(x-2*r,y-2*r,4*r,4*r)
  }
  oval(c,x,y,r+5,r+5,null,'rgba(255,255,221,.73)',1.2)
  oval(c,x,y,r,r,wash(c,y-r,y+r,'#ffad53','#ff8157','#ff666a'),milk,2)
  path(c,['M',x-r*.77,y-r*.45,'Q',x-r*.55,y-r*.84,x-r*.13,y-r*.87],null,'#ffda82',2.8)
  cloud(c,18,h*.32,1.16)
  cloud(c,385,y+r*.42,1.02)
  cloud(c,80,h*.402,-.66)
  // A pair of distant swifts above the left bank.
  for(const [u,v,s] of [[100,.342,1],[124,.325,.62]]) {
    c.save();c.translate(u,v*h);c.scale(s,s)
    path(c,['M',-9,-4,'Q',-3,-4,0,0,'Q',3,-5,9,-6,'Q',4,-3,0,3,'Q',-4,-2,-9,-4],'#925061',null)
    c.restore()
  }
}

function hills(c,h) {
  c.save();c.translate(0,h*.51);c.scale(1,Math.min(h/844,1.1))
  path(c,['M',-2,-85,'C',60,-91,82,-28,146,-43,'C',202,-58,202,-32,261,-46,
    'C',337,-67,325,-97,393,-93,'L',393,4,'L',-2,4,'Z'],'#ffa183','#ffc997',2)
  path(c,['M',-2,-61,'C',44,-60,58,-81,113,-35,'C',148,-11,197,-30,233,-23,
    'C',261,-18,300,-73,352,-61,'Q',373,-57,393,-68,'L',393,4,'L',-2,4,'Z'],'#f78678','#ffbe95',1.8)
  path(c,['M',-2,-64,'C',65,-43,35,-15,141,-14,'Q',177,-16,219,-7,
    'Q',253,-19,287,-18,'C',342,-18,333,-45,393,-49,'L',393,5,'L',-2,5,'Z'],'#ce6573','#ed7172',1.3)
  path(c,['M',-5,-49,'Q',34,-32,51,-12,'Q',31,-24,14,-23,'L',-5,-25,
    'M',333,-14,'Q',356,-37,395,-39,'L',396,-31,'Q',365,-33,333,-14],'#ee877c',null)
  // Small terraced banks taper to a quiet horizon in the middle.
  for(let i=0;i<2;i++) {
    c.save()
    if(i){c.translate(390,0);c.scale(-.88,.84)}
    path(c,['M',-2,-23,'Q',5,-32,19,-25,'Q',34,-33,41,-20,
      'Q',53,-26,62,-16,'Q',68,-19,72,-12,'Q',81,-15,87,-8,
      'Q',106,-12,111,-5,'Q',135,-6,158,1,'L',-2,1,'Z'],'#775068',null)
    path(c,['M',-2,-14,'Q',25,-20,35,-13,'Q',54,-14,66,-7,'Q',73,-11,93,-4,
      'L',130,1,'L',-2,1,'Z'],'#407b79',null)
    c.restore()
  }
  c.restore()
}

function pond(c,h) {
  const bank=h*.51,alpha=c.globalAlpha
  c.fillStyle=wash(c,bank,h,'#baffdc','#7de3ce','#57ccbd','#319aa7')
  c.fillRect(0,bank,390,h-bank)
  line(c,[0,bank,390,bank],milk,1.6)
  c.save();c.translate(0,bank)
  path(c,['M',0,1,'L',150,1,'Q',153,3,92,4,'Q',77,7,93,7,
    'Q',109,10,24,14,'L',0,21,'M',390,1,'L',265,1,'Q',247,4,365,5,
    'Q',382,9,342,10,'Q',314,12,390,16],'#68cdc0',null)
  // Broken paths of light widen towards the viewer.
  for(let i=0;i<25;i++) {
    const f=i/24, y=(.004+f*f*.201)*h
    const x=301+Math.sin(i*8.2)*(10+f*25),l=(2+f*24)*(1.2+.7*Math.cos(3.3*i))
    c.globalAlpha=alpha*(.8-f*.55)
    line(c,[x-l,y,x+l,y],i%3?'#fff5ac':'#fffcec',1.2+i%4*.62)
  }
  c.restore()
  for(let i=0;i<40;i++) {
    const x=12+((i*177.3+157.5*Math.sin(i*2.67))%358),y=h*(.526+.43*((i*157)%73)/73)
    if(x>86 && x<280 && y<h*.66)continue
    const r=.72+.62*Math.sin(i*17)
    line(c,[x,y,x+18*r,y],i%4?'rgba(255,255,212,.42)':'rgba(43,152,166,.38)',1.6)
    if(i%3===0)line(c,[x+18*r+4,y,x+18*r+7,y],'rgba(255,255,212,.67)',1.6)
  }
}

// A bent blade with a rolled edge. The centre vein follows its silhouette.
function blade(c,x,y,angle,s,color,lit) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(s,Math.abs(s))
  path(c,['M',0,3,'C',-28,-14,-38,-58,14,-96,'C',4,-78,36,-52,22,-26,
    'Q',15,-12,0,3,'Z'],color,ink,2.2)
  path(c,['M',-9,-5,'Q',-38,-51,11,-91,'Q',-13,-52,-9,-5],lit,null)
  path(c,['M',0,0,'Q',-8,-51,8,-77,'M',-1,-24,'Q',5,-27,13,-40,
    'M',0,-44,'Q',-5,-51,-6,-62],null,ink,1.35)
  path(c,['M',6,-15,'Q',14,-24,17,-33],null,lit,2.5)
  c.restore()
}

function pad(c,x,y,s) {
  c.save();c.translate(x,y);c.scale(s,Math.abs(s))
  oval(c,2,6,48,12,'rgba(21,92,125,.35)')
  path(c,['M',44,3,'Q',41,16,3,16,'C',-63,16,-62,-13,-8,-13,
    'Q',32,-14,42,-6,'L',14,-1,'Z'],'#2c947f',ink,2.1)
  path(c,['M',44,1,'C',35,16,-47,14,-45,-2,'C',-44,-19,23,-20,42,-7,
    'L',10,-2,'Z'],'#a3df69',ink,1.9)
  path(c,['M',-41,-4,'Q',-29,-18,29,-11,'Q',-14,-13,-41,-4],'#ecfc8f',null)
  path(c,['M',-8,-2,'L',-28,4,'M',-4,1,'L',-4,7,'M',2,-1,'L',12,5],null,'#63af65',1.5)
  oval(c,-29,-4,4,2,'#fffede')
  oval(c,-22,-6,1.5,1,milk)
  c.restore()
}

function flower(c,x,y,s) {
  c.save();c.translate(x,y);c.scale(s,s)
  for(const a of [0,-.64,.64,-1.15,1.15]) {
    c.save();c.rotate(a)
    path(c,['M',0,0,'Q',-16,-10,0,-30,'Q',16,-10,0,0],
      a===0?'#ff8192':'#ffb49f',ink,2)
    path(c,['M',0,-23,'Q',5,-15,3,-12],null,milk,2)
    c.restore()
  }
  oval(c,0,-6,8,6,'#ffb542',ink,1.7)
  path(c,['M',0,0,'C',-8,5,-20,2,-24,-7,'Q',-17,-10,-8,-6,
    'L',0,-10,'L',8,-6,'Q',17,-10,24,-7,'Q',15,5,0,0,'Z'],milk,ink,2)
  path(c,['M',-7,-5,'L',0,-1,'L',7,-5],null,'#f98676',2)
  c.restore()
}

function reeds(c,x,y,s) {
  c.save();c.translate(x,y);c.scale(s,Math.abs(s))
  path(c,['M',0,0,'Q',3,-40,22,-62,'M',0,0,'Q',16,-25,26,-30],null,ink,2.6)
  for(const [u,v,a] of [[21,-61,.49],[26,-30,.74]]) {
    c.save();c.translate(u,v);c.rotate(a)
    line(c,[0,0,0,-20],ink,1.5)
    line(c,[0,-2,0,-14],ink,8.5)
    line(c,[0,-2,0,-14],'#f48b59',5)
    line(c,[1,-9,1,-14],'#ffdf86',1.8)
    c.restore()
  }
  c.restore()
}

function banks(c,h) {
  const green=['#21867f','#69d783'],mint=['#2db496','#9beb8b'],jade=['#166777','#36ac85']
  const s=Math.min(1,h/842)
  reeds(c,-3,h*.563,.92*s)
  blade(c,-15,h*.583,.13,.98*s,...green)
  blade(c,-13,h*.586,.8,.62*s,...mint)
  blade(c,403,h*.559,-.58,-.85*s,...green)
  blade(c,399,h*.584,-.28,-.67*s,...mint)
  pad(c,67,h*.542,.45)
  pad(c,344,h*.583,-.64)
  pad(c,15,h*.609,-.99)
  flower(c,26,h*.609-4,.89)
  pad(c,372,h*.66,1.1)
  flower(c,365,h*.66-4,Math.min(1.1,h/655))
  pad(c,303,h*.653,-.36)
  // Separate silhouettes at opposite corners leave space for the reader.
  blade(c,-15,h*.796,.38,1.28*s,...green)
  blade(c,-21,h*.799,.96,.94,...mint)
  blade(c,414,h*.878,-.23,-1.54*s,...jade)
  blade(c,408,h*.845,-1.03,-.73,...green)
  blade(c,-8,h+8,.03,-1.69*s,...jade)
  blade(c,392,h+16,-.09,1.58*s,...green)
  blade(c,-10,h+5,1.1,1.29,...green)
  blade(c,397,h+13,-.97,-1.31,...mint)
}

// Normalise the width only. Circular shapes stay round as the viewport changes.
function paintGarden(c,w,h) {
  if(!(w>0&&h>0))return
  c.save();c.scale(w/390,w/390);c.lineJoin=c.lineCap='round'
  const height=h*390/w
  daybreak(c,height)
  hills(c,height)
  pond(c,height)
  banks(c,height)
  c.restore()
}

function butterfly(c,x,y,t,s) {
  c.save();c.translate(x,y);c.scale(s,Math.abs(s));c.rotate(.24*Math.sin(t*2))
  const beat=.71+.29*Math.cos(t*11)
  for(const a of [-1,1]) {
    c.save();c.scale(a*beat,1)
    path(c,['M',0,1,'C',-1,-7,17,-19,11,-4,'Q',10,-1,7,0,'C',13,6,4,12,0,1],
      '#ffc544',ink,1.65)
    oval(c,8,-6,1.9,2.3,milk)
    c.restore()
  }
  line(c,[0,-3,0,4],ink,2.4)
  c.restore()
}

// Only these small highlights and the butterfly change between frames.
function gardenBreeze(c,w,h,t=0,active=0,bloom=0) {
  if(!(w>0&&h>0))return
  c.save();c.scale(w/390,w/390);c.lineCap=c.lineJoin='round'
  const height=h*390/w
  for(let i=0;i<7;i++) {
    const x=295+Math.sin(i*7.9)*(15+i*2)+Math.sin(t*1.2+i)*5
    const y=height*(.523+.018*i)+Math.sin(t*1.6-i)*1.3
    const shine=(1+Math.sin(t*2.6+i*14))*.5
    line(c,[x-shine*11,y,x+shine*11,y],milk,1.7)
    if(shine>.22)sparkle(c,x,y,shine**2*(6+active+3*bloom),milk,null)
  }
  const x=61+16*Math.cos(.79*t)+4*Math.sin(1.84*t)
  const y=height*.472+9*Math.sin(1.21*t)-4*active-7*bloom
  butterfly(c,x,y,t,.76)
  c.restore()
}

module.exports={paintGarden,gardenBreeze}
