const {path,poly,line,rounded,oval,TAU}=require('./ink')

// These marks live in the XZ floor plane, including the shadows. Long
// contours have filled edges so the turning eye never magnifies a stroke
// from one end of a paving joint or a sleigh runner to the other.
function candy(g,x,z,a,s){
  g.save();g.translate(x,z);g.rotate(a);g.scale(s,s)
  const hook=['M',-7,10,'L',-7,-13,'C',-7,-24,8,-24,8,-13]
  g.save();g.translate(2,-3)
  path(g,hook,null,'#a2c7ee',9)
  oval(g,-7,0,13,5,'#a2c7ee',null)
  g.restore()
  for(const [width,tone] of [[7.5,'#6a5574'],[5.8,'#fff9dc']])path(g,hook,null,tone,width)
  for(const y of [9,1,-7,-15])line(g,[-9.1,y,-5.1,y-3],'#e53e53',2.8)
  line(g,[-.5,-22,1,-18],'#e53e53',2.8)
  line(g,[5.6,-13.9,9.6,-15.3],'#e53e53',2.8)
  for(const d of [-1,1]){
    g.save();g.translate(-7,0);g.scale(d,1)
    path(g,['M',0,0,'Q',6,-9,11,-7,'Q',14,-4,12,2,'Q',9,5,0,0],'#249c84','#325b63',.85)
    path(g,['M',2,0,'Q',7,-2,9,-1],null,'#65d399',1.5)
    g.restore()
  }
  oval(g,-7,.2,3.7,3.7,'#ffb146','#9a5054',.8)
  oval(g,-8,1.2,1.35,1.25,'#fff6b2',null)
  g.restore()
}

function snowTrail(g){
  // Layered drifts and a pair of tracks sweeping towards the fir trees.
  for(let i=0;i<10;i++){
    g.save();g.translate(Math.sin(i*11)*125,49*i-45);g.scale(i%2?1:-1,1)
    path(g,['M',-137,8,'C',-101,-5,-46,2,-1,-10,'Q',37,-19,92,-4,
      'Q',44,-8,22,3,'Q',-48,11,-137,8],'#b8d6f6',null)
    path(g,['M',-56,4,'C',-5,-19,44,-21,92,-4,'Q',50,-13,13,1,
      'Q',-24,8,-56,4],'#f7ffff',null)
    g.restore()
  }
  for(const side of [-1,1])for(const [w,tint] of [[6,'#f6ffff'],[3.4,'#9abde6']]){
    const z=81-side*21,x=154+side*36,far=-133+side*24
    path(g,['M',-295,z,'C',-25,z+8,x,241,far,512,
      'L',far+w,512,'C',x+w,241,-25,z+8-w,-295,z-w,'Z'],tint,null)
  }
  // Reindeer leave a split, heart-like hoof print in the snow.
  for(let i=0;i<11;i++){
    const x=43+Math.sin(i*.73)*19-i*10+(i%2)*13,z=168+i*24
    g.save();g.translate(x,z);g.rotate(-.57+.49*Math.cos(i*.77))
    for(const dy of [1.6,0]){
      const tone=dy?'#ffffff':'#7fa6d7'
      g.save();g.translate(0,dy)
      for(const d of [-1,1])
        path(g,['M',d,-5,'Q',9*d,0,3*d,6,'Q',0,4,d,-5],tone,null)
      g.restore()
    }
    g.restore()
  }
  for(const [x,z,a] of [[-82,42,.2],[87,84,2.3],[-43,233,-.75],[65,319,2.1],[-121,283,1.35]]){
    candy(g,x,z,a,.92)
  }
  for(const [x,z] of [[-79,157],[93,184],[8,362]]){
    g.save();g.translate(x,z)
    for(let i=-1;i<=1;i++){
      g.save();g.rotate(i*1.3)
      path(g,['M',0,1,'Q',-1,6,-7,7,'Q',-3,11,-8,14,'Q',-3,14,0,21,
        'Q',2,16,8,16,'Q',4,11,7,9,'Q',3,6,0,1],'#398572','#346069',.85)
      line(g,[0,4,-1,16],'#85c68a',1.3)
      g.restore()
    }
    for(const [u,v] of [[-3,1],[3,2],[0,-4]])oval(g,u,v,4,4,'#f4524a','#954056',.9)
    g.restore()
  }
  for(let i=0;i<18;i++){
    const x=(i*97)%263-127,z=(i*79)%355
    oval(g,x,z,2.1,1.8,'#fff',null)
  }
}

