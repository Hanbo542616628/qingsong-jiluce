const {path,oval,poly,line,sparkle,ease,mix}=require('./ink')
const {sin,cos,PI}=Math
const ink='#39263f',ice='#b7dff4',white='#fffef0',gold='#ffcd46'
const red='#ed3541',velvet='#a82148',jade='#119b83',pink='#ff8391'
function start(c){
  c.save()
  c.lineJoin=c.lineCap='round'
}
function shape(c,d,fill,stroke=ink,w=2.1){path(c,d,fill,stroke,w)}
function blink(t){return Math.min(1,Math.abs(t%3.6-2.5)*13)}
// Unlike the spring-back of the pose, a tossed object travels only forward.
function flight(g,delay,len){
  if(g.tapAge==null || g.tapAge<=delay || g.tapAge>=delay+len)return 0
  return (g.tapAge-delay)/len
}

function lid(c,p,t){
  c.save()
  const arc=sin(PI*p)
  c.translate(-2-29*p,4-34*arc)
  c.rotate(-1.31*p-.16*arc+(1-p)*.018*sin(6*t))
  poly(c,[[-24,-7],[23,-7],[23,3],[-24,3]],jade,ink,2.1)
  poly(c,[[-23,-6],[-15,-6],[-15,2],[-23,2]],'#126479',null)
  line(c,[-14,-4,20,-4],'#77e5ae',1.8)
  poly(c,[[-2,-7],[7,-7],[7,3],[-2,3]],gold,ink,1.5)
  for(const d of [-1,1]){
    c.save();c.translate(2,-8);c.scale(d,1)
    shape(c,['M',0,0,'Q',13,-13,15,-8,'Q',21,3,0,0],gold,ink,1.8)
    shape(c,['M',6,-2,'Q',12,-8,14,-3,'Q',11,-1,6,-2],'#e17b30',null)
    c.restore()
  }
  oval(c,2,-9,4,3.6,'#ffec85',ink,1.8)
  c.restore()
}
function mitten(c,side,angle){
  c.save();c.scale(side,1);c.translate(11,4);c.rotate(angle)
  shape(c,['M',-2,1,'Q',8,1,16,-7],null,ink,3.1)
  c.translate(16,-7)
  shape(c,['M',-4,-1,'Q',-9,-8,-4,-9,'L',-2,-7,
    'C',0,-18,13,-14,8,-6,'Q',6,-2,2,0,'Z'],red)
  shape(c,['M',-1,-7,'Q',1,-13,5,-11],null,'#ffaf9a',1.9)
  shape(c,['M',-6,-3,'L',2,-1,'Q',5,5,-3,3,'Q',-8,3,-6,-3],white,ink,1.6)
  c.restore()
}
function snowman(c,t,r=0,g={}){
  start(c)
  const u=g.u==null ? .4 : g.u
  const cap=ease(.1,.18,u)*(1-ease(.724,.84,u))
  const rise=ease(.115,.19,u)*(1-ease(.68,.793,u))
  const bounce=sin(PI*ease(.15,.213,u))
  poly(c,[[-24,5],[-15,-1],[21,-1],[20,7],[-16,9]],velvet,ink,2)
  if(cap>.5)lid(c,cap,t)
  if(rise>0){
    c.save()
    if(rise<.89){
      c.beginPath();c.rect(-60,-86,120,92);c.clip()
    }
    c.translate(0,(1-rise)*52-3*bounce)
    const nod=sin(3.8*t),unfold=ease(.69,.994,rise)
    // The mittens tuck behind the head while it clears the gift rim.
    mitten(c,-1,mix(-1.46,-.07+.1*nod-r*(.16+.32*sin(25*t)),unfold))
    mitten(c,1,mix(-1.46,-.12+.1*nod-.37*r,unfold))
    oval(c,1,8,15,14,ice,ink,2.25)
    oval(c,4,7,11.5,11.4,white)
    shape(c,['M',-10,-1,'Q',-11,8,-19,9,'L',-13,12,'Q',-6,7,-6,1],jade)
    c.save();c.translate(1.2+nod,-12+.95*nod-r*2);c.rotate(.09*nod+.11*r)
    oval(c,-.4,10.8,14,5,red,ink,2)
    line(c,[-4,13,-3,15,3,14,4,13],white,1.6)
    oval(c,0,-1,16.7,14.7,ice,ink,2.3)
    oval(c,2,-2,14.5,13.2,white)
    const open=blink(t)*(1-.94*r)
    for(const x of [-5,11]){
      if(open<.3)shape(c,['M',x-2.7,-1,'Q',x,-6,x+2.7,-1],null,ink,1.9)
      else oval(c,x,-2,2.2,3.2*open,ink)
    }
    oval(c,-10,2.8,3.7,2.1,pink)
    oval(c,11.2,3.8,2.7,1.7,pink)
    shape(c,['M',2,0,'Q',4,-2,17,1,'Q',20,3,4,5,'Q',.5,3,2,0],'#ff9434',ink,1.45)
    shape(c,['M',-4,5,'Q',0,10,5,7],null,ink,1.7)
    shape(c,['M',-16,-6,'Q',-24,-13,-20,-23,'Q',-8,-29,12,-14,
      'L',15,-9,'Q',-4,-15,-16,-6],red)
    shape(c,['M',-15,-8,'Q',-18,-25,-8,-21,'Q',-15,-18,-10,-12],velvet,null)
    oval(c,-14-6*ease(.56,.95,rise),-21+1.3*nod,5.5,5.5,white,ink,1.8)
    shape(c,['M',-16,-10,'Q',-4,-19,13,-15,'Q',19,-13,15,-8,
      'Q',-2,-12,-15,-4,'Q',-20,-4,-16,-10],white,ink,1.9)
    c.restore()
    c.restore()
  }
  poly(c,[[-24,5],[-15,8],[-14,29],[-23,25]],'#b72040',ink,2.1)
  poly(c,[[-15,8],[21,5],[20,27],[-14,29]],red,ink,2.1)
  line(c,[-12,11,18,8],'#ff7963',1.8)
  poly(c,[[-2,7],[7,6],[7,27],[-2,28]],gold,ink,1.6)
  line(c,[1,10,1,25],'#fff9a0',1.75)
  sparkle(c,14,17,4,white,null)
  sparkle(c,-9,21,2.8,white,null)
  if(cap<=.5)lid(c,cap,t)
  const s=flight(g,.115,.72)
  if(s && rise>.7){
    const x=21+37*s,y=-17-24*sin(PI*s)+17*s,b=1-ease(.76,1,s)
    sparkle(c,x-8,y+3,3*b,white,'#5981b8')
    oval(c,x,y,7.5*b,7.5*b,ice,ink,1.8*b)
    oval(c,x-b,y-1.8*b,5.2*b,4.7*b,white)
  }
  c.restore()
}

