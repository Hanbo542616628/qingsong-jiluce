const {path,oval,rounded,line,sparkle,ease}=require('./ink')
const ink='#38263a',cream='#fff5d8',amber='#ffb02b',teal='#67fff1'

function wheel(c,x,t){
  c.save()
  c.translate(x,19)
  oval(c,0,0,11,11,'#504865',ink,2.3)
  c.rotate(t*2.9)
  for(let i=0;i<3;i++){
    line(c,[-2,-8.5,2,-8.5],'#a9a0bf',1.8)
    c.rotate(Math.PI*2/3)
  }
  oval(c,0,0,6.4,6.4,'#88bfd8',ink,1.9)
  oval(c,0,0,2.8,2.8,amber,ink,1.5)
  c.restore()
}

// A sprung instrument pod, with a rotating receiver and curious tracking eyes.
function rover(c,t,r=0){
  const scan=Math.sin(2.8*t),lift=Math.sin(6*t)*.67-r*2
  c.save()
  c.lineJoin=c.lineCap='round'
  line(c,[-22,18,-12,9+lift,14,9+lift,23,18],ink,8)
  c.save()
  c.translate(0,lift)
  rounded(c,-33,-3,65,19,7,'#da6440',ink,2.3)
  rounded(c,-32,-2,62,12,5,amber,null)
  line(c,[-27,1,-16,1],'#fff5bb',2.5)
  rounded(c,25,2,12,8,4,cream,ink,2)
  rounded(c,-11,4,20,8,3,ink,null)
  line(c,[-7,8,-5,8,0,8],teal,3)
  oval(c,5,8,1.6,1.6,r>.4 ? '#ff7167' : cream)
  rounded(c,-5,-12-5*r,16,13+5*r,3,'#83a0bc',ink,2.3)
  line(c,[0,-9-5*r,0,-2],cream,2)
  c.save()
  c.translate(-23,-1)
  c.rotate(-.23+.23*scan-.10*r)
  line(c,[0,0,0,-23],ink,4)
  line(c,[0,-3,0,-22],'#a3d8eb',1.4)
  oval(c,0,-23,4.7,4.7,r>.25 ? '#ffed57' : '#ff6564',ink,2.1)
  oval(c,-1,-24.5,1.6,1.4,cream)
  const pulse=(t*1.3)%1
  c.globalAlpha*=.95*(1-pulse)
  const h=30+4*pulse
  path(c,['M',-7,-h,'Q',0,-h-6,7,-h],null,teal,2.4)
  c.restore()

  c.translate(6+1.6*scan,-13-4*r)
  c.rotate(-.066-.038*scan-.11*r)
  rounded(c,-26,-14,54,29,11,'#74aacd',ink,2.3)
  rounded(c,-25,-13,50,24,10,cream,null)
  rounded(c,-19,-10,44,21,8,'#18314d',ink,2.3)
  path(c,['M',-16,-4,'Q',-16,-8,-10,-8,'L',16,-8,'Q',-10,-5,-16,3,'Z'],'#345f83',null)
  line(c,[-23,-3,-23,3],'#538799',1.8)
  const blink=1-.94*ease(.98,1,Math.cos(t*2.14+1.1))*(1-r)
  const look=2.1*scan*(1-r)
  for(const x of [-6,13]){
    const y=1-r,z=x+look
    oval(c,z,y,5.3+r,blink*(7+r),'#41eada')
    oval(c,z-.5,y-.7,4,blink*5.5,'#c5fffc')
    if(r>.12)sparkle(c,z,y,6.7*r,'#ffcf30',ink)
  }
  path(c,['M',1,4,'Q',3,6+4*r,6,4],null,teal,1.8)
  c.restore()
  wheel(c,-22,t);wheel(c,22,t)
  c.restore()
}

function wing(c,t,r){
  c.save()
  c.translate(-11,3)
  c.rotate(.21*Math.sin(t*7)+.17*r)
  path(c,['M',0,4,'Q',-5,-23,-26,-24,'Q',-20,-17,-28,-10,
    'Q',-19,-13,-18,-2,'Q',-10,-9,-9,2,'Z'],'#ff7457',ink,2.3)
  path(c,['M',-4,0,'Q',-10,-16,-21,-20,'Q',-19,-15,-22,-13,
    'Q',-17,-13,-16,-7,'Q',-9,-11,-4,0],'#ffbf39',null)
  path(c,['M',-17,-4,'Q',-15,-12,-22,-20],null,'#ad413a',1.6)
  c.restore()
}

