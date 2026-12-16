const {line,path,oval,rounded,sparkle,ease}=require('../scene/ink')

const page='#15172a',lime='#c6fc5d',orange='#ff7742',ink='#20192e',ivory='#fffce0'
const pi=Math.PI,turn=pi*2,top=-pi/2,lap=turn/12,orbit=129
const sides=[-1,1]

function stops(g,colors){
  if(!g||!g.addColorStop)return colors[0]
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function light(c,y1,y2,...colors){
  return stops(c.createLinearGradient&&c.createLinearGradient(0,y1,0,y2),colors)
}
function rim(c,...colors){
  return stops(c.createLinearGradient&&c.createLinearGradient(-94,-133,89,125),colors)
}
function arc(c,r,a,b,color,w){
  if(b<=a)return
  c.beginPath();c.arc(0,0,r,top+a,top+b)
  c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
function ring(c,r,color,w){oval(c,0,0,r,r,null,color,w)}

function chevrons(c,color){
  for(let i=-1;i<2;i++){
    c.save();c.rotate(i*.066)
    path(c,['M',-3,-134,'L',1,-134,'L',5,-129,'L',1,-124,'L',-3,-124,
      'L',.4,-129,'Z'],color,null)
    c.restore()
  }
}

// All static details are painted once at device resolution. The active
// runner and second rail have independent laps around this same origin.
function paintTrack(c){
  c.lineCap='butt'
  oval(c,0,0,156,156,'#0c0d1b')
  ring(c,154,rim(c,'#7e83ab','#383e65','#191d38','#515477'),2.4)
  ring(c,147,rim(c,'#474e78','#222640','#1c203b','#404567'),11.6)
  ring(c,152.3,'#545a7e',.7)
  ring(c,141,'#10132d',2.6)
  ring(c,138.9,rim(c,'#7176a6','#3d4571','#545c8a'),1.5)

  // Indigo running lanes with fine painted lines and enamelled banks.
  ring(c,126,rim(c,'#484e7a','#303860','#292e56','#424770'),24)
  ring(c,133,stops(c.createRadialGradient&&c.createRadialGradient(0,0,128,0,0,139),
    ['rgba(12,18,47,0)','rgba(12,18,47,.48)','rgba(48,74,68,.54)']),10)
  ring(c,120,'rgba(124,126,189,.20)',7)
  ring(c,133,'#59618c',1.1)
  ring(c,124,'#626997',1.1)
  ring(c,117,'#242b4a',1.6)
  ring(c,138.4,'rgba(192,255,80,.15)',4.5)
  ring(c,115,'#a0accc',1.1)
  ring(c,111,'#0b0f1d',6.7)
  ring(c,110,rim(c,'#4d5370','#292e51','#50567c'),3.6)
  ring(c,107,'#0e1021',2.6)
  ring(c,104.8,'#282d48',1.35)
  oval(c,0,0,103.9,103.9,page)
  for(let i=0;i<60;i++){
    c.save();c.rotate(i*turn/60)
    if(i%5===0){
      const hot=i%15===0
      if(hot){
        rounded(c,-6.4,-152,12.8,9.4,2.3,'#18172d',null)
        rounded(c,-4.8,-151,9.6,7,1.9,orange,null)
        line(c,[-3,-150,3,-150],'#ffc081',1.2)
      }else{
        rounded(c,-1.9,-151,3.8,7.8,1.5,lime,null)
      }
    }else{
      const long=i%5===1||i%5===4
      line(c,[0,-144,0,long?-149.6:-148],long?'#a6a8cd':'#767fa9',1.9)
    }
    c.restore()
  }
  c.lineCap='round'
  for(let i=0;i<4;i++){
    const a=i*pi/2
    arc(c,138.7,a+.06,a+1.51,'#6f9558',2.7)
    arc(c,138.7,a+.06,a+1.51,lime,1.7)
    arc(c,138.7,a-.026,a+.026,orange,2)
    arc(c,154.2,a+.15,a+.46,'rgba(185,191,237,.66)',1.25)
    c.save();c.rotate(a+pi*.25)
    chevrons(c,'#8790be')
    c.restore()
    // Small recessed lane lights, with a short finish grid at the top.
    if(i){
      c.save();c.rotate(a)
      for(const x of [-5,0,5])line(c,[x,-120,x,-124],'#b0b7db',1.6)
      c.restore()
    }
  }
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    c.fillStyle=(i+j)%2?'#1b203d':'#dee4f1'
    c.fillRect(-6+4*j,-136+i*4,4,4)
  }
}

function rail(c,seconds,a,t,run,joy){
  const progress=(seconds%60)*turn/60
  if(progress>.002){
    arc(c,110,0,progress,'rgba(164,255,84,.14)',10)
    arc(c,110,0,progress,'#6e9646',5.2)
    arc(c,110,0,progress,lime,3.5)
    oval(c,110*Math.sin(progress),-110*Math.cos(progress),2.6,2.6,'#f5ffd4')
  }
  c.save();c.rotate(a)
  const energy=Math.max(run,joy)
  const breath=.5+.5*Math.sin(t*3.8)
  // Keep the light local to the track. No shadow filters or readback.
  const glow=stops(c.createRadialGradient&&c.createRadialGradient(0,-orbit,0,0,-orbit,27),
    ['rgba(231,255,119,.86)','rgba(187,255,73,.58)','rgba(186,255,85,0)'])
  if(c.createRadialGradient)oval(c,0,-orbit,27,27,glow)
  for(let i=0;i<3;i++){
    arc(c,129,-.2-i*.05-.16*energy,.12+i*.015,
      'rgba(190,255,65,'+(.05-i*.01+breath*.022)+')',10+i*6)
  }
  const tail=.45+.55*energy
  arc(c,130,-tail,-.08,'rgba(187,255,66,.24)',6)
  arc(c,130,-tail,-.08,'#b9fb48',2.3)
  arc(c,130,-tail*.87,-.1,'#efff9a',1.1)
  arc(c,136,-tail*.66,-.08,orange,2.2)
  arc(c,122,-tail*.80,-.08,lime,1.6)
  for(let i=0;i<3;i++){
    const u=(t*(1.15+run*1.5)+i*.34)%1
    const end=-.15-u*(.35+.5*energy)
    c.globalAlpha=Math.sin(u*pi)
    arc(c,122+i*6,end-.04,end,i===0?orange:ivory,2.1)
  }
  c.restore()
}

const bands={walk:'#ff7136',run:'#ff4b34',ride:'#0dd9cf',strength:'#af77ff',yoga:'#ff779b',swim:'#4199ff',ball:'#ff6430',other:'#ff8644'}
function foot(c,d,stride,run){
  c.save();c.scale(d,1)
  const lift=Math.max(0,d*stride)
  const x=8.3+1.9*run*lift,y=16.7-lift*(2.4+2.1*run)
  line(c,[5,11,x,y],ink,5)
  line(c,[5,11,x,y],ivory,2)
  c.translate(x,y);c.rotate(-lift*.34)
  path(c,['M',-4,-2,'Q',0,-5,4,-3,'Q',10,-2,8,2,
    'Q',7,5,-4,4,'Q',-6,2,-4,-2],orange,ink,2)
  line(c,[-3,2,6,1.5],ivory,1.5)
  c.restore()
}
function fist(c,d,stride,run,joy){
  c.save();c.scale(d,1)
  const pump=d*stride,x=18+run*pump-1.7*joy,y=3+(4+run)*pump*(1-joy)-13*joy
  path(c,['M',13,4,'Q',20,10-6*joy,x,y],null,ink,5.7)
  path(c,['M',13,4,'Q',20,10-6*joy,x,y],null,lime,2.6)
  c.translate(x,y)
  path(c,['M',-4,1,'Q',-6,-2,-3,-3,'Q',0,-6,3,-3,
    'Q',6,-2,4,2,'Q',2,6,-4,3,'Z'],ivory,ink,1.9)
  line(c,[-3,-1,-1,0],ink,1.2)
  c.restore()
}

function athlete(c,t,stride,run,joy,kind,look){
  const band=bands[kind]||orange
  const flick=1.3*Math.sin(t*11)
  const lean=(.08*run+.035)*look+stride*.025
  oval(c,0,3,19.6,18.3,'rgba(2,4,19,.46)')
  for(const d of sides)foot(c,d,stride,run)
  // The body stays upright around the bend. The ribbon passes behind
  // the ball when the direction of travel turns towards the viewer.
  c.save()
  c.translate(0,-1.5-(.65+run*.85)*stride*stride-2.3*joy)
  c.rotate(lean)
  const dir=look*run+1-run
  c.save();c.translate(-13*dir,-7)
  path(c,['M',0,1,'Q',-7*dir,-1,-12*dir,-3+flick,
    'L',-9*dir,2,'L',-10*dir,5+flick,'Q',-4*dir,5,0,3,'Z'],band,ink,1.7)
  c.restore()
  oval(c,0,0,17.8,17.8,light(c,-16,17,'#f6ff72','#d2fa4b','#8bce3d'),ink,2.2)
  path(c,['M',-15,4,'Q',0,22,16,2,'Q',14,16,0,16,'Q',-12,15,-15,4],
    '#7ec944',null)
  for(const d of sides){
    c.save();c.scale(d,1)
    path(c,['M',14,-7,'Q',10,2,14,8],null,ivory,1.9)
    c.restore()
  }
  path(c,['M',-17,-11,'Q',0,-16,17,-11,'L',18,-5,
    'Q',0,-9,-18,-5,'Z'],band,ink,1.9)
  path(c,['M',-15,-10,'Q',0,-14,15,-10],null,'#fff1b6',1.1)
  path(c,['M',-4,-13,'L',-8,-9,'L',-5,-9,'L',-6,-6,
    'L',0,-11,'L',-4,-11,'Z'],ivory,null)
  c.translate(1.7*look*run,0)
  const blink=ease(.981,1,Math.cos(t*1.85+.8))
  const open=(1-blink)*(1-ease(.36,.8,joy))
  for(const d of sides){
    const x=d*6.2
    oval(c,d*9.8,5,2.9,1.8,'#ff9681')
    if(open<.25)path(c,['M',x-2.4,2,'Q',x,-1.4-joy*2,x+2.4,2],null,ink,1.7)
    else{
      oval(c,x,1,2.35,open*3.1,ink)
      oval(c,x+.65,.1,.8,open*.9,ivory)
    }
  }
  const w=3.1+joy
  path(c,['M',-w,5,'Q',0,6,w,5,'Q',0,12+2*joy,-w,5],'#c23955',ink,1.5)
  c.restore()
  for(const d of sides)fist(c,d,stride,run,joy)
}

function celebrate(c,age,a){
  if(age<0||age>=.9)return
  const u=age/.9
  c.save();c.rotate(a)
  c.globalAlpha*=ease(0,.16,age)*(1-ease(.48,.9,age))
  for(let i=0;i<12;i++){
    c.save();c.rotate(sides[i%2]*(.14+(2*u-u*u)*(.24+(i*11%17)*.044)))
    const r=orbit-16+((i*17)%33)+4*Math.sin(u*7+i)
    if(i%3===0)sparkle(c,0,-r,3.8,ivory,null)
    else{
      c.translate(0,-r);c.rotate(u*6+i)
      line(c,[-2,0,2,0],i%3===1?lime:orange,2.8)
    }
    c.restore()
  }
  c.restore()
}

// Prefer the WeChat node's own animation clock. HTML canvas supplies
// its clock and offscreen surfaces through its owning window instead.
function createDial(node,width,height,platform,density){
  const ratio=Math.max(1,Math.min(3,density||1))
  const w=node.width=Math.round(width*ratio),h=node.height=Math.round(height*ratio)
  const ctx=node.getContext('2d'),unit=Math.min(w,h)/320
  const doc=node.ownerDocument
  const scheduler=node.requestAnimationFrame?node:
    platform&&platform.requestAnimationFrame?platform:doc&&doc.defaultView
  const raf=scheduler&&scheduler.requestAnimationFrame&&scheduler.cancelAnimationFrame
  const request=fn=>raf?scheduler.requestAnimationFrame(fn):setTimeout(fn,16)
  const cancel=id=>raf?scheduler.cancelAnimationFrame(id):clearTimeout(id)

  function setup(c){
    c.translate(w/2,h/2)
    c.scale(unit,unit)
    c.lineCap=c.lineJoin='round'
  }
  let base=null
  try{
    const surface=platform&&platform.createOffscreenCanvas?
      platform.createOffscreenCanvas({type:'2d',width:w,height:h}):doc&&doc.createElement('canvas')
    if(surface&&surface!==node){
      if(surface.width!==w)surface.width=w
      if(surface.height!==h)surface.height=h
      const c=surface.getContext('2d')
      setup(c);paintTrack(c)
      base=surface
    }
  }catch(_){/* Fall back to the page canvas. */}

  let visible=false,dead=false,id=null,last=0,kind='walk',t=0,phase=.25
  let running=false,anchor=0,stamp=0,previous=-1,energy=0
  let correction=0,correctedAt=-1,partyAt=-2
  function elapsed(now){
    return anchor+(running?Math.max(0,now-stamp)*.001:0)
  }
  function position(seconds){
    return seconds*lap+correction*(1-ease(0,.48,t-correctedAt))
  }
  function paint(now,dt){
    t+=dt
    const seconds=elapsed(now),age=t-partyAt
    const joy=ease(0,.21,age)*(1-ease(.23,.63,age))
    energy+=((running?1:0)-energy)*Math.min(1,dt*9)
    const pace=seconds>0?2.8:5.5
    phase+=(pace+(13.4-pace)*energy)*dt
    const stride=Math.sin(phase)
    const a=position(seconds)+(seconds===0&&!running ? .02*stride : 0),look=Math.cos(a)
    ctx.clearRect(0,0,w,h)
    ctx.save()
    if(base){
      try{ctx.drawImage(base,0,0,w,h)}catch(_){base=null}
    }
    setup(ctx)
    if(!base)paintTrack(ctx)
    rail(ctx,seconds,a,t,energy,joy)
    celebrate(ctx,age,a)
    ctx.translate(orbit*Math.sin(a),-orbit*look)
    athlete(ctx,t,stride,energy,joy,kind,look)
    ctx.restore()
  }
  function tick(){
    if(!visible)return
    id=request(tick)
    const now=Date.now(),ms=now-last
    const live=running||energy>.1||t-partyAt<.9||t-correctedAt<.48
    if(last&&ms>=0&&ms<(live?12:anchor?48:29))return
    paint(now,last?Math.min(.07,Math.max(0,ms/1000)):0)
    last=now
  }
  function pause(){
    visible=false
    if(id!=null)cancel(id)
    id=null;last=0
  }
  function set(next,on,seconds,celebrated=false){
    if(dead)return
    if(bands[next])kind=next
    const now=Date.now(),sample=Number.isFinite(seconds)?Math.max(0,seconds):elapsed(now)
    const current=elapsed(now)
    // Parent ticks carry whole seconds. Do not rewind the animation by a
    // fraction of a second on every tick or when pausing mid-stride.
    if(previous<0||running!==!!on||sample!==previous){
      const before=position(current)
      const aligned=current>=sample-.1&&current<sample+1
      anchor=aligned&&(on||sample>0)?current:sample
      stamp=now
      running=!!on
      previous=sample
      if(!visible||!last){
        correction=0;energy=running?1:0
      }else if(Math.abs(anchor-current)>.001){
        const delta=before-anchor*lap
        correction=Math.atan2(Math.sin(delta),Math.cos(delta))
        correctedAt=t
      }
    }
    if(celebrated)partyAt=t
  }
  return {
    resume(){if(!dead&&!visible){visible=true;tick()}},
    pause,
    dispose(){pause();base=null;dead=true},
    set
  }
}
module.exports={createDial}