function ingot(c,s){
  const k=ease(0,.16,s)*(1-ease(.76,1,s))
  c.save()
  c.translate(7+40*ease(0,.73,s),7-38*sin(s*s*PI*.92))
  c.rotate(.44-.8*s);c.scale(k,k)
  oval(c,0,-2,9.5,8.8,gold,ink,2)
  oval(c,-2,-6,4.9,2,'#fff7b4')
  shape(c,['M',-16,-6,'Q',0,3,16,-6,'L',10,7,'Q',0,11,-10,7,'Z'],'#ffab18')
  shape(c,['M',-13,-4,'Q',1,4,14,-4,'L',10,1,'Q',2,6,-10,1],'#fff29e',null)
  poly(c,[[0,0],[3.4,3.4],[0,7],[-3.4,3.4]],red,null)
  sparkle(c,-13,-10,5,white,'#b76118')
  sparkle(c,13,5,4.5,white,'#b76118')
  c.restore()
}
function lion(c,t,r=0,g={}){
  start(c)
  const step=sin(t*7.3),sway=sin(t*3.1),beat=step*step
  // The two short feet alternate, keeping one slipper planted on the drum.
  shape(c,['M',-23,18,'Q',-40,23,-36,5,'Q',-38,-1,-28,-2,
    'L',-5,1,'Q',-12,22,-23,18],red)
  shape(c,['M',-34,5,'Q',-33,11,-24,7,'Q',-29,17,-35,13],gold,null)
  oval(c,-4,12,21,11,velvet,ink,2.2)
  for(const d of [-1,1]){
    const lift=4*Math.max(0,d*step)
    c.save();c.translate(-3+d*14,22-lift)
    shape(c,['M',-9,-11,'L',6,-12,'Q',5,-5,10,-4,'Q',14,-1,9,5,'L',-9,5,'Z'],red)
    shape(c,['M',-10,-3,'Q',-5,-7,8,-4,'Q',15,-3,11,3,'L',-9,3,'Z'],gold,ink,1.65)
    line(c,[-4,-2,-4,1,1,-2,1,1],'#bb4227',1.1)
    c.restore()
  }
  c.save()
  c.translate(2+sway*2,-6-2*beat-4*r)
  c.rotate(.085*step-.15*r+.035*sway)
  // Scalloped fur, mirrored ears and a central mirror set in a gold frame.
  for(const d of [-1,1]){
    c.save();c.scale(d,1);c.translate(21,-11);c.rotate(.16*step*d+.29*r)
    shape(c,['M',-4,3,'Q',2,-14,11,-8,'Q',17,-3,10,2,'L',13,4,
      'Q',4,10,-4,3],gold)
    oval(c,6,-1,4.6,3.7,velvet)
    c.restore()
  }
  shape(c,['M',-25,3,'Q',-31,-13,-18,-17,'Q',-12,-23,-5,-19,
    'Q',-2,-26,8,-22,'Q',27,-20,27,-2,'Q',32,6,24,10,
    'Q',23,19,11,16,'L',-14,17,'Q',-26,19,-24,12,'Q',-33,9,-25,3],red)
  shape(c,['M',-22,6,'Q',-30,5,-26,11,'Q',-29,16,-21,16,'Q',-16,23,-11,14,
    'L',18,15,'Q',25,19,24,12,'Q',31,9,26,5],white,ink,1.8)
  shape(c,['M',-5,-16,'Q',-10,-25,5,-29,'Q',2,-23,9,-18],gold)
  oval(c,2,-15,7,7,'#ffd333',ink,1.8)
  oval(c,2,-15,4.3,4.3,'#3ddbbd',ink,1.4)
  oval(c,.6,-16.2,1.7,1.7,white)
  const jaw=2+9*r+beat*2
  shape(c,['M',-13,8,'L',20,8,'Q',21,17+jaw,5,16+jaw,'Q',-13,17+jaw,-13,8],ink)
  oval(c,4,12+jaw*.86,8,3.7,'#ff7285')
  c.save();c.translate(4,13+jaw)
  shape(c,['M',-17,-2,'Q',-3,4,16,-3,'Q',20,3,11,5,'Q',5,11,-1,6,
    'Q',-7,10,-12,5,'Q',-20,4,-17,-2],white,ink,1.8)
  shape(c,['M',-15,-2,'Q',-1,5,15,-2],null,gold,2.6)
  c.restore()
  const open=blink(t+.27)
  for(const d of [-1,1]){
    c.save();c.translate(2+d*13,-1);c.scale(d,1)
    oval(c,0,0,11.5,11.5,gold,ink,2)
    oval(c,0,0,9,9,white,ink,1.45)
    if(open>.16){
      oval(c,1.2*d,0,7,7.6*open,'#139d91',ink,1.5)
      oval(c,1.5*d,0,4.8,6*open,ink)
      oval(c,0,-2.4*open,2.1,2.1*open,white)
    }else line(c,[-8,1,7,1],ink,2.6)
    c.translate(0,-1.5*beat-r)
    shape(c,['M',-10,-6,'Q',-9,-13,-4,-12,'Q',-1,-18,6,-14,
      'Q',14,-15,13,-8,'Q',17,-4,12,-2,'Q',5,-11,-5,-7,'Q',-8,-3,-10,-6],white,ink,1.75)
    c.restore()
  }
  shape(c,['M',-13,10,'Q',-11,5,0,6,'Q',7,6,12,5,'Q',21,5,21,12,
    'L',18,16,'L',15,12,'Q',5,15,-6,12,'L',-9,16,'Z'],white,ink,1.6)
  shape(c,['M',-3,6,'Q',-5,2,2,2,'Q',14,-1,12,6,'Q',6,14,-3,6],red,ink,1.9)
  oval(c,2,5,1.55,1.25,ink);oval(c,8,5,1.3,1.2,ink)
  c.restore()
  const s=flight(g,.13,.85)
  if(s)ingot(c,s)
  c.restore()
}