function dragon(c,t,r=0){
  const step=Math.sin(t*6.5),bob=Math.abs(step)*1.6,kick=ease(.1,1,r)
  const blink=1-ease(.977,1,Math.cos(2.4*t+.6)),open=(1-ease(.21,.67,r))*blink
  c.save()
  c.lineCap=c.lineJoin='round'
  // The tail trails the body and lifts as the wings beat.
  const tail=8+3.5*Math.sin(3*t)-r*4
  path(c,['M',-10,9,'Q',-28,20,-35,tail,'Q',-34,28,-8,22,'Z'],'#d44347',ink,2.3)
  c.save()
  c.translate(-35,tail)
  c.rotate(.2*Math.sin(6*t))
  path(c,['M',0,4,'C',-10,3,-3,-7,-7,-10,'Q',-3,-11,1,-5,
    'L',3,-9,'Q',10,2,0,4],'#ff761c',ink,2)
  path(c,['M',1,2,'Q',-4,2,-3,-5,'Q',3,-2,1,2],'#ffe557',null)
  c.restore()
  for(const d of [1,-1]){
    const x=2+11*d+3*d*step,y=30-3.5*Math.max(0,d*Math.cos(6.5*t))
    oval(c,x,y-6.7,9,6.7,d>0 ? '#bc3b4a' : '#f55b3d',ink,2.3)
    oval(c,x+5,y-3,2.6,1.8,cream)
  }
  c.translate(0,-bob)
  oval(c,0,10,18.6,15.5,'#f85d40',ink,2.3)
  oval(c,5,12,11.8,12,'#ffd365')
  path(c,['M',-3,17,'Q',3,20,13,18],null,'#eb963a',1.9)
  wing(c,t,r)
  path(c,['M',-10,8,'C',-8,17,3,19,2,11,'Q',1,8,-4,8],'#ff8555',ink,2.3)
  c.translate(10-5*kick,-8+Math.sin(3*t)*.7)
  c.rotate(.038*step-.18*kick)
  path(c,['M',-13,-11,'Q',-21,-16,-19,-25,'Q',-15,-20,-6,-18,'Z'],cream,ink,2.3)
  path(c,['M',10,-13,'Q',17,-15,17,-25,'Q',10,-19,5,-19,'Z'],cream,ink,2.3)
  path(c,['M',-18,3,'C',-22,-10,-14,-20,1,-20,
    'Q',18,-20,19,-5,'C',31,-6,31,11,17,13,
    'C',10,21,-16,17,-18,3,'Z'],'#fd6948',ink,2.3)
  path(c,['M',-16,5,'Q',-7,11,7,6,'Q',18,4,26,5,
    'C',22,18,-7,21,-16,5],'#ffcb67',null)
  path(c,['M',-11,-13,'Q',-8,-17,-1,-17],null,'#ffad6a',2.5)
  oval(c,-12,2,3.5,1.9,'#f13a4c')
  for(const x of [-5,10]){
    const y=-5
    if(open>.34){
      oval(c,x,y,6.2,8.3*open,'#fffcee',ink,2)
      oval(c,x+1.8,y+open,3.7,5.5*open,ink)
      oval(c,x+2,y-1.5*open,1.65,1.65*open,'#fff')
    }else path(c,['M',x-4,y+2,'Q',x,y-4,x+4,y+1],null,ink,2.6)
  }
  oval(c,23,-.5,1.9,1.5,ink)
  path(c,['M',3,6,'Q',10,10-r*6,23,6,'Q',13,10+12*r,3,6],
    '#76304b',ink,2)
  path(c,['M',7,8-r*2,'L',10,12-r*2,'L',12,8-r*2,'Z'],cream,ink,1.4)
  if(r>.04){
    c.globalAlpha*=ease(.04,.28,r)
    const spread=1-r
    if(r>.5){
      const length=12*ease(.5,1,r),w=length*.39
      path(c,['M',20,8,'Q',23,8-w,22+length,9-1.2*w,
        'Q',21+length*.67,8,22+length,8+w,'Q',22+length*.4,9+w,20,8],
        '#fff472','#ff802b',1.4)
    }
    for(let i=0;i<3;i++){
      const x=28+(i===1 ? 9 : i)+2*spread,y=6+(i-1)*(10+4*spread)
      sparkle(c,x,y,(i===1 ? 6 : 4.1)*(.6+.4*r),'#ffe765','#f85528')
    }
  }
  c.restore()
}

module.exports={rover,dragon}
