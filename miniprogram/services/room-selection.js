const {names,regularCount,festivalRooms}=require('../scene/rooms')
const {festivalAt}=require('./festivals')

const styleKey='dundun.room.style.v2'
let device,selected

function startRoomSession() {
  device=wx
  selected=undefined
}

function valid(id) {
  return Number.isInteger(id) && id>=0 && id<names.length
}

function rememberRoom(id) {
  if(device!==wx)startRoomSession()
  selected=id
  try {wx.setStorageSync(styleKey,id)} catch (_) {}
  return id
}

function enterRoom(draft) {
  if(device!==wx)startRoomSession()
  if(!draft && selected!==undefined)return selected
  // Only a fresh, unassigned launch follows the holiday calendar. A manual
  // swipe, a restored visit and a dated gallery preview own their selection.
  if(!draft){
    const holiday=festivalRooms[festivalAt()]
    if(holiday!==undefined)return rememberRoom(holiday)
  }
  let previous=selected
  if(previous===undefined){
    try {previous=wx.getStorageSync(styleKey)} catch (_) {}
  }
  if(draft){
    // Older drafts recorded the occupied fixture and kept the backdrop in
    // the style preference. A seated swipe can make these two ids different.
    const room=valid(draft.roomId) ? draft.roomId : valid(previous) ? previous :
      valid(draft.fixtureId) ? draft.fixtureId : 0
    return room===selected ? room : rememberRoom(room)
  }
  const exclude=valid(previous) && previous<regularCount
  const slot=Math.floor(Math.random()*(regularCount-(exclude?1:0)))
  return rememberRoom(exclude && slot>=previous ? slot+1 : slot)
}

module.exports={startRoomSession,enterRoom,rememberRoom}
