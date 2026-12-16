const {clamp,ease,mix,path,oval}=require('./ink')
const {stoolForm,drawForm}=require('./stool-form')
const {airborneLayout,confirmedHoverFrame,launchPose,drawLaunch,drawLaunchAir,drawDescentAir}=require('./reveal')
const {drawResident}=require('./summit-people')
const {drawSummitSky}=require('./summit-sky')
const {drawSkyReport}=require('./summit-report')
const {summitBeats,launchMs}=require('../summit-clock')

const reliefs=new WeakMap()
const height=320
const scaleBetween=(a,b,t)=>a*Math.pow(b/a,t)

// Use the actual filled rows, including every deposited layer. A shallow
// puddle gives a broad foothill; the middle tier of a tall form is much narrower.
function landscape(form) {
  if(reliefs.has(form))return reliefs.get(form)
  const unit=height/form.height
  const rows=[]
  for(const group of form.groups)rows.push(...group.blocks)
  const top=form.top*unit,base=form.base*unit
  const left=Math.min(...rows.map(r=>r.x))*unit,right=Math.max(...rows.map(r=>r.x+r.w))*unit
  function span(y) {
    const raw=clamp(y/unit,form.top+.00001,form.base-.00001)
    const band=rows.filter(r=>r.y<=raw && r.y+r.h>=raw)
    return [Math.min(...band.map(r=>r.x))*unit,Math.max(...band.map(r=>r.x+r.w))*unit]
  }
  // Lay one vertical line inside every occupied cross-section, including
  // the narrow tip. Overlapping deposits share a terrace at the same height.
  const levels=[...new Set(rows.flatMap(r=>[r.y,r.y+r.h]))].sort((a,b)=>a-b)
  let railLeft=left,railRight=right
  for(let i=1;i<levels.length;i++) {
    if(levels[i]-levels[i-1]<1e-7)continue
    const [l,r]=span((levels[i]+levels[i-1])*.5*unit)
    railLeft=Math.max(railLeft,l);railRight=Math.min(railRight,r)
  }
  const railX=(railLeft+railRight)*.5,landingY=base-3.2
  const people=[],ledges=[]
  for(let level=0;level<20;level++) {
    const a=(level+.48)/20.35,y=base-height*a,[l,r]=span(y)
    // Place nearby residents along the optical axis and scatter others
    // across the ledges that come into view during the wide return.
    const slots=[clamp(railX+Math.sin(level*2.4)*10,l+5,r-5),
      mix(l,r,.14+.08*(level%3)),mix(l,r,.63+.10*(level%3))]
    for(let x=l+22+(level*13%31);x<r-12;x+=46)slots.push(x)
    const visited=[]
    for(let j=0;j<slots.length;j++) {
      const shelfY=y+(j===0 ? 0 : height*.022*Math.sin(2.2*level+3*j))
      const [shelfL,shelfR]=span(shelfY)
      const x=clamp(slots[j],shelfL+2.2,shelfR-2.2)
      if(Math.abs(x-railX)<14 && Math.abs(shelfY-landingY)<12)continue
      if(visited.some(v=>Math.abs(v-x)<9))continue
      visited.push(x)
      const n=level*3+j
      const s=Math.min(.45+.10*(n%3),.048*(r-l))
      people.push([x,shelfY,s,(level+3*j)%6,n%2?-1:1,(2*level+j)%5])
    }
    for(let j=0;j<5;j++) {
      const fraction=.12+((level*31+j*17)%78)/100
      ledges.push([mix(l,r,fraction),y,Math.min(11,(r-l)*.08)*(j%3===0?1:.64),level+j])
    }
  }
  const data={form,unit,top,base,left,right,people,ledges,landing:{x:railX,y:landingY}}
  reliefs.set(form,data)
  return data
}

