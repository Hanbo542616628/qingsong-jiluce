const {corners,visible}=require('./fixtures')
const ground=require('./themed-ground')
const {regularCount}=require('./rooms')
const {floorAccent}=require('./festival-decor')

// The moving props and back-wall murals sit behind the bowl. At unusual
// window proportions where they can enter the seated view, keep them live.
const movingWall=corners([-1400,1400],[-2,920],[-230,-5])

function motionRect(cam,bounds,sx,sy,w,h) {
  if(!bounds)return null
  const [left,right,near,far]=bounds
  const points=[cam.p(left,0,near),cam.p(left,0,far),cam.p(right,0,near),cam.p(right,0,far)]
  const x=Math.max(0,Math.floor(Math.min(...points.map(p=>p[0]))*sx)-3)
  const y=Math.max(0,Math.floor(Math.min(...points.map(p=>p[1]))*sy)-3)
  const endX=Math.min(w,Math.ceil(Math.max(...points.map(p=>p[0]))*sx)+3)
  const endY=Math.min(h,Math.ceil(Math.max(...points.map(p=>p[1]))*sy)+3)
  return endX>x && endY>y ? {x,y,w:endX-x,h:endY-y}:null
}

function createSeatedStage(makeCanvas,sx,sy) {
  let active=null,unsupported=false

  function build(f,cam,id,fixtureId,decor,paintFixture,time) {
    const stage={id,fixtureId,festival:f.festival}
    if(visible(cam,movingWall))return stage
    const width=Math.round(f.width*sx),height=Math.round(f.height*sy)
    const image=makeCanvas(width,height),g=image.getContext('2d')
    const bounds=ground.motionBounds[id],rect=motionRect(cam,bounds,sx,sy,width,height)
    const front=target=>{
      if(bounds)ground.floor(target,cam,id,time,ground.FRONT_ART)
      if(f.festival && id<regularCount)floorAccent(target,cam,f.festival,time)
      decor.wall(target,cam,id,time,f)
      paintFixture(target)
    }
    g.scale(sx,sy)
    g.lineJoin=g.lineCap='round'
    if(bounds)ground.floor(g,cam,id,time,ground.BACK)
    else decor.floor(g,cam,id,time)
    if(rect){
      // Only this small area has moving paint. Save the opaque backing at
      // native resolution, then reuse the same allocation for the grille,
      // leaves, porcelain or other silhouettes in front of the animation.
      const patch=makeCanvas(rect.w,rect.h),p=patch.getContext('2d')
      p.drawImage(image,rect.x,rect.y,rect.w,rect.h,0,0,rect.w,rect.h)
      front(g)
      g.setTransform(1,0,0,1,0,0)
      g.drawImage(patch,rect.x,rect.y)
      p.clearRect(0,0,rect.w,rect.h)
      p.setTransform(sx,0,0,sy,-rect.x,-rect.y)
      p.lineJoin=p.lineCap='round'
      front(p)
      stage.patch=patch
      stage.rect=rect
    } else front(g)
    stage.image=image
    return stage
  }
  return {
    clear(){active=null},
    draw(ctx,f,cam,id,fixtureId,decor,paintFixture,time){
      if(unsupported)return false
      try{
        if(!active || active.id!==id || active.fixtureId!==fixtureId || active.festival!==f.festival){
          active=null
          active=build(f,cam,id,fixtureId,decor,paintFixture,time)
        }
        if(!active.image)return false
        ctx.drawImage(active.image,0,0,f.width,f.height)
        if(active.patch){
          ground.floor(ctx,cam,id,time,ground.MOTION)
          const r=active.rect
          ctx.drawImage(active.patch,r.x/sx,r.y/sy,r.w/sx,r.h/sy)
        }
        return true
      }catch(_){
        active=null;unsupported=true
        return false
      }
    }
  }
}
module.exports={createSeatedStage}
