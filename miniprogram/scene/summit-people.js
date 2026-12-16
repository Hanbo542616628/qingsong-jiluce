const {clamp,path,oval}=require('./ink')
const {loadCanvasImage}=require('./packed-image')
const rockInk='#603a40'
const wardrobe = [
  ['#31818b','#afc99c','#e6b577'], ['#db7951','#364f67','#f7d583'],
  ['#e8b84c','#576788','#e8eee0'], ['#718fad','#e8ac9b','#e8eee0'],
  ['#89995a','#794b62','#f5d79d'], ['#b5789c','#4e7482','#a8d4c7']
]
const sleeve = ['M',-3,-7,'Q',-3.6,-9,.3,-9.5,'Q',3,-10.1,4.6,-7,
  'L',6,-2,'Q',3.7,-.6,.1,-.9,'Q',-1.8,-3.8,-3,-7,'Z']
const armPoses = [
  [0,-7,-1,-4,3,-3], [0,-7,3,-5,5,-5], [0,-7,-3,-8,-4,-11],
  [0,-7,-2,-4,-3,-3], [0,-7,2,-8,2,-11]
]
const tones=['#ae7455','#dfaa7d','#c38c69']
// Cache the ink, not the animation. A single sheet holds six pairs of
// trousers, 18 torsos and 90 bent arms. Each joint still moves continuously.
const sheets=new WeakMap(),columns=12,tileW=64,tileH=80,density=4
const torsoStart=wardrobe.length,armStart=torsoStart+wardrobe.length*tones.length
const tileCount=armStart+wardrobe.length*tones.length*armPoses.length
function prepareResidents(c,node) {
  if(!c || !node || typeof node.createImage!=='function' || sheets.has(c))return
  // Decode once during the close shot, where all residents are still vectors.
  // A missing package, a pending decode or an evicted image uses the same art.
  const sheet={image:null}
  sheets.set(c,sheet)
  loadCanvasImage(node,'/assets/summit-residents.png').then(image=>{
    if(image.width===columns*tileW && image.height===Math.ceil(tileCount/columns)*tileH)sheet.image=image
  },()=>{})
}
function stamp(c,sheet,i) {
  if(!sheet || !sheet.image)return false
  try {
    c.drawImage(sheet.image,(i%columns)*tileW,Math.floor(i/columns)*tileH,tileW,tileH,-7,-17,tileW/density,tileH/density)
    return true
  } catch(_){sheet.image=null;return false}
}
function bentArm(c,pose,shirt,hand) {
  const [ax,ay,bx,by,cx,cy]=pose
  c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.lineTo(cx,cy)
  c.strokeStyle=rockInk;c.lineWidth=2.18;c.stroke()
  c.strokeStyle=shirt;c.lineWidth=1.20;c.stroke()
  oval(c,cx,cy,.83,.80,hand)
}
function drawLegs(c,pants,hat) {
  path(c,['M',-1.4,-5.3,'Q',-4.4,-5.5,-4.7,-3.4,
    'Q',-5,-1.8,-1.7,.8,'L',6.2,.8,'Q',7.8,-1.5,6.5,-3.9,
    'Q',4.8,-6.4,2.4,-3.8,'L',.6,-2.2,'Z'],pants,rockInk,.83)
  path(c,['M',2.3,-2.7,'Q',3.4,-3.9,4.5,-4.0],null,hat,.62)
}
function drawTorso(c,dress,coat,pants,hat,skin) {
  path(c,sleeve,coat,rockInk,.86)
  if(dress===2 || dress===3)path(c,['M',-2,-6,'Q',.6,-7,3.6,-7.1],null,hat,.86)
  if(dress===4)path(c,['M',-.6,-8.7,'L',-.1,-5.3,'L',2.3,-5.4,'L',2.2,-8.6],null,pants,.7)
  if(dress===1)path(c,['M',-2.8,-9,'L',2,-9.7,'L',.5,-7.3,'Z'],hat,null)
  oval(c,-.8,-11,2.56,2.59,skin,rockInk,.83)
  // Every sitter wears a complete cap. Distinguish the residents by
  // clothing and gesture; the back of the garment covers the nape.
  if(dress===0 || dress===2 || dress===5) {
    path(c,['M',-3.6,-11.4,'Q',-3.3,-14.8,-.6,-14.5,'Q',1.7,-14.5,1.9,-11.9,
      'L',1.7,-10.5,'Q',.2,-10.6,-1.1,-11.2,'L',-4.8,-10.9,'Q',-5.3,-11.6,-3.6,-11.4,'Z'],hat,rockInk,.64)
  } else {
    path(c,['M',-3.5,-11.6,'Q',-3.6,-14.6,-.7,-14.7,'Q',2.1,-14.8,2.1,-11.1,
      'L',1.9,-10.2,'Q',-.6,-10.4,-3.5,-11.1,'Z'],hat,rockInk,.61)
    path(c,['M',-3.1,-12,'Q',-.7,-11.3,1.7,-11.2],null,coat,.53)
  }
}
function drawResident(c,person,index,time) {
  const [x,y,s,dress,side,pose]=person
  const [coat,pants,hat]=wardrobe[dress]
  const push=time===null ? 0 : strain(time,index)
  const tone=index%tones.length,skin=tones[tone],variant=dress*tones.length+tone
  // Keep the closest figures fully vector. Stagger the crossover so a
  // whole terrace never changes sampling on the same display refresh.
  const sheet=s<2.05+(index%7)*.065 ? sheets.get(c) : null
  c.save();c.translate(x,y);c.scale(s*side,s)
  c.beginPath();c.rect(-8.5,-18,18.5,18);c.clip()
  c.translate(0,.65*push)
  if(!stamp(c,sheet,dress))drawLegs(c,pants,hat)
  c.rotate([-.17,.22,.05,-.25,.12][pose])
  c.translate(0,pose===1 ? -.7 : pose===3 ? .5 : 0)
  c.rotate((pose===1 || pose===3 ? -.14 : .16)*push)
  if(!stamp(c,sheet,torsoStart+variant))drawTorso(c,dress,coat,pants,hat,skin)
  c.translate(0,-7);c.rotate((pose===2 ? .26 : -.20)*push);c.translate(0,7)
  if(!stamp(c,sheet,armStart+variant*armPoses.length+pose))bentArm(c,armPoses[pose],coat,skin)
  c.restore()
  // A thin curl in front covers the seated lower body at every animation pose.
  path(c,['M',x-6*s,y+.25,'Q',x+.2*s,y-1.25*s,x+7*s,y-.50*s],null,'#96583f',.76*s)
}
function strain(time,index) {
  const beat=(time*.56+index*.365)%1
  return Math.sin(Math.PI*clamp(beat/.60))**2
}

// The offline painter and the live fallback share exactly the same paths.
const residentArt={drawLegs,drawTorso,bentArm,wardrobe,armPoses,tones,columns,
  tileW,tileH,density,torsoStart,armStart,tileCount}
module.exports={drawResident,prepareResidents,residentArt}
