const history=require('../../services/history')
const ui=require('../../ui')
const {calendarData,calendarMethods}=require('./calendar')
const {setCalendarReminder}=require('../../services/calendar-reminder')
const {renderScene}=require('../../scene/index')
const {enterRoom}=require('../../services/room-selection')
const {festivalAt}=require('../../services/festivals')
const {captureRoomBackdrop}=require('../../scene/calendar-backdrop')

Page({
  data:{...calendarData,paintBackdrop:true},
  ...calendarMethods,
  onLoad() {
    const nav=ui.insets()
    this.visit=0
    this.roomId=enterRoom()
    this.setData({top:nav.top,navHeight:nav.height})
    this.onNetwork=status=>{if(this.visible && status.isConnected)this.refresh()}
    wx.onNetworkStatusChange(this.onNetwork)
  },
  onShow() {
    this.visible=true
    this.visit++
    setCalendarReminder(false)
    this.layoutPaper()
    this.display(history.getDashboard())
    this.refresh()
  },
  onReady(){this.drawBackdrop()},
  onResize(){
    this.layoutPaper()
    this.drawBackdrop()
  },
  drawBackdrop(){
    // The native canvas sits outside the viewport while creating the still.
    // Its native compositing layer must not cover the paper or the reader.
    const request=this.backdropRequest=(this.backdropRequest || 0)+1
    const render=()=>this.createSelectorQuery().select('#calendar-room').fields({node:true,size:true}).exec(async rows=>{
      const surface=rows && rows[0]
      if(!surface || !surface.node || !surface.width || !surface.height || !this.visible)return
      const {node,width,height}=surface
      const info=wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      const ratio=Math.min(2,info.pixelRatio || 1)
      node.width=Math.round(width*ratio);node.height=Math.round(height*ratio)
      const ctx=node.getContext('2d')
      ctx.setTransform(node.width/width,0,0,node.height/height,0,0)
      renderScene(ctx,{width,height,phase:'idle',roomId:this.roomId,festival:festivalAt(),
        time:0,orbitTime:0,progress:0,pixelScale:node.width/width})
      try{
        const src=await captureRoomBackdrop(node,this)
        if(this.visible && request===this.backdropRequest)this.setData({calendarBackdrop:src,paintBackdrop:false})
      }catch(_){
        if(this.visible && request===this.backdropRequest)this.setData({paintBackdrop:false})
      }
    })
    if(this.data.paintBackdrop)render()
    else this.setData({paintBackdrop:true},render)
  },
  onHide(){this.visible=false},
  onUnload(){
    this.visible=false
    if(wx.offNetworkStatusChange)wx.offNetworkStatusChange(this.onNetwork)
  },
  back(){wx.navigateBack({delta:1,fail:()=>wx.reLaunch({url:'/pages/room/index'})})}
})
