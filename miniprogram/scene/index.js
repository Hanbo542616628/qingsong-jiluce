const { clamp, path, ground, ease, poly } = require('./ink')
const { shot, projection, entryFrame } = require('./camera')
const fixtures = require('./fixtures')
const stalls = require('./stalls')
const { wrap,regularCount } = require('./rooms')
const {hopPose,airborneCamera}=require('./fixture-hop')
const {floorAccent}=require('./festival-decor')
const { character, closeHand, shoeShadows } = require('./actor')
const { pose, footPlacement, seatedMotion } = require('./anatomy')
const {drawSummit}=require('./summit')
const {drawPaperFlight}=require('./calendar-paper')
const summit=require('../summit-clock')
const { drawReveal,drawLanding,drawLaunch,returnAir } = require('./reveal')
const { createSeatedStage } = require('./seated-stage')
const { createLandscape } = require('./landscape')
const { drawGuests } = require('./visitors')
const { beats, closingForVersion } = require('../exit-beats')

function splashIcon(c,cam,impact) {
  const t = 1-impact, pop = .78 + .28*Math.sin(Math.PI*ease(0,.45,t)) + .18*ease(0,.22,t)
  const size = Math.min(cam.w/8.5,cam.h/16)
  c.save()
  c.translate(cam.w*.71,cam.h*(.29-.035*t))
  c.rotate(-.12+.07*t)
  c.scale(size*pop,size*pop)
  c.globalAlpha *= ease(0,.22,impact)
  poly(c,[[-.97,.04],[-.73,-.24],[-.91,-.65],[-.39,-.49],[-.18,-.83],
    [.09,-.55],[.54,-.78],[.58,-.48],[.97,-.46],[.76,-.12],[1.09,.07],
    [.71,.21],[.86,.53],[.42,.44],[.20,.73],[-.04,.45],[-.58,.64],[-.55,.32]],
    '#ffdd3c','#30253f',.05)
  path(c,['M',.02,-.51,'C',-.04,-.32,-.23,-.15,-.22,-.03,
    'C',-.2,.22,.17,.24,.24,.02,'C',.28,-.12,.08,-.31,.02,-.51,'Z'],
    '#43a5b1','#322340',.055)
  path(c,['M',-.095,-.11,'Q',-.16,-.01,-.095,.045],null,'#e7fff1',.055)
  path(c,['M',-.26,.095,'C',-.74,.19,-.49,.39,.01,.39,
    'C',.5,.39,.71,.19,.29,.09],null,'#322340',.05)
  c.restore()
}

function paintFixture(ctx,state,cam,id) {
  fixtures.shadow(ctx,cam,id)
  fixtures.toilet(ctx,cam,state.open,id)
}

function paintHop(ctx,frame,state,cam,id,pose) {
  if(pose.hidden)return
  const fixture=pose.incoming ? wrap(id+Math.sign(frame.fixtureHop)) : id
  if(pose.height<.42){
    ctx.save();ctx.globalAlpha*=1-ease(0,.42,pose.height)
    fixtures.shadow(ctx,cam,fixture);ctx.restore()
  }
  const moving=pose.height || pose.turn || pose.stretch!==1
  fixtures.toilet(ctx,moving?airborneCamera(state.cam,cam.w,cam.h,pose):cam,state.open,fixture)
}

// A quick downward swipe can overlap the splash. Keep the same overlay in
// front of the hands as it fades through the beginning of the lean.
function splashOpacity(f) {
  if(!(f.impact>.02))return 0
  if(f.phase==='seated')return 1
  return f.phase==='exit' ? 1-ease(0,.16,f.phaseTime || 0) : 0
}

