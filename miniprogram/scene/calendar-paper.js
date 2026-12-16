const {ease,mix,path}=require('./ink')
const {paperBeats:b}=require('../calendar-paper-clock')

const paperW=384,paperH=720
// The sheet passes between the back of the index and the front of the thumb.
const grip={width:212,height:540,pad:127,cornerX:51,cornerY:91}
const thumb={x:16,y:45,width:55,height:100}
const ink='#573f3b'
// Long bows in the free edges tighten into short creases where the old folds
// reach the sides. Leave the last few centimetres flat under the fingertips.
const edge=[
  'M',5,10,'Q',5,5,11,4,'C',32,1,53,9,78,6,
  'Q',98,3,117,6,'Q',128,8,135,6,'C',166,1,188,5,211,5,
  'Q',232,5,244,8,'Q',254,10,267,7,'C',305,1,327,7,347,5,
  'Q',356,4,362,5,'L',368,8,'Q',375,12,378,20,
  'C',382,41,373,63,377,88,'Q',382,121,379,147,
  'C',376,166,373,177,377,194,'Q',384,220,377,239,
  'L',374,245,'Q',381,250,381,261,'C',382,291,374,308,376,332,
  'Q',377,345,379,356,'C',384,377,374,399,376,422,
  'Q',381,445,380,461,'Q',379,475,375,483,
  'Q',382,489,381,501,'C',379,522,372,532,376,556,
  'Q',383,585,379,609,'C',376,631,382,641,381,662,
  'Q',380,681,382,707,'Q',383,715,376,715,
  'C',348,714,325,708,299,713,'Q',278,718,255,714,
  'Q',228,709,214,712,'C',188,719,166,709,139,713,
  'Q',113,717,87,712,'Q',74,709,60,712,'Q',33,717,9,715,
  'Q',2,715,2,708,'C',4,685,1,665,3,649,
  'Q',8,626,5,604,'C',1,581,9,558,6,534,
  'Q',1,502,4,492,'L',9,483,'Q',2,472,3,457,
  'C',5,428,12,424,6,397,'Q',1,377,4,352,
  'Q',10,319,6,298,'C',3,284,1,267,5,254,
  'L',10,245,'Q',4,238,3,227,'C',1,207,11,192,8,172,
  'Q',1,143,4,124,'Q',9,104,5,80,'C',1,51,9,39,5,10,'Z'
]

function edgeFolds(c) {
  // Light catches one side of a compressed ridge, with a tapered shadow on
  // its other side. Keep the area under the calendar numbers quiet.
  for(const [x,y,dx,dy,r] of [
    [4,10,36,18,5],[126,5,9,19,4],[251,8,-12,19,3.5],
    [7,173,20,15,4],[10,245,35,-3,6],[8,246,21,13,3],
    [4,356,13,-18,3],[8,483,32,5,6],[6,484,17,-9,3],
    [5,602,23,24,5],[1,663,20,-17,4],[63,714,14,-20,5],
    [380,149,-12,17,4],[374,245,-31,1,6],[377,244,-19,-12,4],
    [379,358,-17,22,4],[375,483,-34,-4,6],[379,485,-22,11,4],
    [379,608,-21,-19,4],[383,671,-23,-15,4],[298,715,-10,-21,4]
  ]){
    const length=Math.hypot(dx,dy)
    c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx))
    path(c,['M',-3,-r,'Q',length*.28,-r*.38,length,0,
      'Q',length*.36,-r*.06,-3,1,'Z'],'rgba(149,97,48,.16)',null)
    path(c,['M',-3,1,'Q',length*.38,-r*.06,length,0,
      'Q',length*.30,r*.26,-3,r,'Z'],'rgba(255,246,211,.55)',null)
    c.restore()
  }
  // A turnover at the top right follows the slightly crushed corner.
  path(c,['M',356,4,'Q',363,11,356,28,'Q',369,20,380,25,
    'L',382,11,'Z'],'rgba(147,96,52,.24)',null)
  path(c,['M',358,4,'Q',364,12,358,24,'Q',370,18,379,22,
    'Q',376,9,358,4,'Z'],'#f9e7bc','#bd9661',1.1)
}
function paintStock(c,grain=true) {
  c.save();c.translate(1.25,3)
  path(c,edge,'rgba(36,29,24,.24)',null);c.restore()
  c.save();c.lineJoin='round'
  path(c,edge,null,'#99754f',2.8);c.clip()
  const g=c.createLinearGradient(0,0,paperW,paperH)
  g.addColorStop(0,'#e9cb94');g.addColorStop(.24,'#f2dcb2');g.addColorStop(.61,'#efdab1');g.addColorStop(1,'#dfbd87')
  c.fillStyle=g;c.fillRect(0,0,paperW,paperH)
  let state=26719
  const random=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296}
  // Slubs, fibres and light flecks are baked with a fixed seed. They stay
  // registered to the sheet when its two leaves fold and unfold.
  for(let band=0;grain && band<6;band++) {
    c.beginPath()
    for(let j=0;j<700;j++) {
      const x=random()*paperW,y=random()*paperH
      const l=.30+random()*1.9
      c.moveTo(x,y);c.quadraticCurveTo(x+l*.4,y-.3,x+l,y+(random()-.5)*1.7)
    }
    c.lineWidth=.26+band%3*.16;c.strokeStyle=band<3?'rgba(104,74,45,.18)':'rgba(255,250,219,.53)';c.stroke()
  }
  for(const [x,y,r] of [[30,682,124],[370,85,96],[375,675,108]]) {
    const shade=c.createRadialGradient(x,y,0,x,y,r)
    shade.addColorStop(0,'rgba(161,109,54,.075)');shade.addColorStop(1,'rgba(161,109,54,0)')
    c.fillStyle=shade;c.fillRect(x-r,y-r,r*2,r*2)
  }
  path(c,edge,null,'rgba(255,241,202,.75)',4)
  // Fine impressions left by the two old folds in the unwound paper.
  for(const y of [245,483]) {
    const fold=c.createLinearGradient(0,y-4,0,y+5)
    fold.addColorStop(0,'rgba(201,155,92,0)');fold.addColorStop(.42,'rgba(168,121,67,.15)')
    fold.addColorStop(.54,'rgba(255,245,201,.64)');fold.addColorStop(1,'rgba(255,245,201,0)')
    c.fillStyle=fold;c.fillRect(0,y-4,paperW,9)
  }
  edgeFolds(c)
  c.restore()
}

