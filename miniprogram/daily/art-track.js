const {ink,cream,sides,path,oval,line,rounded,sparkle,ease,grad,rect,face,burst}=require('./art-ink')

function cloud(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,Math.abs(s))
  path(c,['M',-75,1,'Q',-70,-2,-55,-2,'Q',-50,-13,-36,-12,'Q',-29,-26,-18,-22,
    'C',-11,-50,27,-47,31,-20,'Q',47,-21,53,-6,'Q',88,-1,66,2,
    'L',-65,3,'Q',-83,4,-75,1],'#fffde9','#7bc7d4',1.3)
  path(c,['M',-43,-6,'Q',-30,-15,-21,-10,'Q',2,-30,15,-12,'Q',30,-18,39,-5,
    'Q',-4,-3,-43,-6],'#d6f3e6',null)
  line(c,[-34,8,14,8],cream,1.8);line(c,[25,8,42,8],cream,1.8)
  c.restore()
}

function tree(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s)
  path(c,['M',-4,3,'L',-2,-22,'L',-10,-33,'L',0,-26,'L',8,-34,'L',3,-20,'L',4,2],
    '#bd8351','#526755',1.6)
  path(c,['M',-19,-27,'Q',-35,-29,-26,-44,'Q',-29,-59,-16,-61,
    'Q',-10,-78,9,-70,'Q',24,-69,22,-51,'Q',35,-43,26,-34,
    'Q',23,-20,10,-25,'Q',1,-17,-8,-24,'Q',-14,-19,-19,-27],
    grad(c,-68,-25,'#bee762','#56bd80','#218f76'),'#337d6b',1.7)
  path(c,['M',-22,-43,'Q',-26,-56,-13,-54,'Q',-12,-68,3,-67,
    'Q',-8,-62,-6,-54,'Q',0,-58,6,-51,'Q',-9,-54,-10,-43,
    'Q',-16,-49,-22,-43],'#daf47a',null)
  path(c,['M',-19,-34,'Q',-12,-39,-7,-32,'Q',4,-40,9,-31,
    'Q',16,-31,19,-36],null,'#85d675',2.3)
  c.restore()
}
function lamp(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s)
  rounded(c,-2.5,-58,5,63,2,'#fefbe3','#638aa0',1.8)
  c.translate(0,-67);c.rotate(-.08)
  rounded(c,-18,-11,36,22,3,'#7198b3','#537890',1.75)
  for(const y of [-5,4])for(const x of [-12,-4,4,12])oval(c,x,y,3.2,3.2,cream)
  c.restore()
}
function sunny(c){
  rect(c,-3,-500,396,709,grad(c,0,189,'#a2e9ff','#67d6fe','#d4ffed'))
  c.save();c.translate(292,100)
  for(let i=0;i<11;i++){
    c.rotate(Math.PI*2/11)
    path(c,['M',-4,18,'L',-21,231,'L',28,231,'L',4,18],'rgba(255,255,207,.19)',null)
  }
  oval(c,0,0,34,34,'rgba(255,249,157,.56)')
  oval(c,0,0,27,27,grad(c,-25,25,'#fff791','#ffb348'),cream,3)
  path(c,['M',-19,-7,'Q',-16,-17,-6,-19],null,cream,3)
  c.restore()
  cloud(c,40,104,1.05);cloud(c,366,124,-1.03);cloud(c,141,120,.45)
  path(c,['M',-4,176,'Q',47,127,84,149,'Q',129,113,186,148,'Q',242,109,289,157,
    'Q',355,124,394,149,'L',394,201,'L',-4,201],'#95e4ca','#85d9c3',1.4)
  for(const [x,h,w] of [[42,40,35],[80,61,23],[107,43,42],[240,65,26],[268,49,21],[307,44,34]]){
    const y=190-h
    rect(c,x+4,y-4,w-11,6,'#99d8d2')
    rounded(c,x,y,w,h,2,'#bbebe4','#78c0c4',1.2)
    rect(c,x+w*.68,y,w*.32,h,'#98d2d7')
    for(let j=0;j<4;j++)rect(c,x+4,y+5+j*8,w*.46,3,'#75bbe0')
  }
  lamp(c,69,195,1.02);lamp(c,311,194,.88)
  for(const p of [[0,189,1.04],[38,191,.83],[84,191,.56],[120,191,.74],[267,190,.6],[330,187,.74],[375,185,1.2]])tree(c,...p)
  rect(c,-2,184,394,44,'#74cc69')
  path(c,['M',-2,184,'L',393,184,'L',393,189,'Q',256,195,-2,195],'#afe561',null)
  line(c,[-1,182,391,182],'#4c9885',2)
  for(let x=5;x<390;x+=32)line(c,[x,175,x,186],'#548d80',2.4)
  line(c,[-1,175,391,175],'#66ac9b',1.8)
  // The far goal sits behind the back straight.
  path(c,['M',15,193,'L',15,171,'L',71,171,'L',81,191,'L',71,193,'Z'],'#82cfa1','#57988d',1.4)
  for(let i=0;i<8;i++)line(c,[16+i*7,172,16+i*7,192],'#d7f4ce',1)
  for(let i=0;i<3;i++)line(c,[16,177+i*6,70,177+i*6],'#d7f4ce',1)
  line(c,[15,193,15,171,71,171,71,193],cream,3)
  line(c,[15,193,71,193,82,191,71,171],cream,1.4)
  for(const x of [285,312,339]){
    line(c,[x,191,x,148],ink,1.6)
    path(c,['M',x,149,'Q',x+8,146,x+18,153,'Q',x+9,153,x,161,'Z'],
      x===312?'#ffe16b':'#fc6051','#9d534a',1.3)
  }
}

