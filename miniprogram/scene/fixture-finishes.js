const {oval,path,line,rounded,poly,ground,plane,TAU,cubicPieces}=require('./ink')
const holiday=require('./holiday-fixtures')

const detail='#402e40'
const capMaterials={
  brass:['#824124','#ac622e','#d29743','#f3c168','#fff4bc'],
  bark:['#794127','#a86433','#bb7543','#dc9256','#ffce88'],
  snow:['#8db9e1','#b2dff5','#dbf5ff','#ecfffd','#fffef3'],
  orange:['#902f26','#c44728','#ef6426','#ff9043','#ffcf85'],
  pearl:['#99619a','#ab6496','#e79dbc','#ffcecd','#ffeecd'],
  cane:['#6d452e','#9a6838','#c48d51','#e4b968','#fee39e'],
  magma:['#8f2825','#c43722','#f2581d','#ff9031','#ffdd72'],
  frost:['#709b9d','#96c4cb','#c8e1d6','#fff3d3','#fffbe3'],
  roseGold:['#97495a','#c07165','#ed9f82','#ffcc91','#fff1c9']
}

function leaf(g,x,y,angle,length,color,vein){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(length/33,length/33)
  path(g,['M',0,0,'Q',-12,-16,1,-33,'Q',16,-9,0,0,'Z'],color,vein,1)
  path(g,['M',0,0,'Q',3,-9,1,-24],null,vein,1.1)
  g.restore()
}

function starfish(g,x,y,size){
  g.save();g.translate(x,y);g.rotate(.36);g.scale(size/15,size/15)
  const shape=['M',0,-15]
  for(let i=0;i<5;i++){
    const mid=(i+.5)*TAU/5,tip=(i+1)*TAU/5
    shape.push('Q',Math.sin(mid)*2,-Math.cos(mid)*2,Math.sin(tip)*15,-Math.cos(tip)*15)
  }
  path(g,shape,'#ff8652','#a44739',1.1)
  for(let i=0;i<5;i++)oval(g,4*Math.sin(i*TAU/5),-4*Math.cos(i*TAU/5),1,1,'#ffed9b',null)
  g.restore()
}
const surfFoam=['M',-69,62,...cubicPieces(5,-69,62,-7,144,-1,8,60,60),
  'Q',33,46,28,70,'Q',27,78,37,81,'Q',21,85,21,74,'Q',19,60,33,53,
  ...cubicPieces(5,33,53,1,52,-6,127,-69,82),'Z']
function surf(g){
  // The crest and its curling foam run around the rail of the board.
  path(g,['M',-70,70,'Q',-37,102,-10,76,'C',8,59,28,31,58,59,'Q',36,52,33,72,
    'Q',29,88,68,95,'L',68,143,'L',-68,165,'Z'],'#25b5c2',null)
  path(g,surfFoam,'#ecffeb',null)
  path(g,['M',-64,102,'Q',-29,129,-6,103,'Q',5,91,14,91,'Q',6,94,0,106,
    'Q',-17,141,-65,122,'Z'],'#146991',null)
  path(g,['M',3,121,'Q',25,102,65,118],null,'#98f9ec',4)
  oval(g,-17,43,15,15,'#ff913e',null)
  line(g,[-33,46,-1,46],'#ffe990',1.6)
  line(g,[-31,51,-3,51],'#ffe990',1.5)
  starfish(g,29,111,13)
}

function clay(g){
  for(const [y,h,col] of [[23,5,'#ab4134'],[32,4,'#f9d481'],[43,63,'#cb5b37'],[48,53,'#157e80'],
    [51,47,'#195d68'],[114,3,'#fadc9f'],[120,5,'#ac4732']]){g.fillStyle=col;g.fillRect(-70,y,140,h)}
  for(let x=-60;x<=60;x+=30){
    poly(g,[[x-15,75],[x,53],[x+15,75],[x,97]],'#ffdc8d',null)
    poly(g,[[x-10,75],[x,60],[x+10,75],[x,90]],'#db6a3b',null)
    poly(g,[[x-5,75],[x,67],[x+5,75],[x,83]],'#7a352e',null)
  }
}

