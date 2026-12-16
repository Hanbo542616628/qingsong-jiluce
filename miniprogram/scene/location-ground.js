const {ground,plane,line,poly,oval,rounded,path,TAU}=require('./ink')
const {paintFloor}=require('./ground-paths')
const {snowTrail,courtyard,roseWalk,holidayMotion}=require('./holiday-ground')

const floorTone=[null,'#f8d595','#f6b76c','#764538','#99b54d','#98c5aa',
  '#dcf1ff','#8b89a3','#67cbbc','#b6bf61','#463749','#d6ecff','#bc6352','#ffd4d2']
const motionBounds={
  1:[-61,62,234,308],4:[-45,47,204,262],5:[-64,65,222,331],
  8:[-51,52,212,300],10:[-78,62,235,306],
  11:[-69,67,213,328],12:[-64,64,215,312],13:[-69,69,208,319]
}

function leaf(g,x,z,angle,size,skin,vein){
  g.save();g.translate(x,z);g.rotate(angle);g.scale(size,size)
  path(g,['M',0,0,'Q',-12,-11,-3,-28,'Q',13,-16,0,0],skin,vein,.8)
  if(vein)path(g,['M',0,4,'Q',2,-11,-3,-25],null,vein,.82)
  g.restore()
}
const stones={
  1:[[-151,345,1.38],[-129,342,.74],[76,360,1.08],[84,358,.71]],
  2:[[119,87,2.1],[140,106,.88],[-94,169,1.62],[-121,158,.7],[46,235,1.1],[-47,292,2.2],[-176,257,1.3],[-196,248,.85]],
  5:[[-84,250,3.1],[-53,263,1.1],[-24,238,.95],[9,250,.63],[46,243,1.52],[68,234,2.8],
    [107,86,2.15],[145,125,1.16],[-114,127,1.62],[-102,154,.67],[-25,380,2.25],[69,352,1.8],
    [-98,357,1.25],[-172,334,2.1],[-150,342,.82],[98,338,1.06]],
  6:[[104,107,3.4],[-84,187,2.4],[69,278,2],[-38,337,1.45],[-204,178,2.35],[-217,159,1.25]],
  10:[[-108,93,1.6],[110,143,1.14],[71,223,.88],[2,330,1.92],[-68,237,1.22],[-201,147,1.57]]
}
const stoneColor={
  1:['#b58667','#ffdfa0','#996848'],
  2:['#b6673d','#ffdf8e','#955236'],
  5:['#6c9490','#c3d7b1','#396069'],
  6:['#89acd0','#ffffff','#6381a6'],
  10:['#352839','#715263','#2c2030']
}
function pebbleBed(g,id){
  for(const [x,z,r] of stones[id]){
    if(id===5 && z>=235)oval(g,x,z,r*11,r*10.5,null,'#c6f7da',1.4)
    oval(g,x+.7*r,z+.5*r,r*9.7,r*9.2,id===6?'#bbdaf1':'rgba(39,30,40,.2)',null)
  }
}
function outcrops(c,cam,id){
  const [base,light,edge]=stoneColor[id]
  for(const [x,z,r] of stones[id]){
    const y=r*2.4
    if(!cam.inFront(x,y,z))continue
    const pos=cam.p(x,y,z),pad=cam.scaleAt(x,y,z)*r*(id===2 ? 24 : 14)
    if(pos[0]<-pad || pos[0]>cam.w+pad || pos[1]<-pad || pos[1]>cam.h+pad)continue
    const vx=cam.facing(x,0,z,1,0,0),vz=cam.facing(x,0,z,0,0,1)
    const vy=cam.facing(x,0,z,0,1,0),horizontal=Math.hypot(vx,vz)
    const length=Math.hypot(horizontal,vy)
    const ca=horizontal>1e-6 ? vz/horizontal : cam.ca,sa=horizontal>1e-6 ? vx/horizontal : cam.sa
    const right=[ca*r,0,-sa*r]
    if(id===2 && r>1){
      plane(c,cam,[x+4,0,z],right,[0,-r,0],g=>{
        for(let i=-2;i<=2;i++){
          const h=18-Math.abs(i)*4
          path(g,['M',0,0,'Q',i,-10,i*5,-h,'Q',1+i*2,-8,2,-1],i%2?'#9b5d34':'#b88331','#935328',.6)
        }
      })
    }
    // A half dome: trace the lower arc on the actual floor, then tip its
    // crown toward the eye. A side turn can never flip the top under it.
    const at=(u,v,h)=>cam.p(x+r*(u*ca+v*sa),h*r,z+r*(v*ca-u*sa))
    const crown=(u,v)=>at(u,-v*vy/length,v*horizontal/length)
    const l=at(-9,0,0),b=at(9,0,0)
    path(c,['M',...l,'C',...crown(-8,8),...crown(7,12),...b,
      'C',...at(10,10,0),...at(-10,10,0),...l,'Z'],base,edge,.68*r*cam.scaleAt(x,0,z))
    if(id===6)path(c,['M',...crown(-8,1),'C',...crown(-7.5,9),...crown(6,10),...crown(8,1),
      'Q',...at(8,4,1),...at(4,2,1),'Q',...crown(0,3),...at(-3,2,1),'Q',...at(-8,5,1),...crown(-8,1)],light,null)
    else path(c,['M',...crown(-7,1),'Q',...crown(-4,10),...crown(5,5),
      'Q',...crown(2,1),...crown(-7,1)],light,null)
  }
}
function star(g,x,z,r,skin){
  const tips=[]
  for(let i=0;i<10;i++){
    const t=i*TAU/10+.2+x*.027,k=i%2?.43:1+.08*Math.sin(i*17+x)
    tips.push([x+Math.cos(t)*k*r,z+Math.sin(t)*k*r])
  }
  g.save();g.translate(1.3,2.8);poly(g,tips,'rgba(85,66,53,.27)',null);g.restore()
  poly(g,tips,skin,'#9e573e',1.3)
  for(let i=0;i<10;i+=2){
    const tip=tips[i],next=tips[i+1]
    poly(g,[[x,z],tip,next],'rgba(156,52,42,.28)',null)
    line(g,[x,z,x*.44+tip[0]*.56,z*.44+tip[1]*.56],'#ffd495',r*.085)
  }
  oval(g,x,z,r*.14,r*.14,'#fff1b5',null)
}
function shell(g,x,z,angle,r){
  g.save();g.translate(x,z);g.scale(r,r);g.rotate(angle)
  oval(g,2,3,13,10,'rgba(91,69,62,.24)',null)
  path(g,['M',-4,9,'Q',-21,-3,-9,-8,'Q',-2,-16,4,-10,
    'Q',14,-11,13,-2,'Q',12,5,4,9,'Z'],'#ffe6b3','#a66953',1.1)
  for(let i=-2;i<=2;i++)line(g,[i*1.5,7,i*5,-8+i*i*1.1],'#db9667',1.25)
  g.restore()
}
function fjord(g,blue,foam,rim,deep){
  // Keep the entire tide pool on the projected ground. The far bank must
  // curve back towards the viewer before reaching the panorama at any yaw.
  const shore=['M',-202,297,'Q',-185,249,-134,257,
    'C',-54,232,9,274,66,250,'C',104,228,187,229,194,280]
  const bank=['C',202,324,137,314,109,346,'C',75,386,29,359,-13,375,
    'C',-87,404,-98,339,-143,343,'Q',-212,352,-202,297,'Z']
  // Paint the foam as a world-space lip. A screen-space stroke would
  // inherit the scale of the last point, even behind the turning eye.
  g.save();g.translate(0,4)
  path(g,[...shore,...bank],'rgba(87,85,47,.22)',null)
  g.translate(0,-15)
  path(g,[...shore,...bank],'rgba(88,89,58,.16)',null)
  g.translate(0,6)
  path(g,[...shore,...bank],foam,null)
  g.restore()
  path(g,[...shore,...bank],blue,null)
  path(g,['M',-177,307,'C',-156,262,-106,284,-38,299,'C',64,324,78,247,147,268,
    'Q',195,292,117,313,'C',69,365,25,336,-23,355,'C',-83,377,-81,312,-145,324,
    'Q',-189,329,-177,307],deep,null)
  path(g,['M',-191,295,'Q',-176,261,-131,271,'C',-54,246,9,288,66,264,
    'Q',138,221,185,277,'Q',134,230,66,268,'C',9,294,-54,251,-131,275,
    'Q',-176,265,-191,295],rim,null)
  path(g,['M',-124,335,'C',-84,333,-83,393,-13,366,'C',39,346,69,379,110,332,
    'C',66,377,42,339,-14,362,'C',-83,389,-83,329,-124,335],foam,null)
  for(const [x,z] of [[-85,255],[-78,257],[17,263],[30,262],[79,251],[84,249],[101,246]]){
    oval(g,x,z,2.8,1.6,foam,null)
  }
  for(let i=0;i<17;i++){
    const x=(i*83)%294-147,z=281+((i*37)%43)
    path(g,['M',x,z,'Q',x+9,z-3,x+20+i%11,z+1],null,i%3?rim:foam,i%2?1:1.7)
  }
}
function beach(g){
  fjord(g,'#57cdbf','#fffeec','#9bf3d8','#35b5be')
  pebbleBed(g,1)
  shell(g,-59,395,-.6,.79)
  for(const [x,z,r] of [[-145,90,21],[85,152,17],[-44,211,14],[162,204,26]])star(g,x,z,r,'#ff8052')
  for(const [x,z,a,r] of [[118,-23,.31,1.1],[-95,137,-.52,1.06],[23,233,.51,.94],[48,218,-.8,.48],[-157,202,1.14,.67]])shell(g,x,z,a,r)
  for(let i=0;i<12;i++){
    const x=(i*134)%351-161,z=(i*65)%218
    path(g,['M',x-13,z,'Q',x-5,z+3,x+9,z-1],null,'#e3b774',1.1)
    oval(g,x-6,z+4,1.55,1.1,'#daab66',null)
    oval(g,x-1,z+6,1.6,1.15,'#fff3c8',null)
  }
}
function sand(g){
  for(let i=-3;i<12;i++){
    const z=i*39+6*Math.sin(i*4.1),x=32*Math.cos(i*1.7)
    // Leave breaks between wind ridges. A full row of identical, unbroken
    // lines reads like a flexing grid as the view sweeps across the sand.
    g.save();g.translate(x,z);g.scale(.82+.16*Math.sin(i*8),1)
    path(g,['M',-255,35,'C',-163,57,-92,-22,12,0,'Q',121,49,308,-25,
      'Q',153,48,8,9,'C',-81,-14,-144,64,-255,35], i%3?'#eda961':'#ffcc81',null)
    g.restore()
  }
  for(let i=0;i<18;i++){
    const z=105+i*19,x=Math.sin(i*.34)*31+77-i*7
    for(const sign of [-1,1]){
      const u=x+sign*4,v=z+sign*3
      oval(g,u,v,2,3.4,'#ffe09a',null);oval(g,u,v-1,2,3,'#b9713e',null)
    }
  }
  pebbleBed(g,2)
}
function boards(g,bamboo){
  const pitch=bamboo?19:40,side=bamboo?223:457,rows=bamboo?18:13
  if(bamboo){
    const far=pitch*rows
    for(const [pad,paint] of [[19,'#8e9e45'],[2,'#d5b372']]){
      const w=side+pad
      poly(g,[[-w,-171],[w,-171],[w,far+pad],[-w,far+pad]],paint,null)
    }
  }
  for(let i=-9;i<rows;i++){
    const z=i*pitch,join=((i+33)*137)%225-116
    const edge=bamboo?'#aa7c46':'#442432',glint=bamboo?'#f2d390':'#ba6f43'
    // Both ends of a long seam rarely have the same depth in the turn.
    // Carry its physical width through projection instead of applying the
    // magnification of the near end to the entire floor.
    const r=bamboo?.6:.95
    // A single closed path avoids hairlines between adjacent planks. Keep
    // intermediate vertices so clipping a diagonal row at a moving viewport
    // leaves the antialiasing on the rest of the row stable.
    const strip=(top,bottom,paint)=>poly(g,[[-side,top],[-144,top],[0,top],[144,top],[side,top],
      [side,bottom],[144,bottom],[0,bottom],[-144,bottom],[-side,bottom]],paint,null)
    strip(z-r,z+r,edge)
    strip(z+1.5,z+2.5,glint)
    line(g,[join,z+2,join,z+pitch],edge,1.22)
    if(bamboo){
      line(g,[join+2,z+3,join+2,z+pitch-1],glint,2)
      const l=Math.max(-side,join-110),r=Math.min(side,join+150)
      poly(g,[[l,z+15],[r,z+13.5],[r,z+14.5],[l,z+16.5]],'#c2995a',null)
    }else{
      path(g,['M',-210,z+16,'C',-55,z+18,join-15,z+5,join,z+12,
        'Q',join+72,z+26,267,z+20,'Q',join+72,z+28,join,z+14,
        'C',join-15,z+7,-55,z+20,-210,z+16],'#915036',null)
      oval(g,join+10,z+12,4,1.5,edge,null)
    }
  }
  if(!bamboo)return
  // Terminate the raised viewing deck before the foot of the tea hills.
  const far=pitch*rows
  for(const s of [-1,1]){
    g.save();g.scale(s,1)
    for(const [a,b,col] of [[-3,13,'#a17a47'],[-1,10,'#be9354'],[0,2,'#f2cd7c']]){
      poly(g,[[side+a,-171],[side+b,-171],[side+b,far+13],[side+a,far+13]],col,null)
      poly(g,[[0,far+a],[side+a,far+a],[side+b,far+b],[0,far+b]],col,null)
    }
    for(const z of [35,140,245,336]){
      oval(g,side+6,z,1.9,1.9,'#80593c',null)
      oval(g,side+6,z+.6,1,1,'#f2cd7c',null)
    }
    for(const [x,z] of [[247,186],[263,203],[251,315],[153,374]]){
      oval(g,x,z,20,9,'#97a443',null)
      for(let i=-1;i<=1;i++)leaf(g,x,z+2,i*1.24+x,.7+i*.09,i?'#8caa43':'#637f37','#607031')
    }
    g.restore()
  }
}
function bar(g){
  boards(g,false)
  rounded(g,-125,-172,255,419,36,'rgba(45,12,25,.4)',null)
  for(const [w,d,base] of [[126,209,'#492430'],[123,206,'#dc9950'],[120,203,'#742138'],[114,197,'#d3934c'],[112,195,'#822943']]){
    rounded(g,-w,34-d,2*w,2*d,36,base,null)
  }
  for(let i=-5;i<=5;i++){
    const x=i*18
    poly(g,[[x,193],[x+7,205],[x,217],[x-7,205]],i%2?'#e4a14a':'#b35947',null)
    oval(g,x,205,2.6,3.6,'#782a3c',null)
  }
  for(let j=-2;j<=3;j++)for(let side of [-1,1]){
    const x=side*96,z=j*39+20
    path(g,['M',x,z-17,'Q',x+17,z-4,x,z+17,'Q',x-17,z-4,x,z-17],null,'#b9604b',1.45)
  }
  oval(g,0,29,80,128,null,'#b05441',2.4)
  oval(g,0,29,75,122,null,'#b05441',1.1)
  // A woven fan repeats the brass sunburst on the cistern.
  for(let sign of [-1,1]){
    const x=sign*74
    for(let i=0;i<3;i++){
      const d=sign*(10+i*8)
      path(g,['M',x,176,'Q',x-d*.32,159,x+d,150-i*7,
        'Q',x+d,160,x,176],i===1?'#d2924a':'#b95846',null)
    }
    path(g,['M',x,176,'Q',x-sign*15,186,0,175],null,'#d28249',1.6)
  }
  poly(g,[[-11,175],[0,167],[11,175],[0,183]],'#de9148',null)
  poly(g,[[-5,175],[0,171],[5,175],[0,179]],'#802641',null)
}
function woodland(g){
  for(let i=0;i<19;i++){
    const x=(i*131)%426-209,z=(i*87)%466-82
    oval(g,x,z,24+i%3*17,18+i%7*5,i%4?'#84a345':'#bbc95b',null)
    oval(g,x+32,z+19,22,14,i%4?'#84a345':'#bbc95b',null)
  }
  // Small, closed leaf clusters stay attached to the moss. The previous
  // long open crescent looked like a torn cutout in the side-on view.
  for(const [x,z] of [[-178,221],[142,235]]){
    oval(g,x,z,24,14,'#78933b',null)
    for(let j=-2;j<=2;j++)leaf(g,x,z+4,j*.61,.92-.14*Math.abs(j),
      j%2?'#5e903d':'#8fba45','#517735')
  }
  for(const [x,z,r] of [[-108,89,23],[133,163,24],[-47,263,30],[71,303,43],[-23,390,50]]){
    oval(g,x+3,z+5,r+5,r*.79,'#74873a',null)
    oval(g,x+1,z+4,r+1,r*.74,'#74472b','#513b2a',1.2)
    oval(g,x,z,r,r*.72,'#ae6d34','#634926',1.55)
    oval(g,x,z,r*.9,r*.63,'#ffd37f','#754325',1)
    oval(g,x-3,z+1,r*.71,r*.5,'#e5a556',null)
    for(let i=1;i<=3;i++)oval(g,x-4,z+1,r*.2*i,r*.147*i,null,'#ad6432',1.2)
    poly(g,[[x+r*.27,z+3],[x+r*.86,z+r*.32],[x+r*.78,z+r*.42]],'#8e502d',null)
    for(const i of [-1,1])leaf(g,x-r*.78,z+r*.4,i*.84,.47,'#7da137','#47602c')
  }
  for(let i=0;i<16;i++){
    const x=(i*89)%319-154,z=(i*41)%341+35
    leaf(g,x,z,i*5.14,.45+.13*(i%5),i%3?'#618c38':'#ea9f34','#466632')
  }
  for(const [x,z] of [[-95,191],[99,112],[42,245],[-152,67]]) {
    oval(g,x+2,z+5,13,9,'#5e7638',null)
    oval(g,x,z+1,10,9,'#b63c23','#71392d',1.25)
    oval(g,x-1,z-1,9,7.5,'#f56635',null)
    for(const [u,v] of [[-5,-2],[4,2],[1,-5]])oval(g,x+u,z+v,1.8,1.65,'#fff3c0',null)
  }
}
function brook(g){
  fjord(g,'#3ba3a4','#c6f7da','#72daca','#2f8d93')
  pebbleBed(g,5)
  for(const [x,z,r] of [[-11,310,.85],[35,335,.59]]){
    g.save();g.translate(x,z);g.rotate(.38);g.scale(r,r)
    oval(g,2,5,18,5,'rgba(24,81,87,.37)',null)
    path(g,['M',-22,0,'Q',-15,-12,12,-1,'L',24,-8,'L',22,8,'L',12,2,'Q',-14,12,-22,0],'#ffeab4','#935333',1)
    path(g,['M',-12,-5,'Q',-9,-1,-11,5,'L',-2,4,'Q',-6,1,-3,-5,'Z'],'#ff792c',null)
    poly(g,[[12,0],[22,-6],[21,6]],'#ff9140',null)
    oval(g,-15,-1,1.5,1.5,'#373941',null);g.restore()
  }
  for(let i=0;i<22;i++) {
    const x=(137*i)%336-175,z=(i*81)%274-20
    oval(g,x,z,7+i%4,3+i%3,i%3?'#80b6a3':'#bbd8bc',null)
  }
}
function snow(g){
  for(let i=0;i<12;i++){
    const x=91*Math.sin(i*1.51),z=i*51-115
    g.save();g.translate(x,z);g.scale(.74+.15*Math.cos(i*4),.74)
    path(g,['M',-224,7,'Q',-61,37,18,-7,'Q',135,-48,261,-21,
      'Q',146,-40,5,9,'Q',-86,40,-224,7], i%2?'#bedff7':'#fbffff',null)
    g.restore()
  }
  for(let i=0;i<14;i++){
    const x=-124+i*12+Math.sin(i*.7)*13+(i%2)*9,z=124+20*i
    g.save();g.translate(x,z);g.rotate(-.51+(i%2)*.23)
    for(const [u,v,w,d] of [[0,-2,4.4,3.5],[-4.5,3.8,1.75,2.65],[0,5.4,1.95,2.9],[4.5,3.8,1.75,2.65]]){
      oval(g,u,v+1.35,w+.3,d,'#fff',null)
      oval(g,u,v,w,d,'#88b8da',null)
    }
    g.restore()
  }
  pebbleBed(g,6)
}
function moon(g){
  for(let i=0;i<23;i++){
    const z=i*13+158
    for(const side of [-1,1]){
      const x=133-i*10+side*18
      line(g,[x-6,z-2,x,z+4,x+6,z-2],'#b1aabb',3.5)
      line(g,[x-6,z-4,x,z+2,x+6,z-4],'#625d7d',2.5)
    }
  }
  for(const [x,z,r] of [[-107,114,24],[187,170,25],[9,244,13],[-69,315,39],[-9,283,4],[71,405,60],
    [139,213,7],[136,34,18],[-138,225,14],[-60,192,6],[-174,315,32],[150,-56,21]]){
    oval(g,x+1,z+2,r*1.11,r*.91,'#797490',null)
    oval(g,x,z,r,r*.8,'#cdc7ca','#696182',1)
    oval(g,x-1,z+1,r*.88,r*.69,'#534e70',null)
    oval(g,x-r*.17,z-r*.1,r*.71,r*.56,'#7b7797',null)
    if(r>16)oval(g,x-r*.34,z+r*.07,r*.24,r*.14,'#8986a1',null)
  }
  // Inset every edge, including the near lip. Keeping the same z for all
  // three passes left no rim on the side facing the seated viewer.
  for(const [w,tone] of [[108,'#45455d'],[105,'#d4d3d7'],[101,'#9395a7'],[96,'#4d536d'],[94,'#6c7188']]){
    const depth=w-106
    poly(g,[[-w,-81],[-w*.62,-144-depth],[w*.62,-144-depth],[w,-81],[w,50],[w*.68,106+depth],[-w*.68,106+depth],[-w,50]],tone,null)
  }
  for(const side of [-1,1]){
    for(let i=-1;i<=2;i++){
      const z=32*i-26,x=side*100
      rounded(g,x-3.1,z,6.2,18,2,'#333752',null)
      rounded(g,x-1.6,z+2,3.2,14,1.6,'#84fff1',null)
    }
    for(const x of [16,49])oval(g,x*side,100,2,2,'#404761',null)
  }
  for(let i=-4;i<=4;i++){
    const x=i*14-6
    poly(g,[[x,80],[x+8,80],[x+12,91],[x+4,91]],'#f6ab46',null)
  }
}
function reef(g){
  for(let i=0;i<13;i++){
    const x=(i*71)%342-165,z=i*39-76
    path(g,['M',x-87,z,'Q',x-40,z+26,x+3,z,'Q',x+58,z-22,x+99,z-5,
      'Q',x+41,z-13,x+7,z+6,'Q',x-44,z+33,x-87,z],'#9adfc6',null)
  }
  for(const [x,z,s] of [[100,146,1],[-70,253,.73],[79,309,1.21],[-124,71,1.14]]){
    oval(g,x,z+8,27*s,21*s,'#459f99',null)
    for(const [i,j,r] of [[-11,-8,8],[4,-11,11],[15,1,8],[-15,7,8],[0,10,9]]){
      const u=x+i*s,v=z+j*s,t=s*r
      oval(g,u,v+t*.75,t,t*1.21,'#a8507c','#713964',.82)
      oval(g,u,v,t,t*.81,'#ff9f9a','#a44469',.81)
      oval(g,u,v,t*.68,t*.53,'#8c3b79',null)
      oval(g,u-t*.18,v-t*.07,t*.43,t*.34,'#602b64',null)
      line(g,[u-t*.44,v+t*.52,u-t*.1,v+t*.64],'#ffe1ba',1.3)
    }
  }
  shell(g,35,329,-.5,.9);shell(g,-90,173,-1.1,.7)
  star(g,4,257,20,'#f78259');star(g,156,62,15,'#e6738b')
}
function terrace(g){
  boards(g,true)
  for(let i=0;i<10;i++){
    const x=-138+i*28,z=102+(i*73)%228
    leaf(g,x,z,i*1.66,.74+i%2*.31,'#7d9e39','#455f34')
  }
  for(const [x,z] of [[122,140],[-47,207],[49,306],[-99,99]]){
    oval(g,x+1,z+3,13,9,'rgba(86,64,39,.21)',null)
    leaf(g,x,z,1.1,.89,'#648536','#3e5624')
    leaf(g,x,z,-.65,.73,'#849733','#435c2e')
    for(let i=0;i<5;i++){
      const a=i*TAU/5
      oval(g,x+6*Math.cos(a),z+6*Math.sin(a),5,5,'#fff8e3','#dfbd70',.81)
    }
    oval(g,x,z,4,4,'#e9a132',null)
  }
}
// Offset the centreline on both sides before projection so a nearby end
// cannot inflate a distant part of the same fissure into a glowing blob.
function fissure(g,points,width,color){
  const left=[],right=[]
  let nx,nz
  for(let i=0;i<points.length;i+=2){
    const x=points[i],z=points[i+1],dx=points[i+2]-x,dz=points[i+3]-z
    const length=Math.hypot(dx,dz)
    const a=i+2<points.length ? -dz/length : nx,b=i+2<points.length ? dx/length : nz
    if(!i){nx=a;nz=b}
    const scale=width*.5/Math.max(.5,1+nx*a+nz*b)
    const u=(nx+a)*scale,v=(nz+b)*scale
    left.push([x+u,z+v]);right.push([x-u,z-v])
    nx=a;nz=b
  }
  poly(g,left.concat(right.reverse()),color,null)
}
function lava(g){
  for(const [x,z,s] of [[-204,22,1],[217,94,-1],[-206,182,1],[17,290,1],[101,412,-1]]){
    g.save();g.translate(x,z);g.scale(s,1)
    const crack=[-104,-62,-48,-33,-38,-8,3,0,46,-29,102,-20,128,-42]
    for(const [w,col] of [[24,'#563646'],[14,'#793539'],[8,'#b93729'],[4,'#f66b23'],[1.4,'#ffda52']])fissure(g,crack,w,col)
    line(g,[3,0,15,42,51,55],'#e45729',2.5)
    poly(g,[[-36,2],[-6,8],[4,49],[-64,20]],'#5a4755',null)
    line(g,[-38,2,-6,8,4,49],'#9d4c39',2)
    g.restore()
  }
  pebbleBed(g,10)
}