// The back of the left hand is visible. Its extended index hooks right over
// the top of the upright thumb. The other fingertips tuck into the palm.
function rearGrip(c,extension=0,lean=0) {
  c.save();c.translate(0,30);c.lineCap=c.lineJoin='round'
  path(c,['M',7,115,'C',11,96,12,88,13,75,'C',11,70,10,65,11,61,
    'Q',9.7,56,12,50,'Q',11.4,46.5,15,41,
    'C',18,33,23,21,28,15,'Q',31,10,37,9,'C',45,8,49,9,56,10,
    'L',69,11.8,'Q',76,12.6,77,16.7,'Q',77.3,21.6,72,22,'L',59,21,
    'Q',52,18,44,19,'Q',40,21,38,28,'L',34,44,'Q',34,49,36,56,
    'Q',39,62,43,61,'L',53,51,'Q',58,45,59,36,'L',61,28,
    'Q',63,24,66,27,'Q',69,29,68,34,'L',65,44,'Q',70,42,72,46,
    'Q',74,50,68,54,'L',64,56,'Q',69,56,68,60,'Q',67,64,61,66,
    'C',60,78,56,92,49,100,'Q',43,106,39,119,'Z'],'#ffdcc3',ink,1.7)
  path(c,['M',14,72,'C',15,61,12,55,17,43,'Q',22,28,29,19,
    'Q',33,13,38,12,'Q',47,10,55,12,'L',68,14,'Q',73,15,75,17,
    'Q',64,16,58,16,'Q',49,14,43,15,'Q',36,16,32,23,'Q',23,40,22,49,
    'Q',18,63,20,75,'Q',17,80,15,88,'Z'],'#ffe8d4',null)
  path(c,['M',33,29,'Q',32,26,34,23,'Q',37,19,43,18,'Q',51,16,60,20,
    'L',69,21,'Q',62,23,56,21,'Q',47,19,44,21,'Q',40,24,39,31,
    'Q',35,45,37,53,'Q',34,50,33,46,'Q',31,40,33,29,'Z'],'#f1c7b0',null)
  path(c,['M',33,29,'Q',35,23,40,22,'M',48,16,'Q',49,14,52,14,
    'M',59,35,'Q',63,37,66,34,'M',58,48,'Q',63,49,67,46,'M',55,59,'Q',60,61,65,57],null,'#d9ac98',.86)
  path(c,['M',16,88,'Q',21,69,24,56,'M',22,91,'Q',28,77,31,67],null,'#edc5af',1)
  // Three quiet knuckle turns describe the curled fingers on the far side.
  // The top of the hooked index stays horizontal above the thumb pad.
  path(c,['M',13.8,48,'Q',15.8,45.3,18,45.4,'M',12.8,56,'Q',14,53.8,16.3,54,
    'M',13.1,63.5,'Q',14.2,62.3,16,62.6,'M',67.5,16.5,'Q',71,15.2,73.8,17.4],null,'#e2b6a0',.8)
  // Sleeve flares towards the offscreen elbow. Joint lengths and the contour
  // of the fingers stay fixed as both hands move to meet the sheet.
  path(c,['M',6,105,'Q',21,111,44,110,'Q',44,115,41,121,
    'C',41,130,40-lean*.33,135+extension*.4,41-lean,144+extension,
    'L',-3-lean-extension*.09,144+extension,'Q',4-lean*.35,126+extension*.4,6,105,'Z'],'#f6f0df',ink,1.65)
  path(c,['M',6,104,'Q',24,111,44,109,'L',43,116,'Q',23,117,5,111,'Z'],'#e7e5da',ink,1.35)
  path(c,['M',13,114,'Q',20,116,24,120,'M',38,117,'Q',37,122,38,126],null,'#c1c4bd',.9)
  c.restore()
}

