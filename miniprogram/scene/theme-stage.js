const { line, oval, path, plane, ground, poly, rounded, ease }=require('./ink')
const { cuboid,corners,visible }=require('./fixtures')
const {clipNear}=require('./plane')
const { innerFace }=require('./privacy-stall')
const { finishes,wallFinish,rect }=require('./wall-materials')

const BACK=-133, W=137, HEIGHT=348, ink='#453c37'
const face=(g,x,y,w,h,r,col,edge=ink,stroke=1.3)=>rounded(g,x,y,w,h,r,col,edge,stroke)
const circle=(g,x,y,r,col,edge,thickness)=>oval(g,x,y,r,r,col,edge,thickness)
function windowFrame(g,x,y,w,h,frame,well,glass){
  face(g,x+2,y+2,w+2,h+2,1.7,well,null)
  face(g,x,y,w,h,1.7,frame,well,1.55)
  rect(g,x+3,y+3,w-6,h-6,glass)
  poly(g,[[x+3,y+3],[x+w-3,y+3],[x+w-6,y+6],[x+6,y+6],[x+6,y+h-6],[x+3,y+h-3]],well,null)
  line(g,[x+2,y+h-2,x+w-2,y+h-2,x+w-2,y+2],'rgba(255,245,211,.63)',1.2)
}
function glassBlocks(g){
  const x=-112,y=-206
  windowFrame(g,x,y,151,38,'#dfc38e','#786856','#97b3aa')
  for(let i=0;i<5;i++){
    const at=x+5+i*28.4
    face(g,at,y+5,26,28,3.8,'#a5d3c4','#5b847e',.95)
    face(g,at+1.6,y+6.4,22.8,23.7,3.2,i%2?'#ddf4d3':'#cef0de','#f7ffdc',.85)
    path(g,['M',at+3,y+23,'Q',at+5,y+17,at+11,y+21,'Q',at+15,y+24,at+23,y+16,
      'L',at+23,y+27,'Q',at+12,y+31,at+3,y+27,'Z'],'#acdfc7',null)
    line(g,[at+4,y+19,at+13,y+9],'#fffde2',2.7)
    line(g,[at+9,y+19,at+19,y+9],'#fffde2',1.05)
    line(g,[at+4,y+30,at+22,y+30],'#86b4aa',.96)
  }
  face(g,x-1.7,y+36,155,4,1.2,'#e3b775','#806445',1)
  rect(g,x-.6,y+36.4,152.5,1.3,'#fff0c5')
}
function apartmentDetails(c,cam){
  // Opposing side walls have opposite local u axes. Position each hanging
  // detail in its own plane, above the tank and behind the walk-in opening.
  innerFace(c,cam,[-W+.45,0,0],[0,0,-1],-4,85,g=>{
    g.save();g.translate(39,-194)
    face(g,-15,4,41,48,3,'rgba(97,64,52,.18)',null)
    for(const u of [-32,32]){
      circle(g,u+2,2,5,'#bdac8a',null)
      circle(g,u,0,4.7,'#c28d4e','#69503f',1)
      circle(g,u-.8,-.9,2.6,'#ffe0a0',null)
    }
    face(g,-33,-1,66,3.4,.95,'#d9a457','#6d5241',1.1)
    rect(g,-32,-.6,64,1.1,'#ffedc5')
    face(g,-18,-1.3,40,49,2.3,'#b85a4c','#854f41',1.1)
    path(g,['M',-20,2,'Q',-20,-4,-16,-4,'L',16,-4,'Q',20,-4,20,1,
      'L',19,43,'Q',8,46,-1,43,'Q',-12,41,-21,43,'Z'],'#f08b6d','#834e42',1.1)
    path(g,['M',8,-3,'Q',12,-1,12,10,'L',14,43,'L',19,43,'L',20,1,'Q',20,-4,16,-3,'Z'],'#d97460',null)
    line(g,[-18,18,-17,1,-15,-1,7,-1],'#ffb493',1.6)
    for(const h of [34,38])path(g,['M',-20,h,'Q',-11,h-2,-1,h,'Q',8,h+2,18.5,h],null,'#ffe5b0',h===34?1:2.7)
    g.restore()
  })
  innerFace(c,cam,[W-.45,0,0],[0,0,1],-101,-9,g=>{
    g.save();g.translate(-55,-181)
    circle(g,0,0,39,'rgba(255,230,149,.24)',null)
    circle(g,0,0,30,'rgba(255,242,186,.38)',null)
    circle(g,3,5,19,'#bfa884',null)
    circle(g,0,0,18.5,'#907044','#584b3c',1.25)
    circle(g,-.5,-1,16.8,'#e8b467','#ffeaaf',1)
    circle(g,0,0,13.6,'#f9d18d','#805b3c',1.18)
    circle(g,-1,-1.6,12,'#fff3bc',null)
    oval(g,-4,-5.6,4.8,3.2,'#fffef1',null)
    for(const u of [-16,16])circle(g,u,0,.98,'#644839',null)
    g.restore()
  })
}
function lamp(g,x,y,r,style) {
  g.save();g.translate(x,y)
  if(style==='deco'){
    for(let i=-1;i<=1;i++)face(g,i*3-1.3,0,2.9,r*1.7-Math.abs(i)*3,1,'#bb854c','#774a35',.75)
    circle(g,0,0,r+4,'#503133','#4a2932',1.1)
    circle(g,0,0,r+2.5,'#cf9b55','#603c31',1.3)
    circle(g,0,0,r-.7,'#ffe2a0','#966a43',1.45)
    circle(g,-r*.1,-r*.13,r*.69,'#fff1c1',null)
    for(const a of [-1,1])rect(g,a*(r-.5)-1,-2.7,3.7,5.4,'#a17343')
  }else if(style==='cage'){
    face(g,-r*.45,-r*1.5,r*.9,r*.47,1.5,'#8f724f',ink,1)
    face(g,-r*.75,-r*1.07,r*1.5,r*2.05,r*.63,'#ffde91','#684c36',1.5)
    for(const sign of [-1,1])path(g,['M',sign*r*.32,-r,'Q',sign*r*.7,-r*.13,sign*r*.31,r*.88],null,'#765c42',1.25)
    for(const h of [-.52,.02,.55])line(g,[-r*.68,h*r,r*.68,h*r],'#836a47',1.35)
  }else{
    circle(g,0,-3,5,'#916438','#513e32',1.2)
    path(g,['M',0,-3,'Q',1,-18,8,-17,'Q',15,-17,15,-7],null,'#624a36',2.8)
    path(g,['M',9,-7,'Q',15,-11,20,-6,'L',25,7,'Q',15,11,5,7,'Z'],'#d99c58','#644733',1.15)
    oval(g,15,7,9.9,2.6,'#ffe9ad','#976d40',.86)
  }
  g.restore()
}
function niche(g,x,y,w,h,stone=false) {
  const edge=stone?'#34414e':'#9a753d',trim=stone?'#63717b':'#e2b358'
  rect(g,x-1.5,y-1.5,w+3,h+3,trim)
  rect(g,x,y,w,h,edge)
  poly(g,[[x,y],[x+5,y+5],[x+5,y+h-4],[x,y+h]],stone?'#222d3c':'#84693c',null)
  rect(g,x+5,y+5,w-5,h-9,stone?'#2c3847':'#a98545')
  poly(g,[[x,y+h],[x+4,y+h-5],[x+w,y+h-5],[x+w,y+h]],stone?'#67717a':'#edbe65',null)
}
function plant(g,x,y,s=1) {
  g.save();g.translate(x,y);g.scale(s,s)
  path(g,['M',-6,-7,'L',6,-7,'L',4,0,'Q',0,2,-4,0,'Z'],'#c88f5c','#6c6948',.8)
  for(const [ex,ey,curv] of [[-12,-17,-4],[10,-18,3],[-3,-23,-2],[15,-10,4],[-12,-9,-2]]){
    path(g,['M',0,-6,'Q',ex*.42,-17,ex,ey],null,'#586343',.95)
    path(g,['M',ex,ey,'Q',ex+curv*2,ey-5,ex+curv*3,ey+2,'Q',ex+curv,ey+6,ex,ey,'Z'],'#879347','#626c3c',.55)
  }
  g.restore()
}
function pothos(g,x,y) {
  g.save();g.translate(x,y)
  path(g,['M',-9,-14,'L',9,-14,'L',6,0,'Q',0,3,-6,0,'Z'],'#b67b4e','#665541',1)
  path(g,['M',3,-13,'L',8,-13,'L',5.5,0,'L',2,.8,'Z'],'#995f40',null)
  face(g,-10,-15.5,20,3.4,1,'#d19765','#795d43',.8)
  const stems=[[-2,-14,-7,-24,-20,-19],[-2,-14,-12,-33,-23,-28],
    [-1,-14,0,-40,12,-38],[1,-14,8,-35,20,-29],[2,-14,18,-22,23,-13],
    [3,-13,23,-14,20,3],[20,3,17,10,20,16],[20,16,21,22,18,27]]
  for(let i=0;i<stems.length;i++){
    const [x0,y0,mx,my,ex,ey]=stems[i],d=i%3===0?-1:1
    path(g,['M',x0,y0,'Q',mx,my,ex,ey],null,'#56663d',1)
    path(g,['M',ex,ey,'Q',ex+d*2,ey-5,ex+d*7,ey-2,'Q',ex+d*12,ey-1,ex+d*12,ey+7,
      'Q',ex+d*7,ey+6,ex+d*3,ey+4,'Q',ex,ey+2,ex,ey,'Z'],['#76843f','#9a9e50','#637c42'][i%3],'#58673a',.76)
    line(g,[ex+d,ey,ex+d*5,ey+1.5,ex+d*9,ey+5],'#b3b968',.53)
  }
  g.restore()
}
function tideWindow(g){
  const x=-64,y=-178,r=26
  circle(g,x+1.5,y+2,r+3,'#bda889',null)
  circle(g,x,y,r+2.8,'#ead4b5','#827d70',1.05)
  circle(g,x,y,r-.6,'#c7d9d3','#928e7c',1.3)
  path(g,['M',x-r*.65,y+r*.64,'Q',x-r*.05,y+r*.16,x+r*.64,y-r*.55,
    'Q',x+r*.1,y-r*.92,x-r*.3,y-r*.68,'Q',x-r*.84,y-r*.35,x-r*.65,y+r*.64,'Z'],'#e0e6cf',null)
  path(g,['M',x-r*.87,y+r*.12,'Q',x-r*.95,y-r*.58,x-r*.32,y-r*.85],null,'#f6e9d1',1.9)
}
function arch(g) {
  const cy=-106,outer=143,inner=112
  for(const d of [-1,1]){
    const x=d<0?-137:112
    rect(g,x,-108,25,108,'#9f5b45')
    for(let k=0;k<7;k++){
      rect(g,x,-k*16,25,.95,'#dfb491')
      rect(g,x+8+(k%2)*8,-k*16-16,.9,16,'#c38e72')
    }
  }
  for(let i=0;i<15;i++){
    const a=Math.PI+i*Math.PI/15,b=a+Math.PI/15, m=(a+b)*.5
    const p=(r,t)=>[r*Math.cos(t),cy+r*Math.sin(t)]
    const pts=[p(inner,a),p(outer,a),p(outer,m),p(outer,b),p(inner,b),p(inner,m)]
    poly(g,pts,['#bb7353','#bf7959','#ae674d','#b76d50'][i%4],'#e4b796',.87)
    const l=p(inner+3,a+.018),h=p(inner+3,b-.018)
    line(g,[...l,...h],'#884f3f',1)
    const seam=p(outer-3,m)
    line(g,[seam[0]-1.8,seam[1]-.3,seam[0]+1.5,seam[1]+.4],'#cc8a67',.68)
  }
}
function courtyard(g){
  windowFrame(g,-83,-224,118,67,'#727946','#535d40','#c6cf95')
  rect(g,-78,-219,108,23,'#dfdf9f')
  path(g,['M',-77,-218,'Q',-54,-201,-24,-207,'Q',-1,-210,27,-218],null,'#839558',1.75)
  for(let i=0;i<15;i++){
    const x=-71+i*6.6,y=-213+(Math.sin(i*.64)*4)
    const a=i%2?1:-1
    path(g,['M',x,y,'Q',x+2,y+a*6,x+7,y+a*7,'Q',x+8,y+a*3,x,y,'Z'],i%3?'#a8b767':'#8b9e56',null)
  }
  rect(g,-80,-195,112,3.4,'#6d754a')
  rect(g,-52,-159,19,1.5,'#5e6443')
  face(g,-29,-193,9,2.4,.7,'#9a9664','#5f6346',.55)
}
function relief(g,id,time,frame){
  switch(id){
    case 0:
      glassBlocks(g)
      break
    case 1:
      lamp(g,-112,-157,11,'attic');break
    case 2:
      lamp(g,-63,-182,17,'deco')
      break
    case 3:
      tideWindow(g)
      g.save();g.translate(-7,-10)
      circle(g,-105,-122,2.4,'#c1a784','#836d52',.9)
      oval(g,-105,-114,7,8,null,'#937957',1.6)
      path(g,['M',-110,-114,'L',-100,-114,'L',-96,-90,'Q',-101,-87,-113,-89,'Z'],'#f3e1b9','#a79575',.75)
      line(g,[-112,-93,-107,-92,-97,-93],'#85b5a0',1.2)
      g.restore()
      break
    case 4:{
      // The folded support stays flush against the rear wall on the transfer side.
      const x=51
      face(g,x-7,-98,15,24,2,'#db791e','#78482a',1.5)
      for(const sx of [-1,1])circle(g,x+sx*4.6,-78,1.3,'#805031',null)
      path(g,['M',x,-85,'L',x,-160,'Q',x,-172,x+5,-172,'Q',x+11,-172,x+11,-161,'L',x+11,-92],null,'rgba(115,75,38,.19)',6.2)
      path(g,['M',x-3,-88,'L',x-3,-161,'Q',x-3,-173,x+3,-173,'Q',x+9,-173,x+9,-161,'L',x+9,-95],null,'#804729',5.6)
      path(g,['M',x-3,-88,'L',x-3,-161,'Q',x-3,-173,x+3,-173,'Q',x+9,-173,x+9,-161,'L',x+9,-95],null,'#fa8c20',3.7)
      path(g,['M',x-3.55,-98,'L',x-3.55,-159,'Q',x-3.6,-167,x,-170],null,'#ffb853',.79)
      const rail=['M',-137,-87,'L',-91,-87,'Q',-84,-87,-84,-94,'L',-84,-141]
      for(const [x0,y0] of [[-84,-141],[-121,-87]]){
        circle(g,x0+1,y0+2,4.7,'#cc9a53',null)
        circle(g,x0,y0,4.7,'#f09431','#825430',1.1)
        circle(g,x0+2,y0-1.8,.65,'#935d34',null)
      }
      g.save();g.translate(1.8,2.2);path(g,rail,null,'rgba(117,81,38,.21)',5.7);g.restore()
      path(g,rail,null,'#87512c',5.3);path(g,rail,null,'#ff932c',3.8)
      path(g,['M',-135,-87.85,'L',-92,-87.85,'Q',-87,-88,-86,-92],null,'#ffc263',.8)
      break
    }
    case 6:
      niche(g,-123,-187,34,47,true)
      face(g,-117,-157,9,13,2,'#7a7770','#3d4750',.7)
      for(const dx of [-4,0,4])line(g,[-113,-158,-113+dx,-170+(dx%3)],'#928474',.7)
      break
    case 7:courtyard(g);break
    case 9:
      windowFrame(g,39,-224,77,51,'#c2925d','#85694f','#dfd79e')
      rect(g,77,-220,2.8,44,'#ac8e60')
      for(let i=0;i<6;i++)oval(g,47+(i*17)%61,-213-(i*7)%7,5,2.5,'#b8c17d',null)
      break
  }
}
function rear(c,cam,id,time,frame) {
  if(id===8){
    // The camera can look past one diagonal's exterior edge for the last
    // three degrees of the orbit. Continue the masonry behind the corner.
    innerFace(c,cam,[0,0,-145],[1,0,0],-350,350,g=>{
      rect(g,-351,-520,702,521,finishes[id][0])
    },520,finishes[id][0])
    const slope=1/Math.sqrt(2)
    for(const side of [-1,1]){
      const start=side<0 ? [-137,0,-6] : [0,0,-143]
      innerFace(c,cam,start,[slope,0,side*slope],0,W/slope,g=>{
        wallFinish(g,id,-.3,W/slope+.3,HEIGHT)
        if(side<0){
          rect(g,0,-HEIGHT,W/slope,HEIGHT,'rgba(118,87,65,.075)')
        }
      },HEIGHT,finishes[id][0])
    }
    return
  }
  innerFace(c,cam,[0,0,BACK],[1,0,0],-W,W,(g,window)=>{
    wallFinish(g,id,-W-.4,W+.4,HEIGHT,window)
    if(id===0){
      poly(g,[[-114,-166],[42,-166],[47,-159],[-111,-159]],'rgba(121,84,57,.17)',null)
      poly(g,[[-133,-158],[-93,-158],[-86,-148],[-126,-148]],'rgba(121,84,57,.2)',null)
      poly(g,[[-109,-166],[-82,-166],[-137,-86],[-137,-125]],'rgba(255,245,188,.36)',null)
    }
    if(id===5)arch(g)
    if(id===7){
      poly(g,[[-82,-155],[-62,-155],[-131,-58],[-137,-64]],'#c8c875',null)
      for(let i=0;i<9;i++){
        const x=-130+(i*19)%57,y=-55-(i*29)%90
        path(g,['M',x,y,'Q',x+1,y-6,x+9,y-8,'Q',x+9,y-2,x,y,'Z'],'#909b4e',null)
      }
    }
  },HEIGHT,finishes[id][0],id===0 || id===2 || id===3 || id===5 || id===6)
}
function paper(g,x,y) {
  face(g,x+2,y+2,21,20,2,'rgba(66,68,58,.22)',null)
  face(g,x,y,20,15.5,2,'#ded7bd','#6c7162',1.05)
  face(g,x+2,y+4,18,12,4.4,'#f8ebcf','#8b8473',.85)
  oval(g,x+18.1,y+9.9,2.4,5.6,'#e2d3b1','#867f6d',.75)
  oval(g,x+18.1,y+10,1.1,2.3,'#a19579',null)
  path(g,['M',x+2,y+9,'Q',x+6,y+11,x+16,y+9,'L',x+16,y+21,'L',x+10,y+22,'L',x+2,y+21,'Z'],'#f7ead0','#b7a98e',.54)
  path(g,['M',x,y+3,'Q',x+2,y-4,x+15,y-2,'Q',x+19,y-1,x+20,y+4,'L',x+3,y+6,'Z'],'#e5dfc9','#777966',.95)
  line(g,[x+3,y+.8,x+8,y-.4,x+14,y-.25],'#fff2d2',.85)
}
function fittings(c,cam,id,time,frame) {
  if(id===0)apartmentDetails(c,cam)
  if(id===8){
    const s=Math.SQRT1_2
    innerFace(c,cam,[-137,0,-6],[s,0,-s],0,137/s,g=>{
      niche(g,119,-234,32,33)
      plant(g,135,-205,.73)
    },HEIGHT)
  }else if(id===5){
    // The light bolts to the room-facing brick arch, proud of the tile wall.
    innerFace(c,cam,[0,0,-120.5],[1,0,0],-108,-74,g=>lamp(g,-91,-196,9.5,'cage'),218)
  }else{
    innerFace(c,cam,[0,0,BACK],[1,0,0],-W,W,g=>relief(g,id,time,frame),HEIGHT)
  }
  // Detail is cut to the interior face of the wall; it cannot flip round
  // the lens during the exit or be seen from outside the suite.
  if(id===1 || id===2 || id===6 || id===8 || id===9)return
  innerFace(c,cam,[-W+.8,0,0],[0,0,-1],-62,134,g=>{
    switch(id){
      case 0:case 3:case 5:paper(g,-50,-85);break
      case 4:
        for(const [x,y] of [[116,-87],[44,-87]]){
          circle(g,x,y,4.7,'#e98525','#95552e',1.05)
          circle(g,x,y,1,'#77492b',null)
        }
        line(g,[42,-87,134,-87],'#8d512d',5.5)
        line(g,[42,-87,134,-87],'#ff9125',3.9)
        break
      case 7:
        niche(g,-52,-91,30,21)
        face(g,-46,-84,18,12,3,'#f7e9bf','#95885f',.8)
        rect(g,-45,-75,12,6,'#e8dbb0')
        break
    }
  },170)
}
const roofX=-.10,roofZ=1.18
const eave=[0,169,BACK], opening=[-64,36,13,68], roofRun=412
function roofPoint(x,d,depth=0){return [x,eave[1]+roofX*x+roofZ*d+depth,BACK+d]}
const roofExtent=[roofPoint(-W,0),roofPoint(W,0),roofPoint(W,roofRun),roofPoint(-W,roofRun)]
function face3(c,cam,quad,fill,edge){
  const pts=clipNear(cam,quad)
  if(pts.length>2)poly(c,pts.map(v=>cam.p(...v)),fill,edge,.70*cam.k)
}
function roof(c,cam,time) {
  // The underside rises toward the middle of the room. Four continuous
  // timber fields meet the two side walls and leave an actual window opening.
  // Its glass is set into the outside face, beyond the four reveal jambs.
  if(cam.facing(...roofPoint(0,46),roofX,-1,roofZ)<=0)return
  const [left,right,low,high]=opening
  const run=roofRun,visibleEdge=clipNear(cam,roofExtent).map(p=>cam.p(...p))
  if(visibleEdge.length<3 || visibleEdge.every(p=>p[0]<-2) || visibleEdge.every(p=>p[0]>cam.w+2) ||
      visibleEdge.every(p=>p[1]<-2) || visibleEdge.every(p=>p[1]>cam.h+2))return
  const fields=[[-W,W,-.1,low],[-W,left,low,high],[right,W,low,high],[-W,W,high,run]]
  const draw=(lift,fn)=>plane(c,cam,roofPoint(0,0,lift),[1,roofX,0],[0,roofZ,1],fn)
  draw(0,g=>{
    for(const [a,b,z0,z1] of fields){
      rect(g,a,z0,b-a,z1-z0+.08,'#9b6e48')
      const first=Math.floor(a/18)*18
      for(let x=first;x<b;x+=18){
        if(x<a)continue
        rect(g,x,z0,1.2,z1-z0,'#74513e')
        rect(g,x+1.5,z0,.7,z1-z0,'#bb8b5c')
      }
    }
  })
  const hole=[[left,low],[right,low],[right,high],[left,high]]
  const mouth=clipNear(cam,hole.map(([x,d])=>roofPoint(x,d)))
  if(mouth.length<3)return
  c.save();c.beginPath()
  for(let i=0;i<mouth.length;i++){
    const p=cam.p(...mouth[i])
    if(i===0)c.moveTo(...p);else c.lineTo(...p)
  }
  c.closePath();c.clip()
  draw(6,g=>{
    rect(g,left,low,right-left,high-low,'#93aeb1')
    poly(g,[[left+2,low+1],[left+31,low+1],[right-7,high-1],[right-34,high-1]],'#acbfbb',null)
    for(let i=0;i<16;i++){
      const x=left+4+(i*17)%91,y=low+4+(i*23)%43,q=Math.sin(time*.7+i)*1.6
      line(g,[x,y+q,x+.9,y+q+3.7],'#d2d9cd',.85)
    }
    rect(g,(left+right)/2-1.5,low,3,high-low,'#745943')
  })
  for(let i=0;i<4;i++){
    const a=hole[i],b=hole[(i+1)%4]
    face3(c,cam,[roofPoint(...a),roofPoint(...b),roofPoint(...b,6),roofPoint(...a,6)],
      ['#d2a173','#a47755','#695142','#b38b67'][i],null)
  }
  c.restore()
  draw(-.08,g=>{
    const timber='#77533f',lit='#c49266'
    for(const x of [left-6,right]){rect(g,x,0,6,run,timber);rect(g,x+.8,0,1.25,run,lit)}
    for(const d of [low-4,high]){rect(g,left-6,d,right-left+12,4,timber);rect(g,left-6,d+.45,right-left+12,.85,lit)}
    rect(g,-W,0,2*W,4.5,'#81593f')
    rect(g,-W,1.1,2*W,.95,lit)
  })
}
function atticRafters(c,cam){
  // The skylight well, rear plate and raking side plates meet at the same
  // three-dimensional eave. A camera looking along the pitch still sees
  // where it bears on the gable rather than an isolated diagonal rectangle.
  const rail='#7d563f',edge='#644934',lit='#bc9166'
  const left=roofPoint(-W,0)[1],right=roofPoint(W,0)[1]
  innerFace(c,cam,[0,0,BACK+.6],[1,0,0],-W,W,g=>{
    poly(g,[[-W,-left],[W,-right],[W,-right+5.7],[-W,-left+5.7]],rail,edge,.75)
    line(g,[-W,-left+1.2,W,-right+1.2],lit,.92)
  },250)
  for(const sign of [-1,1]){
    const x=sign*(W-.6),start=sign<0?-210:BACK,end=sign<0?-BACK:210
    innerFace(c,cam,[x,0,0],[0,0,sign],start,end,g=>{
      const eaveY=roofPoint(x,0)[1],far=210-BACK
      const z0=sign*BACK,z1=sign*210,y1=-(eaveY+roofZ*far)
      poly(g,[[z0,-eaveY],[z1,y1],[z1,y1+6.4],[z0,-eaveY+6.4]],rail,edge,.75)
      line(g,[z0,-eaveY+1.5,z1,y1+1.5],lit,.83)
      for(const d of [17,78]){
        const a=sign*(BACK+d),b=sign*(BACK+d+15),y=-(eaveY+roofZ*d)
        poly(g,[[a,y+4],[a+sign*4,y+2],[a+sign*4,y+30],[a,y+32]],'#9c704e',edge,.68)
        poly(g,[[a,y+23],[b,y-roofZ*15+6],[b+sign*4,y-roofZ*15+4],[a+sign*3,y+29]],'#ac8057',edge,.62)
      }
    },568)
  }
}
function apartmentShelf(c,cam){
  cuboid(c,cam,-133,-94,158,161,-133,-119,['#c49d74','#a48262','#e2bc88'],.65)
  cuboid(c,cam,-129,-127,152,159,-132,-122,['#99a08a','#73816c','#bdc2a8'],.49)
  plane(c,cam,[-115,161,-123],[1,0,0],[0,0,1],g=>oval(g,1,-1,7,3.6,'#93674b',null))
  plane(c,cam,[-115,161,-123],[1,0,0],[0,-1,0],g=>{g.scale(.76,.76);pothos(g,0,0)})
}
function archDepth(c,cam){
  const front=-122,cy=106,r=112
  function at(a,z){return [r*Math.cos(a),cy-r*Math.sin(a),z]}
  const facets=[]
  for(let i=0;i<15;i++){
    const a=Math.PI+i*Math.PI/15,b=a+Math.PI/15,m=(a+b)*.5,p=at(m,front)
    if(cam.facing(...p,-Math.cos(m),Math.sin(m),0)>0){
      const vertices=clipNear(cam,[at(a,BACK),at(b,BACK),at(b,front),at(a,front)])
      if(vertices.length>2)facets.push([cam.depth(...p),vertices,Math.floor(i/4)%2?'#92553e':'#9b5d45'])
    }
  }
  facets.sort((a,b)=>a[0]-b[0])
  for(const [,vertices,color] of facets)poly(c,vertices.map(p=>cam.p(...p)),color,'#8d5944',.6*cam.k)
  cuboid(c,cam,-137,-112,0,106,BACK,front,['#a76145','#92543f','#ce8865'],.65)
  cuboid(c,cam,112,137,0,106,BACK,front,['#a76145','#92543f','#ce8865'],.65)
  innerFace(c,cam,[0,0,front],[1,0,0],-137,137,g=>arch(g),255)
}
function laundryCabinet(c,cam,frame) {
  // Compact front-loader in a reinforced wall recess. Only the door rim
  // and timber casing project into the room; the side aisle stays clear.
  const x0=-87,x1=-23,base=155,h=225,z=-130
  innerFace(c,cam,[0,0,BACK+.15],[1,0,0],x0-33,x1+5,g=>{
    face(g,x0-30,-h-2,x1-x0+34,h-base+8,2,'#b99fae','#a48d9e',.8)
    rect(g,x0-29,-h-1,x1-x0+31,h-base+4,'#6d6276')
    face(g,x0-26,-h+2,23,h-base-2,.75,'#b39aba','#786a84',.85)
    face(g,x0-24,-h+5,19,h-base-8,.85,null,'#d6bcd2',.8)
    face(g,x0-9,-190,2.3,10,.95,'#d7ccba','#746877',.6)
    line(g,[x0-28,-base+3,x1+2,-base+3],'#e7d2de',1.55)
  },h+8)
  cuboid(c,cam,x0-2,x1+2,base,h,-132,z,['#c4b6c4','#948598','#e3d6db'],.75)
  innerFace(c,cam,[0,0,z+.1],[1,0,0],x0-2,x1+2,g=>{
    const cx=(x0+x1)/2,cy=-185
    face(g,x0,-h+2,x1-x0,h-base-4,2.6,'#d9cbd4','#786c7b',1.08)
    rect(g,x0+1,-h+4,x1-x0-2,11,'#c6b7ca')
    face(g,x0+5,-h+5.4,18,4.4,1,'#ad9eb4','#8f8298',.65)
    circle(g,x1-7,-h+9,2.8,'#8c8190','#665c6a',.75)
    circle(g,cx,cy,22.4,'#a99eab','#675f6c',1.4)
    circle(g,cx,cy,18.9,'#5d6570','#e8dce0',1.15)
    circle(g,cx,cy,15,'#424b57','#75808c',.85)
    for(const [x,y] of [[-9,-3],[-4,8],[3,10],[9,5],[6,-8]])
      oval(g,cx+x,cy+y,1,.7,'#76808c',null)
    g.save();g.translate(cx,cy)
    const closing=frame && frame.phase==='summary' ? ease(0,.78,frame.progress||0) : 0
    g.rotate(.23+closing*Math.PI)
    path(g,['M',-1,-9,'L',6,-8,'L',4,0,'Q',4,3,0,4,'L',-4,8,'Q',-7,10,-10,7,
      'Q',-12,4,-7,2,'L',-4,-1,'Z'],'#f6c849','#aa7c3e',.8)
    line(g,[0,-6.9,4.9,-6],'#ffe59a',1)
    g.restore()
    path(g,['M',cx-13,cy+4,'Q',cx-18,cy-8,cx-7,cy-13],null,'#a7b2ba',1.45)
    path(g,['M',cx+18,cy-4,'Q',cx+21,cy-2,cx+19,cy+5],null,'#d8cdd3',1.5)
    rect(g,x0+2,-base-3,x1-x0-4,.85,'#efe4e2')
  },h+1)
}
function theatreCabinet(c,cam) {
  const x0=62,x1=119,h=225,base=166,z=-120
  cuboid(c,cam,x0,x1,base,h,-133,z,['#75463e','#5b3734','#ab7e5e'],.9)
  innerFace(c,cam,[0,0,z+.1],[1,0,0],x0,x1,g=>{
    for(let i=0;i<2;i++){
      const x=x0+2+i*27
      face(g,x,-h+2.5,25,h-base-5,1.4,'#76463d','#4b3334',.85)
      face(g,x+2.5,-h+6,20,h-base-12,1.2,null,'#a67758',.91)
      rect(g,x+(i===0?17:5),-184,1.9,5.5,'#d9b779')
    }
  },h+1)
  cuboid(c,cam,x0-1,x1+1,base-2.3,base,-133,z+.75,['#765a4a','#514039','#ae8b63'],.65)
}
const archBounds=corners([-138,138],[0,253],[-135,-120])
const fittedBounds={
  0:corners([-141,-84],[129,197],[-134,-116]),
  2:corners([60,121],[163,226],[-134,-118]),
  9:corners([-120,-16],[149,229],[-134,-125])
}
function structure(c,cam,id,time) {
  if(id===1){atticRafters(c,cam);roof(c,cam,time)}
  if(id===5 && visible(cam,archBounds))archDepth(c,cam)
}
function furniture(c,cam,id,time,frame) {
  if(!fittedBounds[id] || !visible(cam,fittedBounds[id]))return
  if(id===0)apartmentShelf(c,cam)
  if(id===2)theatreCabinet(c,cam)
  if(id===9)laundryCabinet(c,cam,frame)
}
module.exports={rear,fittings,structure,furniture,fittedBounds,roofPoint,roofRun}
