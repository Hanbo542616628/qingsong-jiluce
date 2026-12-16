const {ease}=require('../scene/ink')
const track=require('./art-track')
const kitchen=require('./art-kitchen')

const speeds={walk:4,run:8.6,ride:7.2,strength:3.2,yoga:2.4,swim:5.1,ball:6.6,other:5.4}

function createArt(node,width,height,platform,pixelRatio,mode){
  const scene=mode==='food'?kitchen:track
  const ratio=Math.min(pixelRatio||1,2.5,Math.sqrt(1050000/(width*height)))
  const w=node.width=Math.round(width*ratio),h=node.height=Math.round(height*ratio)
  const ctx=node.getContext('2d')
  const viewH=390*height/width,sy=Math.max(.73,Math.min(1.17,viewH/310))
  const menu=platform&&platform.getMenuButtonBoundingClientRect&&platform.getMenuButtonBoundingClientRect()
  const header=menu&&menu.top>0?menu.top+54:Math.min(100,height*.32)
  const base=viewH-34*sy
  // The hat and fists both clear the mode bar, even at the jump apex.
  const size=Math.max(.45,Math.min(1.16,(base-header*390/width)/(mode==='food'?202:181)))
  let backdrop=null
  // Keep the scenery anchored to the tabletop / ground. Extra height
  // reveals sky or wall. The actor always scales uniformly.
  function background(c){
    c.save()
    c.scale(w/390,h/viewH)
    c.translate(0,viewH-310*sy)
    c.scale(1,sy)
    c.lineJoin=c.lineCap='round'
    scene.paint(c)
    c.restore()
  }
  try{
    const canvas=platform.createOffscreenCanvas({type:'2d',width:w,height:h})
    if(canvas && canvas!==node){
      background(canvas.getContext('2d'))
      backdrop=canvas
    }
  }catch(_){/* Older clients paint the same scene onto the page canvas. */}

  let kind=mode==='food'?'breakfast':'walk',speed=speeds.walk
  let running=false,disposed=false,request=null,last=0,t=0,phase=.6,started=-10,from=0,hop=0
  function frame(){
    if(backdrop){
      try{ctx.drawImage(backdrop,0,0,w,h)}catch(_){backdrop=null}
    }
    if(!backdrop)background(ctx)
    const age=t-started
    hop=(from+(1-from)*ease(0,.25,age))*(1-ease(.25,.65,age))
    ctx.save()
    ctx.scale(w/390,h/viewH)
    ctx.lineJoin=ctx.lineCap='round'
    ctx.translate(195,base)
    ctx.scale(size,size)
    scene.move(ctx,t,phase,hop,age,kind)
    ctx.restore()
  }
  function tick(){
    if(!running)return
    request=node.requestAnimationFrame(tick)
    const now=Date.now()
    const step=last?Math.min(.05,Math.max(0,(now-last)/1000)):0
    if(last && step>0 && step<.012)return
    last=now
    t+=step
    speed+=((speeds[kind]||5.4)-speed)*Math.min(1,step*8)
    phase+=step*speed
    frame()
  }
  function pause(){
    running=false
    if(request!=null)node.cancelAnimationFrame(request)
    request=null;last=0
  }
  return {
    resume(){if(!running&&!disposed){running=true;tick()}},
    pause,
    dispose(){pause();disposed=true;backdrop=null},
    set(next,celebrate){
      if(next)kind=next
      if(celebrate){started=t;from=hop}
    }
  }
}
module.exports={createArt}