function frontThumb(c) {
  c.save();c.translate(0,30);c.lineJoin=c.lineCap='round'
  // A small continuous thenar pad leads from the back of the wrist into
  // the thumb. The fingertip and nail turn upwards towards the index pad.
  path(c,['M',19,96,'C',24,87,29,79,34,72,'C',40,64,42,58,43,49,
    'L',47,32,'Q',49,24,52,21,'Q',56,17,60,20,'Q',64,22,64,28,
    'Q',63,36,61,43,'C',59,51,60,61,59,69,'C',59,78,56,87,51,95,
    'Q',46,103,40,109,'L',36,110,'Q',29,109,23,106,'Z'],'#ffdcc3',null)
  path(c,['M',34,72,'C',41,64,42,56,43,49,'L',47,32,'Q',49,24,52,21,
    'Q',56,17,60,20,'Q',64,22,64,28,'Q',63,36,61,43,'C',59,51,60,61,59,69,
    'Q',59,86,50,97,'Q',45,105,40,109],null,ink,1.6)
  path(c,['M',42,67,'Q',46,55,46,48,'L',50,33,'Q',50,25,54,22,
    'Q',57,20,59,22,'Q',54,27,54,33,'C',50,46,48,61,49,67,
    'Q',45,76,38,80,'Z'],'#ffe8d4',null)
  path(c,['M',56,24,'Q',58,20,61,23,'Q',64,26,62,31,'L',61,35,
    'Q',57,36,54,33,'Q',53,30,56,24,'Z'],'#ffe7d6','#debaa9',.78)
  path(c,['M',53,43,'Q',56,45,60,43,'M',52,46,'Q',55,47,57,46,
    'M',25,95,'Q',33,85,36,79],null,'#ddb69f',.84)
  c.restore()
}

// Draw a full sleeve exiting the view. The rear fingers are occluded by the
// paper edge, then the independent thumb rests on the front face.
function paintGrip(c) {
  c.save();c.translate(grip.pad,0)
  rearGrip(c,360,92)
  c.restore()
}
function paintThumb(c) {
  c.save();c.translate(-thumb.x,-thumb.y);frontContact(c);c.restore()
}
function frontContact(c) {
  c.save();c.beginPath();c.rect(grip.cornerX,0,32,grip.cornerY);c.clip()
  path(c,['M',61,50,'Q',68,50,67,64,'L',62,86,'Q',61,90,55,94,
    'L',48,92,'Z'],'rgba(128,85,58,.19)',null)
  c.restore()
  frontThumb(c)
}

const textures=new WeakMap()
function getTextures(c,makeCanvas) {
  if(!makeCanvas)return {}
  if(textures.has(c))return textures.get(c)
  const images={}
  try{
    const image=makeCanvas(paperW,paperH)
    paintStock(image.getContext('2d'));images.stock=image
    for(const [key,box,paint] of [['grip',grip,paintGrip],['thumb',thumb,paintThumb]]){
      const image=makeCanvas(box.width*3,box.height*3),g=image.getContext('2d')
      g.scale(3,3);paint(g);images[key]=image
    }
  }catch(_){/* Older devices can paint both surfaces directly. */}
  textures.set(c,images)
  return images
}

