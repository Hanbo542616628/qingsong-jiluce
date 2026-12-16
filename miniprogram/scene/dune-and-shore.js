const {path,oval,line,poly,ease,sparkle}=require('./ink')
const ink='#422237',sand='#e59148',glow='#ffca70',shade='#b65b38',cream='#ffe0a0'
const {sin,cos,PI}=Math
function eyes(c,x,y,k,look,blink,r) {
  c.save();c.translate(x,y);c.scale(k,k)
  if(blink>.87 && r<.3)path(c,['M',-5,0,'Q',0,4,5,-1],null,ink,2.6)
  else {
    oval(c,0,0,5.9,7+r,'#fff9de',ink,1.8)
    oval(c,look,.55,3.3,4.8,ink,null)
    oval(c,look+1,-1.6,1.2,1.6,'#fff',null)
  }
  c.restore()
}

// The near camel stands behind the fixture. It leans in as the loose end
// of the reins and the ears finish their swing, chewing to its own rhythm.
function camel(c,t,r,g) {
  const {travel,near,leaving,seat}=g
  const stride=t*10, walk=4*travel*(1-travel), lift=walk*2*Math.sin(stride*2)
  const lean=near*(6+2*sin(2*t)), nod=lean*.48-8*r+lift+1.4*sin(3*t)
  const chin=2+nod
  if(!seat){
    c.save()
    c.translate(-31-19*leaving,55)
    c.scale(.79,.93)
    oval(c,-2,50,45,6,'rgba(106,46,39,.22)',null)
    for(const far of [1,0])for(const front of [0,1]) {
      const x=(front?19:-20)-far*11,p=stride+PI*(front+far)
      const toe=x+walk*sin(p)*11, bend=walk*Math.max(0,cos(p))
      const y=49-8*bend-far*6,mid=x+(front?-4:4)+bend*4
      const leg=['M',x,-1,'Q',x+3,14,mid,20,'L',toe,y-2]
      path(c,leg,null,ink,9)
      path(c,leg,null,far?shade:sand,5.6)
      oval(c,toe+2,y,6,2.7,'#814332',ink,1.5)
    }
    c.translate(0,lift)
    path(c,['M',-28,-11,'Q',-42,-15,-43,8,'L',-50,16],null,ink,3)
    path(c,['M',-32,-5,'C',-32,-26,-17,-17,-12,-36,'Q',-3,-53,8,-33,
      'C',15,-16,29,-27,34,-11,'Q',47,13,9,15,'L',-16,14,'Q',-34,13,-32,-5,'Z'],sand,ink,2.4)
    path(c,['M',-29,1,'Q',-15,13,29,3,'Q',26,15,-14,13,'Q',-27,13,-29,1],shade,null)
    path(c,['M',-21,-19,'Q',-11,-24,-9,-34,'Q',-2,-46,4,-33,'Q',-5,-33,-7,-23,'Z'],glow,null)
    path(c,['M',-17,-15,'L',11,-20,'L',16,0,'L',1,8,'L',-16,3,'Z'],'#148988',ink,2)
    line(c,[-13,-4,0,2,12,-5],'#ffdf71',3)
    c.restore()
    const b=54+lift
    c.save()
    c.transform(1,0,-.25*leaving,1,0,0)
    path(c,['M',-20,b-13,'C',-13,30,-15,17,-7,7,'L',10,6,
      'C',1,25,10,b-1,-13,b+12],sand,ink,2.4)
    path(c,['M',8,12,'C',3,26,7,53,-14,b+10,'Q',-4,43,-5,33,'Q',-5,18,8,12],glow,null)
    path(c,['M',-17,34,'Q',-10,39,6,38],null,ink,8)
    path(c,['M',-17,34,'Q',-10,39,6,38],null,'#14a998',4.8)
    const bell=6+sin(stride)*walk*3
    line(c,[3,38,bell,46],ink,1.6);oval(c,bell,47,4.5,4.5,'#ffd947',ink,1.7)
    line(c,[bell-2,48,bell+2,48],ink,1.3)
    c.restore()
  }else{
    path(c,['M',-60,-215,'C',-61,-71,-45,-5,-10,9,'L',14,-3,'Q',-24,-78,-19,-215],sand,ink,3)
    path(c,['M',-44,-53,'Q',-35,-49,-11,-64],null,ink,10)
    path(c,['M',-44,-53,'Q',-35,-49,-11,-64],null,'#119b9d',6)
  }
  c.save()
  c.translate(lean-16*leaving,chin)
  c.rotate(.13*sin(2*t)+.18*near-.37*r)
  for(const d of [-1,1]){
    c.save();c.scale(d,1);c.translate(16,-16);c.rotate(-.46*r+.13*sin(4*t+d))
    path(c,['M',0,-2,'Q',10,-17,16,-9,'C',18,1,8,7,0,6],sand,ink,2.4)
    path(c,['M',4,1,'Q',12,-10,13,-6,'Q',11,2,4,1],'#974534',null)
    c.restore()
  }
  path(c,['M',-20,5,'C',-31,-26,-7,-33,11,-26,'Q',31,-21,20,8,'L',17,15,
    'Q',2,33,-18,17,'Z'],sand,ink,2.7)
  path(c,['M',-19,0,'Q',-18,-26,3,-25,'Q',-9,-20,-10,-4],glow,null)
  path(c,['M',-12,-23,'Q',-19,-31,-8,-29,'Q',-8,-40,2,-32,
    'Q',12,-39,9,-29,'Q',19,-28,14,-22,'Q',2,-26,-12,-23],shade,ink,2)
  const look=1.55*(1-near)-1.1*leaving,blink=sin(t*2.02)**23
  for(const d of [-1,1]){
    eyes(c,d*13,-6,1.15,look-d*.85,blink,r)
    const y=-17-r*5
    path(c,['M',d*8,y,'Q',d*15,y-6,d*19,y-1],null,ink,2.6)
  }
  const chew=2.3*cos(t*8.3)+r*6
  oval(c,1,18+chew,14,8,'#da8445',ink,2.2)
  oval(c,1,16+chew,11,5,ink,null)
  c.save();c.translate(10,19+chew);c.rotate(.12*sin(t*8.3)-.18)
  line(c,[0,0,22,6],'#73553a',2)
  path(c,['M',12,3,'Q',22,-9,31,-4,'Q',25,6,12,3],'#98b552',ink,1.45)
  c.restore()
  oval(c,1,10,23,12,cream,ink,2.3)
  for(const d of [-1,1]){
    oval(c,1+d*11,8,3.5,2.6,'#66323a',null)
    oval(c,1+d*10,7,1.2,1,'#411d27',null)
  }
  path(c,['M',1,13,'Q',1,20,-8,18,'M',1,13,'Q',1,20,10,18],null,ink,1.7)
  if(r>.02)sparkle(c,29,-26,9*r,'#fff49c',ink)
  c.restore()
}

