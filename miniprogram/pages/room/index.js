const { createFlow, EFFORT_MS } = require('../../flow')
const { createSound } = require('../../sound')
const { createHaptics } = require('../../haptics')
const { renderScene,createSwipeCache,createPoseCache,usesActorLayer } = require('../../scene/index')
const { makePainter } = require('../../scene/gpu')
const { makeCompositedActor }=require('../../scene/actor-surface')
const {makeResidentMotion,preloadEntry}=require('../../scene/resident-motion')
const {makeWipeCloseup}=require('../../scene/wipe-closeup')
const residentData=require('../../scene/resident-motion-data')
const {makeStreamedMotion}=require('../../scene/layered-motion')
const {createRenderBudget,canResize}=require('../../services/render-budget')
const {makePackedImageLoader}=require('../../scene/packed-image')
const {makeAdaptiveSeatedSprites}=require('../../scene/seated-sprites')
const { blendSeatedMotion,seatedMotion } = require('../../scene/anatomy')
const {captureDeparture,departingView}=require('../../scene/seat-departure')
const { hitSculpt } = require('../../scene/reveal')
const {wrap} = require('../../scene/rooms')
const fixtureHop=require('../../scene/fixture-hop')
const modes=require('../../modes/bar')
const {hitToilet}=require('../../scene/toilet-hit')
const {hitGuest}=require('../../scene/visitors')
const {shot,projection}=require('../../scene/camera')
const {enterRoom,rememberRoom}=require('../../services/room-selection')
const history = require('../../services/history')
const { roomDraft } = require('../../services/room-draft')
const ui = require('../../ui')
const { reportLines } = require('../../scene/summit-report')
const { prepareResidents } = require('../../scene/summit-people')
const {calendarData,calendarMethods}=require('../history/calendar')
const {calendarReminder,setCalendarReminder}=require('../../services/calendar-reminder')
const {captureRoomBackdrop}=require('../../scene/calendar-backdrop')
const {preparePaper}=require('../../scene/calendar-paper')
const {paperBeats}=require('../../calendar-paper-clock')
const {makeHomeControls}=require('../../scene/home-controls')

function dragThreshold(height) { return Math.max(46, Math.min(74, height * 0.075)) }

