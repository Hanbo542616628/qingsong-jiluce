const history=require('../../services/history')
const ui=require('../../ui')
const {swipeHandlers}=require('../../services/calendar-swipe')
const {paperLayout}=require('../../scene/calendar-paper')
const {frequencyTicket}=require('../../services/day-frequency')

const streamers=Array.from({length:24},(_,i)=>{
  const a=(i+.3)*Math.PI*2/24
  const x=Math.cos(a)*(6.3+i%4*.56),y=Math.sin(a)*(4.3+i%5*.49)
  const colour=['#ff5150','#40cdbc','#ffce36','#fff2b1','#8561de'][i%5]
  return {id:i,style:'--dx:'+x.toFixed(2)+'em;--dy:'+y.toFixed(2)+'em;--spin:'+
    ((i%2?-1:1)*(240+23*i))+'deg;background:'+colour+';animation-delay:'+(160+i%6*41)+'ms;'}
})

function shortDate(iso) {
  const [,month,day]=iso.split('-').map(Number)
  return month+'月'+day+'日'
}

const calendarData={
  pageIndex:0,calendarSlide:'',incomplete:false,year:'',paperStyle:'',bodyStyle:'',leftGripStyle:'',rightGripStyle:'',leftThumbStyle:'',rightThumbStyle:'',
  calendarBackdrop:'',paperStaging:false,ticket:null,ticketStyle:'',streamers,
  weekdays:['一','二','三','四','五','六','日'],cells:[],weekRows:5,average:'0',activeDays:0,total:0,
  modalIcon:'',modalLabel:'',range:'',top:46,navHeight:32,hasLegacy:false,hasRepeat:false
}

const calendarMethods={
  ...swipeHandlers('swipeMonth'),
  swipeMonth(step){
    const page=this.data.pageIndex-step
    if(page<0 || page>1200 || this.data.paperStaging || this.data.paperClosing)return false
    this.turnPaper(page)
  },
  turnPaper(page){
    const visit=this.visit
    const serial=this.historyTurn=(this.historyTurn || 0)+1
    this.display(history.getDashboard(page),page)
    if(!page || !this.data.incomplete)return
    history.earlier(page).then(d=>{
      if(d && this.visible && visit===this.visit && this.historyTurn===serial && page===this.data.pageIndex)this.display(d,page)
    }).catch(()=>{})
  },
  paperPartLoaded(event){
    if(this.paperParts)this.paperParts.delete(event.currentTarget.dataset.part)
  },
  layoutPaper(w,h) {
    if(!w || !h){
      const info=wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      w=info.windowWidth;h=info.windowHeight
    }
    if(!(w>0 && h>0))return
    const p=paperLayout(w,h)
    const ticketWidth=Math.min(240,p.width*.73,p.height*.47)
    const gripSize='top:'+p.handTop+'px;width:'+p.handWidth+'px;height:'+p.handHeight+'px;'
    const thumbSize='top:'+p.thumbTop+'px;width:'+p.thumbWidth+'px;height:'+p.thumbHeight+'px;'
    this.setData({
      ticketStyle:'font-size:'+ticketWidth/13+'px;left:'+(p.width*.64-ticketWidth/2)+'px;top:'+
        (-Math.min(p.top*.65,ticketWidth*.42))+'px;',
      leftThumbStyle:thumbSize+'left:'+p.thumbLeft+'px;',
      rightThumbStyle:thumbSize+'right:'+p.thumbLeft+'px;',
      paperStyle:'left:'+p.left+'px;top:'+p.top+'px;width:'+p.width+'px;height:'+p.height+'px;',
      leftGripStyle:gripSize+'left:'+(-p.handOffset)+'px;',
      rightGripStyle:gripSize+'right:'+(-p.handOffset)+'px;',
      bodyStyle:'padding-bottom:'+Math.ceil(52*p.scale+10)+'px;'
    })
  },
  refresh() {
    const visit=this.visit
    return history.refresh(false).then(()=>{
      if(this.visible && this.visit===visit){
        if(!this.data.pageIndex)this.display(history.getDashboard())
        else if(this.data.incomplete)this.turnPaper(this.data.pageIndex)
      }
    }).catch(()=>{})
  },
  display(d,page=0) {
    const days=d.days, cells=ui.calendar(days)
    if(page && cells.length)cells[cells.length-1].today=false
    const incomplete=days.some(row=>row.unavailable)
    let year=days.length?days[0].date.slice(0,4):''
    const endYear=days.length && days[days.length-1].date.slice(0,4)
    if(endYear && endYear!==year)year+='–'+endYear.slice(2)
    const {average,activeDays,modalIcon,modalLabel}=ui.monthSummary(d)
    this.setData({cells,pageIndex:page,incomplete,year,weekRows:Math.max(1,Math.ceil(cells.length/7)),average,activeDays,modalIcon:incomplete?'':modalIcon,modalLabel,
      ticket:page?null:frequencyTicket(d.dayFrequency),
      total:days.reduce((sum,day)=>sum+day.count,0),
      range:days.length ? shortDate(days[0].date)+' — '+shortDate(days[days.length-1].date) : '',
      hasLegacy:cells.some(row=>row.count && !row.icon),
      hasRepeat:days.some(row=>row.count>1)
    })
  }
}

module.exports={calendarData,calendarMethods}
