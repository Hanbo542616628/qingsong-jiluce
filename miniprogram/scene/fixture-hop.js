const {clamp,ease,mix}=require('./ink')
const {projection}=require('./camera')

const travelMs=700
const takeoff=.14, clear=.32, arrival=.68, touchdown=.90

// The gesture can be scrubbed in either direction. Only the empty part of
// the flight moves the rooms, so both rooms always share a single camera.
function hopPose(travel) {
  const sign=Math.sign(travel),p=clamp(Math.abs(travel))
  const backdrop=sign*ease(clear,arrival,p)
  if(p>=clear && p<=arrival)return {backdrop,hidden:true}
  const incoming=p>arrival
  let height=0,stretch=1,turn=0
  if(p<takeoff)stretch=1-.14*ease(0,takeoff,p)
  else if(p<clear){
    const t=clamp((p-takeoff)/(clear-takeoff))
    height=t*(2-t)
    stretch=mix(.86,1.035,ease(0,.32,t))
    turn=sign*.095*ease(0,.72,t)
  }else if(p<touchdown){
    const t=clamp((p-arrival)/(touchdown-arrival))
    height=1-t*t
    stretch=1+.027*(1-ease(.72,1,t))
    turn=-sign*.075*(1-ease(.30,1,t))
  }else{
    const t=clamp((p-touchdown)/(1-touchdown))
    stretch=1-.099*Math.sin(Math.PI*t)**2
  }
  return {backdrop,incoming,height,stretch,turn,hidden:false}
}

function airborneCamera(state,w,h,pose) {
  // At the ends of the orbit the tank already reaches the side margin.
  // Ease out the extra outward twist and horizontal squash of the entire
  // assembly there, keeping the lift and the inward turn intact.
  const space=1-ease(26,47,Math.abs(state.a)*180/Math.PI)
  const turn=pose.turn*(state.a*pose.turn>0?space:1)
  const base=projection({...state,a:state.a+turn},w,h)
  // The establishing shot is orthographic. Lift just far enough for the
  // lowest toe of the pedestal to clear the top edge, at any orbit angle.
  const bottom=Math.max(base.p(-72,0,98)[1],base.p(72,0,98)[1])
  const lift=(Math.max(0,bottom)+16)/(base.k*base.ct)*pose.height
  const sy=pose.stretch,sx=mix(1,1/Math.sqrt(sy),sy<1?space:1)
  const project=(out,x,y,z)=>base.projectInto(out,x*sx,y*sy+lift,z*sx)
  return {...base,projectInto:project,p:(x,y,z)=>project([0,0],x,y,z),
    projectWithScale:(out,x,y,z)=>base.projectWithScale(out,x*sx,y*sy+lift,z*sx),
    facing:(x,y,z,nx,ny,nz)=>base.facing(x*sx,y*sy+lift,z*sx,nx/sx,ny/sy,nz/sx)}
}
module.exports={hopPose,airborneCamera,travelMs,takeoff,touchdown}