// The selected silhouette, ledges and people are painted in one coordinate
// system. Pitch is suggested by the ledges and passing clouds. Perspective
// within this flat relief would stretch the base relative to the crown.
function summitShot(f,p) {
  const m=landscape(stoolForm(f.stoolSelection || f.stool))
  const w=f.width,h=f.height,layout=airborneLayout(confirmedHoverFrame(f)),b=summitBeats
  const climb=clamp((p-b.pullStart)/(b.reportIn-b.pullStart))
  const altitude=(1-Math.cos(Math.PI*climb))/2
  const after=clamp((p-b.reportOut)/(1-b.reportOut))
  const groundScale=Math.min(w/48,h/75)
  const shoulderScale=clamp(w*1.35/(m.right-m.left),groundScale*.063,groundScale*.34)
  // Ease the fractional change in size over the full ascent. The widest
  // selections have the farthest to travel, so waiting near the foot
  // and pulling away at the crown makes those silhouettes rush past.
  const risingScale=scaleBetween(groundScale,shoulderScale,ease(.05,.89,climb))
  const groundY=.69*h+(m.base-m.landing.y+5.3)*groundScale
  const lipY=h*1.03
  const clearY=h*1.025+.01*w
  // Carry some velocity through the bottom crop. Braking to a stop at the
  // crop would leave a still sky before the first score digit appears.
  const travel=clearY+(height+.28*m.unit)*shoulderScale-lipY
  const u=clamp((climb-.39)/.61),exitSlope=Math.min(2.35,.52*h/travel)
  const pan=u*u*(3-2*u-exitSlope*(1-u))
  const bottom=mix(groundY,lipY,ease(0,.45,climb))+travel*pan
  const shake=2.3*Math.sin(Math.PI*clamp((p-b.impact)*b.durationMs/120))**2
  // Refocus only after the silhouette has cleared the viewport. The return
  // finishes at the exact same size and position as the confirmed selection.
  const reset=ease(b.reportIn,b.reportFull,p)
  // Let the peak re-enter at a moderate distance. Pull back on one axis
  // of attention all the way to the captured hover, without passing it
  // and then correcting in the opposite direction on the last few frames.
  const target=layout.unit/m.unit
  const glide=ease(0,1,after)
  const nearScale=mix(risingScale,target*2.3,reset)
  const zoom=scaleBetween(nearScale,target,glide)
  const cx=m.landing.x*(1-reset)
  const x=mix(w*.5,layout.x,glide)
  const bleed=.28*m.unit*zoom+.01*w
  const outbound=bottom-height*risingScale+shake
  const below=outbound+.28*m.unit*(nearScale-risingScale)
  const tip=mix(below,layout.y+m.top*target,glide)
  const tilt=1.18*ease(.012,.29,climb)*(1-ease(.41,.83,climb))
  function project(xw,yw){return [x+(xw-cx)*zoom,tip+(yw-m.top)*zoom]}
  return {terrain:m,w,h,zoom,scale:()=>zoom,project,tilt,altitude,climb,after,
    peakBelow:climb>.83 && tip>h+bleed,
    focus:ease(.73,.94,climb)*(1-ease(.015,.38,after))}
}

// The talus slopes meet the lowest filled row in world space. The near lip
// hides the foot's underside, then slips below the lens as the gaze tips up.
function drawFoothill(c,m,cam,front) {
  if(cam.after || cam.altitude>.60)return
  const w=cam.w,h=cam.h,s=cam.scale(m.base)
  const [x,y]=cam.project(m.landing.x,m.base)
  if(y-s*12>h)return
  const left=-w*.1,right=w*1.1
  c.save()
  c.globalAlpha*=1-ease(.30,.60,cam.altitude)
  if(!front) {
    const grade=c.createLinearGradient(0,y-12*s,0,y+31*s)
    grade.addColorStop(0,'#cd9c78');grade.addColorStop(.38,'#ac7656');grade.addColorStop(1,'#835647')
    path(c,['M',left,y-5*s,'Q',x-33*s,y-11*s,x-21*s,y-6*s,
      'Q',x-10*s,y-10*s,x+3*s,y-5*s,'Q',x+18*s,y-10*s,x+32*s,y-7*s,
      'Q',right-7*s,y-10*s,right,y-7*s,'L',right,h+12*s,'L',left,h+12*s,'Z'],grade,null)
  } else {
    // The curved cutbanks and tapered debris share a vanishing point
    // behind the landing. The apparent depth grows towards the lens.
    const grade=c.createLinearGradient(0,y-2*s,0,y+36*s)
    grade.addColorStop(0,'#b27d59');grade.addColorStop(.24,'#c08a66');grade.addColorStop(1,'#996749')
    path(c,['M',left,y-2*s,'Q',x-19*s,y-4.5*s,x-9*s,y-2.3*s,
      'Q',x-1*s,y+.4*s,x+9*s,y-1.7*s,'Q',x+21*s,y-5*s,x+36*s,y-1.9*s,
      'Q',right-4*s,y+.1*s,right,y-2*s,'L',right,h+12*s,'L',left,h+12*s,'Z'],grade,null)
    for(let i=-4;i<=4;i++) {
      const dx=i*13
      path(c,['M',x+dx*s,y+1.3*s,'Q',x+(dx*1.04-2)*s,y+5.4*s,x+(dx*1.63-5)*s,y+14*s,
        'Q',x+(dx*2.06-9)*s,y+21*s,x+(dx*2.6-10)*s,y+38*s,
        'Q',x+(dx*2.12-4)*s,y+20*s,x+(dx*1.65-3)*s,y+14*s,
        'Q',x+(dx*1.05+.5)*s,y+4.4*s,x+dx*s,y+1.3*s,'Z'],
        i%2===0?'rgba(116,66,49,.27)':'rgba(249,197,139,.42)',null)
    }
    for(let i=0;i<16;i++) {
      const d=2+(i*7%29),rx=s*(.35+d*.038)
      const bx=x+((i*31%101)-51)*s,by=y+d*s
      if(bx<-4*s || bx>w+4*s || by>h+4*s)continue
      oval(c,bx+rx*.35,by+rx*.24,rx*1.75,rx*.33,'rgba(112,66,50,.34)')
      path(c,['M',bx-rx,by,'L',bx-rx*.46,by-rx*.53,'Q',bx+rx*.38,by-rx*.58,bx+rx,by,
        'Q',bx+rx*.20,by+rx*.27,bx-rx,by,'Z'],i%2?'#d9a578':'#99684f',null)
    }
  }
  c.restore()
}

