const {ground,oval,line,path,poly,rounded,TAU} = require('./ink')
const {innerFace} = require('./privacy-stall')
const {visible,corners} = require('./fixtures')

const gold='#f4c675', red='#b53633', dark='#493443', pine='#27564c'
const colors={
  spring:['#ad3532','#e4ad62','#f2cea0'],lantern:['#234e65','#edba75','#92ccc6'],
  dragon:['#87a880','#385e51','#e4d19a'],moon:['#364c70','#eaca88','#9db6c8'],
  valentine:['#ac355a','#ffa886','#fff4df'],
  christmas:['#29574f','#bf5449','#e3cea3'],newyear:['#243d54','#c9a267','#f5e0ad']
}
const floorBounds=corners([-43,43],[0,1],[192,246])
const wallBounds=corners([-137,137],[120,278],[-144,4])
// Each hook occupies a free patch of plaster beside the permanent window,
// eaves, wall cabinet or lamp. The tall cistern has its own higher mounting.
const hooks=[[74,187],[69,202],[2,198],[52,192],[5,196],[-46,148],[27,186],[85,196],[64,243],[12,190]]

function star(g,x,y,r,color) {
  poly(g,Array.from({length:8},(_,i)=>{
    const a=i*Math.PI/4,s=i%2?r*.29:r
    return [x+Math.cos(a)*s,y+Math.sin(a)*s]
  }),color,null)
}
function flower(g,x,y,r,color,heart) {
  for(let i=0;i<5;i++){
    const a=TAU*i/5-Math.PI/2
    oval(g,x+r*.55*Math.cos(a),y+r*.55*Math.sin(a),r*.45,r*.44,color,null)
  }
  oval(g,x,y,r*.22,r*.22,heart,null)
}
function leaf(g,x,y,w,h,tilt,color,vein) {
  g.save();g.translate(x,y);g.rotate(tilt)
  path(g,['M',0,0,'Q',-w,-h*.36,0,-h,'Q',w,-h*.4,0,0,'Z'],color,null)
  if(vein)line(g,[0,-1,0,-h*.82],vein,.65)
  g.restore()
}
function snow(g,x,y,r,color) {
  g.save();g.translate(x,y)
  for(let i=0;i<6;i++){
    line(g,[0,0,0,-r],color,1.2)
    line(g,[-r*.25,-r*.60,0,-r*.44,r*.25,-r*.60],color,1)
    g.rotate(Math.PI/3)
  }
  g.restore()
}
function tassel(g,x,y,len,color) {
  oval(g,x,y,1.55,1.6,gold,null)
  for(let k=-1;k<=1;k++)line(g,[x+k*.55,y+1,x+k*1.35,y+len-Math.abs(k)],color,.98)
}
function lantern(g) {
  path(g,['M',-6,-16,'Q',0,-29,6,-16],null,'#79563a',1)
  oval(g,0,0,18,15,'#d74437','#702f32',1.3)
  oval(g,-1,0,11.5,14.5,'#f26543','#b83c37',1)
  oval(g,-1,0,4,14.5,'#ff8653','#ca483c',.7)
  for(const y of [-15,13])rounded(g,-7,y,14,3.1,1,gold,'#99593b',.8)
  tassel(g,0,17,12,red)
}
function fishLight(g) {
  path(g,['M',-14,0,'Q',-24,-12,-28,-9,'Q',-24,1,-28,10,'Q',-19,8,-14,3,'Z'],'#e89253','#814342',1.1)
  path(g,['M',-16,0,'Q',-7,-16,11,-10,'Q',18,-7,20,0,'Q',15,12,2,12,'Q',-10,11,-16,0,'Z'],'#f2a35b','#954b3d',1.2)
  path(g,['M',-7,-9,'Q',-3,-18,4,-15,'L',8,-11,'Z'],'#d96246',null)
  for(const x of [-8,-2,4])path(g,['M',x,-7.5,'Q',x+4,0,x,8],null,'#ffd991',1.5)
  oval(g,12,-2.5,3.2,3.2,'#fff1b5',null);oval(g,13,-2.7,1.5,1.7,dark,null)
  tassel(g,1,12,10,'#df8959')
}
function herbPouch(g) {
  for(let i=-2;i<=2;i++)leaf(g,i,-1,3,27-Math.abs(i)*2,i*.37,i%2?'#5f8b54':'#355f48','#a9b873')
  path(g,['M',-1,-9,'Q',-18,1,-17,12,'Q',-8,21,10,17,'Q',18,15,14,7,'L',4,-8,'Z'],'#75a875','#375e46',1.4)
  path(g,['M',-14,12,'Q',-1,6,5,-4,'M',-13,15,'Q',0,10,13,7],null,'#e9d59c',1.6)
  line(g,[-3,-6,0,-9,4,-6],'#c45d48',2)
  tassel(g,0,18,9,'#aa5042')
}
function rabbit(g,x,y,k,col) {
  g.save();g.translate(x,y);g.scale(k,k)
  oval(g,0,2,6,4.5,col,null);oval(g,4,-1.5,3.3,3.1,col,null)
  g.save();g.translate(3.4,-4);g.rotate(-.24)
  oval(g,0,-2.1,.95,3.55,col,null);oval(g,2.2,-1.6,.9,2.9,col,null);g.restore()
  oval(g,-5.7,1.6,1.7,1.7,col,null);g.restore()
}
function moonLamp(g) {
  oval(g,0,0,18.5,18.5,'#e9bd76','#69516a',1.15)
  oval(g,-.8,-.7,16.4,16.4,'#ffe4a0','#f9d690',.7)
  rabbit(g,-1,4,1.3,'#a97665')
  flower(g,8,-7,2.7,'#daa058','#77574f')
  flower(g,11,-3,2,'#daa058','#77574f')
  tassel(g,0,19,10,'#ab796e')
}
function wreath(g) {
  oval(g,0,0,16,16,null,'#2e4b40',7.2)
  for(let i=0;i<18;i++){
    const a=TAU*i/18,x=Math.sin(a)*16,y=-Math.cos(a)*16
    leaf(g,x,y,3,8,a+.74,i%2?'#48795a':'#5a8e66',null)
    if(i%4===0){oval(g,x,y,2.2,2.2,'#b9413b','#763f37',.55);oval(g,x+2.4,y+1,1.75,1.75,'#cf5547',null)}
  }
  path(g,['M',0,13,'Q',-13,3,-11,15,'Q',-7,20,0,15,'Q',8,21,12,14,'Q',14,5,0,13,'Z'],'#bc4440','#713a38',1)
  poly(g,[[-2,15],[-7,26],[-2,22],[0,24],[2,15]],'#b83f39',null)
  oval(g,1,14,2.3,2.2,'#e28158',null)
}
function midnight(g) {
  oval(g,0,0,18.5,18.5,'#c79d58','#665144',1.2)
  oval(g,0,-.5,15.9,15.9,'#2d4357','#f2d497',1)
  for(let i=0;i<12;i++){
    const a=TAU*i/12-Math.PI/2, r=i%3?12.7:11.5
    line(g,[r*Math.cos(a),r*Math.sin(a),14.3*Math.cos(a),14.3*Math.sin(a)],gold,i%3?.7:1.35)
  }
  line(g,[-.23,-7.6,0,0,-1.28,-12.2],'#fff0b2',1.8)
  oval(g,0,0,1.7,1.7,'#ecc37a',null)
  star(g,-16,13,4.3,'#f8dd9a')
}
function heart(g,x,y,r,fill,edge){
  path(g,['M',x,y+r,'C',x-2*r,y-.28*r,x-.65*r,y-1.58*r,x,y-.65*r,
    'C',x+.65*r,y-1.58*r,x+2*r,y-.28*r,x,y+r,'Z'],fill,edge,1.25)
}
function heartLocket(g){
  oval(g,0,-16,4,5,null,gold,2)
  heart(g,0,0,17,'#b42856',dark)
  heart(g,0,-1,14,'#ec5377',gold)
  heart(g,0,-2,8,'#ffe6ce',red)
  oval(g,-8,-10,2.6,1.4,'#fff4e3',null)
  tassel(g,0,17,10,gold)
}
const hanging={valentine:heartLocket,spring:lantern,lantern:fishLight,dragon:herbPouch,moon:moonLamp,christmas:wreath,newyear:midnight}

