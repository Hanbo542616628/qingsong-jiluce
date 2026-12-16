// Local coordinates, facing right. The scene places the feet, shadow and hit area.
const {path,oval,sparkle}=require('./ink')
const ink='#38263a', ivory='#fff9df', pink='#ff8a86', gold='#ffd665'
const sin=Math.sin

function begin(c){
  c.save()
  c.lineJoin=c.lineCap='round'
}
function shape(c,d,fill,stroke=ink,width=2.3){
  path(c,d,fill,stroke,width)
}
function eye(c,x,y,w,h,open,iris=ivory,look=0){
  if(open<.18){
    shape(c,['M',x-w*.77,y,'Q',x,y-h*.52,x+w*.77,y],null,ink,2.1)
    return
  }
  const dy=h*open,px=x+w*(.23+look)
  oval(c,x,y,w,dy,iris,ink,1.65)
  oval(c,px,y+.06*dy,w*.59,dy*.79,ink)
  oval(c,px-w*.18,y-dy*.36,w*.25,dy*.225,'#ffffff')
}
function blink(t){
  const p=t%3.47
  return Math.min(1,Math.abs(p-2.42)*12,Math.abs(p-2.72)*18)
}

function cat(c,t,r=0){
  begin(c)
  c.translate(2,0)
  const coat='#40405b',shade='#302c45',red='#ff4e54'
  const swing=sin(t*6.8),beat=(1-Math.cos(t*13.6))*.5
  const tip=-9+5*swing-3*r
  // The tail and the front paw mark alternate beats.
  shape(c,['M',-14,23,'C',-37,27,-45,tip+5,-34,tip,'C',-26,tip-4,-23,tip+5,-30,tip+8,
    'Q',-32,16,-10,14,'Z'],coat)
  oval(c,-32,tip+3,3.1,2.2,'#8889ab')
  shape(c,['M',-15,26,'Q',-25,24,-20,10,'Q',-18,2,-8,0,'L',13,0,
    'Q',24,10,18,25,'Q',-1,31,-15,26,'Z'],coat)
  shape(c,['M',-7,5,'Q',-8,19,3,25,'Q',15,19,14,5,'Z'],ivory,null)
  oval(c,-13,24,9,5,shade,ink,2.3)
  oval(c,14,24,8,5.3,shade,ink,2.3)
  c.save()
  c.translate(4,-9.5+beat*2-r)
  c.rotate(swing*.079-r*.12)
  const ear=-23+1.4*beat
  shape(c,['M',-21,-6,'Q',-25,ear-2,-21,ear,'L',-10,-16,
    'Q',0,-19,11,-15,'L',21,ear+2,'Q',23,-20,21,-5,
    'C',31,10,17,17,2,17,'C',-14,17,-30,12,-21,-6,'Z'],coat)
  shape(c,['M',-19,-10,'L',-20,ear+5,'L',-14,-14,'Z','M',15,-13,'L',19,ear+7,'L',18,-9,'Z'],pink,null)
  shape(c,['M',-19,-7,'Q',-12,-17,4,-15,'Q',-12,-13,-19,-7], '#787992',null)
  const open=blink(t)
  eye(c,-5,-2,7.3,8,open,gold,.09*swing)
  eye(c,12,-2,6.5,7.5,open*(1-r),gold,.09*swing)
  oval(c,4,8,10.5,6.2,ivory)
  shape(c,['M',1,5,'Q',4,3,7,5,'Q',4,11,1,5],pink,ink,1.35)
  shape(c,['M',-1,9,'Q',1,12,4,8,'Q',7,12,9,9],null,ink,1.6)
  shape(c,['M',-15,5,'L',-28,3,'M',-14,9,'L',-27,12,
    'M',19,5,'L',29,2,'M',19,9,'L',29,11],null,ink,1.75)
  c.restore()
  // Two folded loops of scarlet silk, nestled under the chin.
  c.save()
  c.translate(5,9+beat*.65)
  c.rotate(swing*.09)
  shape(c,['M',0,0,'Q',-14,-11,-12,-3,'Q',-14,11,0,3,
    'Q',14,11,12,-4,'Q',13,-11,0,0,'Z'],red,ink,1.9)
  oval(c,0,1,3.7,3.7,'#ff8b59',ink,1.6)
  c.restore()
  const lift=6*beat+5*r
  oval(c,18,22-lift,6.8,6.4,coat,ink,2)
  oval(c,19,21-lift,4.8,3.6,ivory)
  oval(c,-4,25,7.7,4.8,ivory,ink,2)
  if(r>.01){
    c.save()
    c.translate(-32+1.5*swing,tip-7-3*r)
    c.scale(r,r)
    shape(c,['M',-3,2,'L',-3,-9,'L',7,-6,'L',7,-2,'L',0,-4,'L',0,3],gold,ink,1.65)
    oval(c,-4,3,4.9,3.6,gold,ink,1.8)
    c.restore()
  }
  c.restore()
}