function paintWearer(ctx,f,state,cam,rig,cache,actorLayer) {
  if(state.actor) {
    const drawn=f.paintPlate && f.paintPlate(ctx,cam,state.actor,f,rig)
    if(drawn) {
      // The original full-size wearer was composited at the original depth.
    } else if(actorLayer) {
      character(actorLayer,cam,state.actor,f,rig,cache,ctx)
      actorLayer.flush()
      if(actorLayer.composite)actorLayer.composite(ctx,cam.w,cam.h)
    } else character(ctx,cam,state.actor,f,rig,cache)
  }
  if(state.hand) closeHand(ctx,cam,state.open,state.hand,f.fixtureId==null ? f.roomId || 0 : f.fixtureId)
  const splash=splashOpacity(f)
  if(splash>0){
    const r=1-f.impact, alpha=ctx.globalAlpha
    ctx.globalAlpha=alpha*splash*f.impact
    ground(ctx,cam,64,g=>{
      for(let d of [-1,1]){
        path(g,['M',d*(7+r*7),24-r*5,'Q',d*(8+r*9),19-r*8,d*(9+r*12),15-r*10],null,'#edf8d7',2)
      }
    })
    ctx.globalAlpha=alpha*splash
    splashIcon(ctx,cam,f.impact)
    ctx.globalAlpha=alpha
  }
}

// Each page retains its full width and the same camera. Dragging reveals
// the neighbouring page one screen-space pixel per pixel of finger travel.
function roomViews(f) {
  const current = wrap(f.roomId || 0), state = shot(f)
  const hop=f.phase==='idle' && f.fixtureHop!=null ? hopPose(f.fixtureHop) : null
  const drag=hop ? hop.backdrop : clamp(f.roomDrag || 0,-1,1)
  const pages=[{id:current, offset:-drag*f.width}]
  if(drag) {
    const dir=Math.sign(drag)
    pages.push({id:wrap(current+dir),offset:(dir-drag)*f.width})
  }
  return {state,pages,hop}
}

function clipArea(ctx,x,width,height) {
  ctx.beginPath();ctx.rect(x,0,width,height);ctx.clip()
}

// These surfaces live only for one gesture. In a seated swipe the two moving
// plates contain just the room, and the transparent foreground is drawn once.
function createSwipeCache(makeCanvas,scale) {
  const images=new Map()
  let unavailable=false
  return {
    retain(keys) { for(const key of images.keys()) if(!keys.includes(key)) images.delete(key) },
    draw(key,ctx,frame,paint) {
      if(!unavailable) {
        try {
          let image=images.get(key)
          const pixelWidth=Math.round(frame.width*scale), xScale=pixelWidth/frame.width
          if(!image) {
            image=makeCanvas(pixelWidth+2,Math.round(frame.height*scale))
            const layer=image.getContext('2d')
            layer.translate(1,0)
            layer.scale(xScale,image.height/frame.height)
            layer.lineJoin='round';layer.lineCap='round'
            paint(layer)
            images.set(key,image)
          }
          ctx.drawImage(image,-1/xScale,0,image.width/xScale,frame.height)
          return
        } catch (_) {
          // Older base libraries expose an offscreen canvas which their 2D
          // context cannot draw. Keep the same composition on the main canvas.
          images.clear();unavailable=true
        }
      }
      paint(ctx)
    }
  }
}

// The seated camera is fixed. Cache only an exact resting pose and keep the
// room on its own live clock. A zero press, release, interrupted scratch or
// swipe recovery must be tested against the same motion that drives the rig.
function atRest(f) {
  if (f.impact>.02) return false
  const motion=seatedMotion(f)
  for(const key in motion) if(motion[key]) return false
  return true
}

// A frozen swipe or the splash sticker must be composited on the same 2D
// plate. On the moving shots the wearer is the frontmost object in the room.
function usesActorLayer(frame,composited=false) {
  if(frame.paintPlate)return false
  if(frame.phase==='enter' || frame.phase==='rewind')return true
  if(frame.phase==='exit')return frame.progress<beats.turnEnd && (composited || !splashOpacity(frame))
  return frame.phase==='seated' && !frame.heldPose && !frame.roomDrag &&
    (composited || !(frame.impact>.02)) && !atRest(frame)
}

function createPoseCache(makeCanvas, scale, scaleY=scale) {
  return {
    makeCanvas, scale, scaleY, rest:null, seatedBody:null, width:0, height:0,
    stage:createSeatedStage(makeCanvas,scale,scaleY),
    panorama:createLandscape(makeCanvas,scale),
    clear() {
      this.rest=null
      this.seatedBody=null
      this.stage.clear()
      this.width=this.height=0
    },
    drawRest(ctx,frame,fixture,paint,includesFixture) {
      if(!this.noRestLayer) {
        try {
          if(!this.rest || this.fixture!==fixture || this.includesFixture!==includesFixture) {
            const image=makeCanvas(Math.round(frame.width*scale),Math.round(frame.height*scaleY))
            const layer=image.getContext('2d')
            layer.scale(scale,scaleY)
            layer.lineJoin=layer.lineCap='round'
            paint(layer)
            this.rest=image
            this.fixture=fixture
            this.includesFixture=includesFixture
          }
          ctx.drawImage(this.rest,0,0,frame.width,frame.height)
          return
        } catch (_) {
          this.rest=null
          this.noRestLayer=true
        }
      }
      paint(ctx)
    }
  }
}