function claw(c,x,y,d,a,red){
  c.save();c.translate(x,y);c.scale(d,1);c.rotate(a)
  path(c,['M',-4,6,'Q',-16,-1,-7,-14,'L',-2,-5,'L',6,-16,
    'C',16,-8,13,4,5,7,'Q',0,10,-4,6],red,ink,2.1)
  path(c,['M',-2,6,'Q',7,6,10,-4,'Q',11,9,-2,6],'#ad3d36',null)
  oval(c,-6,-4,1.8,3,'#ffd381',null)
  c.restore()
}

// Crabs sidestep. The far legs fold under the carapace as it turns,
// while the near chela and eye stalk extend toward the viewer.
function crab(c,t,r,g){
  const red=g.number?'#f7892c':'#ff5638', yaw=g.yaw
  const beat=t*14+g.number, bob=sin(beat*2)*.85*g.walk
  for(const d of [-1,1])for(let j=0;j<3;j++){
    const a=beat+j*2.6+1.3*d
    const foot=d*(37-3*j)+sin(a)*4*g.walk, h=13+j*5-6*Math.max(0,cos(a))*g.walk
    const p=[d*16,6+j, d*(30-j*3)+2*sin(a),-1+j*7,foot,h]
    line(c,p,ink,5.8);line(c,p,'#fd7840',2.4)
  }
  c.translate(0,bob-4*r)
  for(const d of [-1,1]){
    const up=sin(t*4+d)*.17, x=d*(33-yaw*d*3),y=-11+d*4*yaw-r*9
    line(c,[d*19,5,x+d*3,0,x,y],ink,7);line(c,[d*19,5,x+d*3,0,x,y],red,3.4)
    claw(c,x,y,d,up+.43*d*yaw+.36*sin(21*t)*r,red)
  }
  const h=g.seat?19:15
  oval(c,0,3,26,h,red,ink,2.6)
  path(c,['M',-23,6,'Q',-4,17,24,2,'Q',20,19,0,h+1,'Q',-17,h+2,-23,6],'#c43831',null)
  oval(c,0,8,15,7,'#ffc783',null)
  for(const d of [-1,1]){
    const x=11*d+3*yaw, y=-16-r*4+sin(t*3+d)
    line(c,[x,-5,x,y],ink,6);line(c,[x,-5,x,y],red,2.3)
    eyes(c,x,y,1,d*-.75+1.3*yaw,sin(t*2.3)**31,r)
    for(let i=0;i<2;i++)oval(c,d*(17+3*i),-1+i*3,1.4,1.3,'#ffdd92',null)
  }
  path(c,['M',-5,5,'Q',1,10+6*r,7,4],r>.3?ink:null,ink,2.1)
}
module.exports={camel,crab}

