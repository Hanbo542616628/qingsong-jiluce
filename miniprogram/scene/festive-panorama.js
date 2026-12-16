// Cached distant artwork. Coordinates span the return wall and the front view.
const {path,oval,poly,line,rounded,sparkle,TAU}=require('./ink')
const L=-1024,W=1784
function rect(c,x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function gradient(c,a,b,...colors){
  const g=c.createLinearGradient && c.createLinearGradient(0,a,0,b)
  if(!g || !g.addColorStop)return colors[0]
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function glow(c,x,y,r,color){
  if(!c.createRadialGradient)return
  const g=c.createRadialGradient(x,y,0,x,y,r)
  if(!g || !g.addColorStop)return
  g.addColorStop(0,color);g.addColorStop(1,'rgba(255,217,122,0)')
  rect(c,x-r,y-r,2*r,2*r,g)
}
function seed(n){
  const a=Math.sin(n*34.457+5.44)*1437
  return a-Math.floor(a)
}
function ridge(c,base,h,n,color,phase){
  const pts=[[L,360]]
  for(let i=0;i<=n;i++)pts.push([L+i*W/n,base-h*seed(i+phase)])
  pts.push([760,360])
  poly(c,pts,color,null)
}
function stars(c,n,y){
  for(let i=0;i<n;i++){
    const x=L+seed(i)*W,z=seed(-i-5)*y
    if(i%11===0)sparkle(c,x,z,2.6+i%4,'#fff2cb',null)
    else oval(c,x,z,.6+i%3*.34,.6+i%3*.34,i%3?'#ffefc4':'#dceeff')
  }
}

const snow='#f7fdff',pine='#112c4b',gold='#ffc45b'
function cedar(c,x,y,s,lit=false){
  c.save();c.translate(x,y);c.scale(s,s)
  rect(c,-4,-30,8,30,'#532c36')
  for(let i=0;i<4;i++){
    const w=34-i*6,h=-6-i*19
    path(c,['M',-w,h,'Q',-w*.45,h-14,0,h-43,'Q',w*.4,h-16,w,h,
      'Q',w*.35,h+4,0,h-1,'Q',-w*.4,h+5,-w,h],'#185062',pine,1.5)
    path(c,['M',-w,h,'Q',-w*.45,h-14,0,h-43,'L',4,h-31,'Q',3,h-15,13,h-9,
      'Q',1,h-16,-9,h-7,'L',-6,h-14,'Z'],'#308278',null)
    path(c,['M',-w,h,'Q',-w*.4,h-18,0,h-43,'Q',w*.4,h-16,w,h,'Q',w*.6,h-7,w*.25,h-16,
      'L',1,h-13,'L',-3,h-18,'Q',-w*.54,h-3,-w,h],i%2 ? snow : '#c9edff',null)
    if(!lit)continue
    const lamps=['#ff4250','#ffed74','#75ffe9','#ff9452']
    path(c,['M',-w*.77,h-7,'Q',0,h+4,w*.77,h-7],null,'#ffbd43',1.4)
    for(let j=-2;j<=2;j++){
      const bx=j*.35*w,by=h-2-j*j*1.15
      oval(c,bx,by,2.5,2.5,lamps[(j+i+2)%4],'#8c4551',.7)
      oval(c,bx-.6,by-.9,.9,.9,snow)
    }
  }
  if(lit){
    glow(c,0,-100,19,'#ffb342')
    const pts=[]
    for(let i=0;i<10;i++){
      const r=i%2?4.5:10,theta=i*TAU/10
      pts.push([r*Math.sin(theta),-100-r*Math.cos(theta)])
    }
    poly(c,pts,'#fff695','#ffac29',1.5)
  }
  c.restore()
}
function cabin(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s)
  oval(c,1,1,100,9,'#8bb7d9')
  rect(c,-39,-112,16,51,'#b66357')
  rounded(c,-42,-115,22,9,4,snow,pine,1.6)
  path(c,['M',-66,-1,'L',-66,-62,'L',0,-104,'L',63,-62,'L',63,-1,'Z'],
    gradient(c,-99,0,'#6a3446','#c36336','#914042'),pine,2.4)
  for(let i=0;i<7;i++)line(c,[-65,-6-i*8,62,-6-i*8],'#743340',1.5)
  for(const d of [-1,1]){
    const X=d*41
    glow(c,X,-32,39,'#ffab3d')
    rounded(c,X-14,-48,28,30,3,gradient(c,-48,-18,'#fffbc4','#ffae30'),'#582943',3)
    line(c,[X-13,-34,X+13,-34],'#9d4333',2)
    line(c,[X,-48,X,-18],'#9d4333',2)
    rounded(c,X-18,-20,36,6,3,snow,pine,1)
  }
  rounded(c,-14,-45,28,48,7,'#743243','#462642',2)
  oval(c,0,-29,9,9,'#623d3c','#208168',5)
  oval(c,0,-21,4,3,'#ff3141')
  oval(c,9,-13,2.4,2.4,gold)
  oval(c,0,-69,11,11,'#ffda60','#6b2b40',3)
  line(c,[0,-80,0,-58],'#863e42',2)
  line(c,[-11,-69,11,-69],'#863e42',2)
  path(c,['M',-79,-52,'L',-3,-108,'Q',0,-112,5,-108,'L',79,-53],null,pine,17)
  path(c,['M',-79,-57,'L',-3,-112,'Q',0,-115,5,-112,'L',79,-57],null,snow,13)
  for(let i=-6;i<=6;i++){
    const u=i*12,v=-92+Math.abs(i)*8.3
    oval(c,u,v,2.5,3.1,i%2?'#ff6054':'#fff598')
    if(i%3!==0)poly(c,[[u-8,v-7],[u-3,v-7],[u-6,v+2]],'#d8fbff',null)
  }
  for(const d of [-1,1])oval(c,55*d,0,35,7,snow)
  rounded(c,-23,-2,46,8,3,'#88add4',pine,1.4)
  line(c,[-21,-2,21,-2],snow,4)
  c.restore()
}
function sleigh(c){
  const dark='#202342'
  path(c,['M',318,120,'Q',316,111,326,113,'L',337,110,'L',341,120,'L',358,114,
    'Q',355,132,329,132,'Z'],dark,null)
  oval(c,344,112,4.5,5,dark)
  path(c,['M',337,122,'Q',341,106,353,116,'L',354,124],dark,null)
  path(c,['M',340,111,'L',342,103,'L',348,108],dark,null)
  path(c,['M',322,134,'Q',351,135,362,120,'M',353,117,'Q',383,119,410,95],null,dark,1.8)
  for(const [x,y] of [[375,111],[404,101],[433,89]]){
    c.save();c.translate(x,y);c.rotate(-.27)
    oval(c,0,0,9,4,dark)
    path(c,['M',4,0,'L',8,-10,'L',13,-10,'L',15,-7,'L',10,-7,'L',7,2],dark,null)
    line(c,[-4,1,-9,6,-16,6],dark,2.2)
    line(c,[-5,0,-12,2],dark,2)
    line(c,[4,1,8,6,14,7],dark,2)
    line(c,[4,1,11,3,13,1],dark,1.7)
    line(c,[10,-9,6,-14,5,-17],dark,1.4)
    line(c,[7,-13,3,-14,2,-16],dark,1.3)
    line(c,[10,-10,10,-16,9,-18],dark,1.3)
    c.restore()
  }
  path(c,['M',396,100,'Q',414,102,441,82],null,dark,1.4)
  oval(c,446,78,2.3,2.3,'#ff473e')
}
function snowman(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s)
  oval(c,0,0,22,4,'#86a9d0')
  for(const d of [-1,1]){
    line(c,[d*9,-14,d*20,-18,d*25,-23],'#523651',2)
    line(c,[d*20,-18,d*21,-25],'#523651',2)
  }
  oval(c,0,-12,15,13,snow,'#4777a2',1.6)
  oval(c,0,-32,12,11,snow,'#4777a2',1.6)
  oval(c,0,-23,14,4,'#f84644','#892e44',1.2)
  path(c,['M',7,-24,'Q',10,-16,20,-17,'L',17,-11,'Q',8,-12,4,-21],'#f84644','#892e44',1.1)
  for(const d of [-1,1])oval(c,d*4,-33,1.7,2,pine)
  for(const v of [-14,-8])oval(c,0,v,1.8,1.8,pine)
  poly(c,[[0,-31],[0,-27],[10,-30]],'#ed8a2d','#af522c',.85)
  path(c,['M',-12,-40,'Q',-6,-57,13,-47,'Q',9,-44,10,-38],'#f84644',pine,1.4)
  line(c,[-12,-40,11,-38],'#ffd16e',4)
  oval(c,13,-48,4,4,snow)
  c.restore()
}
function aurora(c){
  for(let j=0;j<2;j++){
    const points=[],far=[]
    for(let i=0;i<=160;i++){
      const x=L+W*i/160
      const y=50+24*Math.sin(x*.014+j*.6)+10*Math.sin(x*.028-j)+13*Math.sin(x*.01)
      points.push([x,y+j*23])
      far.push([x,y+16+j*51+11*Math.sin(x*.013)])
    }
    poly(c,points.concat(far.reverse()),j?
      gradient(c,6,153,'rgba(91,255,207,0)','rgba(76,244,222,.43)','rgba(153,112,255,0)'):
      gradient(c,4,99,'rgba(83,240,184,0)','rgba(98,255,207,.45)','rgba(63,186,198,0)'),null)
  }
}
function christmas(c){
  rect(c,L,0,W,360,gradient(c,0,254,'#122048','#34458c','#3a90a3','#a9e1fa'))
  aurora(c)
  stars(c,302,168)
  glow(c,414,110,95,'#f9f2af')
  oval(c,414,110,36,36,'#fff8d5')
  sleigh(c)
  for(let i=0;i<17;i++){
    const x=L+114*i,h=157+27*seed(101+i)
    poly(c,[[x-124,238],[x,h],[x+118,238]],'#5275ad',null)
    poly(c,[[x-8,209],[x,h],[x+118,238],[x-25,237]],'#425b94',null)
    poly(c,[[x-48,h+(238-h)*48/124],[x,h],[x+52,h+(238-h)*52/118],
      [x+22,h+18],[x+16,h+25],[x-3,h+11],[x-11,h+22],[x-19,h+17]],'#a6d0ed',null)
  }
  ridge(c,246,60,44,'#305181',70)
  for(let i=0;i<79;i++){
    const x=L+23*i
    if(x>305&&x<455)continue
    const h=25+57*seed(100+i)
    path(c,['M',x-21,246,'L',x-9,246-h*.42,'L',x-14,246-h*.4,
      'L',x,246-h,'L',x+15,246-h*.38,'L',x+8,246-h*.41,'L',x+22,246,'Z'],
      i%2?'#254974':'#28436c',null)
  }
  rect(c,L,240,W,120,gradient(c,240,344,'#a1cceb','#fbffff','#d6ecff'))
  for(let x=L;x<760;x+=186)oval(c,x,258+9*Math.sin(x),149,16,'#d2e8ff')
  for(const house of [[-929,271,1],[-675,245,.74],[-297,268,1.1],[-43,239,.67],[252,255,1],[646,253,.72]])
    cabin(c,...house)
  for(const tree of [[-791,284,1.8],[-545,259,1.43],[-420,278,1.12],[-117,273,1.38],
    [76,266,1.7],[136,273,1.17],[490,275,1.68],[579,263,1.14],[736,264,1.77]]){
    oval(c,tree[0],tree[1],tree[2]*41,9,'#a3c4e3')
    cedar(c,...tree,tree[0]===490||tree[0]===-545||tree[0]===76)
  }
  for(let i=0;i<16;i++){
    const x=L+119*i
    oval(c,x,299+12*Math.sin(i),72,11,'#effaff')
  }
  snowman(c,169,277,.9)
  snowman(c,-169,283,1.37)
  snowman(c,-744,252,.72)
  for(const x of [-582,33,445]){
    oval(c,x+12,297,32,5,'#9ec4e2')
    for(let j=0;j<3;j++){
      const w=18+5*j,y=j===1?258:278,px=x+(j===2?17:j===1?7:0)
      rounded(c,px,y,w,20,2,['#f74758','#51bb9a','#e97745'][j],pine,1.7)
      rect(c,px+w*.4,y,w*.2,20,gold)
      line(c,[px,y+5,px+w,y+5],gold,3)
      if(j===1)for(const d of [-1,1])oval(c,px+w*.5+d*4,y-2,4,3,'#ec5035',gold,1.1)
    }
  }
  for(let j=0;j<15;j++){
    const x=L+seed(222+j)*W
    sparkle(c,x,308+24*seed(244+j),5,snow,null)
  }
}