function hangingAccent(c,cam,festival,time,top,turnOffset=0) {
  const paint=hanging[festival]
  if(!paint)return
  const size=Math.min(cam.w/390,cam.h/740)
  const y=top+142*size
  if(y < -35*size || y>cam.h+40*size)return
  c.save()
  c.translate(cam.w-(44-12*cam.sa)*size+turnOffset,y)
  c.scale(size,size)
  line(c,[0,-Math.max(40,y/size+3),0,-13],'#98693d',1.75)
  c.rotate(.06*Math.sin(1.7*time))
  paint(c)
  c.restore()
}

function wallAccent(c,cam,festival,time=0,roomId) {
  const paint=hanging[festival]
  const corner=roomId===8
  if(!paint || !visible(cam,wallBounds))return
  const [x,y]=hooks[roomId]||hooks[0],dx=corner?Math.SQRT1_2:1
  // In the attic the hook screws into the underside of the rafter. The
  // rear eave is lower, so a hook on that wall would lie outside the room.
  const z=roomId===1?-77:corner?-141:-131.7
  // With a high cistern in the brick arch, the right return wall is the
  // clear interior mounting surface. Its paper and brass fittings are on the left.
  const origin=roomId===5?[136.3,0,0]:[0,0,z]
  const axis=roomId===5?[0,0,1]:[dx,0,corner?Math.SQRT1_2:0]
  innerFace(c,cam,origin,axis,x/dx-26,x/dx+26,g=>{
      const size=roomId===9?.65:.72
      g.save();g.translate(x/dx,-y);g.scale(size,size)
      line(g,[0,-36,0,-15],'#866c4a',.86)
      oval(g,0,-36,1.8,1.8,'#ccb789','#746052',.6)
      g.translate(0,-33);g.rotate(.019*Math.sin(time*1.5+x*.01));g.translate(0,33)
      paint(g)
      g.restore()
  },278)
}

