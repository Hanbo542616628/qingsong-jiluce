const {ease,clamp,line,oval,path,mix}=require('./ink')
const nature=require('./panoramas-a')
const holidays=require('./festive-panorama')
const {regularCount}=require('./rooms')
const landmarks=require('./panoramas-b')
const {floorTone}=require('./location-ground')
const {hangingAccent}=require('./festival-decor')
const {shot,projection,idleScale}=require('./camera')
const {beats}=require('../exit-beats')

// x=380 is the tank wall. Negative x continues around the side to the
// scenery facing the seated viewer. Keep the front artwork in its own units.
const width=760,height=360,side=1024,stripWidth=width+side
const sky=[null,'#369ed6','#a35069','#24162b','#2e7771','#7ccec0',
  '#447eb3','#100e2b','#9df0e2','#9593b2','#34243b','#122048','#45214c','#f28aa6']

function drawStrip(ctx,id) {
  ctx.lineCap=ctx.lineJoin='round'
  const artist=id>=regularCount ? holidays : [1,2,4,5,9].includes(id) ? nature : landmarks
  artist.paint(ctx,id)
}

// Retain just the current panorama. During a swipe the two full source
// screens already live in createSwipeCache. Reuse the same backing store.
function createLandscape(makeCanvas,pixelScale) {
  const scale=Math.min(2,Math.max(1,pixelScale))
  let image,paintedId,disabled=false,extent
  function prime(id,w,h) {
    if(disabled)return false
    try {
      // A seated swipe changes the location while the distant strip is out
      // of frame. Paint its full width before the first visible pivot pixel.
      const needed=w && h ? turnTrack(w,h).extent : side
      if(!image || extent<needed){
        extent=needed
        image=makeCanvas(Math.round((width+extent)*scale),Math.round(height*scale))
        paintedId=null
      }
      if(paintedId!==id){
        paintedId=null
        const g=image.getContext('2d'),sx=image.width/(width+extent)
        g.setTransform(sx,0,0,image.height/height,extent*sx,0)
        g.clearRect(-extent,0,width+extent,height)
        drawStrip(g,id)
        paintedId=id
      }
      return true
    }catch(_){
      disabled=true
      image=null
      return false
    }
  }
  function paint(ctx,id,left=-side,right=width,cam){
    if(!disabled){
      try{
        if(!prime(id,cam && cam.w,cam && cam.h))return drawStrip(ctx,id)
        const sx=image.width/(width+extent)
        // Crop to the visible columns with a bilinear gutter. Keep subpixel
        // travel in the destination transform instead of rounding the pan.
        const start=Math.max(0,Math.floor((left+extent)*sx)-2)
        const end=Math.min(image.width,Math.ceil((right+extent)*sx)+2)
        ctx.drawImage(image,start,0,end-start,image.height,start/sx-extent,0,(end-start)/sx,height)
        return
      }catch(_){
        disabled=true
        image=null
      }
    }
    drawStrip(ctx,id)
  }
  paint.prime=prime
  return paint
}