// Both the Canvas flying sheet and native reading overlay use these exact
// logical dimensions, including the opening for the tucked index finger.
function paperLayout(w,h) {
  const landscape=w>h*1.18
  const targetW=landscape ? Math.min(w*.735,h*1.39,680) : Math.min(w*.735,510)
  const left=Math.ceil((w-targetW)/2),width=w-left*2
  const top=Math.ceil((h-Math.min(h*.73,width*1.86))/2),height=h-top*2
  const scale=Math.min(w*.195,h*.18,102)/98
  return {width,height,left,top,scale,
    handOffset:(grip.pad+grip.cornerX)*scale,handTop:height-grip.cornerY*scale,
    handWidth:grip.width*scale,handHeight:grip.height*scale,
    thumbLeft:(thumb.x-grip.cornerX)*scale,thumbTop:height+(thumb.y-grip.cornerY)*scale,
    thumbWidth:thumb.width*scale,thumbHeight:thumb.height*scale}
}
function drawPaperFlight(c,cam,frame,makeCanvas) {
  const q=frame.progress
  if(q<=b.emerge)return
  const {w,h}=cam,layout=paperLayout(w,h)
  const exit=ease(b.emerge,.285,q),launch=ease(.254,b.catch,q),spread=ease(b.catch,b.flat,q)
  // The opening is centred at z=14 with 45 x 59 radii. Aim through its
  // near side even at the two extreme bearings, rather than dissolving in
  // front of the outside wall. The last fold vanishes below the seat.
  const lipX=24*cam.sa,lipZ=14+39*cam.ca
  const lip=cam.p(lipX,66,lipZ),tip=cam.p(42*cam.sa,79,14+64*cam.ca),unit=Math.min(w,h*.72)
  const width=mix(mix(unit*(.13+.05*exit),unit*.52,launch),layout.width,spread)
  const height=mix(mix(unit*.061*exit,unit*.57,launch),layout.height,spread)
  const x=mix(mix(lip[0],tip[0],exit),w*.5,launch)
  const y=mix(mix(mix(lip[1],tip[1],exit),h*.56,launch)-Math.sin(launch*Math.PI)*h*.145,h*.5,spread)
  const rim=cam.p(lipX+1,66,lipZ),roll=Math.atan2(rim[1]-lip[1],rim[0]-lip[0])
  const angle=mix(roll*.38,-.10,launch)*(1-spread)
  const crease=(1-spread)*(.24+.36*Math.sin(launch*Math.PI))
  const reach=ease(.29,b.catch,q),s=mix(unit*.20/98,layout.scale,spread)
  const left=-width/2,top=-height/2,gripX=left-grip.cornerX*s,gripY=height/2-grip.cornerY*s
  const images=getTextures(c,makeCanvas)
  c.save();c.globalAlpha*=ease(b.emerge,b.emerge+.022,q)
  c.fillStyle='rgba(31,30,34,'+(.14*spread)+')';c.fillRect(0,0,w,h)
  c.translate(x,y);c.rotate(angle)
  function pair(paint) {
    for(const side of [1,-1]){
      c.save();c.scale(side,1)
      c.translate(gripX-(1-reach)*w*.68,gripY+(1-reach)*h*.42)
      c.scale(s,s);paint(c);c.restore()
    }
  }
  if(reach>0)pair(g=>{
    if(images.grip)g.drawImage(images.grip,-grip.pad,0,grip.width,grip.height)
    else rearGrip(g,360,92)
  })
  const cuts=[0,245/paperH,483/paperH,1]
  const breaks=[0,cuts[1]*(1-crease*.59),cuts[2]+crease*.074,1]
  if(!crease && images.stock)c.drawImage(images.stock,left,top,width,height)
  else for(let i=0;i<3;i++) {
    const ya=top+breaks[i]*height,hb=(breaks[i+1]-breaks[i])*height
    if(hb<=0)continue
    // The overlap seals the moving fold. Remove it continuously before
    // replacing the three bands by a single image at rest.
    const extra=i<2?Math.min(.36,crease*6):0
    const sy=cuts[i]*paperH,sh=(cuts[i+1]-cuts[i])*paperH
    c.save();c.translate(left,ya);c.scale(width/paperW,(hb+extra)/sh);c.translate(0,-sy)
    if(images.stock)c.drawImage(images.stock,0,sy,paperW,sh,0,sy,paperW,sh)
    else{
      c.beginPath();c.rect(0,sy,paperW,sh);c.clip()
      paintStock(c,false)
    }
    if(crease>0){
      path(c,edge,null,null);c.clip()
      const shade=c.createLinearGradient(0,sy,0,sy+sh)
      shade.addColorStop(0,'rgba(92,53,25,'+(crease*(i===1?.53:.18))+')')
      shade.addColorStop(1,'rgba(132,79,35,'+(crease*(i===1?.04:.34))+')')
      c.fillStyle=shade;c.fillRect(0,sy,paperW,sh)
    }
    c.restore()
  }
  if(reach>0)pair(g=>{
    if(images.thumb)g.drawImage(images.thumb,thumb.x,thumb.y,thumb.width,thumb.height)
    else frontContact(g)
  })
  c.restore()
}
module.exports={drawPaperFlight,preparePaper:getTextures,paintStock,paintGrip,paintThumb,paperW,paperH,grip,thumb,paperLayout}