function medallion(g,x,z,size){
  g.save();g.translate(x,z);g.scale(size,size)
  oval(g,0,0,30,30,'#983c39',null)
  oval(g,0,0,27.5,27.5,'#eeb261',null)
  oval(g,0,0,25.8,25.8,'#ba4a36',null)
  // Lacquered openwork knot around a square-holed brass coin.
  for(let i=0;i<4;i++){
    g.rotate(TAU/4)
    path(g,['M',-7,5,'L',-7,15,'Q',0,28,7,15,'L',7,5],null,'#ffd880',2.5)
    path(g,['M',-5,11,'L',-12,18,'L',-18,12,'L',-11,5],null,'#e59651',2)
    poly(g,[[0,10],[2.8,13.5],[0,17],[-2.8,13.5]],'#fbd075',null)
  }
  oval(g,0,0,9.5,9.5,'#f7b44a','#8d3f36',1)
  oval(g,0,0,7.5,7.5,null,'#fff09c',1)
  poly(g,[[-3,-3],[3,-3],[3,3],[-3,3]],'#953532',null)
  g.restore()
}

function packet(g,x,z,a){
  g.save();g.translate(x,z);g.rotate(a)
  rounded(g,-8,-15,21,34,2,'#934238',null)
  rounded(g,-10,-17,21,34,2,'#f23227','#842b2a',1.2)
  path(g,['M',-9,16,'L',-9,10,'Q',0,0,10,10,'L',10,16],'#ff6750','#c12521',.72)
  oval(g,0,7,4.3,4.3,'#ffc456','#ae4121',.82)
  line(g,[-6,-11,7,-11],'#ffb345',1.34)
  poly(g,[[-5,-5],[0,-10],[5,-5],[0,0]],'#ffcf65',null)
  g.restore()
}

function courtyard(g){
  for(let j=-3;j<9;j++){
    const z=j*58-5
    for(const [edge,hue] of [[2,'#914036'],[.85,'#ed8861']])
      poly(g,[[-340,z-edge],[340,z-edge],[340,z+edge],[-340,z+edge]],hue,null)
    for(let i=-3;i<3;i++){
      const x=i*113+(j%2)*54
      poly(g,[[x-1,z+1],[x+.7,z+1],[x+.7,z+57],[x-1,z+57]],'#994134',null)
    }
  }
  for(const sign of [-1,1]){
    const x=sign*111
    for(const [w,tone] of [[7,'#913634'],[4,'#eba354'],[2.3,'#ab472d']])
      poly(g,[[x-w,-154],[x+w,-154],[x+w,513],[x-w,513]],tone,null)
  }
  medallion(g,0,258,1.26)
  medallion(g,-82,83,.72)
  medallion(g,72,136,.64)
  for(const [x,z,a] of [[-57,222,-.4],[58,303,.59],[93,48,.26],[-66,153,.45]])packet(g,x,z,a)
  // Leftover paper from the string of firecrackers, with foil lining.
  for(let i=0;i<39;i++){
    const x=(i*139)%315-157,z=(i*71)%382+15
    if(x*x+(z-258)**2<1600)continue
    const a=3.6*Math.sin(i*7.7),b=3.6*Math.cos(i*7.7)
    poly(g,[[x+a,z+b],[x-b*.6,z+a*.6],[x-a,z-b],[x+b*.5,z-a*.5]],i%3?'#ef3526':'#ffcf72',null)
  }
}

