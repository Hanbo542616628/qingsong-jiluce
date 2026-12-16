const test=require('node:test')
const assert=require('node:assert/strict')
const modes=require('../miniprogram/modes/bar')
const {shot,projection}=require('../miniprogram/scene/camera')
const {lidPoint,hitToilet}=require('../miniprogram/scene/toilet-hit')
const {visitorStates}=require('../miniprogram/scene/visitors')
const {paperBeats}=require('../miniprogram/calendar-paper-clock')
const history=require('../miniprogram/services/history')

const modeKeys=['room','period','fitness','food']
const choose=mode=>({currentTarget:{dataset:{mode}}})

function controller(t) {
  let now=9000,definition
  t.mock.method(Date,'now',()=>now)
  const store=new Map(),pushes=[]
  const platform=global.wx={
    getStorageInfoSync:()=>({keys:[...store.keys()]}),
    getStorageSync:key=>store.get(key),
    setStorageSync:(key,value)=>store.set(key,structuredClone(value)),
    removeStorageSync:key=>store.delete(key),
    getWindowInfo:()=>({windowWidth:390,windowHeight:844,statusBarHeight:36,pixelRatio:2}),
    getMenuButtonBoundingClientRect:()=>({left:286,top:41,height:32}),
    createInnerAudioContext:()=>({play(){},stop(){},destroy(){}}),
    onNetworkStatusChange(){},offNetworkStatusChange(){},
    navigateTo:({url})=>pushes.push(url)
  }
  const records=history.createHistory(platform,'',()=>now)
  for(const key of ['getDashboard','refresh','saveSession'])t.mock.method(history,key,records[key])
  const file=require.resolve('../miniprogram/pages/room/index')
  global.Page=value=>{definition=value}
  delete require.cache[file]
  t.after(()=>{delete require.cache[file];delete global.Page;delete global.wx})
  require(file)
  const room=Object.create(definition)
  room.data=structuredClone(definition.data)
  room.setData=(patch,done)=>{Object.assign(room.data,patch);if(done)done()}
  room.onLoad()
  Object.assign(room,{theme:5,fixtureId:5,width:390,height:844,canvasLeft:17,canvasTop:39,canvas:{}})
  const frame=room.flow.frame(now)
  room.guestFrame={...frame,...room.sceneView(now,frame),width:390,height:844}
  const point=([x,y])=>({identifier:3,clientX:x+room.canvasLeft,clientY:y+room.canvasTop})
  function gesture(from,ms,to=from,via) {
    room.down({touches:[point(from)]})
    if(via)room.move({touches:[point(via)]})
    now+=ms
    room.up({changedTouches:[point(to)]})
  }
  return {room,pushes,records,gesture,advance(ms){now+=ms;return room.flow.frame(now)}}
}

test('a short tap on the projected lid launches the in-place paper flight without recording a visit',t=>{
  const {room,gesture,advance,pushes,records}=controller(t)
  const [x,y]=lidPoint(room.guestFrame)
  gesture([x,y],120,[x+2,y-3])
  assert.equal(room.touch,null)
  assert.equal(room.flow.phase,'calendarLid')
  assert.equal(room.data.paperMounted,true)
  assert.equal(room.data.paperOpen,false)
  assert.ok(shot(advance(450)).open>0)
  room.changeMode(choose('period'))
  room.visible=true
  room.reflect(advance(paperBeats.duration-450))
  assert.equal(room.data.paperOpen,true)
  assert.ok(room.data.cells.length>=30)
  assert.equal(records.getDashboard().weekCount,0)
  assert.deepEqual(pushes,[])
})

test('background, long press, cancelled motion and stale frames cannot open the calendar',t=>{
  const {room,gesture}=controller(t)
  const f=room.guestFrame,p=lidPoint(f),[x,y]=p
  const idle=()=>{
    assert.equal(room.flow.phase,'idle')
    assert.equal(room.data.paperMounted,false)
  }
  gesture([5,room.height-7],100);idle()
  // A screen point just above the cistern coincides with its cap if the
  // controller accidentally ignores the canvas offset.
  const [tx,ty]=projection(shot(f).cam,f.width,f.height).p(0,124,-106)
  assert.ok(hitToilet(f,tx,ty))
  gesture([tx-room.canvasLeft,ty-room.canvasTop],110);idle()
  gesture(p,550);idle()
  gesture(p,140,p,[x,y+26]);idle()
  gesture(p,90,[x,y+94]);idle()
  room.guestFrame=null
  gesture(p,120);idle()
  room.guestFrame=f
  gesture(p,140,[x+122,y]);idle()
  assert.ok(room.slide || room.heldView)
})

