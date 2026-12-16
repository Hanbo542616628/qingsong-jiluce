const names=['如厕','经期','健身','饮食']
const icons=['toilet','period','fitness','food']
const routes={room:'/pages/room/index',period:'/pages/period/index',fitness:'/daily/index?mode=fitness',food:'/daily/index?mode=food'}
const ids=Object.keys(routes)

// Both the native canvas controls and WXML share exactly the same hit boxes.
function bar(mode,width=390,capsuleLeft){
  const w=width || 390
  const edge=capsuleLeft>0 && capsuleLeft<=w?capsuleLeft:w
  const below=edge<212
  const right=below?w:edge
  const space=edge-20
  const gap=space>=250?8:4
  const size=Math.min(44,Math.floor((space-(below?3:4)*gap)/(below?4:5)))
  const tabs=ids.map((key,i)=>({
    key,x:10+i*(size+gap),active:mode===key,icon:icons[i],label:names[i],
    extra:key==='room'?(mode==='room'?'history-link':'period-return'):key==='period'?(mode==='room'?'period-switch':''):''
  }))
  return {mode,tabs,barSize:size,soundX:right-10-size,soundOffset:below?44:0}
}
function layout(mode){
  const device=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()
  const menu=wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect()
  const width=device.windowWidth || 390
  const left=menu && menu.left || (wx.getAccountInfoSync ? width-100 : width)
  return bar(mode,width,left)
}
function route(page,next){
  const here=page.data.mode
  if(page.routing || !ids.includes(next) || next===here)return
  page.routing=true
  const fail=()=>{
    page.routing=false
    if(wx.showToast)wx.showToast({title:'暂时无法打开，请重试',icon:'none'})
  }
  if(next==='room'){
    wx.navigateBack({delta:1,fail:()=>{
      page.routing=false
      if(wx.reLaunch)wx.reLaunch({url:routes.room,fail})
      else fail()
    }})
  }else if(here==='room')wx.navigateTo({url:routes[next],fail})
  else wx.redirectTo({url:routes[next],fail})
}
module.exports={layout,route,bar}