function drawRock(c,m,cam) {
  const origin=cam.project(0,0),s=cam.zoom*m.unit
  c.save();c.translate(...origin);c.scale(s,s);drawForm(c,m.form);c.restore()
}

// These low ledges cast a shadow inside the selected silhouette. Their
// foreshortened striations make the change from level to upward gaze readable.
function drawRockDetails(c,m,cam,time,alpha) {
  c.save();c.globalAlpha*=alpha
  for(const [x,y,r,index] of m.ledges) {
    const a=cam.project(x,y),s=cam.scale(y),rx=r*s
    if(a[0]+rx<0 || a[0]-rx>cam.w || a[1]<-8 || a[1]>cam.h+8)continue
    c.save();c.translate(...a);c.scale(rx,rx*(.21-.07*cam.tilt))
    const lean=index%2===0 ? .17 : -.12
    path(c,['M',-1,lean,'Q',-.65,-.20,-.41,-.17,'Q',-.21,-.61,.08,-.32,
      'Q',.32,-.5,.46,-.24,'L',1,-lean,'Q',.76,.10,.46,.13,
      'Q',-.13,.24,-.43,.19,'Z'],'rgba(92,46,38,.40)',null)
    path(c,['M',-.93,lean,'Q',-.59,-.26,-.41,-.17,'Q',-.21,-.61,.08,-.32,
      'L',.32,-.35,'Q',.03,-.12,-.22,-.11,'L',-.39,-.08,'Z'],'rgba(255,201,141,.72)',null)
    c.restore()
  }
  // The dolly can expose hundreds of tiny figures on a broad slope.
  // Stagger how they dissolve into the rock so no row pops in or out.
  const opacity=c.globalAlpha
  const personHeight=15/Math.min(cam.w/390,cam.h/620)
  for(let i=0;i<m.people.length;i++) {
    const [x,y,k,dress,side,pose]=m.people[i],pt=cam.project(x,y),s=k*cam.scale(y)
    if(pt[0]+10*s<0 || pt[0]-10*s>cam.w || pt[1]<-2 || pt[1]-18*s>cam.h)continue
    const threshold=5+(i*17%11)
    const detail=i%6===0 ? 1 : ease(threshold,threshold+5,s*personHeight)
    if(detail<=0)continue
    c.globalAlpha=opacity*detail
    drawResident(c,[pt[0],pt[1],s,dress,side,pose],i,time)
  }
  c.restore()
}