const lacquer='#711e31',tile='#26324d',light='#ffdc83'
function firework(c,x,y,r,color){
  glow(c,x,y,r,'rgba(255,174,74,.28)')
  for(let j=0;j<25;j++){
    const t=j*TAU/25,k=r*(j%2?.7:1)
    const dx=Math.sin(t)*k,dy=Math.cos(t)*k
    path(c,['M',x+.18*dx,y+.18*dy,'Q',x+.55*dx,y+.55*dy-4,x+.85*dx,y+.85*dy],null,color,1.3)
    oval(c,x+dx,y+dy+3,1.6,1.6,color)
  }
  sparkle(c,x,y,6,light,null)
}
function lantern(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s)
  glow(c,0,0,46,'rgba(255,149,47,.78)')
  for(let j=-2;j<=2;j++)line(c,[j,17,j*2,39],j%2?'#ffb232':'#ee4f28',2)
  rounded(c,-9,-21,18,42,3,'#ef9a29',lacquer,1.4)
  oval(c,0,0,23,18,'#e22221',lacquer,2)
  oval(c,0,0,17,18,'#ff4726','#ffbd57',1)
  oval(c,0,0,9,18,'#ff6a26','#ffbd57',1)
  for(const d of [-1,1]){
    rounded(c,-10,d*19-2.5,20,5,1,light,lacquer,1)
    path(c,['M',-17,d*11,'Q',0,d*15,17,d*11],null,'#ffda78',1)
  }
  oval(c,-10,-7,4,2.8,'#fff1ae')
  oval(c,0,26,3.2,3.2,light,lacquer,1.1)
  c.restore()
}