function velvet(g){
  for(const [dy,color,width] of [[0,'#6c1734',2.25],[1.65,'#cc4752',1.3]]) {
    g.beginPath()
    for(const d of [-1,1])for(let x=-108;x<=108;x+=27) {
      g.moveTo(x-65*d,dy);g.lineTo(x+65*d,155+dy)
    }
    g.strokeStyle=color;g.lineWidth=width;g.stroke()
  }
  for(let row=-3;row<=3;row++)for(let i=-2;i<=2;i++){
    const x=27*i+(row%2)*13.5,y=77.5+row*16.1
    oval(g,x,y,2.25,2.3,'#f5c36e','#551a30',.9)
  }
  path(g,['M',0,8,'C',79,8,71,142,0,148,'C',-71,143,-79,8,0,8,'Z'],null,'#efb058',2.4)
}

function grain(g,x,y,w,h){
  g.save();g.translate(x,y);g.scale(w/59,h/74)
  for(let i=1;i<=6;i++){
    const a=i*9,b=i*11
    path(g,['M',a,0,'C',a+1,b*.57,a*.64,b,0,b,'C',-a*.61,b,-a,b*.43,-a,-2,
      'C',-a,-b*.57,-a*.7,-b,0,-b,'C',a*.56,-b,a-2,-b*.55,a,0,'Z'],null,i%2?'#c37e42':'#d89347',1.8)
  }
  oval(g,-1,0,3.75,5,'#ad6534',null)
  g.restore()
}

function cedar(g){
  grain(g,-5,75,61,77)
  path(g,['M',46,128,'L',36,113,'L',39,109,'L',24,96,'L',34,111,'L',30,115,'L',37,132,'Z'],'#94542e',null)
  leaf(g,25,43,.49,30,'#6f9836','#46683b')
  leaf(g,25,43,-.9,20,'#acc749','#48743a')
}

function river(g){
  for(const [x,y,w,h] of [[-5,69,42,52],[0,70,53,63],[4,66,35,37]]){
    path(g,['M',x-w,y,'C',x-w,y-h*1.38,x+w,y-h*1.25,x+w,y,'Q',x+w,y+h,x,y+h],null,'#c9ead6',1.7)
  }
  // Koi beneath the transparent green glaze.
  path(g,['M',30,90,'Q',44,93,45,108,'Q',37,102,29,104,'Q',23,114,12,115,'Q',22,108,25,94,
    'C',25,65,-8,85,-21,59,'C',-31,36,-9,27,9,46,'Q',25,63,30,90,'Z'],'#fff4ce','#416869',1.6)
  path(g,['M',-21,58,'Q',-9,60,-3,49,'Q',-1,43,0,39,'Q',-15,28,-22,44,'Z'],'#eb7040',null)
  path(g,['M',3,72,'Q',15,69,16,55,'Q',23,63,26,76,'Q',20,83,3,72,'Z'],'#ec6d3f',null)
  oval(g,-14,43,2.1,2.5,'#2e4348',null)
  leaf(g,-21,118,.12,25,'#639452','#396454')
  leaf(g,-21,118,-1,27,'#8eb85f','#51713f')
}

function glacier(g){
  for(const [vertices,color] of [
    [[[-60,5],[-20,49],[10,0]],'#f3ffff'],[[[10,0],[-20,49],[66,17]],'#86cefa'],
    [[[-67,25],[-50,113],[-7,86]],'#82c9f6'],[[[-20,49],[-7,86],[66,17]],'#ddfffe'],
    [[[66,17],[-7,86],[64,122]],'#94ddf9'],[[[-7,86],[-50,113],[9,166]],'#f9fefa'],
    [[[9,166],[-7,86],[64,122]],'#69b5ea']])poly(g,vertices,color,null)
  path(g,['M',-44,110,'L',-13,85,'L',-22,48,'M',-10,85,'L',40,107],null,'#f6ffff',1.7)
}

function lunar(g){
  for(const side of [-1,1]){
    rounded(g,side*44-5,-3,10,165,2,'#ff7535',null)
    for(const y of [29,72,115])oval(g,side*44,y,2.6,2.6,'#cddce2',detail,.9)
  }
  rounded(g,-34,30,68,91,14,'#53627a',detail,1.3)
  rounded(g,-31,33,62,85,11,'#dce1df','#8693a4',1.2)
  oval(g,0,73,23,25,'#273447','#f8f3da',3)
  oval(g,0,73,15,17,'#80b3c7',null)
  path(g,['M',2,56,'Q',-14,58,-9,78,'Q',-4,91,12,83,'Q',9,91,-4,90,'Q',-17,85,-16,71,'Q',-16,53,2,56,'Z'],'#e8fdff',null)
  path(g,['M',-24,77,'C',-41,106,38,60,22,66],null,'#ff9353',3)
  for(const x of [-12,-6,0,6,12])line(g,[x-1,104,x+1,109],'#4a5167',2.5)
}

