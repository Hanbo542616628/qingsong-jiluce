const {today,createPeriodStore}=require('../../services/period')
const {weekdays,find,first,forward,back,todayView,calendarView,symptoms,controls}=require('./dates')
const {createSound}=require('../../sound')
const {createHaptics}=require('../../haptics')
const {insets}=require('../../ui')
const {pond}=require('../../scene/period-pond')
const {onPortrait}=require('../../scene/period-hit')

const modes=require('../../modes/bar')
const {track}=require('./swipe')
const {swipeHandlers}=require('../../services/calendar-swipe')
const themeKey='dundun.period.theme.v1'
const themeCount=require('../../scene/period-themes').names.length
Page({
  ...swipeHandlers('swipeMonth'),
  data:{
    top:28,muted:false,calendarUnread:false,mode:'period',tabs:[],barSize:44,soundX:0,soundOffset:0,active:false,ended:false,day:'',level:0,headline:'经期记录',button:'经期来了',
    recent:'',caption:'',state:'idle',week:[],weekdays,open:false,cells:[],pain:0,color:0,deleting:false,pending:'',calendarSlide:'',...controls(0,0),
    canUndo:false,message:'',error:'',failed:false,compact:false,safe:0,
    theme:0,detail:null,themeBottom:165,handleX:294,handleY:93,calendarX:44,toolSize:52,headerTop:90,headerX:195,headerWidth:172
  },
  onLoad(){
    this.store=createPeriodStore(wx)
    this.sound=createSound(wx,createHaptics(wx))
    this.records=[]
    try{
      const theme=wx.getStorageSync(themeKey)
      if(Number.isInteger(theme) && theme>=0 && theme<themeCount)this.setData({theme})
    }catch(_){}
    this.layout()
  },
  layout(){
    const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()
    this.width=info.windowWidth || 390
    this.height=info.windowHeight || 844
    const bottom=info.safeArea && info.screenHeight-info.safeArea.bottom
    const top=insets().top
    const bar=modes.layout('period'),compact=this.height-top-(bottom || 0)<695
    const {barSize,soundX,soundOffset}=bar
    // Keep both icons tied to the date. On narrow devices the volume control
    // can occupy the right end of this same row below the WeChat capsule.
    const right=soundOffset?soundX:this.width
    const toolSize=compact?46:52,gap=compact?8:12
    const headerWidth=Math.min(Math.round(this.width*.44),185,right-2*(toolSize+gap+9))
    const headerX=right/2
    const headerTop=Math.max(top+barSize+13,Math.round(this.height*.122))
    const rowHeight=compact?49:59
    const handleY=headerTop+(rowHeight-toolSize)/2
    const handleX=headerX+headerWidth/2+gap,calendarX=headerX-headerWidth/2-gap-toolSize
    this.themeBottom=Math.max(headerTop+rowHeight,Math.round(this.height*.23))
    this.setData({...bar,top,compact,safe:Math.max(0,Math.min(40,bottom || 0)),
      calendarX,handleX,handleY,toolSize,headerX,headerWidth,headerTop,themeBottom:this.themeBottom})
  },
  onReady(){this.attach()},
  onResize(){this.cancelTouch();this.layout();this.attach()},
  attach(){
    const id=this.ticket=(this.ticket || 0)+1
    this.createSelectorQuery().select('#pond').fields({node:true,size:true}).exec(result=>{
      const box=result && result[0]
      if(this.dead || id!==this.ticket || !box || !box.node || !box.width || !box.height)return
      if(this.scene)this.scene.dispose()
      const device=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()
      this.scene=pond(box.node,box.width,box.height,wx,device.pixelRatio,this.data.active,this.data.level,this.data.pain || 1,this.data.ended,this.data.color,this.data.theme)
      if(this.scene.handle)this.scene.handle(this.data.handleX,this.data.handleY,this.data.toolSize)
      if(this.visible){
        this.scene.resume()
        if(this.data.open)this.scene.pause()
      }
    })
  },
  onShow(){
    this.routing=false
    this.visible=true
    this.sound.resume()
    this.setData({muted:this.sound.readMuted()})
    this.reload()
    this.midnight()
    if(this.scene && !this.data.open)this.scene.resume()
  },
  onHide(){
    this.cancelTouch()
    this.swipeCancel()
    this.visible=false
    if(this.scene)this.scene.pause()
    this.sound.suspend()
    clearTimeout(this.roll)
  },
  onUnload(){
    this.cancelTouch()
    this.dead=true
    clearTimeout(this.roll);clearTimeout(this.dismiss)
    if(this.scene)this.scene.dispose()
    this.sound.destroy()
  },
  midnight(){
    clearTimeout(this.roll)
    const now=new Date(Date.now())
    const wait=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1).getTime()-now.getTime()+180
    this.roll=setTimeout(()=>{if(this.visible){this.reload();this.midnight()}},Math.max(250,wait))
  },
  reload(){
    this.cancelTouch()
    const result=this.store.read()
    if(!result.ok){this.setData({error:result.error,failed:true});return}
    this.records=result.records
    this.setData({failed:false,error:''})
    this.refresh()
  },
  refresh(action){
    const day=today()
    const view=todayView(this.records,day)
    if(this.scene && this.scene.set)this.scene.set(view.active,view.level,action,view.pain || 1,view.ended,view.color)
    if(this.data.open)Object.assign(view,calendarView(this.records,day,this.month,this.selected,this.pending))
    this.setData({...view,detail:null})
  },
  toggleSound(){
    if(this.touch || this.data.open)return
    this.setData({muted:this.sound.setMuted(!this.sound.muted)})
  },
  changeMode(e){
    if(this.data.open || this.touch)return
    const next=e.currentTarget.dataset.mode
    if(next==='period')this.openCalendar()
    else modes.route(this,next)
  },

  notice(message,error=false){
    clearTimeout(this.dismiss)
    this.setData({message:error?'':message,error:error?message:''})
    if(!message)return
    this.dismiss=setTimeout(()=>{
      if(!this.dead && !this.data.failed)this.setData({message:'',error:''})
    },error?3400:2000)
  },
  commit(result,action,message){
    if(!result.ok){this.refresh();this.notice(result.error,true);return}
    const changed=JSON.stringify(this.records)!==JSON.stringify(result.records)
    this.records=result.records
    this.pending=null
    this.setData({canUndo:changed?action!=='undo':this.data.canUndo,deleting:false})
    this.refresh(changed?action:null)
    this.notice(changed?message:'日期未更改')
    if(changed)this.sound.action('petals',action)
  },
  recordToday(){
    if(this.touch || this.data.failed || this.data.open || Date.now()<this.until)return
    const day=today()
    if(day!==this.data.day){this.reload();return}
    this.until=Date.now()+600
    const record=find(this.records,day)
    if(!record)this.commit(this.store.save(null,day,null),'start','已记下开始日')
    else if(!record.end)this.commit(this.store.save(record.start,record.start,day),'end','今天是最后一天')
    else this.commit(this.store.save(record.start,record.start,null),'start','已恢复记录')
  },
  sample(){
    const day=this.data.open?this.selected:this.data.day
    const r=find(this.records,day)
    if(!r || day>today() || this.data.failed || this.pending || this.data.deleting)return
    return {day,...symptoms(r,day)}
  },
  writeSample(day,level,pain,color){
    if(!this.data.open && day!==today()){this.reload();return}
    this.commit(this.store.setSymptoms(day,level,pain,color),'flow','')
  },
  inspect(e){
    if(this.touch || this.data.open || !this.sample())return
    const detail=this.data.summary.find(item=>item.field===e.currentTarget.dataset.field)
    if(detail)this.setData({detail})
  },
  hideDetail(){if(this.data.detail)this.setData({detail:null})},
  clearField(){
    const field=this.data.detail && this.data.detail.field
    if(this.touch || this.data.open || !field)return
    const s=this.sample()
    if(!s || !s[field])return
    s[field]=0
    this.writeSample(s.day,s.level,s.pain,s.color)
  },
  setFlow(e){
    const sample=this.sample()
    if(!sample || this.touch)return
    const n=Number(e.currentTarget.dataset.level)
    this.writeSample(sample.day,sample.level===n?0:n,sample.pain,sample.color)
  },
  setColor(e){
    const sample=this.sample()
    if(!sample || this.touch)return
    const n=Number(e.currentTarget.dataset.color)
    this.writeSample(sample.day,sample.level,sample.pain,sample.color===n?0:n)
  },
  setPain(e){
    const sample=this.sample()
    if(!sample || this.touch)return
    const n=Number(e.currentTarget.dataset.pain)
    this.writeSample(sample.day,sample.level,sample.pain===n?0:n,sample.color)
  },
  down(e){
    if(this.touch || e.touches.length!==1){this.cancelTouch();return}
    const p=e.touches[0]
    this.hideDetail()
    // Resolve the gesture at contact. Crossing the boundary later can never
    // change a colour swipe into a theme swipe, or edit a record by accident.
    const tool=e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.tool
    if(tool)this.ignoreToolTap=false
    if(!this.data.open && (tool || p.clientY<this.themeBottom || !this.hitFriend(p))){
      if(this.scene && this.scene.stopPeek)this.scene.stopPeek()
      this.touch={theme:this.data.theme,x:p.clientX,y:p.clientY,id:p.identifier,calendar:false,tool}
      return
    }
    const sample=this.sample()
    if(this.data.open && !sample || this.data.failed)return
    this.touch={...sample,x:p.clientX,y:p.clientY,id:p.identifier,calendar:this.data.open,at:Date.now(),
      onDrop:true,
      step:this.data.open?34:Math.min(76,this.width*.155)}
    if(!this.data.open && this.scene && this.scene.stopHint)this.scene.stopHint()
  },
  hitFriend(p){
    if(this.scene && this.scene.hit)return this.scene.hit(p.clientX,p.clientY)
    return onPortrait(this.data.theme,p.clientX,p.clientY,this.width,this.height)
  },
  headerTap(e){
    if(this.data.open || this.touch || this.ignoreToolTap)return
    if(e.currentTarget.dataset.tool==='calendar')this.openCalendar()
    else this.chooseTheme((this.data.theme+1)%themeCount)
  },
  slideTheme(g,p){
    const dx=p.clientX-g.x,dy=p.clientY-g.y
    if(!g.axis && Math.max(Math.abs(dx),Math.abs(dy))>=9)g.axis=Math.abs(dx)>Math.abs(dy)*1.2?'x':'y'
    if(g.tool && g.axis)this.ignoreToolTap=true
    if(g.axis!=='x')return
    const offset=Math.max(-1,Math.min(1,dx/this.width))
    if(g.offset!==offset && this.scene && this.scene.themeDrag)this.scene.themeDrag(offset)
    g.offset=offset
  },
  settleTheme(g,p){
    if(g.tool && !g.axis)return
    const dx=p?p.clientX-g.x:0
    const turn=p && g.axis==='x' && Math.abs(dx)>=Math.max(34,Math.min(50,this.width*.11)) &&
      Math.abs(dx)>Math.abs(p.clientY-g.y)
    this.chooseTheme(turn?(g.theme+themeCount+(dx<0?1:-1))%themeCount:g.theme)
  },
  chooseTheme(theme){
    if(this.scene && this.scene.themeEnd)this.scene.themeEnd(theme)
    if(theme===this.data.theme)return
    this.setData({theme})
    try{
      if(wx.setStorageSync(themeKey,theme)===false)this.notice('仅本次切换，未保存主题',true)
    }catch(_){this.notice('仅本次切换，未保存主题',true)}
  },
  updateDrag(p){
    const g=this.touch
    if(!g || !p || p.identifier!==g.id)return
    if(g.theme!==undefined){this.slideTheme(g,p);return}
    if(!g.day)return
    if(Math.hypot(p.clientX-g.x,p.clientY-g.y)>8)g.onDrop=false
    const drag=track(g,p)
    if(!drag)return
    if(!g.calendar && this.scene && this.scene.drag)this.scene.drag(drag)
    const prev=g.drag || g
    if(prev.level!==drag.level || prev.color!==drag.color){
      this.setData(controls(drag.level,g.pain,drag.color))
    }
    g.drag=drag
  },
  move(e){
    if(e.touches.length!==1){this.cancelTouch();return}
    this.updateDrag(e.touches[0])
  },
  up(e){
    const g=this.touch
    if(!g)return
    const p=e.changedTouches[0]
    if(!p || p.identifier!==g.id || e.touches && e.touches.length || this.data.open!==g.calendar){this.cancelTouch();return}
    this.updateDrag(p)
    this.touch=null
    if(g.theme!==undefined){
      this.settleTheme(g,p)
    }else if(g.drag){
      const {level,color}=g.drag
      if(level!==g.level || color!==g.color)this.writeSample(g.day,level,g.pain,color)
      else this.refresh()
    }else if(g.day && g.onDrop && Date.now()-g.at<550){
      // An untouched portrait already shows level one. Calendar backfill
      // retains an explicitly empty selection until a rating is picked.
      const current=g.calendar?g.pain:(g.pain || 1)
      this.writeSample(g.day,g.level,current%3+1,g.color)
    }else if(!g.calendar && this.scene && this.scene.set){
      this.scene.set(this.data.active,this.data.level,'wave',this.data.pain || 1,this.data.ended,this.data.color)
    }
  },
  cancelTouch(){
    const g=this.touch
    this.touch=null
    if(g && g.tool)this.ignoreToolTap=true
    if(g && g.theme!==undefined)this.settleTheme(g)
    else if(g && g.drag)this.refresh()
  },
  undo(){
    if(!this.data.canUndo || this.pending || this.data.deleting || this.touch)return
    this.until=0
    this.commit(this.store.undo(),'undo','已撤销')
  },
  openCalendar(event){
    if(this.data.open || this.data.failed || this.touch)return
    this.hideDetail()
    this.selected=event && event.currentTarget.dataset.day || today()
    this.month=first(this.selected)
    this.pending=null
    if(this.scene)this.scene.pause()
    this.notice('')
    this.setData({open:true,deleting:false,calendarSlide:'',...calendarView(this.records,today(),this.month,this.selected,null)})
  },
  closeCalendar(){
    this.swipeCancel()
    this.touch=null
    this.pending=null
    this.notice('')
    this.setData({open:false,deleting:false,pending:''})
    this.refresh()
    if(this.scene && this.visible)this.scene.resume()
  },
  back(){
    if(this.pending || this.data.deleting)this.cancelEdit()
    else this.closeCalendar()
  },
  changeMonth(e){
    this.swipeMonth(Number(e.currentTarget.dataset.step))
  },
  swipeMonth(step){
    if(!this.data.open || this.data.deleting || this.touch || step>0 && !this.data.canNext)return false
    const month=step>0?forward(this.month):step<0?back(this.month):first(today())
    if(!month)return false
    this.month=month
    this.selected=month===first(today())?today():month
    this.notice('')
    this.refresh()
  },
  pickDay(e){
    const day=e.currentTarget.dataset.day
    if(!day || day>today() || this.data.deleting || this.touch)return
    this.selected=day
    this.notice('')
    this.refresh()
  },
  mark(e){
    if(!this.data.open || this.data.futureMonth || this.data.failed || this.data.deleting || this.touch)return
    const day=this.selected, kind=e.currentTarget.dataset.kind
    if(kind!=='start' && kind!=='end')return
    const pending=this.pending
    if(pending && pending.kind===kind)return
    if(pending){
      const a=kind==='start'?day:pending.day,b=kind==='end'?day:pending.day
      this.commit(this.store.save(null,a,b),'end','已记录这段经期')
      return
    }
    const current=find(this.records,day)
    if(!current && (kind==='end' || this.records.some(r=>r.start>day))){
      this.pending={day,kind}
      this.notice('')
      this.refresh()
      return
    }
    this.commit(this.store.markDay(day,kind),kind,kind==='start'?'已设为开始日':'已设为结束日')
  },
  extend(){
    if(!this.pending || !this.data.extendStart || this.selected!==this.pending.day)return
    const {day,kind}=this.pending
    this.commit(this.store.markDay(day,kind,this.data.extendStart),kind,'已更新日期')
  },
  cancelEdit(){
    this.pending=null
    this.setData({deleting:false})
    this.notice('')
    this.refresh()
  },
  remove(){
    const r=find(this.records,this.selected)
    if(!this.data.open || this.data.futureMonth || !r || this.pending || this.touch)return
    if(!this.data.deleting){
      this.notice('')
      this.setData({deleting:true})
      return
    }
    this.commit(this.store.remove(r.start),'flow','已删除')
  }
})