function breeze(c,id,t){
  if(id>=regularCount)return holidays.breeze(c,id,t)
  if(id===1 || id===9) {
    const phase=(t*11)%820
    for(let i=0;i<3;i++){
      const x=(phase+275+31*i)%820-30,y=84-i*10+6*Math.sin(.7*t+i)
      const rise=3+3*Math.sin(t*3.6+i)
      path(c,['M',x-10,y-rise,'Q',x-4,y-5,x,y,'Q',x+5,y-6,x+11,y-rise],null,'#414450',1.7)
    }
  }else if(id===4 || id===6 || id===8 || id===10){
    const count=id===6?39:17
    const rising=id===8 || id===10
    for(let i=0;i<count;i++){
      const wave=Math.sin(t*1.4+i*17)
      const u=(i*87+t*(id===4?7:17+i%5*3))%304
      const x=(i*223+54)%724+wave*9,y=rising?304-u:u
      const r=id===8?2+i%4:.9+i%3*.56
      c.globalAlpha=.86*ease(0,45,u)*(1-ease(262,302,u))
      if(id===8)oval(c,x,y,r,r,'rgba(187,250,249,.11)','#d1fff2',.93)
      else oval(c,x,y,r,r,id===10?'#ffc451':id===4?'#fff788':'#ffffff',null)
    }
  }else if(id===5){
    for(let i=0;i<7;i++){
      const x=320+i*23+7*Math.sin(t+i),y=175+14*i
      path(c,['M',x,y,'Q',x+10,y+3,x+21,y],null,'#dcfff1',1.45)
    }
  }else if(id===7){
    for(let i=0;i<7;i++){
      const x=i*99+62,y=23+i*57%108,r=2+1.6*Math.sin(i+t*1.65)
      if((x-341)**2+(y-85)**2<72**2)continue
      line(c,[x-r,y,x+r,y],'#ffebc8',1);line(c,[x,y-r,x,y+r],'#ffebc8',1)
    }
  }else if(id===3){
    for(let i=0;i<14;i++){
      const x=(i*173)%700+30+Math.sin(t+i)*5,y=102+((i*103)%120)+Math.sin(t*1.2+i)*5
      oval(c,x,y,1,1,'rgba(255,225,153,.56)',null)
    }
  }else if(id===2){
    for(let i=0;i<5;i++){
      const x=(t*21+i*173)%940-132,y=266+11*i
      path(c,['M',x,y,'Q',x+23,y-6,x+61,y-4,'Q',x+38,y-3,x,y],'#ffd98c',null)
    }
  }
}

function bandGeometry(cam,turning,progress){
  const angle=Math.atan2(cam.sa,cam.ca)
  const sideView=ease(.27,Math.PI,angle)
  const distance=175+190*(turning ? 1.65*sideView : Math.max(0,.65-cam.ca))
  const projected=cam.p(-distance*cam.sa,0,-distance*cam.ca)[1]
  let bottom,zoom
  if(turning){
    // The camera already tilts as we stand. Subtracting a second screen
    // height from this projection left a blank floor, then swept the entire
    // horizon in from above. Ease only its first contact with the top edge.
    const lip=.145*cam.h
    const rounded=projected<lip ? Math.max(0,projected+lip)**2/(4*lip) : projected
    bottom=rounded*ease(beats.swingEnd,.47,progress)
    // From the side to the bowl the far scenery recedes monotonically.
    // Its end scale must equal the ordinary front shot on every aspect.
    const endK=Math.min(cam.w/171,cam.h/275)
    const endZoom=1+.38*clamp(endK/idleScale(cam.w,cam.h,Math.sin(.27))-1,0,1.5)
    zoom=mix(endZoom,1.31,sideView)
  }else{
    bottom=projected-Math.max(0,cam.st-.57)*cam.h*1.72
    zoom=1+.38*clamp(cam.k/idleScale(cam.w,cam.h,cam.sa)-1,0,1.5)
  }
  const size=Math.max(cam.w/650,cam.h/811,Math.min(cam.w/390,cam.h/670))*zoom
  const travel=Math.min(126,(width-cam.w/size)/2-2)
  return {bottom,size,travel}
}

// Anchor the front view at the lid. Working backwards, cast a ray through
// the ground/painting join and project that *same* ground mark in the next
// camera. Average the two directions to include translation and lens changes.
// This table is a function of the viewport and authored shot, not frame rate.
let lastTrack
function turnTrack(w,h){
  if(lastTrack && lastTrack.w===w && lastTrack.h===h)return lastTrack
  const points=[],steps=96
  let previous,offset,extent=0
  for(let i=0;i<=steps;i++){
    const progress=beats.turnEnd-(beats.turnEnd-beats.swingEnd)*i/steps
    const state=shot({phase:'exit',progress,width:w,height:h,interactiveStool:true})
    const cam=projection(state.cam,w,h)
    const {bottom,size,travel}=bandGeometry(cam,true,progress)
    const [x,z]=cam.floorAt(w/2,bottom)
    if(previous){
      const forward=(cam.p(previous.x,0,previous.z)[0]-w/2)/size
      const reverse=(w/2-previous.cam.p(x,0,z)[0])/previous.size
      offset+=(forward+reverse)/2
    }else offset=travel*cam.sa
    points.push(offset)
    extent=Math.max(extent,offset+w/(2*size)-width/2)
    if(bottom<=0)break
    previous={cam,x,z,size}
  }
  lastTrack={w,h,points,steps,extent:Math.min(side,Math.ceil(extent)+4)}
  return lastTrack
}

