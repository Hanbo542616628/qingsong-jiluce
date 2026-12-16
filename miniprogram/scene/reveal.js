const { clamp, ease, mix, poly, sparkle, ground, oval, TAU } = require('./ink')
const { rim, styles } = require('./toilet-styles')
const { beats, closingForVersion } = require('../exit-beats')
const { ascent, skyHeight, waterY, waterZ } = require('./camera')
const { stoolForm, drawForm } = require('./stool-form')

const openings = styles.map(style => rim(style.shape,45,59,14))

const {launchMs,summitBeats,roomStart,fallStart,contact}=require('../summit-clock')
const defaultForm=stoolForm()

function clipAtNearRim(c,cam,id) {
  const points=(openings[id] || openings[0]).map(([x,z])=>cam.p(x,67,z))
  if(points.every(p=>p[1]>cam.h+2))return
  let left=0,right=0
  for (let i=1;i<points.length;i++) {
    if(points[i][0]<points[left][0]) left=i
    if(points[i][0]>points[right][0]) right=i
  }
  // The projected opening is convex. Pick the arc which passes the closest
  // piece of porcelain. Anything below it belongs to the solid front wall.
  const n=points.length
  let bottom=0
  for(let i=1;i<n;i++) if(points[i][1]>points[bottom][1]) bottom=i
  const direction=(bottom-right+n)%n <= (left-right+n)%n ? 1 : -1
  c.beginPath();c.moveTo(0,0);c.lineTo(cam.w,0)
  c.lineTo(cam.w,points[right][1]);c.lineTo(...points[right])
  for(let i=right;i!==left;) {
    i=(i+direction+n)%n
    c.lineTo(...points[i])
  }
  c.lineTo(0,points[left][1]);c.closePath();c.clip()
}

function halo(c,light,progress) {
  const radius=74*light
  if(radius<.1) return
  const glow=c.createRadialGradient(0,0,0,0,0,radius)
  glow.addColorStop(0,'rgba(255,248,188,.96)')
  glow.addColorStop(.32,'rgba(255,231,143,.75)')
  glow.addColorStop(.68,'rgba(255,193,79,.28)')
  glow.addColorStop(1,'rgba(255,167,55,0)')
  c.fillStyle=glow;c.fillRect(-radius,-radius,radius*2,radius*2)
  // The low beams are short, leaving the water contact visible. Each ray
  // fades along its length instead of lighting the entire room at once.
  for(let i=0;i<17;i++) {
    const angle=i*TAU/17 + .035*Math.sin(i*2.1) + progress*.105
    const dx=Math.cos(angle), dy=Math.sin(angle)
    const length=(73+16*Math.cos(i*1.61)-25*Math.max(0,dy))*light
    const breadth=(i%3===0 ? .101 : i%3===1 ? .057 : .028)*length
    const x=length*dx, y=length*dy
    const beam=c.createLinearGradient(0,0,x,y)
    beam.addColorStop(0,'rgba(255,251,201,.82)')
    beam.addColorStop(.46,i%2 ? 'rgba(255,249,188,.73)' : 'rgba(255,217,117,.83)')
    beam.addColorStop(1,'rgba(255,214,111,0)')
    poly(c,[[dx*6,dy*6],[x-dy*breadth,y+dx*breadth],[x+dy*breadth,y-dx*breadth]],beam,null)
  }
}

const glints=[[-33,-16,4.5,.07],[25,-28,3.9,.24],[36,-3,3.2,.43],[-20,-33,2.6,.51],[-28,9,2.2,.31]]
function waterContact(c,cam,q,lift) {
  ground(c,cam,waterY+.2,g=>{
    const width=8+4*lift
    oval(g,0,waterZ,width,width*.75,`rgba(44,92,111,${.09+.15*(1-lift)})`)
    for(const [start,end] of [[beats.riseStart,beats.riseEnd],[beats.holdEnd,beats.revealEnd]]) {
      const t=clamp((q-start)/(end-start))
      if(t===0 || t===1) continue
      const radius=4+21*t
      oval(g,0,waterZ,radius,radius*.88,null,`rgba(242,251,211,${.70*Math.sin(Math.PI*t)})`,1.2)
    }
  })
}