const cloudLips=[
  [.14,-.10,.60,-.04],[.23,.67,.59,.03],[.32,.02,.60,-.04],
  [.41,.71,.55,.02],[.51,.03,.66,.04],[.60,.62,.58,-.04],
  [.69,-.13,.63,.03],[.77,.67,.55,-.05],[.85,-.12,.51,.02]
]
function crossingClouds(c,cam) {
  const w=cam.w,h=cam.h
  for(const [level,x,width,offset] of cloudLips) {
    const y=(.45+3.45*(cam.altitude-level)+offset)*h
    if(y<-.16*h || y>h*1.11)continue
    const v=1-Math.min(1,Math.abs(cam.altitude-level)*3.3)
    c.save();c.globalAlpha*=v*ease(.05,.22,cam.climb)*(1-cam.focus)*.80
    c.translate(w*(x+width*.5),y)
    c.scale(width*w,h*.043)
    path(c,['M',-.56,.44,'Q',-.54,.17,-.44,.16,'Q',-.42,-.30,-.31,-.18,
      'Q',-.25,-.75,-.12,-.41,'Q',-.01,-1.10,.10,-.55,'Q',.22,-.76,.30,-.30,
      'Q',.41,-.41,.45,-.08,'Q',.55,-.06,.57,.18,'C',.43,.52,.14,.51,-.03,.53,
      'Q',-.33,.68,-.56,.44,'Z'],'#c2dce0',null)
    path(c,['M',-.53,.28,'Q',-.51,.15,-.44,.16,'Q',-.42,-.30,-.31,-.18,
      'Q',-.25,-.75,-.12,-.41,'Q',-.01,-1.10,.10,-.55,'Q',.22,-.76,.30,-.30,
      'Q',.41,-.41,.45,-.08,'Q',.31,-.16,.24,.0,'Q',.11,-.14,.03,.04,
      'Q',-.16,.23,-.27,.10,'Q',-.42,.36,-.53,.28,'Z'],'#fff6df',null)
    c.restore()
  }
}

const softPeaks=new WeakMap()
function softPeak(c,form,makeCanvas) {
  if(!makeCanvas)return null
  const cached=softPeaks.get(c)
  if(cached && cached.form===form)return cached.sprite
  let sprite=null
  try {
    const m=landscape(form),u=12,left=m.left/m.unit-1,top=form.top-1
    const w=Math.ceil((m.right/m.unit+1-left)*u),h=Math.ceil((form.base+1-top)*u)
    const source=makeCanvas(w,h),stamp=source.getContext('2d')
    stamp.scale(u,u);stamp.translate(-left,-top)
    drawForm(stamp,form)
    const img=makeCanvas(w,h),g=img.getContext('2d')
    // At this low spatial frequency the subpixel copies form a defocused
    // silhouette on all WeChat Canvas2D backends, including those without filter.
    // Resolve the painted layers first. Adding the individual fills would
    // overexpose all overlapping deposits as focus shifts to the sky.
    g.globalCompositeOperation='lighter'
    for(const [dx,dy,a] of [[0,0,.22],[-1,0,.13],[1,0,.13],[0,-1,.13],[0,1,.13],
      [-.8,-.8,.065],[.8,-.8,.065],[-.8,.8,.065],[.8,.8,.065]]) {
      g.globalAlpha=a;g.drawImage(source,dx*.12*u,dy*.12*u)
    }
    sprite={img,x:left*m.unit,y:top*m.unit,w:w/u*m.unit,h:h/u*m.unit}
  } catch (_) {}
  softPeaks.set(c,{form,sprite})
  return sprite
}
function drawDefocusedPeak(c,m,cam,makeCanvas) {
  const soft=softPeak(c,m.form,makeCanvas)
  if(soft) {
    const origin=cam.project(soft.x,soft.y)
    c.drawImage(soft.img,...origin,soft.w*cam.zoom,soft.h*cam.zoom)
  } else {
    const spread=cam.w*.008
    for(const [dx,dy] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]) {
      c.save();c.translate(dx*spread,dy*spread);c.globalAlpha*=.28
      drawRock(c,m,cam);c.restore()
    }
  }
}

function drawApproachSky(c,f,p) {
  const t=clamp(p/(summitBeats.impact*.86))
  if(t>=1)return
  const w=f.width,h=f.height
  const y=mix(1.13,-.18,ease(0,1,t))*h
  c.save();c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,y+.014*h)
  c.bezierCurveTo(w*.80,y-.032*h,w*.65,y+.014*h,w*.56,y)
  c.bezierCurveTo(w*.40,y-.04*h,w*.23,y-.046*h,0,y+.022*h)
  c.closePath();c.clip()
  drawLaunchAir(c,f,1,t)
  c.restore()
}

