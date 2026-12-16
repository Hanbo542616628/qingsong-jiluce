const {today,shift,valid}=require('../services/period')
const {swipeHandlers}=require('../services/calendar-swipe')
const {createSound}=require('../sound')
const {createHaptics}=require('../haptics')
const {insets}=require('../ui')
const modes=require('../modes/bar')
const {createDial}=require('./dial')
const {createDailyStore}=require('./store')
const {createTimer}=require('./timer')
const ui=require('./model')

Page({
  data:{
    tabs:[],mode:'fitness',fitness:true,calendarUnread:false,muted:false,top:28,barSize:44,soundX:0,soundOffset:0,
    now:'',safe:0,small:false,hero:310,contentTop:90,available:730,
    editor:false,choosing:false,expanded:false,quick:[],sportName:'快走',sportMinutes:0,sportCount:0,sets:0,
    face:'00:00',longClock:false,metric:'',journal:'',relative:'',dateTitle:'',plates:[],mealCount:0,menu:[],dish:'',
    dayLabel:'今天',kinds:[],choices:[],levels:[],minutesOptions:[10,20,30,45,60],
    draft:ui.defaults('fitness',[]),custom:false,level:2,history:false,dates:[],total:[],entries:[],selected:'',
    interval:'',calendarSlide:'',weekdays:ui.weekdays,blanks:[],weeks:6,monthHeight:0,gridHeight:0,
    selectedLabel:'',deleting:false,confirmDiscard:false,modifying:false,
    showTimer:false,recording:false,review:false,watch:'00:00:00',startTime:'',timerName:'',timerWarning:'',canUndo:false,
    message:'',error:'',failed:false,count:0,canRepeat:false,repeatText:'',saved:false
  },
  ...swipeHandlers('swipeMonth'),
  onLoad(options){
    this.mode=options && options.mode==='food'?'food':'fitness'
    this.fit=this.mode==='fitness'
    this.log=createDailyStore(wx,this.mode)
    this.sound=createSound(wx,createHaptics(wx))
    if(this.fit)this.clock=createTimer(wx)
    this.rows=[]
    this.layout()
    this.setData({fitness:this.fit,kinds:ui.list(this.fit?ui.activities:ui.meals),
      levels:(this.fit?ui.intensity:ui.amounts).map((label,i)=>({value:i+1,label})),muted:this.sound.muted})
  },
  layout(after){
    const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()
    const safe=Math.max(0,Math.min(40,info.safeArea?info.screenHeight-info.safeArea.bottom:0)) || 0
    const h=info.windowHeight || 844
    const bar=modes.layout(this.mode),top=insets().top
    const contentTop=top+bar.barSize+bar.soundOffset+18
    const available=h-contentTop-safe
    const small=available<605
    const hero=Math.round(Math.max(195,Math.min((info.windowWidth || 390)*.93,available-(small?236:294),385)))
    const monthHeight=Math.min(760+safe,h-top-bar.barSize-8)
    const gridHeight=Math.max(222,Math.min(346,Math.floor((monthHeight-safe)*.48)))
    this.setData({...bar,top,contentTop,available,hero,small,safe,monthHeight,gridHeight},after || (()=>{}))
  },
  onReady(){this.ready=true;this.layout(()=>this.attach())},
  onResize(){this.layout(()=>{if(this.ready)this.attach()})},
  attach(){
    if(!this.fit)return
    const id=this.ticket=(this.ticket || 0)+1
    this.createSelectorQuery().select('#daily-art').fields({node:true,size:true}).exec(data=>{
      const box=data && data[0]
      if(!box || !box.node || !box.width || !box.height || id!==this.ticket || this.dead)return
      if(this.art)this.art.dispose()
      const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()
      this.art=createDial(box.node,box.width,box.height,wx,info.pixelRatio)
      this.paint()
    })
  },
  paint(celebrate=false){
    if(!this.art)return
    const d=this.data
    if(!this.visible || d.editor || d.history || d.choosing || d.confirmDiscard || d.failed){this.art.pause();return}
    this.art.set(d.draft.kind,d.recording,this.watch?this.watch.seconds:0,celebrate)
    this.art.resume()
  },
  onShow(){
    this.visible=true
    this.routing=false
    this.sound.resume()
    this.setData({muted:this.sound.readMuted()})
    this.load()
    this.paint()
    this.tick()
  },
  onHide(){
    this.visible=false
    this.swipeCancel()
    clearTimeout(this.loop)
    if(this.art)this.art.pause()
    this.sound.suspend()
  },
  onUnload(){
    this.dead=true
    clearTimeout(this.loop);clearTimeout(this.dismiss)
    if(this.art)this.art.dispose()
    this.sound.destroy()
  },
  changeMode(e){
    if(this.data.history || this.data.deleting || this.data.confirmDiscard || this.data.choosing || this.data.editor)return
    const next=e.currentTarget.dataset.mode
    if(this.mode===next)this.openHistory()
    else modes.route(this,next)
  },
  toggleSound(){this.setData({muted:this.sound.setMuted(!this.sound.muted)})},
  chooseSport(){
    if(this.watch || this.data.failed)return
    this.notice('')
    this.setData({choosing:true})
    this.paint()
  },
  dismissLayer(){
    if(this.data.deleting || this.data.confirmDiscard)this.cancel()
    else if(this.data.choosing){this.setData({choosing:false});this.paint()}
    else if(this.data.history)this.closeHistory()
    else if(this.data.editor)this.cancel()
  },
  refreshHome(day){
    if(!this.fit){
      this.setData(ui.diary(this.rows,day || this.data.journal || today(),today(),ui.clock()))
      return
    }
    const now=today()
    const sessions=this.rows.filter(r=>r.day===now)
    this.setData({sportMinutes:sessions.reduce((n,r)=>n+r.minutes,0),sportCount:sessions.length})
  },
  browse(e){
    const n=Number(e.currentTarget.dataset.step)
    const day=n?shift(this.data.journal,n):today()
    if(day<=today())this.refreshHome(day)
  },
  jumpDate(e){
    const day=e.detail.value
    if(day && day<=today())this.refreshHome(day)
  },
  openMeal(e){
    if(this.fit || this.data.failed)return
    const {kind,id}=e.currentTarget.dataset
    const day=this.data.journal
    if(id && this.rows.some(r=>r.day===day && r.kind===kind))return
    this.notice('')
    this.lock=0
    this.reset(day)
    this.patch({kind,time:ui.mealTime(kind,day,today(),ui.clock())})
    this.setData({editor:true})
    const last=id && this.rows.find(r=>r.id===id && r.day<day && r.kind===kind)
    if(last){
      this.copyFrom(last)
      this.save()
    }
  },
  menuWords(kind,note){
    const picked=(note || '').split('、').map(word=>word.trim())
    return ui.suggestions[kind].map(word=>({word,on:picked.includes(word)}))
  },
  addDish(e){
    const word=e.currentTarget.dataset.word
    const parts=(this.data.draft.note || '').split('、').map(s=>s.trim()).filter(Boolean)
    const text=(parts.includes(word)?parts.filter(w=>w!==word):parts.concat(word)).join('、')
    if(Array.from(text).length>60){this.notice('菜名最多填写60个字',true);return}
    this.inputNote({detail:{value:text}})
  },
  toggleDetails(){this.setData({expanded:!this.data.expanded})},
  manual(){
    if(this.watch || this.data.failed)return
    const kind=this.data.draft.kind
    this.notice('')
    this.lock=0
    this.reset()
    this.patch({kind})
    this.setData({editor:true})
    this.paint()
  },
  inputMetric(e){
    if(this.data.metric)this.patch({[this.data.metric]:e.detail.value})
  },
  countSet(e){
    if(!this.watch || this.watch.kind!=='strength')return
    const n=this.data.sets+Number(e.currentTarget.dataset.delta)
    if(n>=0 && n<=999 && this.updateWatch(this.clock.setCount(n)))this.sound.action('shape')
  },
  notice(message,error=false){
    clearTimeout(this.dismiss)
    this.setData({message:error?'':message,error:error?message:''})
    if(message)this.dismiss=setTimeout(()=>{if(!this.dead && !this.data.failed)this.setData({message:'',error:''})},error?3500:2200)
  },
  load(){
    const result=this.log.read()
    if(!result.ok){this.setData({failed:true,error:result.error});return}
    this.rows=result.records
    const followToday=this.data.selected===this.data.now
    this.refreshHome(this.data.journal===this.data.now?today():this.data.journal)
    this.setData({failed:false,error:'',now:today()})
    if(this.draftIdle())this.reset()
    else this.renderDraft(this.data.draft)
    if(this.clock)this.updateWatch(this.clock.read())
    if(this.data.history)this.historyAt(followToday?today():this.data.selected,!followToday)
  },
  draftIdle(){
    const d=this.data
    return !this.dirty && !d.review && !d.modifying && !d.editor && !d.choosing && !d.confirmDiscard && !this.watch
  },
  tick(){
    clearTimeout(this.loop)
    if(!this.visible || this.dead)return
    const day=today(), d=this.data.draft
    if(this.data.now!==day){
      const followToday=this.data.selected===this.data.now
      this.refreshHome(this.data.journal===this.data.now?day:this.data.journal)
      this.setData({now:day})
      if(this.data.history)this.historyAt(followToday?day:this.data.selected,!followToday)
      if(this.draftIdle())this.reset()
      else this.renderDraft(d)
    }else if(this.draftIdle() && d.time!==ui.clock()){this.reset();this.refreshHome()}
    if(this.clock && this.data.recording)this.updateWatch(this.clock.read())
    this.loop=setTimeout(()=>this.tick(),this.data.recording?1000:15000)
  },
  reset(day=today()){
    this.dirty=day!==today()
    this.setData({editor:false,expanded:false,choosing:false,modifying:false,review:false,deleting:false,confirmDiscard:false,custom:false})
    this.renderDraft(ui.defaults(this.mode,this.rows,day))
  },
  renderDraft(draft){
    this.last=this.rows.find(r=>r.kind===draft.kind && r.day<=draft.day && (this.fit || r.groups.length || r.note))
    const dayLabel=ui.stamp(draft.day,today())
    const repeatText=this.last?(this.fit?'上次 '+this.last.minutes+' 分钟':'沿用上次'+ui.names[draft.kind]):''
    const extra=this.fit?{sportName:ui.names[draft.kind],quick:ui.sports(draft.kind,this.rows),
      metric:draft.kind==='strength'?'sets':['walk','run','ride','swim'].includes(draft.kind)?'distance':''}:
      {menu:this.menuWords(draft.kind,draft.note),dish:ui.names[draft.kind]}
    this.setData({...extra,draft,dayLabel,level:this.fit?draft.intensity:draft.amount,choices:ui.foods(draft.groups || []),
      canRepeat:!!this.last && !draft.id && !this.data.review,repeatText,
      count:this.rows.filter(r=>r.day===draft.day).length})
    this.paint()
  },
  patch(values){
    if(this.data.error && !this.data.failed)this.notice('')
    this.dirty=true
    this.renderDraft({...this.data.draft,...values})
  },
  pickKind(e){
    const kind=e.currentTarget.dataset.kind
    if(this.data.showTimer || this.data.review)return
    this.setData({choosing:false})
    this.patch(this.fit && this.data.draft.kind!==kind?{kind,distance:'',sets:''}:{kind})
  },
  pickDuration(e){
    const n=Number(e.currentTarget.dataset.minutes)
    this.setData({custom:!n})
    if(n)this.patch({minutes:n})
  },
  inputMinutes(e){this.dirty=true;this.setData({draft:{...this.data.draft,minutes:e.detail.value}})},
  inputNote(e){
    if(this.data.error && !this.data.failed && e.detail.value.trim())this.notice('')
    this.dirty=true
    this.setData({draft:{...this.data.draft,note:e.detail.value},...(!this.fit?{menu:this.menuWords(this.data.draft.kind,e.detail.value)}:{})})
  },
  pickLevel(e){
    this.patch({[this.fit?'intensity':'amount']:Number(e.currentTarget.dataset.level)})
  },
  toggleGroup(e){
    const key=e.currentTarget.dataset.group,groups=this.data.draft.groups
    this.patch({groups:groups.includes(key)?groups.filter(g=>g!==key):groups.concat(key)})
  },
  changeDate(e){if(e.detail.value && e.detail.value<=today())this.patch({day:e.detail.value})},
  changeTime(e){
    const time=e.detail.value
    if(!time)return
    const pick=!this.fit && !this.data.draft.id && !this.dirty
    this.patch(pick?{time,kind:ui.mealAt(time)}:{time})
  },
  reuse(){
    if(!this.last || !this.data.canRepeat)return
    this.copyFrom(this.last)
    this.notice('已带入，可修改')
  },
  copyFrom(r){
    if(this.fit)this.setData({custom:!this.data.minutesOptions.includes(r.minutes)})
    this.patch(this.fit?{minutes:r.minutes,intensity:r.intensity,note:r.note || '',distance:r.distance || '',sets:r.sets || ''}:
      {groups:r.groups.slice(),amount:r.amount,note:r.note || ''})
    if(!this.fit && r.groups.length)this.setData({expanded:true})
  },
  save(){
    if(this.data.failed || this.data.showTimer || this.data.deleting || Date.now()<this.lock)return
    const d={...this.data.draft}
    if(this.fit){
      d.minutes=Number(d.minutes)
      for(const field of ['sets','distance']){
        if(field===this.data.metric && d[field]!=='' && d[field]!=null)d[field]=Number(d[field])
        else delete d[field]
      }
    }
    else if(!d.groups.length && !String(d.note || '').trim()){this.notice('写下菜名，或点选食物',true);return}
    const result=this.log.save(d)
    if(!result.ok){this.notice(result.error,true);return}
    this.lock=Date.now()+650
    const review=this.data.review
    const clear=review?this.clock.clear():null
    this.complete(result,d.day,d.id?'修改已保存':this.fit?'运动已记下':'这餐已记下')
    if(clear){
      if(clear.ok)this.updateWatch(clear)
      else{
        this.updateWatch({ok:true,timer:this.watch})
        this.setData({confirmDiscard:true})
        this.notice('运动已保存，请清除旧计时',true)
      }
    }
  },
  complete(result,day,message,undo=false){
    if(!result.ok){this.notice(result.error,true);return}
    const changed=JSON.stringify(this.rows)!==JSON.stringify(result.records)
    this.rows=result.records
    this.setData({canUndo:changed?!undo:this.data.canUndo})
    this.refreshHome(day)
    this.reset()
    if(this.data.history)this.historyAt(day,true)
    if(changed){
      this.paint(true)
      this.sound.action('shape')
    }
    this.notice(changed?message:'记录未更改')
  },
  undo(){
    if(!this.data.canUndo || this.data.modifying || this.data.review)return
    this.lock=0
    this.complete(this.log.undo(),this.data.history?this.data.selected:this.data.journal || today(),'已撤销',true)
  },
  openHistory(){
    if(this.data.failed || this.data.deleting || this.data.confirmDiscard)return
    const day=this.fit?today():this.data.journal
    this.notice('')
    this.historyAt(day)
    if(this.art)this.art.pause()
  },
  historyAt(selected,retainDay=false){
    const now=today()
    if(!valid(selected) || selected>now)return
    if(!retainDay)this.preferredDay=+selected.slice(8)
    this.setData({history:true,...ui.historyView(this.rows,this.mode,selected,now)})
  },
  closeHistory(){
    this.swipeCancel()
    this.setData({history:false,calendarSlide:''})
    this.paint()
  },
  swipeMonth(step){
    if(!this.data.history){
      if(this.fit || this.data.editor || this.data.failed)return false
      const day=shift(this.data.journal,step)
      if(!day || day>today())return false
      this.refreshHome(day)
      return true
    }
    const day=ui.moveMonth(this.data.selected,step,this.preferredDay,today())
    if(day===this.data.selected)return false
    this.historyAt(day,true)
  },
  historyDay(e){
    const day=e.currentTarget.dataset.day
    if(this.data.dates.some(d=>d.day===day && !d.future))this.historyAt(day)
  },
  historyDate(e){this.historyAt(e.detail.value)},
  historyToday(){this.historyAt(today())},
  addForDay(){
    if(this.watch){this.notice('请先结束或取消运动计时',true);return}
    this.lock=0
    if(this.fit){
      this.reset(this.data.selected)
      this.dirty=true
      this.setData({editor:true})
    }else this.refreshHome(this.data.selected)
    this.closeHistory()
  },
  editEntry(e){
    if(this.watch){this.notice('请先结束或取消运动计时',true);return}
    const r=this.rows.find(v=>v.id===e.currentTarget.dataset.id)
    if(!r)return
    this.notice('')
    this.lock=0
    this.dirty=true
    this.setData({editor:true,expanded:!this.fit && r.groups.length>0,modifying:true,custom:this.fit && !this.data.minutesOptions.includes(r.minutes)})
    this.renderDraft({...ui.defaults(this.mode,[]),...r})
    this.closeHistory()
  },
  remove(){
    const d=this.data.draft
    if(!d.id)return
    if(!this.data.deleting){this.setData({deleting:true});return}
    this.complete(this.log.remove(d.id),d.day,'已删除')
  },
  cancel(){
    if(this.data.deleting || this.data.confirmDiscard){this.setData({deleting:false,confirmDiscard:false});this.paint();return}
    const review=this.data.review
    this.reset()
    if(review)this.updateWatch(this.clock.read())
  },
  updateWatch(result){
    if(!result.ok){
      // A failed pause or a transient read must not turn a running clock
      // into a paused UI. Keep the last confirmed state for the next tick.
      this.notice(result.error,true)
      return false
    }
    const t=this.watch=result.timer
    this.setData({showTimer:!!t && !this.data.review,recording:!!(t && t.running),
      sets:t?t.sets || 0:0,longClock:!!(t && t.seconds>=3600),
      face:t?ui.elapsed(t.seconds).slice(t.seconds>=3600?0:3):'00:00',
      watch:t?ui.elapsed(t.seconds):'',startTime:t?t.time:'',timerName:t?ui.names[t.kind]:'',timerWarning:t?t.warning:''})
    if(t && this.data.draft.kind!==t.kind && !this.data.review)this.patch({kind:t.kind})
    else this.paint()
    return true
  },
  startTimer(){
    if(this.data.modifying || this.data.review || this.watch)return
    this.notice('')
    if(this.updateWatch(this.clock.start(this.data.draft.kind))){
      this.dirty=true
      this.lock=0
      this.sound.action('shape')
      this.tick()
    }
  },
  pauseTimer(){
    if(!this.watch)return
    if(this.updateWatch(this.watch.running?this.clock.pause():this.clock.resume()))this.tick()
  },
  finishTimer(){
    if(!this.watch || !this.updateWatch(this.clock.pause()))return
    const t=this.watch
    const minutes=Math.max(1,Math.round(t.seconds/60))
    this.setData({review:true,editor:true,showTimer:false,custom:!this.data.minutesOptions.includes(minutes)})
    this.patch({day:t.day,time:t.time,kind:t.kind,minutes,sets:t.sets || ''})
    if(t.warning || t.seconds<60)this.notice(t.warning || '不到 1 分钟，可修改时长')
  },
  discardTimer(){
    if(!this.data.confirmDiscard){this.setData({confirmDiscard:true});this.paint();return}
    if(this.updateWatch(this.clock.clear()))this.reset()
  }
})
