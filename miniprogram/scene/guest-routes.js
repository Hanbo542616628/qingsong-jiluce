const {ease,clamp,mix,TAU}=require('./ink')
const {panoramaPoint}=require('./landscape')
const {sin,cos,PI}=Math

// All route coordinates describe the centre of the drawing, except the
// explicit points of contact (desk, branch, pad, snow, drum). World scenery
// and the seated ground use different projections.
function bubble(g,{w,h,seat,side,u,t}){
  const p=ease(0,.91,u)
  const lane=seat?.24+.08*sin(p*8):.35+.032*sin(p*11)+.024*cos(p*13)
  g.x=w*(.5-side*lane)
  g.y=seat?h*(.31-.42*p):h*(1.09-1.26*p)
  g.scale*=.83+.18*sin(PI*p)
  g.angle=.16*sin(t*2)
  g.alpha*=ease(0,.065,u)*(1-ease(.83,.92,u))
  g.lift=7*g.react
}
function tide(g,{w,h,u,t,seat,cam,cycle}){
  const far=g.number, side=g.side
  const stride=.435*ease(.02,.32,u)+.16*ease(.32,.62,u)+.405*ease(.62,.99,u)
  const yaw=sin(u*TAU+1.32+far*2.3+cycle*.71)
  if(far){
    // The orange one retreats to the edge of the surf on the same side.
    const run=ease(.06,.38,u)*(1-ease(.68,.99,u))
    g.x=w*(.5+side*(.43-.23*run+.035*sin(t*2.2)))
    g.y=h*(seat?.08+.055*run:.941-.15*run+.012*yaw)
    g.alpha*=ease(.01,.12,u)*(1-ease(.89,.995,u))
    g.angle=-.42+.32*yaw
  }else{
    const s=side*(stride-.5)
    g.x=w*(.5+1.36*s-(seat?0:.04*cam.sa)) + 4*g.scale*sin(t*5)
    g.y=h*((seat?.224:.858)+.025*sin(u*8)+.042*s)
    g.angle=yaw*(seat?.47:.29)
  }
  g.walk=clamp(Math.abs(u-.5)*5,.24,1)
  g.yaw=yaw;g.lift=7*g.react
}
function dunes(g,{u,t,seat,side,w,h,unit,cam}){
  const near=ease(.005,.235,u)*(1-ease(.565,.851,u))
  const travel=ease(0,.27,u)*(1-ease(.558,.87,u))
  const room=clamp(side*cam.sa,-.25,.72)
  g.x=seat ? w*.52+unit*(.09*sin(t*1.3)+.035*side) :
    (side===1?0:w)+side*unit*mix(-.205,.164+.124*room,travel)
  g.y=seat ? mix(-.105,.205,near)*h : h*(.203+.035*near+.024*cam.sa**2)
  g.scale*=seat?1.67:.84+.21*travel+.13*room
  g.travel=travel;g.near=near;g.leaving=ease(.51,.72,u)
  if(near<.001)g.alpha=0
}
function stool(g,{u,t,seat,side,w,h,cam}){
  // The centre of the seat in panoramas-b is 66 units above its post.
  const [x,y,k]=seat?[w*(.5-.13*side),h*.242,g.scale]:panoramaPoint(cam,380-side*135,253)
  const jump=ease(.085,.178,u),out=ease(.68,.774,u)
  const perched=jump-out, run=ease(0,.085,u)*(1-ease(.775,.895,u))
  g.scale=seat?g.scale:k*.85
  g.x=x-side*k*(51*(1-perched)+120*(1-run))
  g.y=y-g.scale*29+(seat?-h*.078:65*k)*(1-perched)
  g.lift=sin(perched*PI)*(seat?32:60)
  g.angle=.22*sin((jump+out)*TAU)+.018*sin(t*7)
  g.alpha*=ease(0,.065,u)*(1-ease(.805,.895,u))
}
function trunk(g,{u,t,seat,side,cam}){
  const descend=ease(.025,.235,u)-ease(.58,.824,u)
  const reveal=ease(.14,.31,u)-ease(.52,.76,u)
  if(seat){
    const [x,y]=cam.p(side>0?-47:71,0,side>0?263:303)
    g.x=x-side*74*g.scale*(1-descend)
    g.y=y-25*g.scale*descend
    g.lift=34*sin(PI*descend)
    g.angle=.24*sin(t*4)*(1-reveal)
  }else{
    const y=side>0?298:292,dy=mix(-327,-99,descend)+3*sin(t*4)
    const [px,py,k]=panoramaPoint(cam,(side>0?220:553)+dy*(side>0?.12:-.16),y+dy)
    g.x=px+side*k*(9+26*reveal)
    g.y=py
    g.scale=k*(.68+.23*reveal)
    g.angle=.91-.55*reveal+.04*cos(t*6)
    g.lift=4*g.react
  }
  g.alpha*=ease(.012,.137,u)*(1-ease(.69,.83,u))
}
function creek(g,{u,t,seat,side,cam}){
  const p=ease(.066,.21,u),dive=ease(.627,.738,u)
  const [x,y,k]=seat?[...cam.p(0,0,323).slice(0,2),g.scale]:panoramaPoint(cam,384,203)
  const [px,py]=seat?cam.p(-13,0,287):panoramaPoint(cam,380-63*side,249)
  g.scale=k*(seat?1:.78)
  g.support=[px,py+1.6*k*sin(t*3.4),g.scale]
  g.alpha*=ease(0,.055,u)*(1-ease(.83,.98,u))
  g.x=mix(x,px,p)+side*k*80*dive
  g.y=mix(y,g.support[1]-28*g.scale,p)+44*k*dive
  g.lift=(sin(PI*p)*53+sin(PI*dive)*39)+8*g.react
  g.angle=.29*sin(TAU*dive)-.23*sin(TAU*p)
  g.scale*=.42+.58*p
  g.opacity=ease(0,.07,u)*(1-ease(.685,.745,u))
}
function alpine(g,{u,seat,side,w,h,cam}){
  // A slalom with two banks. The board picks up speed on the second slope.
  const p=.62*ease(.01,.395,u)+.38*ease(.45,.925,u)
  const [x,y]=seat?[w*(.5-side*.49),-30]:panoramaPoint(cam,380-side*136,186)
  const bank=sin(TAU*p*1.42)
  const bankEdge=w*(.5-side*(.407-.046*bank))
  const edgeX=mix(x,bankEdge,ease(.02,.185,p))
  g.x=seat?mix(x,w*(.50+side*.72),p*p)+w*.11*bank*side
    :mix(edgeX,w*(.5+side*.72),.20*ease(.48,.62,p)+.80*ease(.626,.99,p))
  g.y=mix(y,h*(seat?.32:1.15),p)
  g.scale*=.43+.98*p
  g.angle=.27*cos(TAU*1.42*p)
  g.lift=15*g.react
  g.alpha*=ease(.005,.11,u)*(1-ease(.857,.929,u))
}
function lunar(g,{u,t,seat,side,cam}){
  const ramp=ease(.022,.318,u)-ease(.62,.908,u)
  if(seat){
    // The chevrons on the lunar floor are 13 units apart.
    const i=17-ramp*10
    const [x,y]=cam.p(133-i*10,0,158+13*i)
    g.x=x;g.y=y-24*g.scale
  }else{
    const [x,y,k]=panoramaPoint(cam,side>0?214:634,side>0?222:200)
    const [cx,cy]=panoramaPoint(cam,side>0?264:499,side>0?278:299)
    g.scale=k*(.28+.61*ramp)
    g.x=mix(x,cx,ramp)-side*k*55*sin(PI*ramp)
    g.y=mix(y,cy+24*k,ramp)-25*g.scale
  }
  g.angle=.055*sin(t*9)*(1-ramp)
  g.alpha*=ease(0,.13,u)*(1-ease(.76,.91,u))
}
function reef(g,{u,t,w,h,side,seat,cam}){
  // Rise out of the anemone and swim up through a column of bubbles.
  const p=ease(.01,.927,u)
  const [x,y]=seat?cam.p(side===1?79:-70,0,side===1?309:253):panoramaPoint(cam,380-121*side,278)
  const sway=.5-.5*cos(PI*2.9*p)
  g.x=x+side*w*(.19*sway+.34*ease(.63,1,p))
  g.y=mix(y,seat?h*.035:-h*.06,p)+(seat?24:9)*sin(t*2.1)
  g.angle=-.46+.35*cos(t*2)
  g.scale*=.56+.62*sin(p*PI)
  g.alpha*=ease(.02,.18,u)*(1-ease(.735,.92,u))
  g.lift=g.react*10
}
function tea(g,{u,t,seat,side,cam,w,h}){
  const p=ease(.026,.39,u),out=ease(.535,.88,u)
  const [x,y]=seat?cam.p(side===1?49:-47,0,side===1?306:207):panoramaPoint(cam,380-side*136,222)
  const spiral=(p+out)*PI*2.35
  const r=(1-p+out)*w*.44
  g.x=x+side*(r*sin(spiral)+4*sin(t*2))
  g.y=y-g.scale*21-h*(seat?.085:.31)*(1-p+out)+r*.27*cos(spiral)+3*cos(t*4)
  g.angle=.35*sin(spiral)
  g.scale*=1-.39*(1-p+out)
  g.lift=23*g.react
  g.alpha*=ease(.01,.14,u)*(1-ease(.77,.883,u))
  if(!seat)g.support=[x,y,g.scale]
}
function caldera(g,{u,t,seat,w,h,cam,side}){
  const p=ease(.06,.33,u),back=ease(.62,.876,u)
  const [x,y]=seat?cam.p(17,0,290):panoramaPoint(cam,383,102)
  const arc=p-back
  g.x=mix(x,w*(.5-side*.27),arc)+w*.064*sin(PI*(p+back))
  g.y=mix(y,h*(seat?.178:.186),arc)-sin(PI*arc)*h*.073+sin(5*t)*5
  g.scale*=.22+.87*arc
  g.angle=-.27*sin(TAU*(p+back))+.089*cos(4*t)
  g.lift=g.react*10
  g.alpha*=ease(.033,.122,u)*(1-ease(.834,.886,u))
}
function parcel(g,{u,seat,side,w,h,cam}){
  const flight=ease(.001,.099,u),out=ease(.854,.989,u)
  const [x,y]=seat?[w*.5,0]:panoramaPoint(cam,414,109)
  const endX=w*(.5+side*.205),endY=h*(seat?.195:.836)
  g.x=mix(x,endX,flight)+side*w*.38*out
  g.y=mix(y,endY,flight*flight)-h*.075*sin(PI*flight)+out*h*.31
  g.scale*=.17+.83*flight
  g.angle=(flight-1)*4.8+.4*out
  g.alpha*=ease(.002,.035,u)*(1-ease(.9,.99,u))
}
function parade(g,{u,seat,side,w,h}){
  const p=ease(.023,.199,u),exit=ease(.651,.831,u)
  const x=w*(.5-side*.256),y=h*(seat?.261:.874)
  g.support=[x,y,g.scale]
  g.x=x+side*w*(.49*(p-1)+1.05*exit)
  g.y=y-28*g.scale+(seat?-1:1)*h*.087*(1-p+exit)
  g.lift=(seat?43:94)*sin(PI*(p-exit))+10*Math.max(0,sin(10*g.t))**3+12*g.react
  g.angle=.18*sin(TAU*(p+exit))
  g.alpha*=ease(0,.036,u)*(1-ease(.89,.985,u))
}
function lake(g,{u,t,seat,side,w,h,cam}){
  // Take off from the pair of swans, loop over the water and deliver the seal.
  const p=ease(.014,.41,u),out=ease(.582,.923,u)
  const [x,y]=seat?[w*.75,h*.016]:panoramaPoint(cam,196,222)
  g.x=mix(x,w*.49,p)+side*w*(.29*sin(p*TAU)+.56*out)+w*.028*sin(3*t)
  g.y=mix(y,h*(seat?.164:.164),p)-sin(PI*p)*h*(seat?.014:.133)+h*.012*sin(4.5*t)-h*.16*out
  g.scale*=.3+.73*p
  g.angle=.24*cos(TAU*p)-.16+.08*sin(t*4.5)
  g.alpha*=ease(.005,.134,u)*(1-ease(.739,.92,u))
}
module.exports=[bubble,tide,dunes,stool,trunk,creek,alpine,lunar,reef,tea,caldera,parcel,parade,lake]