const materials=[null,beach,sand,bar,woodland,brook,snow,moon,reef,terrace,lava,snowTrail,courtyard,roseWalk]
function move(g,id,t){
  if(id>=11)return holidayMotion(g,id,t)
  if(id===4){
    const shift=2*Math.sin(t*1.1)
    for(let i=0;i<3;i++)leaf(g,-29+i*27,229+shift+i*7,.51+shift*.03,.72,'rgba(47,87,43,.22)',null)
  }else if(id===8){
    for(let i=0;i<3;i++){
      const x=-41+i*30,z=231+17*i+4*Math.sin(t+i)
      path(g,['M',x,z,'Q',x+10,z+13,x+30,z-2],null,'#bcf6db',2.4)
    }
  }else if(id===10){
    const x=17+7*Math.sin(t*1.71),z=288-4*Math.sin(t*1.71)
    oval(g,x,z,3+Math.sin(t*3),1.8,'#fff5a7',null)
  }else{
    for(let i=0;i<4;i++){
      const x=-51+24*i+4*Math.sin(t+i),z=277+7*i+4*Math.sin(t*1.6+i)
      path(g,['M',x,z,'Q',x+9,z+4,x+22,z-1],null,'#e1fff0',1.78)
    }
  }
}
function locationGround(c,cam,id,t,back,moving){
  if(back){
    c.fillStyle=floorTone[id]
    c.fillRect(-2,-1,cam.w+4,cam.h+2)
    // Record the festive inlays once while the camera is still outside,
    // before any transition. The same crop-aware contours serve both views.
    if((id>=11 || cam.lens>.00001) && cam.projectWithScale)paintFloor(c,cam,materials[id])
    else ground(c,cam,0,materials[id])
    if(stones[id])outcrops(c,cam,id)
  }
  if(moving && motionBounds[id])ground(c,cam,0,g=>move(g,id,t))
}
module.exports={locationGround,motionBounds,floorTone}