// Double-eaved palace beyond the round garden gate. Roof ridges end in
// curled, gilded finials over a pair of painted bracket sets.
function palace(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s)
  rect(c,-63,-58,126,58,'#a1322c')
  for(let i=-3;i<=3;i++){
    rect(c,i*18-6,-31,12,31,'#ffc256')
    line(c,[i*18,-31,i*18,0],lacquer,1.6)
    line(c,[i*18-6,-21,i*18+6,-21],lacquer,1.6)
  }
  for(const j of [0,1]){
    c.save();c.translate(0,-32-j*31);c.scale(1-j*.24,1)
    rounded(c,-68,-8,136,10,1,'#14746c',tile,2)
    for(let i=-3;i<=3;i++){
      rect(c,i*19-5,-6,10,7,'#de732e')
      line(c,[i*19-7,-6,i*19+7,-6],light,2.2)
    }
    path(c,['M',-91,-25,'Q',-64,-12,-36,-37,'L',36,-37,'Q',64,-12,91,-25,
      'Q',80,-12,59,-10,'L',-59,-10,'Q',-80,-12,-91,-25],'#c06427','#713448',2.4)
    for(let i=-7;i<=7;i++){
      const x=i*5
      line(c,[x,-34,x*1.65,-14],i%2?'#ffbe44':'#ffe36a',3)
    }
    path(c,['M',-92,-25,'Q',-88,-13,-62,-11,'L',62,-11,'Q',88,-13,92,-25],null,light,3)
    path(c,['M',-45,-44,'Q',-45,-37,-34,-37,'L',34,-37,'Q',45,-37,45,-44],null,light,4)
    c.restore()
  }
  rounded(c,-72,-1,144,6,1,'#ffb761',lacquer,1.4)
  c.restore()
}
function lattice(c,x,y){
  rounded(c,x-43,y-36,86,72,5,'#b94731',lacquer,3)
  rounded(c,x-38,y-30,76,60,2,'#ffc675','#804037',3)
  for(let i=-3;i<=3;i++){
    line(c,[x+i*10,y-30,x+i*10,y+30],lacquer,2)
    if(i%2===0)for(const d of [-1,1]){
      const v=y+d*22
      line(c,[x+i*10-5,v,x+i*10-5,v-d*6,x+i*10+5,v-d*6,x+i*10+5,v],lacquer,2)
    }
  }
  for(const d of [-1,1])line(c,[x-37,y+22*d,x+37,y+22*d],lacquer,2)
  oval(c,x,y,24,24,'#8b2127','#f29535',2.2)
  for(let j=0;j<8;j++){
    const a=j*TAU/8
    oval(c,x+13*Math.sin(a),y+13*Math.cos(a),5.3,5.3,null,'#ffbf57',1.7)
  }
  poly(c,[[x-10,y],[x,y-10],[x+10,y],[x,y+10]],'#f9422b','#ffe073',1.8)
  line(c,[x-4,y,x+4,y],light,2)
  line(c,[x,y-4,x,y+4],light,2)
}
function plum(c,x,y,s,d){
  c.save();c.translate(x,y);c.scale(s*d,s)
  path(c,['M',-2,5,'Q',30,-26,24,-70,'L',49,-95,'Q',54,-126,66,-142,'M',50,-96,
    'L',84,-120,'Q',111,-122,124,-151],null,'#482239',9)
  path(c,['M',17,-45,'L',23,-71,'L',43,-93,'M',32,-78,'Q',34,-104,14,-142,
    'M',56,-115,'L',90,-150,'L',93,-171,'M',98,-126,'L',132,-126,'L',147,-135],null,'#482239',3.5)
  for(const [u,v,r] of [[21,-120,8],[17,-137,6],[35,-97,7],[85,-119,6],[63,-138,9],
    [58,-110,6],[99,-128,10],[114,-140,6],[123,-150,7],[133,-126,7],[143,-135,5],[86,-145,6],[92,-158,8],[93,-171,5]]){
    for(let k=0;k<5;k++){
      const a=k*TAU/5
      oval(c,u+.65*r*Math.sin(a),v+.65*r*Math.cos(a),r*.53,r*.55,r%2?'#ff7890':'#ffd3c9','#e94962',.65)
    }
    oval(c,u,v,.32*r,.32*r,'#ffcf50')
  }
  c.restore()
}
function knot(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s)
  line(c,[0,-40,0,36],light,3)
  poly(c,[[-26,0],[0,-26],[26,0],[0,26]],'#dc1d24',light,1.7)
  for(const d of [-1,1]){
    oval(c,d*25,0,10,5.4,null,'#ffd263',2)
    oval(c,0,d*25,5.4,10,null,'#ffd263',2)
    line(c,[-15,0,0,d*15,15,0],light,2.1)
    for(let j=0;j<3;j++)line(c,[d*j,35,d*3*j,59],j%2?'#faad35':'#ff4231',2.8)
  }
  for(const d of [-1,1])line(c,[-10,d*7,-2,d*7,-2,d*3,2,d*3,2,d*7,10,d*7],light,1.6)
  oval(c,0,35,5,5,'#ffe673',lacquer,1)
  c.restore()
}
function spring(c){
  rect(c,L,0,W,360,gradient(c,0,270,'#45214c','#8b3455','#f87050','#ffca66'))
  stars(c,96,153)
  for(const f of [[-907,94,55],[-567,85,63],[-305,124,57],[-20,65,41],[293,107,52],[445,76,59],[678,111,44]])
    firework(c,...f,f[0]===445?'#ffad92':'#ffdb86')
  ridge(c,228,67,30,'#b14d52',23)
  for(const p of [[-912,187,.8],[-774,168,.56],[-475,192,.81],[-195,213,1.2],[52,192,.9],[279,190,.55],[510,191,.74],[708,185,.9]])palace(c,...p)
  rect(c,L,162,W,172,gradient(c,162,310,'#721e37','#d94729','#a3292d'))
  rect(c,L,175,W,18,'rgba(78,18,36,.48)')
  rect(c,L,195,W,3,'#f4a354')
  rect(c,L,294,W,5,light)
  rect(c,L,300,W,20,'#7d3940')
  path(c,['M',L,170,'L',760,170],null,tile,23)
  for(let x=L-10;x<=765;x+=14){
    path(c,['M',x+5,158,'L',x+2,175],null,'#406383',7)
    oval(c,x+2,175,5.7,5.7,'#338184',tile,1.6)
    oval(c,x+2,175,1.9,1.9,light)
  }
  rect(c,L,153,W,4,'#ce8a39')
  rect(c,L,151,W,2,'#ffe291')
  for(const x of [-951,-756,-463,-241,-29,104,376,526,632,738])lattice(c,x,246)
  for(const x of [-856,-630,-547,-150]){
    knot(c,x,229,1.1)
  }
  for(let x=L+17;x<760;x+=63){
    poly(c,[[x,293],[x+61,293],[x+61,289],[x+29,282]],'rgba(254,176,88,.16)',null)
  }
  rect(c,L,317,W,43,gradient(c,317,354,'#d7835c','#bc6352'))
  {
    const x=235
    oval(c,x,240,83,83,'#f8aa44',lacquer,3)
    oval(c,x,240,76,76,'#333755','#ffde8e',3)
    c.save()
    c.beginPath();c.arc(x,240,70,0,TAU);c.clip()
    rect(c,x-71,170,142,144,gradient(c,170,300,'#ffab57','#ffe197','#d05b43'))
    oval(c,x+25,200,23,23,'#fff6c0')
    palace(c,x,264,.72)
    rect(c,x-72,268,144,44,'#518a8a')
    for(let i=0;i<13;i++)line(c,[x-18-i%4,270+3*i,x+16+i%5*3,270+3*i],'#f8c168',1.6)
    path(c,['M',x-74,303,'Q',x,242,x+74,303],null,lacquer,17)
    path(c,['M',x-74,295,'Q',x,234,x+74,295],null,'#ffca68',5)
    for(let i=-4;i<=4;i++)rect(c,x+15*i-1.6,255+i*i*1.23,3.2,13,'#a1312a')
    path(c,['M',x-74,283,'Q',x,222,x+74,283],null,'#d84127',3.7)
    c.restore()
    rounded(c,x-50,312,100,9,2,'#953039',lacquer,1.5)
    line(c,[x-47,312,x+47,312],light,3.2)
  }
  for(const x of [-1010,-339,34,724]){
    oval(c,x,327,33,5,'#8f373e')
    plum(c,x,311,1.3,x===724?-1:1)
    path(c,['M',x-24,299,'L',x-16,325,'L',x+16,325,'L',x+24,299],'#284565',tile,2)
    poly(c,[[x-7,309],[x,303],[x+7,309],[x,316]],'#bb2632',light,1.4)
    rounded(c,x-25,293,50,8,3,'#277271','#f7ba46',1.5)
  }
  for(let i=0;i<37;i++)oval(c,L+W*seed(300+i),324+17*seed(400+i),3,1.25,i%3?'#f7b147':'#ff8c79')
  for(const x of [-892,-635,-378,-121,136,393,650]){
    line(c,[x-129,0,x-129,9],'#482439',3)
    path(c,['M',x-129,9,'Q',x,79,x+129,9],null,'#482439',3)
    for(let i=-4;i<=4;i++){
      const X=x+24*i,y=44-1.2*i*i
      oval(c,X,y,2.6,2.6,light,lacquer,.7)
    }
  }
  for(const [x,y,s] of [[-941,103,1],[-772,76,.9],[-553,108,1],[-408,89,.8],[-251,115,1.1],[-50,89,.9],
    [72,111,.86],[163,89,.83],[229,100,1.18],[510,106,1.17],[582,82,.78],[689,112,.95]]){
    const offset=(x+121)-Math.round((x+121)/257)*257
    line(c,[x,44-35*(offset/129)**2,x,y],lacquer,2)
    lantern(c,x,y,s)
  }
}

