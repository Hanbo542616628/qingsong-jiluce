const key='dundun.calendar.unread'
let device,unread

function calendarReminder(){
  if(device!==wx){
    device=wx
    try{unread=wx.getStorageSync(key)===true}catch(_){unread=false}
  }
  return unread
}

function setCalendarReminder(value){
  if(calendarReminder()===value)return
  unread=value
  try{wx.setStorageSync(key,value)}catch(_){/* Keep this visit's reminder in memory. */}
}

module.exports={calendarReminder,setCalendarReminder}