function field(c){
  path(c,['M',-6,201,'C',98,200,352,203,396,194,'L',396,317,'L',-6,317],
    grad(c,201,314,'#ffa16d','#ff865e','#e8604c'),'#cb6845',2)
  path(c,['M',-8,203,'Q',207,203,398,195,'L',398,200,
    'C',243,218,110,208,-8,212],'#fe7354',null)
  for(const [base,l,r,s] of [[215,219,199,1.5],[231,237,203,2],[255,264,211,3],[299,311,229,4]]){
    path(c,['M',-2,l,'C',105,l,329,base,395,r],null,'#fff8d5',s)
  }
  path(c,['M',-2,261,'C',90,259,230,251,307,236,'C',234,257,73,269,-2,269],'#ffad72',null)
  path(c,['M',86,214,'L',65,231,'M',67,245,'L',45,263,'M',34,274,'L',-6,307,
    'M',302,211,'L',342,225,'M',353,227,'L',396,242],null,'#ffe3b4',2.6)
  for(let i=0;i<33;i++){
    const x=i*97%388,y=215+i*43%95
    line(c,[x,y,x+2+i%7,y-1],'rgba(138,55,78,.25)',1.5)
  }
  // Striped training cone and a little insulated bottle frame the runner.
  c.save();c.translate(40,254);c.rotate(-.045)
  oval(c,-5,0,32,6,'rgba(138,46,63,.32)')
  rounded(c,-22,-9,44,10,3,'#964959',ink,2.4)
  path(c,['M',-16,-6,'L',-4,-45,'Q',0,-49,4,-45,'L',16,-6,
    'Q',0,-2,-16,-6],grad(c,-42,-6,'#ffbd44','#ff4e29'),ink,2.4)
  path(c,['M',-9.5,-23,'L',-6.5,-33,'Q',0,-31,6.5,-33,'L',9.5,-23,'Q',0,-20,-9.5,-23],cream,null)
  line(c,[-10,-11,-8,-18],'#ffcf55',2.5)
  c.restore()
  c.save();c.translate(344,256)
  oval(c,-3,2,26,6,'rgba(123,60,80,.32)')
  rounded(c,6,-47,15,24,6,null,ink,3)
  rounded(c,-14,-44,28,46,9,'#389dc9',ink,2.6)
  rounded(c,-13,-44,21,41,7,'#75e4e3',null)
  rounded(c,-12,-53,24,12,4,'#455482',ink,2.4)
  rounded(c,-5,-58,10,6,2,'#fe8a4f',ink,2.2)
  line(c,[-8,-36,-8,-27],cream,3.5)
  path(c,['M',2,-31,'L',-5,-19,'L',0,-19,'L',-3,-10,'L',8,-23,'L',3,-23,'Z'],'#ffe774','#384365',1.8)
  c.restore()
}
function paint(c){sunny(c);field(c)}

function shoe(c,d,step,hop,zen){
  c.save();c.scale(d,1)
  const lift=Math.max(0,step)*(1-zen)
  const x=30+hop*17+step*5,y=-15-12*lift-5*hop
  const shin=['M',18,-45,'Q',x-4,-36,x,y-3]
  path(c,shin,null,ink,13)
  path(c,shin,null,'#fdf7db',7.5)
  c.translate(x,y);c.rotate(-.18*step-.29*hop)
  path(c,['M',-15,1,'Q',-15,-13,-10,-13,'Q',-4,-8,3,-13,'Q',7,-18,13,-11,
    'C',19,-10,30,-10,31,1,'Q',34,12,26,13,'L',-9,13,'Q',-17,12,-15,1],
    '#f45143',ink,3.1)
  path(c,['M',-12,4,'Q',10,6,29,2,'L',29,7,'Q',26,12,-9,11,'Q',-13,11,-12,4],
    cream,null)
  path(c,['M',-12,3,'Q',9,6,30,2,'M',12,3,'Q',12,-5,20,-8],null,ink,2)
  path(c,['M',-1,-6,'L',4,-9,'M',5,-4,'L',10,-7],null,cream,2.7)
  oval(c,23,-3,3,2,'#ffac74')
  c.restore()
}