function squirrel(c,t,r=0){
  begin(c)
  c.translate(2,0)
  const fur='#ef7630',cream='#ffe3ab',dark='#bd4931',lit='#ffad4a'
  const twitch=sin(t*3.2),chew=sin(12*t)*.46
  // The tail turns around its root, with a second curl drawn inside the plume.
  c.save()
  c.translate(-11,18)
  c.rotate(-.015+.085*twitch+.14*r)
  shape(c,['M',5,6,'C',-27,12,-37,-21,-23,-37,'C',-11,-52,8,-41,1,-27,
    'Q',-6,-18,-12,-26,'Q',-17,-11,5,-7,'Z'],fur)
  shape(c,['M',3,4,'Q',-28,5,-28,-21,'Q',-30,-2,-17,4,'Q',-7,9,3,4],dark,null)
  shape(c,['M',-26,-21,'C',-24,-41,-7,-46,-3,-33,'Q',-3,-24,-10,-28,
    'Q',-5,-37,-15,-34,'Q',-21,-32,-26,-21],lit,null)
  shape(c,['M',-15,-41,'Q',-9,-42,-5,-38],null,cream,2.4)
  c.restore()
  shape(c,['M',-14,25,'C',-26,14,-12,-2,3,-2,'Q',19,-2,17,23,
    'Q',10,32,-14,25,'Z'],fur)
  oval(c,6,15,11,11.5,cream)
  oval(c,-9,17,10,8.7,dark,ink,2)
  oval(c,-6,25,10,4.2,fur,ink,2.2)
  oval(c,14,25,9.2,4.2,fur,ink,2.2)
  c.save()
  c.translate(8,-10+chew+1.6*r)
  c.rotate(.04*twitch-.075*r)
  oval(c,12,-13,6.5,9,fur,ink,2.2)
  oval(c,12,-13,3.5,5.3,pink)
  shape(c,['M',-18,-6,'Q',-14,-18,1,-16,'Q',16,-17,18,-5,
    'C',29,1,18,15,3,15,'C',-18,17,-27,6,-18,-6,'Z'],fur)
  oval(c,-11,-13,7.6,9.2,fur,ink,2)
  oval(c,-11,-13,4.5,5.7,'#ff9e88')
  shape(c,['M',-6,-11,'Q',-4,-16,7,-14,'Q',0,-13,-6,-8],lit,null)
  shape(c,['M',-19,2,'Q',-9,5,0,1,'Q',11,-1,20,2,
    'Q',21,11,8,13,'Q',-16,16,-19,2],cream,null)
  const open=blink(t+.73)
  eye(c,-2,-2,6.4,7.2,open)
  eye(c,13,-3,5,6.5,open)
  oval(c,-12,4,4.2+r,2.3+r,pink)
  oval(c,8,2,3.5,2.55,ink)
  oval(c,7,1,1.15,.8,ivory)
  shape(c,['M',5,8,'L',6,12,'L',10,12,'L',11,7],ivory,ink,1.3)
  shape(c,['M',2,6,'Q',6,11,13,6],null,ink,1.8)
  c.restore()
  // Both paws travel with the nut when the squirrel takes a bite.
  c.save()
  c.translate(16,16-4.5*r+chew)
  c.rotate(.23-.2*r)
  oval(c,8,0,6,5,lit,ink,2)
  shape(c,['M',-9,-3,'Q',-10,6,0,11,'Q',10,7,9,-3,'Z'],'#bd682e')
  shape(c,['M',-7,-2,'Q',-7,4,0,8,'L',1,-2,'Z'],lit,null)
  shape(c,['M',-1,-7,'Q',0,-11,4,-11],null,ink,2.6)
  shape(c,['M',-10,-2,'Q',-11,-9,0,-9,'Q',11,-9,10,-2,'Q',0,1,-10,-2], '#825034',ink,2)
  shape(c,['M',-6,-5,'L',-2,-7,'M',1,-4,'L',4,-6],null,'#dd9050',1.5)
  oval(c,-10,1,6,4.8,lit,ink,2)
  c.restore()
  if(r>.01)sparkle(c,34,-16-6*r,6*r,gold,ink)
  c.restore()
}