Page({
  data: {
    ...calendarData,paperOpen:false,paperMounted:false,paperCovered:false,paperClosing:false,
    paperFrozen:false,backdropTicket:0,calendarUnread:false,nativeHome:false,mode:'room',tabs:[],barSize:44,soundX:0,soundOffset:0,
    phase:'idle', summitReport:false, canSkipReport:false, reportLabel:'', showActorCanvas:false,
    top:48, navHeight:32, timer:'00:00', effortCount:0, hasPressed:false,
    stoolHeight:0, stoolConsistency:-1, saveFailed:false, sceneError:false, roomId:0, muted:false
  },
  ...calendarMethods,
  onLoad() {
    let draft
    try { draft = roomDraft().read() } catch (_) {}
    if(typeof wx.getAccountInfoSync==='function'){
      let device={}
      try {device=wx.getDeviceInfo ? wx.getDeviceInfo() : wx.getSystemInfoSync()} catch(_){}
      this.renderBudget=createRenderBudget(device)
      this.onMemory=()=>{
        const light=this.renderBudget.memoryWarning()
        if(this.wipeCloseup)this.wipeCloseup.trim()
        if(this.residentPlayer)this.residentPlayer.trim()
        this.applyMotionBudget(light)
        if(this.motionPlayer)this.motionPlayer.trim()
        if(this.seatedSprites)this.seatedSprites.trim()
        if(this.poseCache)this.poseCache.clear()
        if(!this.visible)this.releasePlates()
      }
      if(wx.onMemoryWarning)wx.onMemoryWarning(this.onMemory)
    }
    try {
      this.flow=createFlow(draft && draft.flow)
      if(draft && this.flow.phase==='idle')draft=null
    }catch(_){
      draft=null
      this.flow=createFlow()
    }
    this.motionManifest=this.renderBudget && !draft && wx.createOffscreenCanvas ? preloadEntry(residentData) : residentData
    this.theme=enterRoom(draft)
    this.drag = 0
    this.slide = null
    this.heldView = null
    this.orbitDelay = (draft && draft.orbitDelay) || 0
    this.decorDelay = (draft && draft.decorDelay) || 0
    this.guestStart=0
    this.guestTap=null
    this.fixtureId = draft && Number.isInteger(draft.fixtureId) ? wrap(draft.fixtureId) : this.theme
    const nativeHome=typeof wx.getAccountInfoSync==='function'
    this.setData({roomId:this.theme,showActorCanvas:nativeHome,nativeHome})
    this.sessionId = draft && draft.id
    this.committed = Boolean(draft && draft.committed)
    this.recordMode = draft && draft.recordMode
    this.lastModel = {}
    this.sound = createSound(wx,createHaptics(wx))
    const nav = ui.insets()
    this.setData({ ...modes.layout('room'),top: nav.top, navHeight: nav.height, muted:this.sound.muted })
    this.visit=0
    this.onNetwork = status => {
      if(status.isConnected && this.visible) {
        if(this.data.paperOpen)this.refresh()
        else this.sync()
      }
    }
    wx.onNetworkStatusChange(this.onNetwork)
  },
  onReady() {
    this.viewReady=true
    this.bindCanvas()
    this.sound.prepareEntry()
  },
  onShow() {
    this.visible = true
    if (!this.flow) return
    this.routing=false
    if(this.sound.readMuted && this.sound.readMuted()!==this.data.muted)this.setData({muted:this.sound.muted})
    const unread=calendarReminder()
    if(unread!==this.data.calendarUnread)this.setData({calendarUnread:unread})
    if (this.sessionId && !this.recordMode) {
      // Before mode selection existed, native receipts belonged to the cloud ledger.
      this.recordMode = this.committed && history.privacyMode() !== 'offline' ? 'cloud' : 'local'
    }
    const now=Date.now()
    this.flow.resume(now)
    this.sound.resume(this.flow.frame(now))
    if(this.data.paperOpen){this.readDashboard();return}
    this.sync()
    if(this.canvas && this.renderBudget && !this.seatedSprites)this.configurePlates()
    this.startDrawing()
  },
  onHide() { this.suspend() },
  onUnload() {
    this.suspend()
    if(this.homeControls)this.homeControls.dispose()
    this.releasePainter()
    this.releasePlates()
    this.unloaded = true
    if (wx.offNetworkStatusChange) wx.offNetworkStatusChange(this.onNetwork)
    if (this.onMemory && wx.offMemoryWarning)wx.offMemoryWarning(this.onMemory)
    this.sound.destroy()
  },
  onResize() {
    const nav=ui.insets()
    this.setData({...modes.layout('room'),top:nav.top,navHeight:nav.height})
    if(this.data.paperOpen){
      const info=wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      this.layoutPaper(info.windowWidth,info.windowHeight)
      if(this.calendarView && info.windowWidth>0 && info.windowHeight>0)
        this.captureCalendarView(info.windowWidth,info.windowHeight)
    }
    if(this.canvas)this.bindCanvas()
  },
  bindCanvas() {
    if(this.data.paperOpen){this.resizeAfterPaper=true;return}
    const request=(this.canvasRequest || 0)+1
    this.canvasRequest=request
    const query=this.createSelectorQuery()
    query.select('#room').fields({ node:true, size:true, rect:true })
    if(this.data.showActorCanvas)query.select('#wearer').fields({node:true})
    query.exec(res => {
      if (this.unloaded || request!==this.canvasRequest) return
      if(this.data.paperOpen){this.resizeAfterPaper=true;return}
      if (!res[0] || !res[0].node || !res[0].width || !res[0].height) {
        this.setData({ sceneError: true })
        return
      }
      this.stopDrawing()
      const { node, width, height } = res[0]
      if(this.canvas!==node){
        this.releasePlates()
        if(this.homeControls)this.homeControls.dispose()
        this.homeControls=this.data.nativeHome ? makeHomeControls(node) : null
      }
      if (this.touch && (this.width!==width || this.height!==height)) this.cancelTouch()
      this.canvas=node
      this.width=width;this.height=height
      this.canvasLeft=res[0].left || 0
      this.canvasTop=res[0].top || 0
      this.actorCanvas=res[1] && res[1].node
      this.configureCanvas()
      if(this.data.paperStaging){
        this.layoutPaper(width,height)
        this.prepareCalendarBackdrop(this.flow.frame())
      }
      this.setData({ sceneError: false })
      this.startDrawing()
    })
  },
  configureCanvas(){
    const node=this.canvas,width=this.width,height=this.height
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    const scale = this.renderBudget ? this.renderBudget.scaleFor(width,height,info.pixelRatio) : Math.min(2,info.pixelRatio || 1)
    const pixelWidth=Math.round(width*scale),pixelHeight=Math.round(height*scale)
    const previous=this.surfaceLayout
    if(previous && previous.node===node && previous.overlay===this.actorCanvas &&
        previous.width===width && previous.height===height &&
        node.width===pixelWidth && node.height===pixelHeight){
      this.configurePlates()
      return
    }
    this.releasePainter()
    node.width=pixelWidth
    node.height=pixelHeight
    this.ctx=node.getContext('2d')
    if(typeof wx.getAccountInfoSync==='function')
      this.actorPainter=makeCompositedActor(wx,this.ctx,node.width,node.height)
    const overlay=this.actorCanvas
    if(!this.actorPainter && overlay) {
      overlay.width=node.width
      overlay.height=node.height
      try {
        this.actorPainter=makePainter(overlay)
        if(this.actorPainter)this.actorPainter.begin(width,height)
      } catch (_) { this.releasePainter() }
    }
    if(this.data.showActorCanvas && (!this.actorPainter || this.actorPainter.composite)){
      this.actorCanvas=null
      this.setData({showActorCanvas:false})
    }
    this.surfaceLayout={node,overlay:this.actorCanvas,width,height}
    this.pixelScale=node.width/width
    let makeCanvas=wx.createOffscreenCanvas &&
      ((w,h)=>wx.createOffscreenCanvas({type:'2d',width:w,height:h}))
    // Warm up image compositing on the freshly sized canvas, before the
    // first camera move. Some clients expose the factory but cannot copy
    // its images to the on-screen context. Use live vectors there.
    if(makeCanvas) {
      try {
        const probe=makeCanvas(2,2)
        probe.getContext('2d').fillRect(0,0,1,1)
        this.ctx.drawImage(probe,0,0,2,2)
        this.ctx.clearRect(0,0,2,2)
      } catch (_) { makeCanvas=null }
    }
    this.ctx.setTransform(this.pixelScale,0,0,node.height/height,0,0)
    this.canComposite=!!makeCanvas
    this.configurePlates()
    this.poseCache=makeCanvas ? createPoseCache(makeCanvas,node.width/width,node.height/height) : null
    this.newSwipeCache=makeCanvas ? ()=>createSwipeCache(makeCanvas,scale) : null
    this.swipeCache=this.heldView && this.newSwipeCache ? this.newSwipeCache() : null
    this.lastPaint=0
  },
  configurePlates(){
    if(!this.renderBudget || !this.canvas || typeof this.canvas.createImage!=='function')return
    const node=this.canvas
    if(!this.wipeCloseup)this.wipeCloseup=makeWipeCloseup(node)
    if(!this.seatedSprites){
      const packed=wx.getFileSystemManager && wx.env && wx.env.USER_DATA_PATH &&
        wx.getFileSystemManager().readCompressedFile ? makePackedImageLoader(node,wx) : null
      this.motionPlayer=makeStreamedMotion(node,packed)
      this.seatedSprites=makeAdaptiveSeatedSprites(node,wx,packed)
    }
    if(!this.residentPlayer && this.canComposite)this.residentPlayer=makeResidentMotion(wx,this.motionManifest || residentData)
    this.applyMotionBudget(this.renderBudget.motionProfile)
    if(this.residentPlayer)this.residentPlayer.warm(this.flow && this.flow.frame())
  },
  applyMotionBudget(profile){
    if(this.motionTier===profile.tier)return
    const shared=this.wipeCloseup ? this.wipeCloseup.budget(profile) : profile
    const textureBudget=this.residentPlayer ? this.residentPlayer.budget(shared) : shared
    if(this.motionPlayer)this.motionPlayer.setBudget(textureBudget)
    if(this.seatedSprites)this.seatedSprites.setBudget(profile)
    this.motionTier=profile.tier
  },
  parkDetail(){
    this.detailQuietSince=null
    if(this.motionPlayer && this.motionPlayer.parkDetail)this.motionPlayer.parkDetail()
    if(this.seatedSprites)this.seatedSprites.allowWarm(false)
  },
  startDrawing() {
    if (!this.visible || this.data.paperOpen || !this.canvas || this.loop!=null) return
    const draw = () => {
      if (!this.visible) { this.loop=null;return }
      // Queue the next display callback before the expensive actor pass so
      // a busy frame cannot postpone the request itself beyond the refresh.
      this.loop=this.canvas.requestAnimationFrame(draw)
      const now = Date.now()
      this.advanceSlide(now)
      const f = this.flow.frame(now)
      if(this.renderBudget){
        const resize=this.renderBudget.observe(f,now,!!(this.touch || this.slide || this.heldView))
        if(resize)this.configureCanvas()
        else this.applyMotionBudget(this.renderBudget.motionProfile)
      }
      // Only throttle the quiet home orbit. The hand leaving the closed lid
      // and the moving room behind the receipt still need every display frame.
      const quietOrbit=f.phase==='idle' || (f.phase==='summary' && f.progress>=1)
      if (!this.lastPaint || this.drag || this.slide || now - this.lastPaint >= 32 || !quietOrbit) {
        const view=this.sceneView(now,f)
        this.drawRoom(Object.assign({width:this.width,height:this.height,pixelScale:this.pixelScale},f,view))
        if(f.phase==='idle' && this.homeControls)this.homeControls.draw(this.ctx,f,{
          top:this.data.top,muted:this.data.muted,unread:this.data.calendarUnread,layout:this.data})
        this.lastPose=view.heldPose || (view.handMotion ? {...f,handMotion:view.handMotion} : f)
        this.lastPaint = now
      }
      this.reflect(f)
      if(!this.visible) {
        if(this.loop!=null)this.canvas.cancelAnimationFrame(this.loop)
        this.loop=null
      }
    }
    draw()
  },
  drawRoom(frame) {
    this.guestFrame=frame.phase==='idle' && !this.heldView ? frame : null
    // Rasterize the paper and fingers while the lid cracks open, before
    // their first visible frame. The flight reuses this context's textures.
    if(frame.phase==='calendarLid' && !frame.paperReturning && frame.progress>.04 &&
        frame.progress<paperBeats.emerge && this.poseCache)
      preparePaper(this.ctx,this.poseCache.makeCanvas)
    if(frame.phase==='sculpt' || frame.phase==='confirm')prepareResidents(this.ctx,this.canvas)
    const reserve=this.residentPlayer
    const close=this.wipeCloseup && this.wipeCloseup.prepare(frame,this.ctx)
    let quiet=false
    if(this.motionTier==='high' && (frame.phase==='idle' || frame.phase==='seated') &&
        canResize(frame,!!(this.touch || this.slide || this.heldView))){
      if(this.detailQuietSince==null)this.detailQuietSince=frame.time
      quiet=frame.time-this.detailQuietSince>=.35
    }else this.detailQuietSince=null
    if(this.seatedSprites)this.seatedSprites.allowWarm(quiet,frame)
    if(this.motionPlayer || reserve){
      frame.plateApproach=true
      if(reserve)reserve.warm(frame,!!close)
      const available=reserve && reserve.lookup(frame)
      const source=frame
      // Keep the next exit package warm during the swing. The lossless
      // close-up uses the live roll angle and outranks every character atlas.
      const streamed=this.motionPlayer && (!close || frame.progress>.39) &&
        this.motionPlayer.prepare(source,!!close,!!available,quiet)
      const take=close || streamed || (available && reserve.prepare(source,available))
      if(streamed && available && !streamed.emptyWearer){
        // Some clients only report an evicted native texture at drawImage.
        // Recover on this refresh, using the pose that matches this camera.
        const paint=streamed.paintPlate
        streamed.paintPlate=(ctx,cam,state,painting,rig)=>{
          if(paint(ctx,cam,state,painting,rig))return true
          const backup=reserve.prepare(source,available)
          if(!backup || Math.abs(backup.progress-streamed.progress)>1e-7 || !backup.paintPlate(ctx))return false
          painting.residentPose=true
          return true
        }
      }
      if(take)frame=take
    }else if(close)frame=close
    if(frame.phase==='seated' && !this.swipeCache && this.seatedSprites && this.seatedSprites.ready &&
        this.seatedSprites.supports(frame))frame.paintPlate=this.seatedSprites.draw
    const painter=this.actorPainter
    if(painter) {
      const useGPU=usesActorLayer(frame,!!painter.composite) && !this.swipeCache
      try {
        if(useGPU || (this.actorLayerVisible && !painter.composite))painter.begin(frame.width,frame.height)
        this.actorLayerVisible=useGPU
        if(useGPU) {
          renderScene(this.ctx,frame,null,this.poseCache,painter)
          return
        }
      } catch (_) {
        // A reclaimed WebGL context may disappear mid-gesture. Remove its
        // surface and replay this exact frame through the full 2D renderer.
        this.releasePainter()
        this.setData({showActorCanvas:false})
      }
    }
    renderScene(this.ctx,frame,this.swipeCache,this.poseCache)
  },
  releasePlates() {
    if(this.wipeCloseup)this.wipeCloseup.dispose()
    this.wipeCloseup=null
    if(this.motionPlayer)this.motionPlayer.dispose()
    if(this.seatedSprites && this.seatedSprites.dispose)this.seatedSprites.dispose()
    if(this.residentPlayer)this.residentPlayer.dispose()
    this.motionPlayer=this.seatedSprites=this.residentPlayer=null
    this.motionTier=this.detailQuietSince=null
  },
  releasePainter() {
    if(this.actorPainter)this.actorPainter.dispose()
    this.actorPainter=null
    this.actorLayerVisible=false
  },
  stopDrawing() {
    if(this.renderBudget)this.renderBudget.resetClock()
    if (this.canvas && this.loop != null) this.canvas.cancelAnimationFrame(this.loop)
    this.loop = null
    this.lastPaint = 0
    if(this.poseCache)this.poseCache.clear()
  },
  suspend() {
    this.visible = false
    this.reopenSwipe = 0
    this.parkDetail()
    if(this.motionPlayer)this.motionPlayer.pause()
    if(this.residentPlayer)this.residentPlayer.trim()
    if(this.wipeCloseup)this.wipeCloseup.trim()
    this.stopDrawing()
    this.sound.suspend()
    if (this.flow) {
      this.cancelTouch()
      this.flow.pause(Date.now())
      this.checkpoint()
    }
  },
  checkpoint(immediate=true) {
    const now = Date.now()
    const state = this.flow.snapshot(now)
    try {
      roomDraft().write(state ? { id:this.sessionId, committed:this.committed, recordMode:this.recordMode, flow:state,
        roomId:this.theme,fixtureId:this.fixtureId,orbitDelay:this.orbitDelay,decorDelay:this.decorDelay } : null,immediate)
    } catch (_) { /* A final session is saved separately, with an actionable retry. */ }
  },
  toggleSound() {
    this.flow.seatInput()
    this.sound.setMuted(!this.sound.muted)
    this.setData({muted:this.sound.muted})
  },
  reflect(f) {
    this.sound.frame(f,!!(this.touch || this.slide || this.heldView))
    if (f.phase==='calendarLid' && !f.paperReturning && f.progress>=1 && !this.data.paperOpen && this.visible) {
      this.showPaper()
      return
    }
    if(this.data.paperClosing && (f.phase==='idle' || f.phaseTime*1000>=paperBeats.settleMs-30))
      this.setData({paperClosing:false,paperMounted:false,paperFrozen:false,calendarBackdrop:''})
    if (f.session && !this.committed && !this.saveBlocked) this.commit(f.session)
    if (f.phase==='summary' && this.committed) this.flow.dismiss()
    if (f.phase==='idle')this.fixtureId=this.theme
    if (f.phase==='idle' && this.sessionId) {
      this.sessionId=null
      this.committed=false
      this.checkpoint(false)
    }
    if (f.phase==='idle' && this.reopenSwipe) {
      const dy=this.reopenSwipe
      this.reopenSwipe=0
      if(this.verticalAction('idle',dy,Date.now()))f=this.flow.frame()
    }
    if (f.phase==='sculpt' && this.lastModel.phase!=='sculpt') this.checkpoint(false)
    const model={phase:f.phase,hasPressed:f.hasPressed,effortCount:f.effortCount,
      summitReport:f.summitReport,canSkipReport:f.canSkipReport}
    if (f.summitReport) model.reportLabel=reportLines(f).join('，')
    if (f.phase==='seated') model.timer=ui.timer(f.elapsed)
    if (f.phase==='sculpt') Object.assign(model,{
      stoolHeight:f.stoolSelection.height,stoolConsistency:f.stoolSelection.consistency})
    const changes = {}
    for(const key of Object.keys(model)) if(this.lastModel[key]!==model[key]) changes[key]=model[key]
    this.lastModel=model
    if(Object.keys(changes).length) this.setData(changes)
  },
  commit(session) {
    try {
      const dashboard = history.saveSession(Object.assign({ id: this.sessionId }, session), this.recordMode)
      this.recordMode = dashboard.syncStatus === 'local' ? 'local' : 'cloud'
      this.committed = true
      setCalendarReminder(true)
      if(!this.data.calendarUnread)this.setData({calendarUnread:true})
      this.checkpoint()
      this.sync()
    } catch (_) {
      this.saveBlocked = true
      this.setData({saveFailed:true})
    }
  },
  retrySave() {
    this.saveBlocked = false
    this.setData({ saveFailed: false })
    this.reflect(this.flow.frame(Date.now()))
  },
  sync() {
    history.refresh(false).catch(()=>{})
  },
  finishSlide(step,now=Date.now()) {
    if(this.heldView) {
      const f=this.flow.frame(now)
      this.orbitDelay+=f.orbitTime-this.heldView.orbitTime
      this.decorDelay+=f.time-this.heldView.time
      if (f.phase==='seated') this.poseRecovery={from:this.heldView.pose, at:f.time}
      this.heldView=null
    }
    this.swipeCache=null
    this.hopCursor=null
    this.drag = 0
    this.slide = null
    if (step) {
      this.theme = wrap(this.theme+step)
      this.guestStart=this.flow.frame(now).time-this.decorDelay
      this.guestTap=null
      if(this.flow.phase==='idle')this.fixtureId=this.theme
      else this.checkpoint()
      rememberRoom(this.theme)
      this.sound.action('room',step,this.theme)
      this.setData({roomId:this.theme})
    }
    if (this.pendingVertical) {
      const {phase,dy}=this.pendingVertical
      this.pendingVertical=null
      this.verticalAction(phase,dy,now)
    }
  },
  advanceSlide(now) {
    if(this.slide) {
      const {from,to,start,ms} = this.slide
      const clock=this.flow.frame(now).time*1000
      const t = Math.max(0,Math.min(1,(clock-start)/ms))
      if(this.hopCursor && this.slide.hopFrom!=null)
        this.setHopValue(this.slide.hopFrom+(to-this.slide.hopFrom)*t,clock)
      if(t===1) this.finishSlide(to,now)
      else this.drag = from+(to-from)*(1-(1-t)**3)
    }
  },
  setHopValue(value,clock) {
    const cursor=this.hopCursor,old=cursor.value,changedSide=old*value<0
    const before=changedSide ? 0 : Math.abs(old),after=Math.abs(value)
    // Crossing a threshold back and forth while scrubbing one room change
    // should not retrigger its impact. Each side gets one hop per gesture.
    const side=value<0 ? 'left' : 'right'
    if(after>=fixtureHop.touchdown && before<fixtureHop.touchdown && cursor[side]!==2) {
      cursor[side]=2
      this.sound.action('fixture-land')
    } else if(after>=fixtureHop.takeoff && before<fixtureHop.takeoff && !cursor[side]) {
      cursor[side]=1
      this.sound.action('fixture-launch')
    }
    cursor.value=value
    cursor.clock=clock
  },
  followHop(now,frame) {
    const cursor=this.hopCursor
    if(!cursor || this.slide)return
    const dt=Math.max(0,frame.time*1000-cursor.clock)/fixtureHop.travelMs
    this.setHopValue(cursor.value+Math.max(-dt,Math.min(dt,this.drag-cursor.value)),frame.time*1000)
  },
  sceneView(now,f) {
    if (!f) { this.advanceSlide(now); f=this.flow.frame(now) }
    this.followHop(now,f)
    const still=this.heldView
    let handMotion
    // After a visit, the next touch may be the beginning of the wipe.
    // Let the last release run while the finger establishes its direction.
    // Only the drawn grip is delayed. Hold time still starts at touchdown.
    if(!still && f.phase==='seated' && f.pressed && f.hasPressed && f.hold<.20){
      handMotion=seatedMotion({...f,hold:Math.max(0,f.hold-.10)*1.3})
    }
    if (!still && this.poseRecovery) {
      const t=Math.min(1,Math.max(0,(f.time-this.poseRecovery.at)/.20))
      if (t===1) this.poseRecovery=null
      else handMotion=blendSeatedMotion(this.poseRecovery.from,handMotion ? {handMotion} : f,t*t*(3-2*t))
    }
    return {roomId:this.theme,fixtureId:this.fixtureId,roomDrag:this.drag,
      guestStart:this.guestStart,guestTap:this.guestTap,
      fixtureHop:this.hopCursor ? this.hopCursor.value : null,
      orbitTime:(still || f).orbitTime-this.orbitDelay,decorTime:(still || f).time-this.decorDelay,
      handMotion,heldPose:still ? still.pose : null,
      ...(f.departure ? departingView(f.departure,f.departureAge) : null)}
  },
  settleSlide(now, to) {
    if(this.hopCursor) {
      const f=this.flow.frame(now)
      this.followHop(now,f)
      const from=this.hopCursor.value
      if(Math.abs(from-to)<.0001){this.finishSlide(to,now);return}
      this.slide={from:this.drag,to,start:f.time*1000,hopFrom:from,
        ms:Math.max(90,fixtureHop.travelMs*Math.abs(to-from))}
      this.lastPaint=0
      return
    }
    if (Math.abs(this.drag-to)<.0001) { this.finishSlide(to,now); return }
    this.slide = {from:this.drag,to,start:this.flow.frame(now).time*1000,ms:180+160*Math.abs(to-this.drag)}
    this.lastPaint = 0
  },
  hitsStool(p,f) {
    return hitSculpt({...f,width:this.width,height:this.height},
      p.clientX-(this.canvasLeft || 0),p.clientY-(this.canvasTop || 0))
  },
  trackStool(g,dx,dy,now) {
    if(!g.moved && Math.max(Math.abs(dx),Math.abs(dy))<9) return
    g.moved=true
    if(!g.axis) {
      g.axis=Math.abs(dx)>Math.abs(dy) ? 'consistency' : 'height'
      g.stool={...g.downFrame.stoolSelection}
      g.previousOffset=0
    }
    const vertical=g.axis==='height'
    const span=vertical ? this.height : this.width
    const step=Math.max(52,Math.min(108,span*(vertical ? .117 : .22)))
    const offset=vertical ? dy : -dx
    const value=g.stool[g.axis]+(offset-g.previousOffset)/step
    g.stool[g.axis]=Math.max(-1,Math.min(1,value))
    g.previousOffset=offset
    this.flow.previewStool(g.stool,now)
  },
  down(e) {
    if (e.touches.length !== 1) { this.cancelTouch(); return }
    if (!this.canvas || this.touch || this.pendingVertical || this.routing) return
    const p = e.touches[0]
    const now = Date.now()
    const downFrame=this.flow.frame(now), phase=downFrame.phase
    if (!downFrame.canSkipReport && !['idle','seated','sculpt'].includes(phase) && !(phase==='summary' && this.committed)) return
    this.parkDetail()
    this.touch = { id:p.identifier, x:p.clientX, y:p.clientY, at:now, phase, downFrame, moved:false, used:false }
    if (phase==='sculpt') {
      this.touch.onStool=this.hitsStool(p,downFrame)
      this.flow.stopSculptHint(now)
    }
    if (phase === 'seated') this.flow.press(now)
  },
  move(e) {
    if (e.touches.length !== 1) { this.cancelTouch(); return }
    this.track(e.touches[0], Date.now())
  },
  track(p, now) {
    const g = this.touch
    if (!g || g.used || !p || p.identifier !== g.id) return
    if (g.phase==='summary') return
    const dx = p.clientX - g.x
    const dy = p.clientY - g.y
    if(g.phase==='confirm'){
      // A drag that comes back to its origin must not become a tap.
      if(dx*dx+dy*dy>16*16)g.moved=true
      return
    }
    if (g.phase==='sculpt') {this.trackStool(g,dx,dy,now);return}
    if (g.phase==='seated' && g.moved) this.flow.seatInput(now)
    if (Math.abs(dy) + Math.abs(dx) > 16 && !g.moved) {
      g.moved = true
      this.cancelGrip(now)
    }
    if (!g.axis && Math.abs(dx)>16 && Math.abs(dx)>Math.abs(dy)*1.20) {
      g.axis='horizontal'
      g.baseDrag=this.sceneView(now).roomDrag
      this.slide=null
      if(!this.heldView) {
        const f=this.flow.frame(now)
        const pose=this.lastPose && this.lastPose.phase===g.phase ? this.lastPose : g.downFrame
        this.heldView={time:f.time,orbitTime:f.orbitTime,pose}
        if(g.phase==='idle')this.hopCursor={value:0,clock:f.time*1000}
        this.swipeCache=this.newSwipeCache ? this.newSwipeCache() : null
      }
    }
    if (!g.axis && Math.abs(dy)>16 && Math.abs(dy)>Math.abs(dx)*1.25) g.axis='vertical'
    if (g.axis==='horizontal') {
      this.drag = Math.max(-1,Math.min(1,g.baseDrag-dx/(this.width || 390)))
      this.lastPaint=0
      return
    }
    if (Math.abs(dy) < dragThreshold(this.height) || Math.abs(dy) < 1.25 * Math.abs(dx)) return
    if (this.slide) {
      this.pendingVertical={phase:g.phase,dy}
      g.used=true
    } else g.used=this.verticalAction(g.phase,dy,now)
  },
  verticalAction(phase,dy,now) {
    if (phase === 'idle' && dy < 0 && this.flow.start(now)) {
      this.fixtureId=this.theme
      this.sound.action('open')
      this.sessionId = history.createId()
      this.recordMode = history.privacyMode() === 'cloud' ? 'cloud' : 'local'
      this.committed = false
      this.saveBlocked = false
      if(this.data.saveFailed)this.setData({saveFailed:false})
    } else if (phase==='seated') {
      const last=this.lastPose
      const visible=captureDeparture(last && last.phase==='seated' ? seatedMotion(last) : null)
      if(!(dy<0 ? this.flow.rewind(now,visible) : this.flow.finish(now,visible)))return false
      this.poseRecovery=null
    } else return false
    this.checkpoint(false)
    return true
  },
  up(e) {
    const g = this.touch
    if (!g) return
    const now = Date.now()
    const p = e.changedTouches && e.changedTouches[0]
    if (!p || p.identifier !== g.id) { this.cancelTouch(); return }
    if (g.phase==='summary') {
      // The lid is down while the hand and camera are still returning home.
      // Keep one deliberate upward swipe without cutting that moving shot.
      const dy=p.clientY-g.y,dx=p.clientX-g.x
      this.touch=null
      if(dy < -dragThreshold(this.height) && -dy > Math.abs(dx)*1.25) {
        const phase=this.flow.frame(now).phase
        if(phase==='idle')this.verticalAction('idle',dy,now)
        else if(phase==='summary')this.reopenSwipe=dy
      }
      return
    }
    this.track(p, now)
    if(g.phase==='confirm'){
      this.touch=null
      if(!g.moved && now-g.at<550 && this.flow.skipReport(now))this.checkpoint(false)
      return
    }
    if (g.phase==='sculpt') {
      if (g.axis) {
        if(this.flow.setStool(g.stool,now) &&
           this.flow.frame(now).stoolSelection[g.axis]!==g.downFrame.stoolSelection[g.axis])this.sound.action('shape')
        this.checkpoint(false)
      } else if (!g.moved && g.onStool && now-g.at<550 && this.hitsStool(p,g.downFrame)) {
        this.flow.confirm(now)
        this.checkpoint(false)
      }
      this.touch=null
      return
    }
    if(g.axis==='horizontal') {
      this.flow.seatInput(now)
      this.settleSlide(now, Math.abs(this.drag)>=.18 ? Math.sign(this.drag) : 0)
    }
    // Only short, stationary home taps interact with scenery. Do not delay
    // a swipe, steal a press from the seated gesture, or record an effort.
    if(g.phase==='idle' && !g.used && !g.moved && now-g.at<550 && !this.slide && this.guestFrame) {
      const f=this.guestFrame
      const cam=projection(shot(f).cam,f.width,f.height)
      const number=hitGuest(f,cam,p.clientX-(this.canvasLeft || 0),p.clientY-(this.canvasTop || 0))
      if(number!==undefined){
        if(!this.guestTap || f.decorTime-this.guestTap.at>.36)this.sound.action('visitor',number,f.roomId)
        this.guestTap={id:f.roomId,number,at:f.decorTime}
      }else if(!g.axis && hitToilet(f,p.clientX-(this.canvasLeft || 0),p.clientY-(this.canvasTop || 0))){
        this.touch=null
        this.openHistory()
        return
      }
    }
    if (g.phase === 'seated' && !g.moved && !g.used) {
      const ms = this.flow.lift(now)
      if(ms!==false) {
        this.sound.action('release',ms)
        if (!g.downFrame.hasPressed || ms>=EFFORT_MS) this.checkpoint(false)
      }
    }
    this.touch = null
  },
  cancelTouch() {
    const now=Date.now()
    if(this.touch && this.touch.phase==='sculpt') this.flow.cancelStool(now)
    if(this.touch && this.touch.axis==='horizontal') this.settleSlide(now,0)
    this.cancelGrip(now)
    this.touch=null
  },
  cancelGrip(now) {
    if (this.flow.cancelPress(now,this.touch && this.touch.downFrame.hasPressed)) {
      this.sound.action('cancel')
      if (this.lastPose && this.lastPose.phase==='seated') this.poseRecovery={from:this.lastPose,at:this.flow.frame(now).time}
    }
  },
  changeMode(e) {
    if(this.routing || this.flow.phase!=='idle' || this.data.paperMounted || this.touch || this.slide || this.pendingVertical)return
    const next=e.currentTarget.dataset.mode
    if(next==='room')this.openHistory()
    else modes.route(this,next)
  },
  openHistory() {
    if(this.data.paperMounted || this.touch || this.slide || this.routing) return
    if(this.flow.openCalendar()) {
      setCalendarReminder(false)
      if(this.data.calendarUnread)this.setData({calendarUnread:false})
      this.fixtureId=this.theme
      const f=this.flow.frame()
      // Mount the actual paper and finger images during flight. The
      // invisible sheet is already decoded when the ink becomes visible.
      this.paperWaitAt=null
      this.backdropReady=false
      this.needFrozen=false
      this.paperParts=this.data.nativeHome ? new Set(['stock','left','right','leftThumb','rightThumb']) : null
      this.setData({paperMounted:true,paperStaging:true})
      this.layoutPaper(this.width,this.height)
      this.reflect(f)
      this.prepareCalendarBackdrop(f)
      this.startDrawing()
    }
  },
  prepareCalendarBackdrop(f){
    if(!this.canvas || !this.ctx)return
    const remaining=Math.max(0,paperBeats.duration/1000-f.phaseTime)
    const view=this.sceneView(Date.now(),f)
    this.calendarView={...f,...view,progress:1,phaseTime:paperBeats.duration/1000,
      time:f.time+remaining,orbitTime:view.orbitTime+remaining,decorTime:view.decorTime+remaining,hideCalendarPaper:true}
    this.captureCalendarView(this.width,this.height)
  },
  captureCalendarView(width,height){
    const request=this.backdropRequest=(this.backdropRequest || 0)+1
    this.backdropReady=false
    this.needFrozen=false
    let plate
    try{
      const scale=this.pixelScale || 1
      // Match both device-pixel dimensions and the cached panoramic room.
      // A fresh vector redraw has different seams around the scenery.
      const sameSize=width===this.width && height===this.height
      const off=wx.createOffscreenCanvas({type:'2d',
        width:(sameSize && this.canvas.width) || Math.round(width*scale),
        height:(sameSize && this.canvas.height) || Math.round(height*scale)})
      const g=off.getContext('2d')
      g.setTransform(off.width/width,0,0,off.height/height,0,0)
      renderScene(g,{...this.calendarView,width,height,pixelScale:off.width/width},null,this.poseCache)
      plate=off
    }catch(_){this.needFrozen=true}
    if(plate)this.storeCalendarView(plate,request)
  },
  storeCalendarView(plate,request,frozen=false){
    captureRoomBackdrop(plate,this).then(src=>{
      if(this.unloaded || request!==this.backdropRequest)return
      this.setData({calendarBackdrop:src,paperFrozen:frozen,backdropTicket:request})
      if(!this.data.nativeHome)this.backdropReady=true
    }).catch(()=>{
      if(request===this.backdropRequest && !frozen)this.needFrozen=true
    })
  },
  paperReady(event){
    if(event && Number(event.currentTarget.dataset.ticket)!==this.backdropRequest)return
    if(this.data.paperStaging && this.data.calendarBackdrop)this.backdropReady=true
  },
  paperFailed(event){
    if(event && Number(event.currentTarget.dataset.ticket)!==this.backdropRequest)return
    if(this.data.paperStaging && !this.data.paperFrozen)this.needFrozen=true
  },
  showPaper(){
    // Keep the visible q=1 frame intact until the native overlay has
    // rendered. Clearing it to export a clean room exposed a bare toilet
    // for a display frame (several on a busy view bridge).
    const now=Date.now()
    const waitingForParts=this.paperParts && this.paperParts.size && !this.data.paperFrozen
    if(this.ctx && (!this.backdropReady || waitingForParts)){
      if(this.paperWaitAt==null)this.paperWaitAt=now
      if(this.needFrozen || (waitingForParts && now-this.paperWaitAt>120)){
        this.needFrozen=false
        this.paperParts=null
        this.backdropReady=false
        this.storeCalendarView(this.canvas,++this.backdropRequest,true)
      }
      if(now-this.paperWaitAt<550)return
      // A native Canvas can cover all WXML even with zero CSS opacity.
      // If neither export worked, keep the WXML paper readable on its own.
      this.backdropRequest++
      this.setData({paperFrozen:!this.data.nativeHome,calendarBackdrop:''})
    }
    this.stopDrawing()
    this.paperParts=null
    this.readDashboard()
    const request=this.backdropRequest
    this.setData({paperOpen:true,paperStaging:false},()=>{
      const cover=()=>{
        if(!this.unloaded && this.data.paperOpen && request===this.backdropRequest &&
           (this.backdropReady || this.data.nativeHome))this.setData({paperCovered:true})
      }
      // Start only after the view bridge acknowledges the sheet. Allow the
      // 120 ms crossfade and two display frames before parking native layers.
      if(this.data.nativeHome)setTimeout(cover,155)
      else cover()
    })
  },
  readDashboard() {
    this.visit++
    if(this.data.paperOpen && this.data.pageIndex)this.turnPaper(this.data.pageIndex)
    else this.display(history.getDashboard())
    this.refresh()
  },
  back() {
    if(!this.data.paperOpen)return
    this.swipeCancel()
    this.visit++
    this.backdropRequest=(this.backdropRequest || 0)+1
    this.calendarView=null
    const rebind=this.resizeAfterPaper
    this.resizeAfterPaper=false
    // Uncover the still or resize beneath the opaque reading surface. The
    // reverse clock starts only after the view bridge acknowledges it.
    this.setData({paperOpen:false,paperClosing:true,paperCovered:false},()=>{
      if(this.unloaded)return
      this.flow.finishCalendar()
      this.reflect(this.flow.frame())
      if(rebind)this.bindCanvas()
      else this.startDrawing()
    })
  },
  noop() {}
})