function glove(c,d,phase,hop,zen){
  c.save();c.scale(d,1)
  const swing=Math.sin(phase)*d*(1-zen)
  const x=70-5*swing+4*hop,y=11+16*swing-50*hop-8*zen
  const arm=['M',46,11,'Q',69,39-14*hop,x,y]
  path(c,arm,null,ink,12)
  path(c,arm,null,'#cee74d',6.3)
  c.translate(x,y);c.rotate(swing*.28+.12*hop)
  rounded(c,-11,4,22,10,4,'#47c9d7',ink,2.8)
  path(c,['M',-10,5,'C',-23,-4,-10,-18,-4,-15,
    'Q',4,-21,7,-14,'Q',19,-14,14,-2,'Q',17,7,4,8,'Q',-5,9,-10,5],
    cream,ink,3.2)
  path(c,['M',-12,-3,'Q',-5,6,12,0,'Q',9,10,-6,5,'Z'],'#b2ddea',null)
  path(c,['M',-13,-6,'Q',-4,-12,0,-6,'Q',0,-2,-5,-2,
    'M',7,-13,'L',7,-9,'M',-4,-14,'L',-4,-11],null,ink,2.2)
  c.restore()
}

const bands={
  walk:'#ff6557',run:'#ff4441',ride:'#19c7bb',strength:'#945de9',
  ball:'#ff8f1e',yoga:'#e77cb9',swim:'#4593f2',other:'#ff7650'
}
function tennis(c,t,phase,hop,kind){
  const zen=kind==='yoga'?1:0,jog=Math.sin(phase)
  const lift=(1-Math.cos(phase*2))*2.4
  const band=bands[kind]||bands.walk
  // Feet meet the track independently of the body's spring.
  oval(c,-5,4,77-22*hop,10-3*hop,'rgba(107,37,65,.28)')
  oval(c,0,2,50-14*hop,6-3*hop,'rgba(99,29,56,.19)')
  c.save();c.translate(0,-27*hop)
  for(const d of sides)shoe(c,d,jog*d,hop,zen)
  c.translate(2*jog,-83-lift)
  c.rotate(.055*jog+.08*hop)
  const tail=5*Math.sin(t*5.6)
  path(c,['M',-43,-33,'Q',-77,-27,-91,-43+tail,'L',-86,-31+tail,'L',-94,-25+tail,
    'Q',-69,-14,-49,-23,'Q',-66,-10,-78,-10,'L',-67,-6,
    'L',-68,2,'Q',-49,-5,-43,-33],band,ink,3.1)
  oval(c,-54,-28,9,10,band,ink,3)
  const squash=.02*Math.cos(phase*2)-.04*hop
  c.scale(1+squash,1-squash)
  oval(c,0,0,60,60,grad(c,-50,60,'#fbfb6b','#caef41','#82c93d'),ink,4.1)
  path(c,['M',-56,7,'C',-42,50,31,63,57,1,'Q',56,47,10,56,'Q',-44,64,-56,7],
    '#76c347',null)
  path(c,['M',-36,-42,'Q',-12,-64,23,-48,'Q',-3,-53,-36,-42],'#ffffb3',null)
  // Paired curved seams follow the sphere behind the headband.
  for(const d of sides){
    c.save();c.scale(d,1)
    path(c,['M',50,-23,'C',34,-9,40,24,48,32],null,'#8fb341',8.3)
    path(c,['M',50,-24,'C',34,-9,41,24,49,31],null,cream,5.6)
    c.restore()
  }
  path(c,['M',-57,-33,'Q',-7,-54,54,-40,'Q',62,-37,62,-16,
    'Q',-6,-31,-61,-12,'Q',-67,-28,-57,-33],cream,ink,3.6)
  path(c,['M',-60,-26,'Q',-5,-47,57,-33,'L',59,-24,
    'Q',-3,-38,-60,-18,'Z'],band,null)
  oval(c,-10,-35,13,13,band,ink,2.4)
  path(c,['M',-8,-45,'L',-17,-33,'L',-11,-33,'L',-14,-25,
    'L',-3,-38,'L',-9,-38,'L',-6,-45],'#fff584',cream,1.4)
  c.save();c.translate(1,6)
  face(c,t,hop,zen*(1-hop),false)
  c.restore()
  path(c,['M',-14,42,'Q',0,48,15,43],null,'#d0f658',3.3)
  for(const d of sides)glove(c,d,phase,hop,zen)
  c.restore()
}
function move(c,t,phase,hop,age,kind){
  burst(c,age,'#a76142')
  for(const d of sides){
    const u=(phase*.36+.25*d+1)%1
    c.save();c.globalAlpha*=.85*Math.sin(u*Math.PI)
    path(c,['M',d*(47+32*u),-10-14*u,'Q',d*(65+30*u),-6-8*u,d*(66+35*u),-13-16*u],
      null,cream,3.1)
    c.restore()
    sparkle(c,d*105,-87+d*14,4.5+2.8*Math.sin(t*3+d),cream,null)
  }
  tennis(c,t,phase,hop,kind)
}
module.exports={paint,move}