test('a swipe starting on the lid still starts a visit',t=>{
  const {room,gesture}=controller(t)
  const [x,y]=lidPoint(room.guestFrame)
  gesture([x,y],100,[x,y-126])
  assert.equal(room.flow.phase,'enter')
  assert.equal(room.data.paperMounted,false)
})

test('a foreground visitor wins a tap where it overlaps the fixture',t=>{
  const {room,gesture}=controller(t)
  const f=Object.assign(room.guestFrame,{time:7,decorTime:7,phaseTime:7,orbitTime:7})
  const [guest]=visitorStates(f,f.roomId,projection(shot(f).cam,f.width,f.height))
  const point=[guest.x,guest.y-guest.lift*guest.scale]
  assert.ok(hitToilet(f,...point))
  gesture(point,90)
  assert.equal(room.guestTap.number,guest.number)
  assert.equal(room.flow.phase,'idle')
  assert.equal(room.data.paperMounted,false)
})

test('each mode has four distinct targets and a sound control clear of the system capsule',t=>{
  t.after(()=>{delete global.wx})
  for(const [w,left] of [[280,180],[302,200],[320,211],[320,212],[360,257],
    [375,275],[390,286],[440,337],[844,720],[1024,910],[320,null]]) {
    global.wx={
      getWindowInfo:()=>({windowWidth:w}),
      getAccountInfoSync:()=>({}),
      getMenuButtonBoundingClientRect:()=>left?{left,top:42,height:32}:null
    }
    for(const mode of modeKeys) {
      const edge=left || w-100
      const b=modes.layout(mode),size=b.barSize
      assert.deepEqual(b,modes.bar(mode,w,edge))
      assert.equal(b.mode,mode)
      assert.deepEqual(b.tabs.map(tab=>tab.key),modeKeys)
      assert.deepEqual(b.tabs.filter(tab=>tab.active).map(tab=>tab.key),[mode])
      assert.equal(new Set(b.tabs.map(tab=>tab.icon)).size,4)
      assert.ok(size>0)
      const boxes=b.tabs.map(tab=>[tab.x,0])
      boxes.push([b.soundX,b.soundOffset])
      boxes.forEach(([x,y],index)=>{
        assert.ok(x>=0 && x+size<=w && y>=0)
        assert.ok(x+size<=edge || y>=32,'capsule overlap at '+w+' / '+edge)
        for(const [u,v] of boxes.slice(0,index))
          assert.ok(Math.abs(x-u)>=size || Math.abs(y-v)>=size,'button overlap at '+w)
      })
    }
  }
  assert.equal(modes.bar('room',390).soundOffset,0)
})

test('mode switches replace the secondary page, return to the original room and ignore double taps',t=>{
  const {room,pushes}=controller(t)
  room.changeMode(choose('period'))
  room.changeMode(choose('food'))
  assert.deepEqual(pushes,['/pages/period/index'])
  const stack=['/pages/room/index',...pushes]
  wx.navigateTo=({url})=>stack.push(url)
  wx.redirectTo=({url})=>{stack[stack.length-1]=url}
  wx.navigateBack=({delta})=>{assert.equal(delta,1);stack.pop()}
  const urls={period:'/pages/period/index',fitness:'/daily/index?mode=fitness',food:'/daily/index?mode=food'}
  let current='period'
  for(let i=0;i<12;i++)for(const next of ['fitness','food','period']) {
    const page={data:{mode:current}}
    modes.route(page,next)
    modes.route(page,'room')
    assert.deepEqual(stack,['/pages/room/index',urls[next]])
    current=next
  }
  modes.route({data:{mode:current}},'room')
  assert.deepEqual(stack,['/pages/room/index'])
})

test('failed mode navigation releases the guard for a retry',t=>{
  const {room,pushes}=controller(t)
  const navigate=wx.navigateTo
  wx.navigateTo=({fail})=>fail()
  room.changeMode(choose('food'))
  assert.equal(room.routing,false)
  wx.navigateTo=navigate
  room.changeMode(choose('fitness'))
  assert.deepEqual(pushes,['/daily/index?mode=fitness'])
})

test('a direct launch of a secondary mode can reach home even without a previous page',t=>{
  t.after(()=>{delete global.wx})
  const paths=[]
  global.wx={
    navigateBack:({fail})=>fail(),
    reLaunch:({url})=>paths.push(url)
  }
  const page={data:{mode:'food'}}
  for(const invalid of ['food','unknown',null])modes.route(page,invalid)
  assert.deepEqual(paths,[])
  modes.route(page,'room')
  assert.deepEqual(paths,['/pages/room/index'])
})