function turnOffset(cam,progress){
  // The head lifts before yaw starts. Index by pose so that even a run of
  // identical bearings has a well-defined ground anchor.
  const {points,steps}=turnTrack(cam.w,cam.h)
  const t=clamp((beats.turnEnd-progress)*steps/(beats.turnEnd-beats.swingEnd),0,points.length-1)
  const i=Math.min(Math.floor(t),points.length-2)
  return mix(points[i],points[i+1],t-i)
}

// Project a distant band on the same bearing as the walking camera. As the
// eye dips over the knees, the band moves up and out of the viewport.
function landscape(c,cam,id,time,paint=drawStrip,festival,frame){
  const progress=frame && frame.progress || 0
  const turning=frame && frame.phase==='exit' && progress<=beats.turnEnd
  const entry=frame && (frame.phase==='enter' || frame.phase==='rewind')
  const approach=frame && frame.phase==='rewind' ? 1-progress : progress
  // The lowered shoulder is already facing the floor. Don't let the far
  // strip peek back in as the orbit passes the side of the bowl.
  if((entry && approach>=.31) || (turning && progress<=beats.swingEnd))return
  const band=bandGeometry(cam,turning,progress)
  const {size,travel}=band
  const bottom=entry ? band.bottom*(1-ease(.15,.31,approach)) : band.bottom
  if(bottom<=0)return
  const top=bottom-height*size
  const offset=turning ? turnOffset(cam,progress) : travel*cam.sa
  const center=width/2-offset,half=cam.w/(2*size)
  c.save()
  if(top>0){
    c.fillStyle=sky[id]
    c.fillRect(-1,-1,cam.w+2,top+3)
  }
  c.translate(cam.w/2-center*size,top)
  c.scale(size,size)
  c.beginPath();c.rect(-side,0,stripWidth,height);c.clip()
  paint(c,id,center-half,center+half,cam)
  breeze(c,id,time)
  c.restore()
  // The last few pixels are all the same colour as the ground. Bridge
  // fractional clipped edges on native vector and offscreen paths alike.
  c.fillStyle=floorTone[id]
  // Let the extra pixel of overlap enter with the band. Painting a whole
  // scanline at first contact makes a bright seam blink at the top edge.
  c.fillRect(-1,bottom-2,cam.w+2,2+Math.min(1,bottom))
  // Let the distant end of the projected ground recede into the painted
  // horizon. Fade in the overlap continuously as the eye lifts, including
  // the frames where the panorama has only just entered the top edge.
  if(c.createLinearGradient){
    const bank=id===1 || id===5
    const band=Math.min(cam.h*(bank ? .032 : .04+.065*clamp(cam.lens*180)),bottom*.48)
    if(band>0){
      const haze=c.createLinearGradient(0,bottom,0,bottom+band)
      if(haze && haze.addColorStop){
        const tone=floorTone[id],rgb=[1,3,5].map(i=>parseInt(tone.slice(i,i+2),16)).join(',')
        haze.addColorStop(0,tone)
        haze.addColorStop(1,'rgba('+rgb+',0)')
        c.fillStyle=haze
        c.fillRect(-1,bottom,cam.w+2,band)
      }
    }
  }
  if(festival && id<regularCount)hangingAccent(c,cam,festival,time,top,(offset-travel*cam.sa)*size)
}

// Turn a point in the painted panorama into a screen-space perch.
// Keep the same subpixel offset, horizon and scale as the cached strip.
function panoramaPoint(cam,x,y) {
  const {bottom,size,travel}=bandGeometry(cam,false,0)
  return [cam.w/2+(x-width/2+travel*cam.sa)*size,bottom+(y-height)*size,size]
}
module.exports={landscape,createLandscape,panoramaPoint}