// A receipt started on an older release finishes on its original timeline.
function legacyReveal(c,cam,f,state) {
  const q=f.progress
  if (f.phase!=='exit' || !(q>beats.revealStart && q<beats.revealEnd) || state.open<.99) return
  const progress=clamp((q-beats.revealStart)/(beats.revealEnd-beats.revealStart))
  const rise=ease(beats.riseStart,beats.riseEnd,q)
  const returnToWater=ease(beats.holdEnd,beats.revealEnd,q)
  const lift=rise*(1-returnToWater)
  const hover=Math.sin(Math.PI*ease(beats.riseEnd,beats.holdEnd,q))**2
  const height=42, base=mix(waterY-height,103,lift)+1.5*hover
  const alpha=ease(beats.revealStart,beats.riseStart+.021,q)*(1-returnToWater)
  const anchorHeight=Math.max(waterY+1,base+height*.49)
  const [cx,cy]=cam.p(0,anchorHeight,waterZ)
  const scale=cam.scaleAt(0,anchorHeight,waterZ)
  c.save()
  clipAtNearRim(c,cam,f.fixtureId==null ? f.roomId || 0 : f.fixtureId)
  c.save();c.globalAlpha*=alpha
  waterContact(c,cam,q,lift);c.restore()
  c.save();c.globalAlpha*=alpha;c.translate(cx,cy);c.scale(scale,scale)
  const light=.16+.84*lift
  halo(c,light,progress)
  for(const [x,y,r,delay] of glints) {
    const t=clamp((progress-delay)/.40)
    const size=r*Math.sin(Math.PI*t)**2
    if(size>.05) sparkle(c,x*light,y*light+3*(1-t),size,'#fffbe0','#d39a47')
  }
  c.restore()
  const visible=clamp((base+height-waterY)/height)
  if(visible>0) {
    const [x,top]=cam.p(0,base+height,waterZ)
    const [,bottom]=cam.p(0,base,waterZ)
    const size=(bottom-top)/2.8
    c.beginPath();c.rect(0,0,cam.w,top+(bottom-top)*visible);c.clip()
    c.translate(x,(top+bottom)/2);c.scale(size,size);drawForm(c,defaultForm)
  }
  c.restore()
}

const screenUnit=(w,h)=>Math.min(w*.116,h*.068)

// One short trip out and back per beat. Two horizontal strokes alternate,
// then two vertical strokes; the rest of the cycle leaves the picture still.
const hintStrokes=[
  {at:0,x:-1,y:0},{at:1.12,x:1,y:0},{at:3.15,x:0,y:-1},{at:4.27,x:0,y:1}
]
function hintOffset(f,unit) {
  const tail=f.hintRelease
  if(!tail && (f.phase!=='sculpt' || !f.sculptHint))return [0,0]
  const at=tail ? tail.at : f.phaseTime
  if(!(at>=3))return [0,0]
  const age=(at-3)%12.7
  const stroke=hintStrokes.find(s=>age>=s.at && age<s.at+.76)
  if(!stroke)return [0,0]
  const t=(age-stroke.at)/.76
  const travel=unit*.31*Math.sin(t*Math.PI)**2*(tail ? 1-ease(0,.18,tail.age) : 1)
  return [stroke.x*travel,stroke.y*travel]
}
function airborneLayout(f) {
  const time=f.time || 0
  const unit=screenUnit(f.width,f.height)
  const [hintX,hintY]=hintOffset(f,unit)
  return { x:f.width*.5+hintX,y:f.height*.465+Math.sin(time*1.65)*Math.min(2.2,f.height*.003)+hintY,
    unit,hintX,hintY }
}

function confirmedHoverFrame(f) {
  const anchor=f.sculptAnchor
  return {...f,phase:'confirm',time:anchor ? anchor.time : (f.time||0)-(f.phaseTime||0),
    hintRelease:anchor ? anchor.hint : null}
}