function renderScene(ctx,f,cache,poseCache,actorLayer) {
  if(!f || !(f.width>0) || !(f.height>0))return
  const makeCanvas=poseCache && poseCache.makeCanvas
  const panorama=poseCache && poseCache.panorama
  if(poseCache) {
    if (f.phase!=='seated') {
      if(poseCache.width)poseCache.clear()
      poseCache=null
    } else if(poseCache.width!==f.width || poseCache.height!==f.height) {
      poseCache.clear()
      poseCache.width=f.width
      poseCache.height=f.height
    }
  }
  // At this point in the backwards shoulder pass both fixtures are hidden by
  // the wearer and the crop. Restore the selected room's porcelain here.
  const fixtureReturn=f.phase==='rewind' ? ease(.157,.170,f.progress) : 0
  f=entryFrame(f)
  const {state,pages,hop}=roomViews(f), cam=projection(state.cam,f.width,f.height)
  const id=pages[0].id, fixtureId=f.fixtureId == null ? id : wrap(f.fixtureId)
  if(panorama && panorama.prime && id && f.phase==='seated' && !cache &&
      !f.heldPose && !f.roomDrag && !f.pressed && !f.impact && !f.release)
    panorama.prime(id,cam.w,cam.h)
  // A seated swipe kept the old fixture under the wearer. Once the hand
  // has left the closed lid, slide two complete views (room and porcelain)
  // to restore the selected theme. A wipe between the fixtures alone splices
  // two incompatible lids and cisterns into one object in the middle.
  const restoringTheme=f.phase==='summary' && f.visibleClosure && id!==fixtureId
  const shift=restoringTheme ? ease(.38,.88,f.progress) : 0
  const slidingHome=shift>0 && shift<1
  if(slidingHome) {
    const direction=wrap(id-fixtureId)<=wrap(fixtureId-id) ? 1 : -1
    pages.splice(0,pages.length,
      {id,fixture:fixtureId,offset:-direction*shift*f.width},
      {id,fixture:id,offset:direction*(1-shift)*f.width})
    cache=null
  }
  const time=f.decorTime == null ? f.time || 0 : f.decorTime
  const mountain=f.phase==='confirm' && f.timingVersion>=12
  const ms=f.phaseTime*1000
  if(mountain && ms<=summit.fallStart) {
    if(ms<summit.launchMs) {
      drawLaunch(ctx,f,ms/summit.launchMs)
    } else if(ms<summit.roomStart) {
      const returnRoomBlend=ease(summit.roomBlendStart,summit.roomStart,ms)
      if(returnRoomBlend>0)returnAir(ctx,cam,f)
      drawSummit(ctx,returnRoomBlend ? {...f,returnRoomBlend} : f,(ms-summit.launchMs)/summit.summitBeats.durationMs,makeCanvas)
    } else {
      returnAir(ctx,cam,f)
      drawLanding(ctx,cam,f)
    }
    return
  }
  if(f.phase==='sculpt' || (!mountain && f.phase==='confirm' && (!f.visibleClosure || f.progress<=closingForVersion(f.timingVersion).descentStart)) ||
    (f.interactiveStool && f.phase==='exit' && f.progress>=beats.holdEnd)) {
    ctx.save()
    drawReveal(ctx,cam,f,state)
    ctx.restore()
    return
  }
  const pageKey=id=>id+'|'+(f.festival || '')+(hop?'|empty':'')
  if(cache) cache.retain(pages.map(page=>pageKey(page.id)).concat('foreground'))
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round'
  // Both opaque images must meet on the same physical pixel boundary.
  // Clipping each half at a fractional pixel leaves translucent grout.
  const pixelScale=f.pixelScale || (ctx.canvas && ctx.canvas.width/f.width) || 1
  const leadOffset=Math.round(pages[0].offset*pixelScale)/pixelScale
  const seatedStage=poseCache && !cache && !f.heldPose && !f.roomDrag &&
    poseCache.stage.draw(ctx,f,cam,id,fixtureId,stalls,
      target=>paintFixture(target,state,cam,fixtureId,time),time)
  // Only the static ground and porcelain are cached at the seat. Visitors
  // can react to the hands without invalidating the full-resolution plate.
  if(seatedStage)drawGuests(ctx,f,id,cam)
  else for (const page of pages) {
    const clipOffset=leadOffset + Math.round((page.offset-pages[0].offset)/f.width)*f.width
    if(Math.abs(clipOffset)>=f.width) continue
    ctx.save()
    const x=Math.max(0,clipOffset), right=Math.min(f.width,clipOffset+f.width)
    if(pages.length>1) clipArea(ctx,x,right-x,f.height)
    ctx.translate(page.offset,0)
    const drawPage=target=>{
      stalls.floor(target,cam,page.id,time,undefined,f)
      if(page.id<regularCount)floorAccent(target,cam,f.festival,time)
      stalls.wall(target,cam,page.id,time,f,panorama || undefined)
      drawGuests(target,f,page.id,cam)
      if(!hop && (f.phase==='idle' || slidingHome)) paintFixture(target,state,cam,slidingHome ? page.fixture : page.id,time)
    }
    if(cache) cache.draw(pageKey(page.id),ctx,f,drawPage)
    else {
      cam.clipLeft=x-page.offset
      cam.clipRight=right-page.offset
      drawPage(ctx)
    }
    ctx.restore()
  }
  cam.clipLeft=0;cam.clipRight=f.width
  if(hop)paintHop(ctx,f,state,cam,id,hop)
  function drawForeground(target) {
    let rig
    if(f.phase==='enter' && state.actor && state.actor.first<1) {
      if(!f.paintPlate)rig=pose(state.actor,f)
      shoeShadows(target,cam,rig || footPlacement(state.actor,f))
    }
    // Keep the fixture the user actually sat on through the entire visit,
    // including reaching back to close its lid. The receipt covers the return.
    const reveal=id===fixtureId ? 0 : restoringTheme ? shift : f.phase==='summary' ? ease(.04,.66,f.progress) : fixtureReturn
    if(!seatedStage && reveal<1) {
      target.save()
      if(reveal>0) clipArea(target,reveal*f.width,(1-reveal)*f.width,f.height)
      paintFixture(target,state,cam,fixtureId,time)
      target.restore()
    }
    if(reveal>0) {
      target.save()
      if(reveal<1) clipArea(target,0,reveal*f.width,f.height)
      paintFixture(target,state,cam,id,time)
      target.restore()
    }
    if (f.phase === 'exit') drawReveal(target, cam, f, state)
    paintWearer(target,f.heldPose || f,state,cam,rig,poseCache,target===ctx ? actorLayer : null)
    if (mountain) {
      returnAir(target,cam,f)
      drawLanding(target,cam,f)
    }
    else if (f.phase === 'confirm') drawReveal(target,cam,f,state)
  }
  if(f.phase!=='idle' && !slidingHome) {
    if(poseCache && !(seatedStage && f.paintPlate) && atRest(f.heldPose || f))
      poseCache.drawRest(ctx,f,fixtureId,drawForeground,!seatedStage)
    else if(cache) cache.draw('foreground',ctx,f,drawForeground)
    else if(actorLayer) {
      // The live actor sits above the finished fixture. Balance the room's
      // save before the page replays a lost WebGL frame on the 2D canvas.
      try { drawForeground(ctx) }
      finally { ctx.restore() }
      return
    } else drawForeground(ctx)
  }
  if(f.interactiveStool && !f.visibleClosure && f.phase==='summary' && f.progress<.67) {
    ctx.fillStyle='rgba(255,252,235,'+(1-ease(0,.67,f.progress))+')'
    ctx.fillRect(0,0,f.width,f.height)
  }
  if(f.phase==='calendarLid' && !f.hideCalendarPaper)drawPaperFlight(ctx,cam,f,makeCanvas)
  ctx.restore()
}
module.exports = { renderScene, shot, projection, roomViews, createSwipeCache, createPoseCache, usesActorLayer }