function floorAccent(c,cam,festival) {
  const palette=colors[festival]
  if(!palette || !visible(cam,floorBounds))return
  const [base,edge,light]=palette
  ground(c,cam,.16,g=>{
    g.translate(0,219);g.scale(.88,.88)
    rounded(g,-46,-28,92,56,5,base,'#534e42',.85)
    rounded(g,-43,-25,86,50,4,null,edge,1)
    if(festival==='valentine') {
      heart(g,-7,0,14,edge,light);heart(g,7,0,14,light,edge)
      for(const s of [-1,1])flower(g,s*32,0,4,light,base)
    } else if(festival==='christmas') {
      for(const x of [-33,-28,28,33])line(g,[x,-24,x,24],edge,2.2)
      for(const y of [-15,15])line(g,[-42,y,42,y],edge,1.4)
      snow(g,0,0,12,light)
    } else if(festival==='spring') {
      poly(g,[[0,-18],[19,0],[0,18],[-19,0]],null,edge,1.4)
      flower(g,0,0,8.6,light,base)
      for(const side of [-1,1])flower(g,side*32,0,4,edge,light)
    } else if(festival==='lantern') {
      for(const s of [-1,1]){
        g.save();g.translate(18*s,0);g.scale(s*.65,.65);fishLight(g);g.restore()
      }
    } else if(festival==='dragon') {
      for(const x of [-34,-29,29,34])line(g,[x,-24,x,24],edge,1.2)
      for(const side of [-1,1])leaf(g,0,8,5,22,side*.8,edge,light)
    } else if(festival==='moon') {
      oval(g,-1,-4,13,13,light,null);rabbit(g,-2,-.8,.95,base)
      for(const x of [-29,29])flower(g,x,2,4.8,edge,base)
    } else {
      for(let i=0;i<12;i++){
        const a=TAU*i/12,x=Math.cos(a),y=Math.sin(a)
        line(g,[x*9,y*9,x*17,y*17],edge,i%3?.7:1.5)
      }
      star(g,0,0,7,light);star(g,-31,0,3.5,edge);star(g,31,0,3.5,edge)
    }
  })
}
module.exports={wallAccent,floorAccent,hangingAccent}