const pink='#b7436a',blush='#fff1e5',berry='#e12f5d'
function balloon(c,x,y,s,color){
  c.save();c.translate(x,y);c.scale(s,s)
  for(const d of [-1,1])line(c,[d*14,16,d*7,42],'#97566a',1.35)
  rounded(c,-8,39,16,11,3,'#d3844f','#913952',1.6)
  line(c,[-8,41,8,41],'#ffdb85',3)
  for(let i=-1;i<=1;i++)line(c,[i*4,44,i*4,48],'#ffe89b',1.3)
  path(c,['M',0,30,'C',-18,13,-41,1,-33,-19,'C',-27,-35,-9,-30,0,-19,
    'C',12,-34,30,-31,34,-17,'Q',41,0,0,30],color,pink,2)
  path(c,['M',0,29,'Q',-25,1,-18,-19,'Q',-13,-31,-1,-19,'Q',-9,-11,0,29],
    'rgba(255,255,255,.32)',null)
  path(c,['M',1,28,'Q',21,2,20,-19,'Q',17,-32,2,-20,'Q',10,-11,1,28],
    'rgba(148,13,68,.21)',null)
  path(c,['M',-28,-12,'Q',-28,-23,-17,-23],null,blush,4)
  path(c,['M',-24,7,'Q',-12,16,0,4,'Q',12,16,24,7],null,'#ffe394',2)
  sparkle(c,0,5,5,blush,pink)
  c.restore()
}
function rose(c,x,y,s,i){
  c.save();c.translate(x,y);c.rotate(.9*i);c.scale(s,s)
  const color=[berry,'#ff7289','#ffb198'][i%3],rim=i%3===0?'#a62552':'#d84269'
  oval(c,0,0,9,8,color,rim,1.4)
  path(c,['M',-8,-1,'C',-14,-7,-2,-12,4,-6,'Q',8,-7,9,-1,
    'C',3,-5,3,6,-8,-1],color,rim,1.2)
  path(c,['M',-7,-2,'Q',-4,5,3,3,'Q',9,2,6,-4,'M',-4,-4,
    'C',3,-9,6,0,1,0,'Q',-4,1,-2,-3],null,'#ffe0cb',1.5)
  c.restore()
}
function garland(c,x,y,n,dx,dy,s){
  for(let i=0;i<n;i++){
    const X=x+i*dx,Y=y+i*dy+8*Math.sin(i*1.7+x)
    oval(c,X,Y,17*s,12*s,i%2?'#549476':'#2e7567','#366552',1.3)
    path(c,['M',X,Y,'Q',X-26*s,Y,X-17*s,Y-17*s,'Q',X,Y-15*s,X,Y],
      '#87bf71','#366552',1.3)
    rose(c,X+4*s,Y-6*s,s*(.8+.53*seed(i+x)),i)
    if(i%2===0)rose(c,X-8*s,Y+3*s,s*.66,i+1)
  }
}
function arcade(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s)
  oval(c,0,0,100,6,'rgba(183,58,104,.21)')
  const arch=['M',-69,1,'L',-69,-81,'C',-69,-183,69,-183,69,-81,'L',69,0]
  for(const [k,w] of [['#c57085',30],['#edb4a7',26],['#fff1dc',18],['#ffcd8e',3]])path(c,arch,null,k,w)
  for(const d of [-1,1]){
    const X=d*69
    rounded(c,X-11,-86,22,84,2,blush,'#c57976',1.7)
    for(let i=-1;i<=1;i++)line(c,[X+i*5,-80,X+i*5,-11],'#eab69e',2)
    for(const h of [-91,-86,-10,-5]){
      rounded(c,X-16,h,32,6,1.8,h%2?blush:'#ffcf91','#c67775',1.5)
    }
  }
  path(c,['M',-12,-168,'L',-7,-140,'L',7,-140,'L',12,-168,'Z'],'#ffce83','#ab6269',1.8)
  garland(c,-64,-111,4,13,-16,.9)
  garland(c,31,-143,4,12,14,.91)
  garland(c,-77,-23,3,9,9,.78)
  garland(c,73,-49,4,-4,13,.88)
  c.restore()
}
function swan(c,x,y,d){
  c.save();c.translate(x,y);c.scale(d,1)
  oval(c,-7,1,30,3.5,'#fff2cc')
  path(c,['M',-32,-15,'Q',-21,-10,-12,-14,'Q',-1,-18,7,-12,
    'C',14,-21,-2,-35,8,-43,'Q',14,-48,21,-39,
    'C',14,-39,12,-37,13,-32,'C',24,-9,15,0,-7,0,'Q',-26,2,-32,-15],
    snow,'#ad6788',1.7)
  path(c,['M',-25,-16,'Q',-17,-16,-8,-11,'Q',2,-7,4,-7,'Q',-9,-2,-20,-8,
    'L',-16,-9,'Z'],'#ffe9e8','#dd95a5',1.25)
  poly(c,[[19,-41],[24,-36],[18,-38]],'#f7a330','#b95c67',1)
  oval(c,15.5,-41,1.4,1.4,'#633450')
  c.restore()
}
function garden(c){
  rect(c,L,0,W,360,gradient(c,0,213,'#f28aa6','#ffb9ac','#ffe7c4'))
  for(let i=0;i<18;i++){
    const x=L+109*i+seed(i)*28,y=32+seed(i+5)*87
    path(c,['M',x-56,y,'Q',x-48,y-12,x-32,y-8,'Q',x-19,y-38,x+2,y-12,
      'Q',x+23,y-19,x+24,y-7,'Q',x+44,y-9,x+52,y,'Z'],
      'rgba(255,244,227,.48)',null)
  }
  glow(c,382,184,138,'#fff8c1')
  oval(c,382,184,42,42,'#fff7cb')
  ridge(c,213,47,27,'#d58fa0',67)
  ridge(c,212,29,43,'#b66d93',37)
  for(let i=0;i<52;i++){
    const x=L+35*i,y=184+11*seed(i)
    if(x>337 && x<425)continue
    if(i%3===1){
      oval(c,x+8,190,7,18,'#ad7395')
      oval(c,x+21,195,9,12,'#c18496')
      continue
    }
    rounded(c,x,y,28,17,2.7,i%2?'#fff0cc':'#ffbc92',null)
    poly(c,[[x-2,y],[x+9,y-10],[x+20,y-10],[x+30,y]],'#bd5269',null)
    for(let j=0;j<3;j++)rect(c,x+4+j*8,y+4,4,6,'#924d73')
    oval(c,x-3,200,7,11+i%4*4,'#b37b92')
  }
  for(const p of [[-862,111,.9,berry],[-724,145,.57,'#ff8162'],[-416,82,1.1,'#f6447d'],
    [-87,94,.63,berry],[62,123,.68,'#fe7057'],[308,142,.44,'#ff8a67'],[359,99,1.16,berry],
    [449,133,.68,'#f9518a'],[678,108,.85,'#ff817b']])balloon(c,...p)
  rect(c,L,202,W,116,gradient(c,202,320,'#ffcec2','#96cfd5','#d6b4d4'))
  for(let j=0;j<175;j++){
    const x=L+seed(j+13)*W,y=206+seed(j+65)*90
    oval(c,x,y,4+j%17,1,j%3?'#fff2d1':'#ecabb9')
  }
  for(let j=0;j<10;j++)oval(c,380+13*Math.sin(j*3),206+6*j,34-2.2*j,2,'#ffe9bf')
  for(const [center,y,s] of [[-173,263,1],[196,249,.76]]){
    c.save();c.translate(center,y);c.scale(s,s)
    swan(c,-24,0,1);swan(c,24,0,-1)
    line(c,[-17,6,17,6],blush,1.5)
    sparkle(c,41,-46,6,blush,null)
    sparkle(c,-48,-26,4,blush,null)
    c.restore()
  }
  for(const x of [-732,566]){
    path(c,['M',x-18,238,'L',x+25,238,'Q',x+21,249,x-10,247,'Z'],'#9a4671','#7c3556',1.3)
    line(c,[x,238,x,203],'#864364',1.7)
    poly(c,[[x+2,205],[x+20,235],[x+2,235]],blush,'#eba0a3',1.2)
    poly(c,[[x-3,212],[x-17,235],[x-3,235]],'#fd737b',pink,1.1)
  }
  path(c,['M',L,267,'Q',-795,305,-551,270,'Q',-392,225,-102,284,
    'Q',43,300,153,267,'Q',233,246,337,292,'Q',384,312,462,278,
    'Q',585,233,760,261,'L',760,360,'L',L,360,'Z'],
    gradient(c,265,350,'#eea2a9','#ffebd3','#ffd4d2'),null)
  for(const x of [-746,-405,-74,97,508]){
    const w=x===508?240:172
    for(let i=0;i<w;i+=21){
      rounded(c,x+i,256,10,33,5,'#ffdfc3','#dc828c',1.8)
      rounded(c,x+i-2,259,14,5,2,'#fff2db','#dc828c',1.2)
    }
    rounded(c,x-3,251,w,7,3,blush,'#dc828c',1.8)
    rounded(c,x-3,284,w,8,3,'#ffe8bc','#dc828c',1.7)
  }
  for(const arch of [[-960,273,.83],[-792,276,.96],[-560,271,.87],[-347,268,.98],[-7,274,.88],
    [193,279,1.03],[565,274,1.03],[738,272,.91]])arcade(c,...arch)
  for(const x of [-991,-651,-296,20,155,481,637]){
    const s=.78+.35*seed(x)
    garland(c,x,287,8,22,2,s)
  }
  for(let i=0;i<65;i++){
    const x=L+seed(i)*W,y=312+seed(i+7)*24
    oval(c,x,y,3.4,1.65,i%2?'#ff7796':'#fff0dc')
  }
}