function frog(c,t,r=0){
  begin(c)
  const skin='#79dc4e',shade='#2ca666',sun='#c5f668',belly='#ffec99'
  const inhale=.5+.5*sin(t*4.8)
  c.translate(-5,0)
  oval(c,-20,16,12.7,10.6,shade,ink,2.3)
  oval(c,18,17,11,9.5,shade,ink,2.3)
  oval(c,-4,12,20,16.4,skin,ink,2.3)
  oval(c,1,15,14+1.7*inhale,12.3,belly)
  for(const x of [-14,13]){
    shape(c,['M',x-4,12,'Q',x-5,20,x-4,23,'Q',x-14,30,x-3,27,
      'Q',x+1,31,x+3,27,'Q',x+15,30,x+5,23,'L',x+4,14],skin)
    oval(c,x,24,4,1.9,sun)
  }
  c.save()
  c.translate(0,-6-1.5*inhale+1.1*r)
  c.rotate(-.08*r)
  shape(c,['M',-24,-3,'C',-29,-27,-3,-31,0,-14,'Q',3,-15,6,-14,
    'C',8,-28,29,-24,25,-6,'C',38,12,13,19,-4,17,'C',-25,16,-36,7,-24,-3,'Z'],skin)
  shape(c,['M',-26,4,'Q',-8,10,27,3,'Q',23,16,-2,16,'Q',-21,15,-26,4],sun,null)
  const open=blink(t+.2)
  eye(c,-12,-10,10.2,10.8,open,ivory,.09*r)
  eye(c,16,-10,8.4,9.3,open,ivory,.09*r)
  oval(c,-19,4,4.1,2.1,pink)
  oval(c,22,2,3.2,1.9,pink)
  oval(c,2,0,1,1.27,ink)
  oval(c,7,0,1,1.27,ink)
  shape(c,['M',-13,5,'Q',2,14+7*r,17,4,'Q',6,8,-13,5],r>.01?'#862851':ink,ink,1.8)
  if(r>.01){
    const x=8+36*r,y=8-14*r
    const tongue=['M',7,8,'Q',8+19*r,8+5*r,x,y]
    shape(c,tongue,null,ink,6.7*r)
    shape(c,tongue,null,'#ff6484',3.6*r)
    oval(c,x,y,3.7*r,3*r,pink,ink,1.4*r)
  }
  c.restore()
  c.restore()
}

function wing(c,open,side){
  c.save()
  c.transform(1,0,side*(1-open)*.22,side*open,0,0)
  const edge='#243064', sea=side===1?'#2360d2':'#2676e3',sky=side===1?'#26b5f0':'#46d8fa'
  shape(c,['M',-5,1,'C',-20,0,-33,14,-20,21,'Q',-20,29,-12,27,
    'Q',-3,31,3,12,'Z'],edge)
  shape(c,['M',-4,3,'Q',-26,5,-19,18,'Q',-10,26,-3,17,'Z'],sea,null)
  oval(c,-13,14,5.3,5.6,sky)
  oval(c,-13,14,3.4,3.6,edge)
  oval(c,-13,14,1.6,1.9,gold)
  shape(c,['M',0,1,'C',6,10,4,30,24,34,'C',33,37,32,22,26,16,
    'Q',24,8,12,5,'Q',7,-3,0,1],edge)
  shape(c,['M',2,3,'Q',16,8,24,16,'Q',29,24,21,29,'Q',9,25,2,3],sea,null)
  shape(c,['M',3,4,'Q',15,9,23,18,'Q',17,17,7,9,'Q',15,19,22,23,
    'Q',12,27,3,4],sky,null)
  oval(c,26,29,2.4,2.4,ivory)
  oval(c,28,23,1.3,1.3,ivory)
  oval(c,-12,24,1.6,1.6,ivory)
  c.restore()
}

function butterfly(c,t,r=0){
  begin(c)
  c.translate(0,2)
  c.scale(.9,.86)
  c.rotate(-.95+.09*sin(t*4.1)-.1*r)
  const flap=.5+.5*sin(t*13.1+.46*sin(t*2.8))
  wing(c,1-flap*.52,-1)
  wing(c,1-flap*.81,1)
  oval(c,-5,0,17,4.3,'#58488b',ink,2.1)
  oval(c,-5,-.9,6.8,2,'#b3a2fe')
  shape(c,['M',13,0,'Q',25,-13,29,-7,'M',14,3,'Q',30,3,30,12],null,ink,2)
  oval(c,29,-7,2,2,ink)
  oval(c,30,12,2,2,ink)
  oval(c,12,1,8.8,8.8,'#654080',ink,2.1)
  eye(c,14,4,5.1,5.3,blink(t+.9))
  if(r>.01){
    sparkle(c,-11,28+5*r,5*r,ivory,ink)
    sparkle(c,-24,-18-7*r,4.3*r,gold,ink)
  }
  c.restore()
}

module.exports={cat,squirrel,frog,butterfly}
