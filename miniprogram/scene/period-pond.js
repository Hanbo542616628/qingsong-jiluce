const {ease,mix,path}=require('./ink')
const CUE_DELAY=.8

// Two short nudges on each axis. The persisted values never participate in
// the hint and the actual finger takes over on the first touch.
function cue(seconds){
  if(seconds<0)return null
  const t=seconds%11
  const vertical=t>=2.5,local=t-(vertical?2.5:0)
  if(local>1.85)return null
  const phase=local%1
  const pulse=ease(0,.32,phase)*(1-ease(.37,.68,phase))
  if(pulse<.001)return null
  const d=(local<1?1:-1)*pulse
  return {vertical,pulse,alpha:ease(0,.14,phase)*(1-ease(.49,.68,phase)),x:vertical?0:d*14,y:vertical?d*11:0}
}
function arrows(c,hint){
  if(!hint)return
  c.save()
  c.globalAlpha*=hint.pulse
  c.translate(0,-77)
  if(hint.vertical)c.rotate(Math.PI/2)
  for(const d of [-1,1]){
    c.save()
    c.translate(d*((hint.vertical?98:152)+hint.pulse*7),0)
    c.scale(d,1)
    path(c,['M',-5,-11,'L',7,0,'L',-5,11],null,'#552f42',10)
    path(c,['M',-5,-11,'L',7,0,'L',-5,11],null,'#fff4cb',5)
    c.restore()
  }
  c.restore()
}
const {paintGarden,gardenBreeze}=require('./period-garden')
const {drawBloom}=require('./period-bloom')
const artwork=require('./period-portraits')

// Match the room renderer's device coordinates. The landscape is painted
// once per size. Only the character, its reflection and wind are live.
function pond(node,width,height,platform,density,started,initialLevel,initialPain=0,ended=false,initialColor=0,initialTheme=0){
  const ctx=node.getContext('2d')
  const scale=Math.min(density || 1,2.3,Math.sqrt(1480000/(width*height)))
  const w=node.width=Math.round(width*scale),h=node.height=Math.round(height*scale)
  const warm=typeof node.createImage==='function'?artwork.portraits(node,width,height,initialTheme):null
  let garden
  if(!warm)try{
    const layer=platform.createOffscreenCanvas({type:'2d',width:w,height:h})
    const c=layer.getContext('2d')
    c.scale(w/width,h/height)
    paintGarden(c,width,height)
    garden=layer
  }catch(_){}
  ctx.scale(w/width,h/height)
  ctx.lineJoin=ctx.lineCap='round'
  const unit=Math.min(width/390,height/740)
  let amount=initialLevel || 0,pain=initialPain || 0,color=initialColor || 0,x=0,y=0,lift=0
  let anim={amount,pain,color,x,y,toAmount:amount,toPain:pain,toColor:color,at:-1}
  let preview=started || ended,hintAt=CUE_DELAY,drag=null
  let active=+started,from=active,target=active,changeAt=-2,tap=-2,burst=0,burstFrom=0
  let time=0,last=0,request=null,running=false,ending=false,swapping=false
  function paint(){
    if(garden){
      try{ctx.drawImage(garden,0,0,width,height)}catch(_){garden=null}
    }
    if(!warm && !garden)paintGarden(ctx,width,height)
    active=mix(from,target,ease(0,.58,time-changeAt))
    if(drag){
      amount=drag.liveAmount || 0;color=drag.liveColor || 0
      pain=mix(anim.pain,anim.toPain,ease(0,.23,time-anim.at))
      x=drag.dx;y=drag.dy
    }else{
      const blend=ease(0,.23,time-anim.at)
      amount=mix(anim.amount,anim.toAmount,blend)
      pain=mix(anim.pain,anim.toPain,blend)
      color=mix(anim.color,anim.toColor,blend)
      x=anim.x*(1-blend);y=anim.y*(1-blend)
    }
    const age=time-tap
    burst=mix(burstFrom,1,ease(0,.18,age))*(1-ease(.18,.84,age))
    // Start the complete first stroke after the artwork is visible. A slow
    // decode must not consume the lead-in or revive a dismissed hint.
    if(warm && preview){
      if(!warm.ready())hintAt=null
      else if(hintAt===null)hintAt=time+CUE_DELAY
    }
    const hint=preview && !swapping && hintAt!==null?cue(time-hintAt):null
    if(warm){
      const rise=drag?1:0
      lift=mix(lift,rise,Math.min(1,dt*(drag?22:13)))
      if(Math.abs(rise-lift)<.005)lift=rise
      warm.paint(ctx,{time,burst,amount,pain,color,dx:x,dy:y,lift,hint})
      return
    }
    gardenBreeze(ctx,width,height,time,active,burst)
    ctx.save()
    ctx.translate(width*.5,height*.566+unit*29*(1-ease(0,.42,time)))
    ctx.scale(unit,unit)
    drawBloom(ctx,time,active,burst,amount||1,ending,pain||1,hint?hint.x:x,hint?hint.y:y,color||2)
    arrows(ctx,hint)
    ctx.restore()
  }
  let dt=0
  function tick(){
    if(!running)return
    request=node.requestAnimationFrame(tick)
    const now=Date.now()
    if(last && now>=last && now-last<10)return
    dt=last? Math.max(0,Math.min(.05,(now-last)/1000)):0
    time+=dt
    last=now
    paint()
  }
  function pause(){
    running=false
    if(request!=null)node.cancelAnimationFrame(request)
    request=null;last=0
  }
  return {
    resume(){if(!running){running=true;tick()}},
    pause,
    hit:warm && warm.hit,
    handle(x,y,size){if(warm)warm.handle(x,y,started||ended,size)},
    stopPeek(){if(warm)warm.stopPeek()},
    stopHint(){preview=false;if(warm)warm.stopPeek()},
    drag(sample){preview=false;drag=sample},
    themeDrag(offset){swapping=true;if(warm)warm.themeDrag(offset)},
    themeEnd(index){
      if(warm)warm.themeEnd(index)
      swapping=false
      if(preview)hintAt=time+CUE_DELAY
    },
    set(on,value,action,nextPain=0,finished=false,nextColor=0){
      if(action && warm)warm.stopPeek()
      const starting=on && !target
      if(target!==+on){
        from=active;target=+on;changeAt=time
      }
      if(starting)preview=true
      if((!on && !finished) || action==='flow')preview=false
      if(preview && (starting || action))hintAt=time+CUE_DELAY
      if(drag || anim.toAmount!==(value || 0) || anim.toPain!==nextPain || anim.toColor!==nextColor){
        anim={amount,pain,color,x,y,toAmount:value || 0,toPain:nextPain,toColor:nextColor,at:time}
      }
      drag=null
      if(action){
        burstFrom=burst
        tap=time
        ending=action==='end'
      }
    },
    dispose(){pause();garden=null;if(warm)warm.close()}
  }
}
module.exports={pond,cue,CUE_DELAY}