function paint(c,id){
  if(id===11)christmas(c)
  else if(id===12)spring(c)
  else if(id===13)garden(c)
}

// Draw only the changing foreground events over the cached strip.
function breeze(c,id,t=0){
  c.save()
  const baseAlpha=c.globalAlpha
  if(id===11){
    for(let i=0;i<4;i++){
      const k=(t*.34+.25*i)%1
      c.globalAlpha=baseAlpha*.52*Math.sin(Math.PI*k)
      oval(c,220-19*k+4*Math.sin(k*9),137-59*k,4+9*k,6+7*k,'#f0fbff')
    }
    c.globalAlpha=baseAlpha*.9
    c.fillStyle=snow
    c.beginPath()
    for(let i=0;i<65;i++){
      const x=(i<45 ? (i*293)%760 : -1024+(i*99)%1024)+6*Math.sin(1.33*t+i)
      const y=(i*71+t*(17+i%5*4))%351,r=.65+i%4*.39
      c.moveTo(x+r,y);c.arc(x,y,r,0,TAU)
    }
    c.fill()
    const phase=Math.sin(3.6*t)
    sparkle(c,490,107,7+3*phase,'#fffef5',null)
  }else if(id===12){
    for(let j=0;j<2;j++){
      const k=(t*.42+j*.5)%1
      if(k>=.67)continue
      const stage=k/.67,spread=1-(1-stage)**3
      const x=j?445:293,y=(j?76:107)+stage*stage*14
      const radius=(j?63:57)*spread
      c.globalAlpha=baseAlpha*(1-stage*stage)*.96
      c.beginPath()
      for(let i=0;i<23;i++){
        const a=i*TAU/23,r=radius*(i%2?.7:1),u=r*Math.cos(a),v=r*Math.sin(a)
        const tail=.53+.43*stage
        c.moveTo(x+u*tail,y+v*tail-2);c.lineTo(x+u,y+v)
      }
      c.lineWidth=2.35-stage
      c.strokeStyle=j?'#fff6c3':'#ffff96'
      c.stroke()
    }
  }else if(id===13){
    for(let j=0;j<5;j++){
      const k=Math.sin(t*3+j*3.5)
      if(k>0)sparkle(c,310+j*33,244+(j*17)%34,4*k,'#fffce2',null)
    }
    for(let j=0;j<2;j++){
      c.beginPath()
      for(let i=0;i<15;i++){
        const a=2*i+j,spin=Math.sin(a+t*3)
        const x=(i<11 ? (a*239)%760 : -1024+((a*317)%1024))+18*Math.sin(a+t)
        const y=(a*157+t*(25+a%4*6))%350,v=2+2*spin
        c.moveTo(x-3,y-v)
        c.quadraticCurveTo(x+5,y-v,x+3,y+v)
        c.quadraticCurveTo(x-4,y+v,x-3,y-v)
      }
      c.fillStyle=j?'#ff657c':'#ffeddc'
      c.fill()
    }
  }
  c.restore()
}
module.exports={paint,breeze}

