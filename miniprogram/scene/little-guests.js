const {path,oval,line,poly,sparkle}=require('./ink')
const ink='#35283d',white='#fffbea',gold='#ffb837',orange='#ff7736'
const {sin,cos,PI}=Math
function roundEye(c,x,y,t,r){
  if(sin(t*1.89)>.984 && r<.2){
    path(c,['M',x-4,y,'Q',x,y-4,x+4,y],null,ink,2.6);return
  }
  oval(c,x,y,4.6,5.9+2*r,ink,null)
  oval(c,x+1.2,y-2,1.6,2,white,null)
}
function bubbles(c,t,r,x,y){
  for(let i=0;i<3;i++){
    const u=(t*.58+i/3)%1,rad=(3.2+i+r)*sin(PI*u)**.5
    if(rad<.8)continue
    const a=x+4*sin(6*u+i),b=y-u*(30+r*18)
    oval(c,a,b,rad,rad,'rgba(195,252,255,.46)','#598fa2',1.1)
    oval(c,a-.3*rad,b-.3*rad,rad*.29,rad*.26,white,null)
  }
}
function duck(c,t,r){
  bubbles(c,t,r,-35,-2)
  c.rotate(.055*sin(6*t)-.16*r)
  // A toy duck on a tiny two-wheel trolley. The brass key winds on tap.
  line(c,[-17,6,-33,-3],ink,4)
  c.save();c.translate(-32,-3);c.rotate(-.95)
  const spin=2+5*Math.abs(cos(t*2+r*1.5))
  for(const d of [-1,1])oval(c,d*spin,-3,spin,5,'#fad58a',ink,1.8)
  c.restore()
  for(const d of [-1,1]){
    oval(c,15*d,23,7,7,'#448c98',ink,2)
    oval(c,15*d+2*cos(t*9),23+2*sin(t*9),2.2,2.2,'#ffedcc',null)
  }
  path(c,['M',-15,19,'Q',-30,14,-30,-6,'L',-19,0,'C',-15,-10,20,-10,24,2,
    'Q',34,23,3,22,'Z'],gold,ink,2.4)
  path(c,['M',-26,4,'Q',-7,16,24,6,'Q',22,22,-4,19,'Q',-21,19,-26,4],'#ee892f',null)
  c.save();c.translate(-5,8);c.rotate(-.13+sin(t*10)*.12+r*.83)
  path(c,['M',8,4,'Q',-5,12,-18,-3,'L',-13,-3,'Q',-24,-12,-13,-10,'Q',12,-12,8,4],'#ffe87a',ink,2)
  c.restore()
  c.save();c.translate(8,-12-2*sin(5*t)-r*4)
  oval(c,0,0,19,18,'#ffdb41',ink,2.5)
  path(c,['M',-13,-10,'Q',-9,-15,-4,-14],null,'#fff9ae',3.5)
  roundEye(c,4,-2,t,r)
  oval(c,-5,6,4.6,2.3,'#ff9749',null)
  path(c,['M',12,6,'Q',21,16,29,6,'Z'],ink,ink,2)
  path(c,['M',12,5,'Q',19,15+7*r,27,7+6*r,'Q',20,6,12,5],orange,ink,1.8)
  path(c,['M',14,0,'Q',18,3,29,1,'Q',34,9,14,7,'Q',10,4,14,0],orange,ink,2)
  c.restore()
}
function penguin(c,t,r){
  for(const d of [-1,1]){
    const y=25-Math.max(0,d*sin(9*t))*4
    oval(c,d*11,y,10,4.5,orange,ink,2)
  }
  c.rotate(.092*sin(9*t))
  const black='#273456'
  for(const d of [-1,1]){
    c.save();c.scale(d,1);c.translate(18,1);c.rotate(-r*1.3+.19*sin(5*t))
    path(c,['M',-6,-9,'Q',10,-8,13,12,'Q',10,19,-6,6],black,ink,2.5)
    c.restore()
  }
  path(c,['M',-23,6,'Q',-19,-32,0,-31,'Q',21,-32,23,5,'Q',24,25,0,24,'Q',-26,25,-23,6],black,ink,2.6)
  path(c,['M',-14,8,'Q',-12,-8,6,-6,'Q',17,-5,19,10,'Q',19,22,1,22,'Q',-14,22,-14,8],white,null)
  path(c,['M',-16,-13,'Q',-11,-28,3,-20,'Q',17,-27,18,-13,'Q',21,2,2,1,'Q',-19,-1,-16,-13],white,null)
  for(const d of [-1,1]){
    roundEye(c,3+d*10,-11,t,r)
    oval(c,2+d*12,-4,3,1.6,'#f89278',null)
  }
  poly(c,[[-4,-6],[4,-10],[12,-6],[4,-1+4*r]],gold,ink,1.6)
  const end=10*sin(5*t)+r*9
  path(c,['M',-12,3,'Q',-21,8,-33,4-end,'L',-38,11-end,'Q',-30,17-end,-11,11],'#ff503b',ink,2)
  path(c,['M',-19,-3,'Q',1,5,20,-2,'Q',26,-3,23,5,'Q',0,13,-22,4,'Q',-25,-1,-19,-3],'#f64334',ink,2)
  path(c,['M',-13,1,'Q',1,6,12,3],null,'#ffae66',2.2)
  if(r>.05)for(let j=0;j<3;j++)sparkle(c,-30+j*30,-22-13*r-9*(j%2),6*r,white,'#5a9ab9')
}
function fish(c,t,r){
  const big=1+.14*r
  c.scale(big,big)
  const wave=sin(t*8)
  c.save();c.translate(-21,0);c.rotate(wave*.38)
  path(c,['M',0,0,'Q',-24,-30,-20,-2,'Q',-25,25,-3,9,'Z'],orange,ink,2.6)
  line(c,[-14,-9,-11,5,-14,10],white,2)
  c.restore()
  path(c,['M',-16,-8,'Q',-19,-32,7,-24,'Q',15,-24,14,-14],orange,ink,2.4)
  oval(c,1,0,30,21,'#ff7540',ink,2.6)
  path(c,['M',-25,6,'Q',-9,15,27,4,'Q',25,19,2,19,'Q',-13,19,-25,6],'#e74833',null)
  for(const [x,h] of [[-20,12],[1,20]]){
    path(c,['M',x,-h,'Q',x-8,1,x-1,h,'L',x+7,h,'Q',x,2,x+8,-h,'Z'],white,ink,1.7)
  }
  c.save();c.rotate(-.21*wave-.7*r)
  path(c,['M',-2,2,'Q',-20,-5,-16,11,'Q',-16,21,1,9],'#ffa53a',ink,2)
  c.restore()
  oval(c,16,-4,7.9,9.1,white,ink,1.6)
  roundEye(c,17,-4,t,r)
  oval(c,29,5,3.3,2.7+r*1.5,'#f14b44',ink,1.7)
  bubbles(c,t,r,37,2)
}
module.exports={duck,penguin,fish}