function drawImpact(c,f,m,cam,p) {
  const hit=summitBeats.impact,flight=clamp(p/hit)
  const age=clamp((p-hit)*summitBeats.durationMs/245)
  if(age>=1)return
  const [footX,footY]=cam.project(m.landing.x,m.landing.y)
  const s=cam.scale(m.landing.y)
  const rawWidth=(m.right-m.left)/m.unit
  const size=10*s/Math.max(rawWidth,m.form.height)
  const endX=footX,endY=footY-m.form.base*size
  const apex=launchPose(f,1)
  const x=mix(apex.x,endX,ease(0,1,flight)),y=mix(apex.y,endY,flight*flight)
  if(flight>.50) {
    c.save();c.globalAlpha*=ease(.5,1,flight)*(1-ease(.28,1,age))
    oval(c,footX,footY+s*.3,4.8*s,1.02*s,'rgba(71,41,45,.30)');c.restore()
  }
  if(p>=hit) {
    const burst=1-(1-age)**2
    c.save();c.globalAlpha*=1-ease(.4,1,age)
    for(let i=0;i<7;i++) {
      const angle=Math.PI*(-.94+i*.32),dx=Math.cos(angle),dy=Math.sin(angle)
      oval(c,footX+dx*(3.7+5.5*burst)*s,footY+(dy*(3.8+5.6*burst)+2*age*age)*s,
        (.32+.43*(1-age))*s,(.16+.28*(1-age))*s,i%3?'#98543d':'#f5c585')
    }
    c.restore()
  }
  // Keep the incoming silhouette intact. Dust and contact shadow carry
  // the impact as the deposit settles into the slope.
  const unit=mix(apex.unit,size,flight*flight)
  c.save();c.globalAlpha*=1-ease(.19,1,age)
  c.translate(x,y);c.rotate(apex.angle*(1-ease(0,1,flight)))
  c.scale(unit,unit)
  drawForm(c,m.form);c.restore()
}

function drawSummit(c,f,progress,makeCanvas) {
  const p=clamp(progress),w=f.width,h=f.height,time=f.time||0
  if(!(w>0 && h>0))return
  if(!p){drawLaunch(c,f,1);return}
  const cam=summitShot(f,p),m=cam.terrain,returnBlend=clamp(f.returnRoomBlend || 0)
  if(cam.climb>.18 && cam.climb<.30)softPeak(c,m.form,makeCanvas)
  c.save();c.lineCap=c.lineJoin='round'
  if(returnBlend<1) {
    c.save();c.globalAlpha*=1-returnBlend
    drawSummitSky(c,f,cam.altitude*(1-ease(.15,.96,cam.after)),makeCanvas,cam.after)
    if(cam.after>0)drawDescentAir(c,w,h,launchMs+p*summitBeats.durationMs)
    c.restore()
  }
  if(!cam.peakBelow) {
    c.save()
    drawFoothill(c,m,cam,false)
    const blur=ease(.08,.70,cam.focus)
    // Overlap the sharp and soft passes at full coverage. Complementary
    // global alpha values would let the clouds show through the rock.
    if(blur<1){c.save();c.globalAlpha*=1-ease(.48,1,blur);drawRock(c,m,cam);c.restore()}
    if(blur>0){c.save();c.globalAlpha*=ease(0,.52,blur);drawDefocusedPeak(c,m,cam,makeCanvas);c.restore()}
    drawFoothill(c,m,cam,true)
    const details=(1-ease(.08,.78,cam.focus))*(1-ease(.65,.97,cam.after))
    if(details>0) {
      drawRockDetails(c,m,cam,time,details)
      if(p>=summitBeats.impact) {
        c.save();c.globalAlpha*=details;drawImpact(c,f,m,cam,p);c.restore()
      }
    }
    c.restore()
  }
  if(p<summitBeats.impact) {drawApproachSky(c,f,p);drawImpact(c,f,m,cam,p)}
  if(cam.climb>.05 && cam.focus<1 && !cam.after)crossingClouds(c,cam)
  drawSkyReport(c,f,p,makeCanvas)
  c.restore()
}

module.exports={drawSummit,summitShot}