function returnAir(c,cam,f) {
  const t=clamp((f.phaseTime*1000-fallStart)/(contact-fallStart))
  const alpha=1-ease(.19,.9,t)
  if(!alpha)return
  const start=confirmedHoverFrame(f),layout=airborneLayout(start)
  const travel=t*t,worldY=mix(skyHeight(cam.w,cam.h),waterY,travel)
  const [x,y]=cam.p(0,worldY,waterZ)
  const glowY=y+(layout.y-layout.hintY-cam.h*.465)*(1-travel)
  const time=start.time+t*(contact-fallStart)/1000
  airBackground(c,cam.w,cam.h,x,glowY,time,alpha)
  c.save();c.globalAlpha*=alpha
  skyGlow(c,x,glowY,Math.min(cam.w*.74,cam.h*.44),time,1)
  c.restore()
}

function sculptTarget(f) {
  const {x,y,unit}=airborneLayout(f)
  let min=Infinity, target={x,y}
  for(const group of stoolForm(f.stool).groups) {
    if(group.alpha<.7)continue
    for(const b of group.blocks) {
      const dx=b.x+b.w*.5,dy=b.y+b.h*.5,d=dx*dx+dy*dy
      if(d<min){min=d;target={x:x+dx*unit,y:y+dy*unit}}
    }
  }
  return target
}

function hitSculpt(f,x,y) {
  if(f.phase!=='sculpt' || !(f.width>0 && f.height>0))return false
  const layout=airborneLayout(f)
  const px=(x-layout.x)/layout.unit,py=(y-layout.y)/layout.unit,pad=7/layout.unit
  return stoolForm(f.stool).groups.some(group=>group.alpha>.45 && group.blocks.some(b=>
    px>=b.x-pad && px<=b.x+b.w+pad && py>=b.y-pad && py<=b.y+b.h+pad))
}

function airBackground(c,w,h,x,y,t,alpha) {
  if(alpha<=0)return
  c.save();c.globalAlpha*=alpha
  const radius=Math.hypot(w,h)*.67
  const light=c.createRadialGradient(x,y,0,x,y,radius)
  light.addColorStop(0,'#e8b963')
  light.addColorStop(.17,'#a79770')
  light.addColorStop(.39,'#52818a')
  light.addColorStop(.69,'#34586c')
  light.addColorStop(1,'#243d54')
  c.fillStyle=light;c.fillRect(0,0,w,h)
  // Tall, translucent shafts recede into the atmosphere. Their slow drift
  // and the rising motes preserve a sense of height during a stationary hold.
  for(let i=0;i<6;i++) {
    const start=w*(i*.29-.44)+w*.012*Math.sin(i+t*.22)
    const breadth=w*(i%2?.042:.10)
    const color=i%2?'rgba(220,239,190,.026)':'rgba(225,251,216,.048)'
    poly(c,[[start,0],[start+breadth,0],[start+breadth+w*.24,h],[start+w*.24,h]],color,null)
  }
  for(let i=0;i<21;i++) {
    const speed=2+(i%4)
    const px=(i*.61803398875%1)*w,py=((i*.38196601125%1)*h-t*speed)%(h+22)
    const yy=py<0?py+h+22:py,sz=Math.min(w,h)*(.0022+.0012*(i%3))
    const a=.22+.15*Math.sin(t*.85+i*1.7)
    c.fillStyle='rgba(255,245,186,'+a+')';c.fillRect(px,yy,sz,sz)
  }
  c.restore()
}

function skyGlow(c,x,y,radius,t,strength) {
  c.save();c.translate(x,y);c.scale(radius/85,radius/85)
  halo(c,strength,.8*Math.sin(t*.28))
  for(const [i,[gx,gy,sz,delay]] of glints.entries()) {
    const pulse=ease(-.45,.97,Math.cos(t*1.4-delay*8+i))
    const r=sz*(.13+.67*pulse)*strength
    if(r>.12)sparkle(c,gx*1.64*strength,gy*1.64*strength,r,'#fff7d5','#ce984d')
  }
  c.restore()
}

