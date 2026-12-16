const {ease,oval}=require('./ink')
const {camel,crab}=require('./dune-and-shore')
const {duck,penguin,fish}=require('./little-guests')
const {cat,squirrel,frog,butterfly}=require('./woodland-guests')
const {rover,dragon}=require('./orbit-guests')
const {snowman,lion,letter}=require('./holiday-guests')
const routes=require('./guest-routes')
const {perch,tracks}=require('./guest-props')
const {sin,PI}=Math

const artists=[duck,crab,camel,cat,squirrel,frog,penguin,rover,fish,butterfly,dragon,snowman,lion,letter]
const periods=[10,8.3,12,14,12.3,9.6,10,13,8.8,10,11,10.5,9.8,10]
const size=[.224,.252,.329,.273,.263,.242,.234,.252,.249,.265,.27,.266,.28,.248]
function wave(age){
  return ease(0,.16,age)*(1-ease(.25,.98,age))
}
// Use the room clock. A held carousel, background pause or paper reading
// freezes both the visible movement and the touch target. During a camera
// move guests leave before the wearer crosses their part of the composition.
function presence(f){
  if(f.phase==='idle' || f.phase==='seated')return ease(0,.32,f.phaseTime==null?1:f.phaseTime)
  if(f.phase==='enter')return f.departing ? ease(.92,1,f.progress) : 1-ease(0,.085,f.progress)
  if(f.phase==='exit')return 1-ease(0,.042,f.progress)
  if(f.phase==='calendarLid')return 1-ease(0,.16,f.progress)
  return 0
}
function visitorStates(f,id,cam){
  const alpha=presence(f)
  if(!alpha)return []
  const w=f.width,h=f.height,seat=f.phase==='seated' || f.phase==='exit' || !!f.departing
  const time=f.decorTime==null ? f.time || 0 : f.decorTime
  const t=id===(f.roomId || 0)?Math.max(0,time-(f.guestStart || 0)):0
  const unit=Math.min(w,h/1.84)
  const signal=f.guestTap
  const effort=seat ? Math.max(f.pressed?wave((f.hold || 0)-.1):0, f.impact || 0) : 0
  const poses=[]
  for(let number=0;number<(id===1 ? 2 : 1);number++){
    const tapAge=signal && signal.id===id && signal.number===number ? time-signal.at : Infinity
    const react=Math.max(effort,wave(tapAge))
    const period=periods[id]+number*1.42
    const clock=t+number*3.1,cycle=Math.floor(clock/period),u=clock/period-cycle
    let side=(cycle+number)%2?-1:1
    // Select an unobstructed landing spot once per visit. Hold it for
    // the entire performance, even as the tank crosses the centre line.
    if(!seat && id!==1 && id<11)
      side=sin(((f.orbitTime || 0)-u*period+4.6)*2*PI/52+.46)>0?1:-1
    if(!seat && id===0)side=-side
    if(id===12)side=1
    const scale=unit*size[id]/84*(number ? .72 : 1)*(seat?.87:1-.068*cam.sa**2)
    const g={seat,side,scale,alpha,number,react,u,t:t+number*4.1,angle:0,lift:0,opacity:1,
      tapAge:tapAge>=0 && tapAge<=1.2 ? tapAge : undefined}
    routes[id](g,{t,u,cycle,seat,w,h,side,unit,cam})
    if(g.alpha<=.001)continue
    if(seat)g.y=Math.min(g.y,h*.317-36*g.scale)
    if(!g.support && (g.x<-95*g.scale || g.x>w+95*g.scale))continue
    poses.push(g)
  }
  return id===1 ? poses.reverse() : poses
}
function drawGuests(c,frame,id,cam){
  if(!presence(frame))return
  for(const g of visitorStates(frame,id,cam)){
    c.save()
    c.globalAlpha*=g.alpha
    if(g.support)perch(c,id,g)
    if(g.opacity>0 && g.x>-86*g.scale && g.x<frame.width+86*g.scale){
      c.globalAlpha*=g.opacity
      c.translate(g.x,g.y);c.scale(g.side*g.scale,g.scale)
      if(id===1 || id===3 || id===6 || id===7 || (id===4 && g.seat) || id===11 && g.u>.1 && g.u<.85)
        oval(c,0,id===1?19:29,Math.max(10,26-g.lift*.23),4.8,'rgba(54,31,51,.23)',null)
      c.translate(0,-g.lift);c.rotate(g.angle)
      tracks(c,id,g)
      artists[id](c,g.t,g.react,g)
    }
    c.restore()
  }
}
function hitGuest(frame,cam,x,y) {
  if(frame.phase!=='idle' || frame.fixtureHop!=null || frame.roomDrag)return
  const id=frame.roomId
  for(const g of visitorStates(frame,id,cam).reverse()){
    if(g.opacity*g.alpha<.16)continue
    const dx=(x-g.x)*g.side, dy=y-g.y+(g.lift || 0)*g.scale
    const r=Math.max(23,g.scale*(id===2?35:41))
    if((dx/r)**2+(dy/(r*.93))**2<1 || (id===2 &&
        ((dx+(31+19*g.leaving)*g.scale)/(34*g.scale))**2+((dy-53*g.scale)/(38*g.scale))**2<1))return g.number
  }
}
module.exports={visitorStates,drawGuests,hitGuest}



