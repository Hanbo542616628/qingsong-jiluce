const assert=require('node:assert/strict')
const test=require('node:test')
const {names,regularCount,festivalRooms}=require('../miniprogram/scene/rooms')
const {startRoomSession,enterRoom,rememberRoom}=require('../miniprogram/services/room-selection')
const key='dundun.room.style.v2'

test('ordinary launches draw every eligible regular room without ever picking a holiday or retrying',t=>{
  t.mock.method(Date,'now',()=>Date.parse('2026-06-03T12:00:00+08:00'))
  const files=new Map()
  global.wx={getStorageSync:k=>files.get(k),setStorageSync:(k,id)=>files.set(k,id)}
  t.after(()=>delete global.wx)
  let value,calls=0
  t.mock.method(Math,'random',()=>{calls++;return value})
  for(let previous=-1;previous<names.length;previous++){
    const options=names.slice(0,regularCount).map((_,i)=>i).filter(i=>i!==previous)
    for(const [i,room] of options.entries()){
      files.set(key,previous<0?'':previous)
      startRoomSession()
      value=(i+.5)/options.length
      const before=calls
      assert.equal(enterRoom(),room)
      assert.equal(enterRoom(),room)
      assert.equal(files.get(key),room)
      assert.equal(calls,before+1)
    }
  }
})

test('only unassigned cold launches follow holiday dates, including Spring Festival overlaps',t=>{
  let now
  t.mock.method(Date,'now',()=>now)
  t.mock.method(Math,'random',()=>{throw Error('a named room is already available')})
  const storage=new Map()
  global.wx={getStorageSync:k=>storage.get(k),setStorageSync:(k,v)=>storage.set(k,v)}
  t.after(()=>delete global.wx)
  for(const [day,festival] of [['2026-12-24','christmas'],['2026-02-14','valentine'],
    ['2024-02-14','spring'],['2026-02-16','spring']]){
    now=Date.parse(day+'T00:00:00+08:00')
    const id=festivalRooms[festival]
    startRoomSession()
    assert.equal(enterRoom(),id)
    assert.equal(storage.get(key),id)
    rememberRoom(0)
    assert.equal(enterRoom(),0)
    startRoomSession()
    rememberRoom(9)
    assert.equal(enterRoom(),9,'a dated gallery can request a particular room')
    startRoomSession()
    assert.equal(enterRoom({roomId:13,fixtureId:2}),13)
    assert.equal(enterRoom(),13)
    startRoomSession()
    assert.equal(enterRoom(),id)
  }
})

test('legacy visits, a manually selected style and unavailable storage retain their correct fallback',t=>{
  t.mock.method(Date,'now',()=>Date.parse('2026-06-03T12:00:00+08:00'))
  let preference=7
  global.wx={getStorageSync:()=>preference,setStorageSync:(_,id)=>{preference=id}}
  t.after(()=>delete global.wx)
  t.mock.method(Math,'random',()=>.99)
  startRoomSession()
  assert.equal(enterRoom({fixtureId:3}),7)
  assert.equal(enterRoom({roomId:4,fixtureId:3}),4)
  rememberRoom(8)
  assert.equal(enterRoom(),8)
  startRoomSession()
  assert.notEqual(enterRoom(),8)
  preference='invalid';startRoomSession()
  assert.equal(enterRoom({fixtureId:2}),2)
  global.wx={getStorageSync(){throw Error('unavailable')},setStorageSync(){throw Error('quota')}}
  assert.equal(enterRoom({fixtureId:0}),0)
  startRoomSession()
  const selected=enterRoom()
  assert.equal(selected,regularCount-1)
  assert.equal(enterRoom(),selected)
  rememberRoom(1)
  assert.equal(enterRoom(),1)
})