// Keep the launch anchored to the same form and hover position that was tapped.
// Camera tracking catches up near the apex, as the object recedes into depth.
function launchPose(f,t) {
  const layout=airborneLayout(f)
  const a=clamp(t),up=a*a/(a*a+.72*(1-a)*(1-a))
  return {x:layout.x-f.width*.09*up,y:mix(layout.y,f.height*.165,up),
    unit:layout.unit*mix(1,.265,up),angle:-.22*up,up}
}

function drawLaunchAir(c,f,t,coast=0) {
  const w=f.width,h=f.height,time=f.time || 0,pose=launchPose(f,t)
  const up=pose.up,layout=airborneLayout(f)
  const x=layout.x-layout.hintX,y=layout.y-layout.hintY+h*.83*up
  airBackground(c,w,h,x,y,time,1)
  const light=1-ease(.01,.72,t)
  if(light>0) {
    c.save();c.globalAlpha*=light
    skyGlow(c,x,y,Math.min(w*.74,h*.44),time,1)
    c.restore()
  }
  // Three depths of air move past the tracked subject. Extend each mote
  // along its travel during the fast part, without blurring the stool itself.
  const speed=ease(.025,.40,t)*(1-.72*ease(.61,1,t))*(1-ease(0,1,coast))
  if(speed<=0)return
  c.save();c.globalAlpha*=speed
  // Wide soft streaks at the edges represent the fast, near shafts. Leave
  // the middle clear so the departing silhouette remains easy to follow.
  for(let i=0;i<6;i++) {
    const px=w*[.035,.14,.255,.74,.85,.96][i]
    const py=h*((((i+.7)*.432+up*.95+coast*.14)%1)*1.55-.28)
    const length=h*(.16+.075*(i%3))*speed,half=w*(.008+.004*(i%2))
    const drift=(px-w*.41)*.13*speed
    const trail=c.createLinearGradient(px,py,px+drift,py+length)
    trail.addColorStop(0,'rgba(187,234,222,0)')
    trail.addColorStop(.65,'rgba(193,238,222,.34)')
    trail.addColorStop(1,'rgba(237,241,202,0)')
    poly(c,[[px,py],[px+drift*.72+half,py+length*.72],
      [px+drift,py+length],[px+drift*.60-half,py+length*.62]],trail,null)
  }
  for(let layer=0;layer<3;layer++) {
    c.beginPath()
    for(let j=0;j<9;j++) {
      const i=j+9*layer
      const px=w*((i*.618034+.013)%1)
      const py=h*(((i*.382+(up+coast*.18)*(.83+.24*layer))%1)*1.46-.23)
      const length=h*(.022+.039*layer+.014*(j%3))*speed
      const side=w*(.0014+.0013*layer)
      const drift=(px-w*.41)*.04*speed
      c.moveTo(px,py);c.lineTo(px+drift-side,py+length*.79)
      c.lineTo(px+drift,py+length);c.lineTo(px+drift+side,py+length*.79)
      c.closePath()
    }
    c.fillStyle=['rgba(167,221,218,.28)','rgba(222,234,191,.34)','rgba(245,223,155,.44)'][layer]
    c.fill()
  }
  c.restore()
}

function drawLaunch(c,f,t) {
  const pose=launchPose(f,t)
  drawLaunchAir(c,f,t)
  c.save();c.translate(pose.x,pose.y);c.rotate(pose.angle);c.scale(pose.unit,pose.unit)
  drawForm(c,stoolForm(f.stool),f.heightMotion)
  c.restore()
}