function heart(c,x,y,s,tone){
  c.save();c.translate(x,y);c.scale(s,s)
  shape(c,['M',0,9,'C',-17,-1,-6,-12,0,-5,'C',7,-13,16,-1,0,9],tone,ink,1.8)
  shape(c,['M',-6,-1,'Q',-6,-4,-3,-4],null,white,1.65)
  c.restore()
}
function letter(c,t,r=0,g={}){
  start(c)
  const flap=sin(10*t+.35*sin(3*t)),open=ease(0,.81,r)
  c.rotate(.06*sin(4*t)-.1*r)
  for(const d of [-1,1]){
    c.save();c.scale(d,1);c.translate(18,3);c.rotate(-.23-.49*flap)
    shape(c,['M',0,-6,'Q',10,-10,21,-24,'C',26,-29,30,-14,22,-10,
      'Q',30,-8,21,0,'Q',26,11,2,10,'L',-3,8,'Z'],'#fffcee')
    shape(c,['M',1,3,'Q',10,4,21,-7,'Q',18,-3,12,2,'Q',16,4,20,1,
      'Q',17,9,3,9,'Z'],'#c2d7ff',null)
    shape(c,['M',13,-4,'L',23,-11,'M',12,4,'Q',18,3,21,0],null,'#85669c',1.6)
    c.restore()
  }
  const x=2,y=4
  c.translate(x,y)
  const corner=4-42*open
  // The flap hinges at the top seam. Once it crosses the seam the
  // stationery slides out between the lining and the front pocket.
  const fold=()=>shape(c,['M',-23,-13,'L',-3,corner,'Q',0,corner+(open>.42?-3:3),3,corner,
    'L',23,-13,'Z'],open>.42?'#ffc4cc':white,ink,2.1)
  if(open>.4)fold()
  poly(c,[[-23,-13],[23,-13],[23,15],[-23,15]],'#e890a1',ink,2.1)
  if(open>.4){
    const top=-9-17*ease(.4,1,open)
    poly(c,[[-17,top],[17,top],[17,8],[-17,8]],white,ink,1.6)
    line(c,[-13,top+4,12,top+4],'#efa2a9',1.4)
    line(c,[-13,top+8,2,top+8],'#efa2a9',1.4)
  }
  shape(c,['M',-23,-13,'L',0,3,'L',23,-13,'L',23,15,'L',-23,15,'Z'],'#ffefc8')
  shape(c,['M',-23,15,'L',0,-2,'L',23,15,'Z'],white,ink,1.7)
  if(open<=.4)fold()
  line(c,[-18,12,-10,12],'#ec8a87',1.5)
  oval(c,0,3,10.2,10,'#c92658',ink,1.7)
  oval(c,0,2,8.3,7.7,'#fb5271',gold,1.5)
  heart(c,0,2,.67,'#fff1a3')
  for(let i=0;i<3;i++){
    const s=flight(g,.09+.075*i,.78)
    if(!s)continue
    const k=ease(0,.25,s)*(1-ease(.66,1,s))
    const dx=(i-1)*27*s+4*sin(7*s+i),dy=-8-(i===1?39:30)*s
    heart(c,dx,dy,k*(i===1?1.04:.79),[pink,'#ff305c','#fb74ad'][i])
    if(i!==1)sparkle(c,dx+(i-1)*10,dy-6,k*4,gold,ink)
  }
  c.restore()
}
module.exports={snowman,lion,letter}
