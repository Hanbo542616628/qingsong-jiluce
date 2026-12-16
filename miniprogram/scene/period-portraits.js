const {clamp,ease}=require('./ink')
const {stitch,guide}=require('./period-stitch')
const {onPortrait,framing}=require('./period-hit')

// Full-resolution artwork is only mounted in this mode. The upper swipe
// and the symptom gesture never share a direction lock or a stored value.
const {names}=require('./period-themes')
const wrap=n=>((n%names.length)+names.length)%names.length
const mount=()=>require.async('../periodArt/marker')
const mountDream=()=>require.async('../periodDream/marker')

function portraits(node,width,height,initial=0,load=mount,loadDream=mountDream){
  const pictures=new Map(), pending=new Map(),retry=new Map()
  const waiting=new Set()
  // Every restored surface leaves room for the same full-size print. Keep
  // the print in illustration units on short phones and cap it on tall ones.
  const frames=names.map((_,index)=>framing(index,width,height))
  const {scale}=frames[0]
  const size=Math.min(width*.39,height*.195,scale*320)
  let dreamReady=false,dreamLoading=false,dreamRetry=0
  let disposed=false,module=null,mounting=false,retryAt=0
  let center=wrap(initial),position=center,settling=null,dragging=false,origin=center
  let prompt=null,shown=null
  const nearby=id=>wrap(id-center+1)<3
  function requestDream(id){
    waiting.add(id)
    if(dreamLoading || Date.now()<dreamRetry)return
    dreamLoading=true
    Promise.resolve().then(loadDream).then(()=>{
      if(disposed)return
      dreamReady=true
      for(const key of waiting)if(nearby(key)||dragging||settling)prepare(key)
      waiting.clear()
    }).catch(()=>{dreamLoading=false;dreamRetry=Date.now()+3500})
  }
  function prepare(id){
    id=wrap(id)
    if(disposed || !module || pending.has(id) || pictures.has(id) || retry.get(id)>Date.now())return
    if(id>=6 && !dreamReady)return requestDream(id)
    const image=node.createImage()
    pending.set(id,image)
    function finish(ok){
      image.onload=image.onerror=null
      if(disposed || pending.get(id)!==image)return
      pending.delete(id)
      if(!nearby(id) && !dragging && !settling)return
      if(ok)pictures.set(id,image)
      else retry.set(id,Date.now()+3500)
      if(ok && id===wrap(center))prefetch()
    }
    image.onload=()=>finish(true)
    image.onerror=()=>finish(false)
    try{image.src=(id<6?'/periodArt/':'/periodDream/')+names[id]+'.jpg'}catch(_){finish(false)}
  }
  function prefetch(){
    prepare(center-1)
    prepare(center+1)
  }
  function open(){
    if(mounting || disposed || module || Date.now()<retryAt)return
    mounting=true
    Promise.resolve().then(load).then(m=>{
      if(disposed)return
      if(!m || typeof m.render!=='function')throw Error('Portrait art not ready')
      module=m
      prepare(center)
    }).catch(()=>{mounting=false;module=null;retryAt=Date.now()+3500})
  }
  open()
  function trim(){
    for(const key of pictures.keys()){
      if(!nearby(key))pictures.delete(key)
    }
  }
  function themeDrag(offset){
    prompt=null
    if(!dragging){
      origin=shown==null?position:shown
      settling=null
      dragging=true
    }
    position=origin-clamp(offset,-1,1)
    prepare(Math.floor(position))
    prepare(Math.ceil(position))
  }
  function themeEnd(index){
    prompt=null
    const direction=wrap(center+1)===index?1:wrap(center-1)===index?-1:0
    center+=direction
    dragging=false
    const from=shown==null?position:shown
    const delta=center-from
    // Many fast strokes may finish while native decoding is still in flight.
    // Start from the last painted position, including on a cancelled drag.
    settling={start:null,from,span:.19+.175*Math.min(1,Math.abs(delta))}
    prepare(center)
    prefetch()
  }
  function panel(c,id,shift,frame){
    const {amount,color,lift,dx,dy,hint}=frame
    const image=pictures.get(id)
    c.save()
    c.translate(shift,0)
    c.beginPath()
    c.rect(0,0,width,height)
    c.clip()
    if(!image){
      c.fillStyle='#ffe4c7'
      c.fillRect(0,0,width,height)
      if(module)prepare(id)
      c.restore()
      return
    }
    const {left,top,scale:s}=frames[id]
    c.save()
    c.translate(left,top);c.scale(s,s)
    try{
      c.drawImage(image,0,0,887,1774)
    }catch(_){
      pictures.delete(id)
      c.restore()
      c.restore()
      prepare(id)
      return
    }
    const [u,v,angle,material]=module.render(c,id,frame)
    c.restore()
    const x=left+s*u,y=top+s*v
    const pulse=hint?hint.pulse:0
    // Preview the stitch only. Even a first visit with no previous samples
    // can demonstrate both axes without manufacturing a saved observation.
    let n=amount,shade=color
    if(hint){
      if(hint.vertical){
        n=amount?clamp(amount+hint.y/11*.86,1,3):pulse*(hint.y>0?1.9:1)
        if(!shade)shade=2*pulse
      }else{
        const example=hint.x>0?2.9:1
        shade=color?clamp(color+hint.x/14*.9,1,3):pulse*example
        if(!n)n=pulse
      }
    }
    const rise=Math.max(lift,.73*pulse)
    stitch(c,x,y,size,angle,n,shade,rise,hint?hint.x*.72:dx,hint?hint.y*.72:dy,material)
    if(hint){
      // Leave the entire three-drop span visible through both strokes.
      // Account for the fingertip halo and the cuff at maximum extension.
      const edge=x+size*.45+4
      const hand=Math.min(width*.28,height*.164,(width-edge)/1.26,114)
      guide(c,edge+.52*hand,Math.min(y-.94*hand,height*.705-1.58*hand),hand,hint)
    }
    c.restore()
  }
  function paint(c,frame){
    if(disposed)return
    if(!module)open()
    const {time}=frame
    if(settling){
      // Keep the previous frame visible if a fling overtook the prefetch.
      // A partially loaded panel must never flash into a running transition.
      const from=settling.from
      let ready=true
      for(let id=Math.floor(Math.min(from,center));id<=Math.ceil(Math.max(from,center));id++){
        if(!pictures.has(wrap(id))){prepare(id);ready=false}
      }
      if(!ready && shown!=null){
        // If a skipped intermediate image failed during a fast sequence,
        // resolve directly to the requested, already decoded neighbour.
        if(pictures.has(wrap(center)) && Math.abs(center-shown)>1){
          position=center
          settling=null
          return paint(c,frame)
        }
        settling.start=null
        settling.from=shown
        return
      }
      if(settling.start===null)settling.start=time
      const dt=(time-settling.start)/settling.span
      position=center+(settling.from-center)*Math.pow(1-clamp(dt),3)
      if(dt>=1){position=center;settling=null}
    }
    // The invitation peeks into a *loaded* neighbour. It never advances
    // the carousel's index or triggers a journal/selection write.
    let peek=0,alpha=0
    if(prompt && prompt.at===null && pictures.has(wrap(center)))prompt.at=time+prompt.delay
    if(prompt && prompt.at!==null && !frame.hint && !settling && !dragging && pictures.has(wrap(center+1))){
      const age=time-prompt.at
      if(age>=1.15)prompt=null
      else if(age>=0){
        peek=ease(.12,.58,age)*(1-ease(.62,.95,age))
        alpha=ease(0,.16,age)*(1-ease(.8,1.08,age))
      }
    }
    const next=position+peek*.119
    const index=Math.floor(next)
    const shift=-Math.round(width*(next-index))
    if(shown!=null){
      const missing=shift>-width && !pictures.has(wrap(index))?index:
        shift<0 && !pictures.has(wrap(index+1))?index+1:null
      if(missing!==null){prepare(missing);return}
    }
    if(shift>-width)panel(c,wrap(index),shift,frame)
    if(shift<0)panel(c,wrap(index+1),shift+width,frame)
    if(pictures.has(wrap(index)))shown=next
    if(!settling && !dragging && pictures.size>3)trim()
    if(alpha>0){
      const hand=Math.min(width*.25,height*.14,98)
      guide(c,Math.min(width-.47*hand,prompt.x+prompt.size*.83),prompt.y+prompt.size-.65*hand,hand,
        {vertical:false,x:-14*peek,y:0,pulse:peek,alpha})
    }
  }
  // The visible panel may lag the saved index while decoding or settling.
  // Transform the contact into the same panel coordinates used to paint it.
  function hit(x,y){
    if(shown==null || disposed)return false
    const index=Math.floor(shown)
    const local=x+Math.round(width*(shown-index))
    return local>=width?onPortrait(wrap(index+1),local-width,y,width,height):
      onPortrait(wrap(index),local,y,width,height)
  }
  function close(){
    disposed=true
    pending.forEach(image=>{image.onload=image.onerror=null})
    waiting.clear();pending.clear();pictures.clear();module=null
  }
  return {paint,themeDrag,themeEnd,close,hit,ready:()=>pictures.has(wrap(center)),
    handle(x,y,recording,size=52){prompt={x,y,size,at:null,delay:recording?5.35:.8}},
    stopPeek(){prompt=null}}
}
module.exports={portraits}