function drawReveal(c,cam,f,state) {
  if(!f.interactiveStool && f.phase==='exit')return legacyReveal(c,cam,f,state)
  const exiting=f.phase==='exit', confirming=f.phase==='confirm'
  if(exiting && f.progress<=beats.revealStart)return
  if(!exiting && !confirming && f.phase!=='sculpt')return
  const rise=exiting?ascent(f.progress):1
  const closingShot=confirming && f.visibleClosure
  const closing=closingForVersion(f.timingVersion)
  const confirm=confirming ? clamp(f.progress/(closingShot ? closing.glowPeak : 1)) : 0
  const sceneTime=f.time || 0
  const alpha=exiting?ease(beats.revealStart,beats.riseStart+.018,f.progress):1
  const {w,h}=cam, layout=airborneLayout(f)
  if (closingShot && f.progress>=closing.glowPeak) {
    // Continue to draw the real room under the light while the same camera
    // descends. Hold the final warm flash at the seam, then expose the lid.
    const cleared=ease(closing.glowPeak,closing.descentEnd,f.progress)
    airBackground(c,w,h,w*.5,h*.465,sceneTime,1-cleared)
    const glare=1-ease(closing.glowPeak,closing.glareEnd,f.progress)
    if (glare>0) {
      c.save();c.fillStyle='rgba(255,252,235,'+glare+')'
      c.fillRect(0,0,w,h);c.restore()
    }
    return
  }
  const objectY=mix(waterY-18,skyHeight(w,h),rise)
  const [x,aimY]=exiting?cam.p(0,objectY,waterZ):[layout.x,layout.y]
  const y=aimY+(exiting?(layout.y-h*.465)*ease(.75,1,rise):0)
  const small=cam.k*7
  const unit=mix(small,layout.unit,ease(0,.91,rise))*(1+.14*ease(0,.85,confirm))
  c.save()
  const glowX=x-layout.hintX,glowY=y-layout.hintY
  airBackground(c,w,h,glowX,glowY,sceneTime,ease(.08,.94,rise))
  if(exiting)clipAtNearRim(c,cam,f.fixtureId==null ? f.roomId || 0 : f.fixtureId)
  if(exiting && rise<.28) {
    c.save();c.globalAlpha*=alpha*(1-ease(.15,.28,rise))
    waterContact(c,cam,f.progress,rise);c.restore()
  }
  c.save();c.globalAlpha*=alpha
  skyGlow(c,glowX,Math.min(glowY,cam.p(0,waterY,waterZ)[1]),Math.min(w*.74,h*.44),sceneTime,
    (.12+.88*ease(0,.89,rise))*(1+2.8*ease(.04,1,confirm)))
  c.restore()
  c.save()
  if(exiting) {
    c.beginPath();c.rect(0,0,w,Math.max(0,cam.p(0,waterY,waterZ)[1]));c.clip()
  }
  c.globalAlpha*=alpha;c.translate(x,y);c.scale(unit,unit)
  drawForm(c,exiting?defaultForm:stoolForm(f.stool),f.heightMotion)
  c.restore();c.restore()
  if(confirming) {
    const bright=ease(0,.98,confirm)
    c.save()
    const max=Math.hypot(w,h),g=c.createRadialGradient(x,y,0,x,y,max)
    g.addColorStop(0,'rgba(255,255,232,'+ease(.03,.68,bright)+')')
    g.addColorStop(.48,'rgba(255,250,218,'+ease(.18,.91,bright)+')')
    g.addColorStop(1,'rgba(255,237,177,'+ease(.38,1,bright)+')')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    c.fillStyle='rgba(255,252,235,'+ease(.74,.995,bright)+')';c.fillRect(0,0,w,h)
    c.restore()
  }
}