const heart=['M',0,-9,'C',-4,-4,-11,0,-9,6,'Q',-6,12,0,6,'Q',6,12,9,6,'C',11,0,4,-4,0,-9]
function rose(g,x,z,s){
  g.save();g.translate(x,z);g.scale(s,s)
  for(const d of [-1,1]){
    g.save();g.scale(d,d)
    path(g,['M',2,1,'Q',20,-10,23,10,'Q',11,14,2,1],'#5ea99b','#607b7d',1)
    line(g,[7,2,20,8],'#b6dda1',1.4)
    g.restore()
  }
  path(g,['M',-13,3,'Q',-17,-8,-7,-10,'Q',-2,-15,5,-12,'Q',15,-11,14,-1,
    'Q',15,8,6,10,'Q',-2,15,-8,10,'Q',-15,10,-13,3],'#cc405f','#a34663',1)
  path(g,['M',-11,-5,'Q',-8,-11,-1,-8,'Q',10,-13,12,-5,'Q',5,-7,4,-2,
    'Q',-4,-7,-11,-5],'#ff9a9f',null)
  path(g,['M',8,7,'Q',4,13,-6,9,'Q',-14,7,-12,-2,'Q',-8,2,-4,2,
    'Q',-2,7,8,7],'#fa738e',null)
  path(g,['M',-4,-2,'Q',1,-3,5,0,'Q',4,4,-1,3,'Q',-5,2,-4,-2],'#ffb5b3',null)
  path(g,['M',2,5,'Q',6,5,7,1,'Q',8,-3,11,-3,'Q',12,5,2,5],'#ff829d',null)
  g.restore()
}
function petal(g,x,z,a,r,color){
  g.save();g.translate(x,z);g.rotate(a);g.scale(r,r)
  path(g,['M',-5,4,'Q',-4,-7,5,-4,'Q',6,-2,4,-1,'Q',7,4,-5,4],color,null)
  path(g,['M',-4,3,'Q',1,3,4,0,'Q',5,4,-4,3],'#c85974',null)
  g.restore()
}
function roseWalk(g){
  for(let i=0;i<5;i++){
    const z=i*119-62
    path(g,['M',-285,z,'C',-188,z-57,-110,z+21,0,z+5,
      'C',124,z-18,170,z-45,279,z,'Q',179,z-21,30,z+23,
      'C',-107,z+53,-198,z-35,-285,z],'#ffebdf',null)
  }
  for(const d of [-1,1]){
    g.save();g.scale(d,1)
    for(const [x,hue] of [[0,'#e18c96'],[3,'#fff4e1'],[10,'#c1768b'],[14,'#8fc5b1']])
      path(g,['M',132+x,-165,'C',26+x,40,167+x,221,85+x,527,
        'L',350,527,'L',350,-165,'Z'],hue,null)
    for(let i=0;i<7;i++){
      const z=i*73-39
      const x=163+7*Math.cos(i*9)
      oval(g,x,z,36,38,'#76b6a3',null)
      path(g,['M',x-15,z,'Q',x+7,z-19,x+35,z-15,'Q',x+12,z+13,x-15,z],'#9ed2a9',null)
      if(i%2)rose(g,x-10,z,.96)
    }
    g.restore()
  }
  g.save();g.translate(0,255)
  for(const [r,tone] of [[53,'#c8788e'],[51,'#fff6da'],[46,'#e58590'],[44,'#fff1e2']])
    oval(g,0,0,r,r,tone,null)
  for(let i=0;i<8;i++){
    g.rotate(TAU/8)
    g.save();g.translate(0,33)
    path(g,heart,i%2?'#ffb5b2':'#fa7c91','#cb7082',.95)
    g.restore()
  }
  rose(g,0,0,1.06)
  g.restore()
  for(const [x,z] of [[-86,101],[82,58],[62,168],[83,273],[-69,317],[4,416]])rose(g,x,z,.8)
  for(let i=0;i<27;i++){
    const x=(i*67)%218-110,z=(i*125)%356+16
    if(x*x+(z-255)**2>56**2)petal(g,x,z,i*1.3,.58+.16*(i%3),i%2?'#ef6288':'#ff99a3')
  }
}

function holidayMotion(g,id,t){
  if(id===13){
    for(let i=0;i<3;i++){
      const a=t*.89+i*2.1,x=44*(i-1)+Math.cos(a)*10,z=231+31*i+Math.sin(a)*9
      petal(g,x,z,a,.86+.18*Math.sin(a*2),'#fb7281')
    }
    return
  }
  if(id===12){
    for(let i=0;i<4;i++){
      const a=t*1.3+i*2.9,x=32*i-48+7*Math.sin(a),z=237+i*19+10*Math.cos(a*.7)
      const w=3.7*Math.sin(a*2)
      poly(g,[[x-w,z+2],[x+w,z-5],[x+w+2,z-2],[x-w+2,z+5]],w>0?'#ffe395':'#f24126',null)
    }
    return
  }
  for(let i=0;i<5;i++){
    const size=Math.max(0,Math.sin(t*2.4+i*2.7))
    if(size<.04)continue
    const x=26*i-52,z=225+((59*i)%75)
    const r=5*size
    poly(g,[[x,z-r*1.54],[x+r*.2,z-r*.22],[x+r,z],[x+r*.2,z+r*.22],
      [x,z+r*1.54],[x-r*.2,z+r*.22],[x-r,z],[x-r*.2,z-r*.22]],'#fff',null)
  }
}
module.exports={snowTrail,courtyard,roseWalk,holidayMotion}