function pearl(g){
  for(let i=-5;i<=5;i++){
    const theta=i*.264,dx=Math.sin(theta),dy=Math.cos(theta)
    const x=dx*62,y=26+dy*111
    path(g,['M',0,16,'Q',x*.88,59,x-11,y-6,'Q',x,y+7,x+11,y-6,'Q',x*.88,54,0,16,'Z'],
      i%2?'#f3a2bd':'#ffdcce','#bc729e',1.15)
    path(g,['M',0,19,'Q',x*.88,59,x-8,y-7],null,'#fff5d7',2)
  }
  oval(g,0,29,10,12,'#faeed7','#a86b9f',1.4)
  oval(g,-3,25,3,4,'#ffffff',null)
}

function bamboo(g){
  oval(g,0,75,53,66,null,'#658c55',2.5)
  oval(g,0,75,50,63,null,'#f5cb6b',1.5)
  path(g,['M',-24,118,'Q',8,83,15,45],null,'#416940',2.2)
  for(const args of [[-13,105,-.65,49,'#5b9457'],[-9,98,1.08,51,'#7cab5c'],[5,76,-.72,50,'#50845a'],
    [8,69,1,35,'#9bbf58'],[14,52,.21,29,'#b3ce66']])leaf(g,...args,'#416940')
}

function basalt(g){
  poly(g,[[-69,117],[-51,59],[-13,84],[3,147],[-39,155]],'#36273e',null)
  poly(g,[[-5,74],[17,34],[70,17],[24,79]],'#68576d',null)
  poly(g,[[54,81],[73,115],[42,156],[2,126]],'#332139',null)
  for(const points of [
    [-67,55,-44,67,-36,92,-10,100,2,129,29,157],[-36,92,-45,119,-60,133],
    [-10,100,11,72,36,63,40,45,61,23],[11,72,-2,57,-1,29,-14,6],[25,66,33,84,49,97,67,129]]){
    line(g,points,'#a33328',6);line(g,points,'#ff6327',3.8);line(g,points,'#ffd65a',1.5)
  }
}

const finishes={surf,clay,velvet,cedar,river,glacier,lunar,pearl,bamboo,basalt,
  noel:holiday.noel,spring:holiday.spring,valentine:holiday.valentine}
function lidFinish(g,style){finishes[style.shape](g)}

// The inside face is seen while the open lid tilts away from the water.
// Keep its relief within the inset and away from the contact pads.
function innerFinish(g,style){
  if(style.shape==='apartment')return
  if(style.shape==='cedar'){
    grain(g,0,73,39,49)
    return
  }
  const material=capMaterials[style.trim] || style.pan
  path(g,['M',-34,82,'C',-34,135,33,135,34,82],null,material[2],1.7)
  path(g,['M',-30,83,'C',-29,127,29,127,30,83],null,material[4],1.25)
  if(style.shape==='surf')starfish(g,0,95,10)
  if(style.shape==='pearl')oval(g,0,98,7,7,'#fff1d0','#c88398',1)
  if(style.shape==='bamboo' || style.shape==='river')leaf(g,-5,105,.6,24,'#75a85e','#48784c')
  if(style.shape==='lunar')for(let i=-2;i<=2;i++)line(g,[i*5,93,i*5,102],'#708196',2.8)
  if(style.shape==='noel' || style.shape==='spring' || style.shape==='valentine')holiday.holidayInset(g,style.shape)
}