// The streaks run through the pullback and dissolve as the stall comes into focus.
function drawDescentAir(c,w,h,ms) {
  const start=launchMs+summitBeats.reportOut*summitBeats.durationMs
  if(ms<=start || ms>=roomStart)return
  const t=clamp((ms-start)/(roomStart-start))
  const speed=ease(0,.68,t),fade=ease(.025,.32,t)*(1-ease(.85,1,t))
  if(!fade)return
  const distance=t*t*(.72+.28*t)
  c.save();c.globalAlpha*=fade
  for(let depth=0;depth<3;depth++) {
    c.beginPath()
    for(let j=0;j<9;j++) {
      const i=j+9*depth
      const x=w*((i*.61803+.042)%1)
      // Extra padding hides the wrap at the top and bottom even at peak speed.
      const y=h*(1.35-((i*.38197+distance*(1.1+depth*.52))%1)*1.85)
      const len=h*speed*(.042+depth*.027+.008*(j%3))
      const dx=(x-w*.5)*.09*speed,half=w*(depth===0?.014:depth===1?.005:.0024)
      c.moveTo(x,y);c.quadraticCurveTo(x+half,y+len*.31,x+dx+half*.6,y+len*.55)
      c.lineTo(x+dx,y+len);c.quadraticCurveTo(x+dx-half,y+len*.72,x,y)
    }
    c.fillStyle=['rgba(100,151,157,.13)','rgba(255,248,213,.44)','rgba(255,254,229,.71)'][depth]
    c.fill()
  }
  c.restore()
}

function drawLanding(c,cam,f) {
  const ms=f.phaseTime*1000
  if(ms>contact+540)return
  const t=Math.max(0,(ms-fallStart)/(contact-fallStart))
  const travel=t*t,approach=Math.min(travel,1)
  // Resume at the captured editor pose. Gravity acts along the original
  // vertical line above the bowl while the camera follows it back down.
  const layout=airborneLayout(confirmedHoverFrame(f))
  const end=cam.p(0,waterY,waterZ),line=end[1]
  const form=stoolForm(f.stoolSelection || f.stool),endUnit=cam.scaleAt(0,waterY,waterZ)*5.5
  // The lowest edge touches the surface at contact. Tall selections keep
  // moving below it until the last pixel of their crown has submerged.
  const unit=layout.unit*Math.pow(endUnit/layout.unit,ease(0,1,t))
  const worldY=mix(skyHeight(cam.w,cam.h),waterY,travel)
  const [worldX,worldScreenY]=cam.p(0,worldY,waterZ)
  const x=worldX+(layout.x-cam.w*.5)*(1-approach)
  // Follow the contact edge with the camera. Shrinking around the centre
  // instead would lift the underside halfway through the fall.
  const foot=form.base+.057
  const track=cam.fallTrack==null ? approach : cam.fallTrack
  const y=worldScreenY+(layout.y-cam.h*.465+foot*layout.unit)*(1-track)-foot*unit
  c.save()
  if(y+(form.top-.07)*unit<line) {
    c.save()
    if(y+(form.base+.08)*unit>=line) {
      clipAtNearRim(c,cam,f.fixtureId==null ? f.roomId||0 : f.fixtureId)
      c.beginPath();c.rect(0,0,cam.w,Math.max(0,line));c.clip()
    }
    c.translate(x,y);c.scale(unit,unit);drawForm(c,form)
    c.restore()
  }
  const splash=clamp((ms-contact)/460)
  if(splash>0 && splash<1) {
    clipAtNearRim(c,cam,f.fixtureId==null ? f.roomId||0 : f.fixtureId)
    const fade=1-ease(.38,1,splash)
    c.globalAlpha*=fade
    ground(c,cam,waterY+.4,g=>{
      oval(g,0,waterZ,4+17*splash,3+12*splash,null,'#e2fcf1',1.5)
    })
    for(let i=0;i<7;i++) {
      const angle=i*2.399
      const spread=(12+i%3*3)*splash
      const lift=(12+i%4*2.7)*4*splash*(1-splash)
      const [px,py]=cam.p(Math.cos(angle)*spread,waterY+lift,waterZ+Math.sin(angle)*spread*.6)
      const radius=cam.k*(.8+.45*(i%3))*(1-.45*splash)
      oval(c,px,py,radius,radius*1.4,'#b4edf2','#478896',.7)
    }
  }
  c.restore()
}

module.exports={ drawReveal, drawLanding, drawLaunch, drawLaunchAir, drawDescentAir, returnAir, confirmedHoverFrame, launchPose, airborneLayout, sculptTarget, hitSculpt }
