const {ground,poly,TAU}=require('./ink')
const {rect}=require('./wall-materials')
const {locationGround,motionBounds}=require('./location-ground')
const {clipNear}=require('./plane')
const {HALF_WIDTH,RETURN_START,OPEN_EDGE,POCKET,accessClosure}=require('./privacy-stall')

const BACK=1,MOTION=2,FRONT_ART=4,ALL=BACK|MOTION|FRONT_ART
// Chips are cut once, in world coordinates, in three sizes and colours.
// Batched outlines keep the terrazzo textured without an individual Canvas fill per chip.
function chips(seed,count) {
  let state=seed>>>0
  const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
  const runs=Array.from({length:3},()=>[])
  for(let i=0;i<count;i++){
    const x=-225+random()*450,z=-169+random()*573,r=.57+2.05*random(),angle=random()*TAU
    const shape=[[x,z],[x+Math.cos(angle)*r*1.9,z+Math.sin(angle)*r*1.9],
      [x+Math.cos(angle+1.45)*r,z+Math.sin(angle+1.45)*r]]
    runs[i%3].push(shape)
  }
  return runs
}
const aggregate=chips(947,1180)
function scatter(g,groups,palette,cam) {
  const corners=[[0,0],[cam.w,0],[0,cam.h],[cam.w,cam.h]].map(p=>cam.floorAt(...p))
  const left=Math.min(...corners.map(p=>p[0]))-4,right=Math.max(...corners.map(p=>p[0]))+4
  const back=Math.min(...corners.map(p=>p[1]))-4,front=Math.max(...corners.map(p=>p[1]))+4
  const probe=[0,0]
  groups.forEach((group,i)=>{
    g.beginPath()
    for(const tri of group){
      const [x,z]=tri[0]
      if(x<left || x>right || z<back || z>front)continue
      // At the top of the forward lean the bounding rectangle includes
      // much more floor than the actual trapezoid seen by the eye.
      if(cam.lens && cam.projectWithScale) {
        const scale=cam.projectWithScale(probe,x,0,z)
        const pad=scale*8+2
        if(probe[0]<-pad || probe[0]>cam.w+pad || probe[1]<-pad || probe[1]>cam.h+pad)continue
      }
      g.moveTo(x,z);g.lineTo(tri[1][0],tri[1][1]);g.lineTo(tri[2][0],tri[2][1]);g.closePath()
    }
    g.fillStyle=palette[i];g.fill()
  })
}
function sunBlocks(g,cam,frame) {
  // The five panes cast parallel lozenges. Keep their edges in floor space
  // so the mullions narrow and turn with the terrazzo during the orbit.
  poly(g,[[-111,68],[32,68],[69,184],[-74,184]],'rgba(255,235,163,.14)',null)
  for(let i=0;i<5;i++){
    const x=i*28-108
    poly(g,[[x,74],[x+25,74],[x+58,178],[x+33,178]],'rgba(255,241,179,.36)',null)
    poly(g,[[x+33,178],[x+58,178],[x+59,181],[x+34,181]],'rgba(255,250,212,.3)',null)
  }
  const patch=(pts,tone)=>{
    if(cam.lens){
      const cut=clipNear(cam,pts.map(([x,z])=>[x,0,z]))
      if(cut.length<3)return
      pts=cut.map(p=>[p[0],p[2]])
    }
    poly(g,pts,tone,null)
  }
  const w=HALF_WIDTH,z=RETURN_START
  for(const d of [14,5]){
    const tone=d===14?'rgba(72,55,53,.09)':'rgba(72,55,53,.16)'
    if(cam.facing(0,0,z,0,0,1)>0)patch([[-w,z],[w,z],[w-d,z+d],[d-w,z+d]],tone)
    for(const side of [-1,1]){
      const x=side*w,inset=side*(w-d)
      if(cam.facing(x,0,0,-side,0,0)<=0)continue
      const end=side===1 ? OPEN_EDGE : 263
      patch([[x,z],[inset,z+d],[inset,end],[x,end]],tone)
      if(side===1){
        const start=POCKET-(POCKET-OPEN_EDGE)*accessClosure(frame)
        patch([[x,start],[inset,start],[inset,263],[x,263]],tone)
      }
    }
  }
}

function floor(c,cam,id,t=0,part=ALL,frame) {
  if(part===FRONT_ART)return
  if(id)return locationGround(c,cam,id,t,part&BACK,part&MOTION)
  if(!(part&BACK))return
  rect(c,-2,-1,cam.w+4,cam.h+2,'#cfb99c')
  ground(c,cam,0,g=>{
    scatter(g,aggregate,['#788470','#ad826b','#f4e0bb'],cam)
    sunBlocks(g,cam,frame)
  })
}
module.exports={floor,motionBounds,BACK,MOTION,FRONT_ART}