function mushroom(g,x,y,scale){
  g.save();g.translate(x,y);g.scale(scale,scale)
  path(g,['M',-4,-2,'Q',-3,-9,-1,-13,'L',4,-13,'Q',3,-8,5,-2,'Q',2,2,-4,-2,'Z'],'#ffe0ac','#6b3a2b',1.1)
  path(g,['M',-12,-12,'Q',-9,-23,0,-23,'Q',9,-23,12,-12,'Q',1,-8,-12,-12,'Z'],'#e55734','#6c3526',1.3)
  for(const [u,v] of [[-6,-16],[0,-20],[5,-15]])oval(g,u,v,2.1,1.7,'#fff2c3',null)
  g.restore()
}
function tankFinish(c,cam,m){
  const type=m.style.shape,z=m.centerZ,t=m.top,face=m.front
  if(type==='apartment')return
  if(type==='cedar'){
    ground(c,cam,t+.08,g=>{
      g.translate(0,z);grain(g,0,0,48,19)
      oval(g,-24,1,16,9,'#729536','#456236',1)
      oval(g,-34,-1,7,5,'#9aba45',null)
    })
    // The cluster is rooted in the cut face. Its upright axis remains in
    // world space, with the broad side turned towards the orbiting camera.
    plane(c,cam,[-24,t,z+2],[cam.ca,0,-cam.sa],[0,-1,0],g=>{
      mushroom(g,-4,0,1);mushroom(g,7,1,.6)
    })
  }
  if(cam.facing(0,t-32,face,0,0,1)<=0)return
  plane(c,cam,[0,t-34,face-.6],[1,0,0],[0,-1,0],g=>{
    if(type==='surf'){
      for(let i=0;i<2;i++){
        const y=6+i*6
        path(g,['M',-32,y,'Q',-25,y+6,-19,y,'Q',-12,y-6,-5,y,'Q',2,y+6,9,y,'Q',16,y-6,23,y,'Q',28,y+5,32,y+1],null,'#fff9d7',2.1)
      }
      starfish(g,0,-9,13)
    }else if(type==='clay'){
      for(let i=-1;i<=1;i++){
        const x=i*18
        poly(g,[[x-9,0],[x,-13],[x+9,0],[x,13]],'#ffe292','#883827',.9)
        poly(g,[[x-6,0],[x,-9],[x+6,0],[x,9]],'#168886','#296067',1)
      }
    }else if(type==='velvet'){
      for(let i=-3;i<=3;i++){
        const x=i*7,y=-18+Math.abs(i)*4
        path(g,['M',0,21,'L',x-2.6,y,'L',x+2.6,y,'Z'],i%2?'#b36535':'#e1ac5d','#5a2630',.9)
      }
      oval(g,0,17,5,5,'#ffd980','#693435',1.5)
    }else if(type==='cedar'){
      for(let i=0;i<3;i++)oval(g,6,-3,5+i*3,9+i*4,null,'#7b4524',1.3)
    }else if(type==='river'){
      path(g,['M',-28,11,'Q',-10,6,10,13,'Q',20,17,28,13],null,'#d5eddc',1.5)
      leaf(g,9,5,.65,24,'#a7ce5a','#405d3f')
      leaf(g,9,5,-1.2,18,'#628946','#405d3f')
    }else if(type==='glacier'){
      for(let i=0;i<6;i++) {
        g.rotate(TAU/6)
        line(g,[0,0,0,17],'#fffef2',2.2)
        line(g,[-4,12,0,8,4,12],'#fffef2',1.6)
      }
    }else if(type==='lunar'){
      rounded(g,-37,-13,74,26,5,'#586675',detail,1.1)
      rounded(g,-34,-10,46,20,3,'#25394a',detail,1)
      line(g,[-31,2,-25,2,-22,-3,-18,6,-15,-7,-11,2,-7,2,-3,0,1,2,8,2],'#79f9d2',1.9)
      for(const x of [19,29])oval(g,x,0,4,4,x===19?'#ed7038':'#e3efbd',detail,1.2)
    }else if(type==='pearl'){
      oval(g,0,12,13,13,'#ffe4d6','#a85988',1.6)
      oval(g,1,13,10,9,'#ffeedd',null);oval(g,-5,8,3,4,'#fffefa',null)
    }else if(type==='bamboo'){
      rounded(g,-13,-16,26,33,8,'#296350','#603f2b',1.1)
      leaf(g,0,11,-.35,21,'#acce66','#f3e89c')
    }else if(type==='basalt'){
      const cracks=[-31,-13,-16,-1,-17,10,0,17,8,9,13,-8,27,-19]
      line(g,cracks,'#e2551d',4);line(g,cracks,'#ffca4f',1.7)
    }else if(type==='noel')holiday.giftBow(g)
    else if(type==='spring')holiday.lantern(g)
    else if(type==='valentine')holiday.wingedHeart(g)
  })
}

module.exports={lidFinish,innerFinish,capMaterials,tankFinish}
