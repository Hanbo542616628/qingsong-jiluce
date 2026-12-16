const {test}=require('node:test')
const assert=require('node:assert/strict')
const {shot,projection,entryFrame}=require('../miniprogram/scene/camera')
const {names}=require('../miniprogram/scene/rooms')
const {visitorStates,drawGuests,hitGuest}=require('../miniprogram/scene/visitors')
const view=(id,t,extra={})=>({roomId:id,width:390,height:844,phase:'idle',time:t,
  orbitTime:t,phaseTime:t,progress:0,...extra})
const project=f=>projection(shot(f).cam,f.width,f.height)
const poses=f=>visitorStates(f,f.roomId,project(f))

// Exercise exactly the primitives used by the mini app, without loading a
// desktop canvas binding. Validate coordinates and balanced save scopes.
function commands(f){
  const list=[]
  let depth=0
  const proxy=new Proxy({globalAlpha:1,save(){depth++},restore(){depth--;assert.ok(depth>=0)}},{
    get(target,key){
      if(key in target)return target[key]
      return (...values)=>{
        for(const x of values)assert.ok(Number.isFinite(x),key+' received '+x)
        list.push([key,...values])
      }
    }
  })
  drawGuests(proxy,f,f.roomId,project(f))
  assert.equal(depth,0)
  return list
}
test('all locations have a moving, tappable visitor, independent of the effort counter',()=>{
  for(let id=0;id<names.length;id++){
    const f=view(id,4),active=poses(f).find(g=>!g.number)
    assert.ok(active,names[id])
    assert.ok(active.x>0 && active.x<f.width && active.y>0 && active.y<f.height)
    const n=hitGuest(f,project(f),active.x,active.y)
    assert.equal(n,0,names[id])
    const idle=commands(f)
    assert.ok(idle.length>15)
    assert.notDeepEqual(idle,commands({...f,guestTap:{id,number:n,at:3.8}}))
    assert.notDeepEqual(idle,commands(view(id,4.21)))
    const seated={...f,phase:'seated'}
    assert.equal(hitGuest(seated,project(seated),active.x,active.y),undefined)
    assert.notDeepEqual(commands(seated),commands({...seated,pressed:true,hold:.3}))
    assert.deepEqual(idle,commands({...f,time:91,decorTime:4}))
    assert.deepEqual(idle,commands({...f,guestTap:{id,number:n,at:1}}))
  }
})
test('the camel arrives, looks around, departs and stays on the same side across an orbit reversal',()=>{
  for(let start=0;start<52;start+=2){
    const at=t=>poses(view(2,t,{orbitTime:t+start}))[0]
    assert.equal(at(0),undefined)
    const near=at(4)
    assert.ok(near.near>.99 && at(9).leaving>.99)
    assert.equal(near.side,at(8).side)
    assert.ok((near.x-at(1).x)*near.side>50)
    assert.ok((near.x-at(9).x)*near.side>50)
    assert.equal(at(11),undefined)
  }
})
test('both crabs turn and react separately, with the near crab in front',()=>{
  const f=view(1,4),[far,near]=poses(f)
  assert.equal(far.number,1);assert.equal(near.number,0)
  assert.ok(far.y<near.y && far.scale<near.scale && far.angle!==near.angle)
  for(const g of [far,near]) {
    const number=hitGuest(f,project(f),g.x,g.y)
    assert.equal(number,g.number)
    const reaction=poses({...f,guestTap:{id:1,at:3.81,number}}).filter(x=>x.react>0)
    assert.equal(reaction.length,1)
    assert.equal(reaction[0].number,number)
  }
})
test('guests leave before the moving actor and never cover the pivot, closeup, report or paper',()=>{
  for(let id=0;id<names.length;id++){
    for(const [phase,progress] of [['enter',.22],['rewind',.55],['exit',.14],['exit',.424],
      ['exit',.54],['confirm',.5],['summary',.45],['calendarLid',.38],['sculpt',0]]){
      const f=entryFrame(view(id,4,{phase,progress}))
      assert.deepEqual(commands(f),[])
    }
    const swipe=view(id,4,{roomDrag:.09})
    assert.equal(hitGuest(swipe,project(swipe),180,180),undefined)
  }
})
test('the seated visitors keep clear of the slippers in short and tall portraits',()=>{
  for(const [width,height] of [[320,568],[390,844],[440,956]])for(let id=0;id<names.length;id++){
    for(let n=0;n<260;n++){
      const f=view(id,n/10,{phase:'seated',width,height})
      for(const g of poses(f)) {
        const bottom=g.y+(id===1?34:32)*g.scale
        assert.ok(bottom<height*.325,names[id]+' at '+n+' '+height+' bottom '+bottom)
      }
    }
  }
})

test('the bar stool, tree and lily pad stay attached to their scenery at both ends of the orbit',()=>{
  const {panoramaPoint}=require('../miniprogram/scene/landscape')
  for(const [width,height] of [[320,568],[390,844],[440,956]])for(const offset of [0,10,24,31,42]){
    for(const t of [3.91,4,4.3]){
      const at=id=>view(id,t,{width,height,orbitTime:t+offset})
      const [cat]=poses(at(3)),[squirrel]=poses(at(4)),[frog]=poses(at(5))
      const cam=project(at(3))
      const [cx,cy]=panoramaPoint(cam,380-cat.side*135,253)
      assert.ok(Math.hypot(cat.x-cx,cat.y+29*cat.scale-cy)<.001)
      const direction=squirrel.side
      const root=direction===1?220:553,trunk=direction===1?298:292
      const [x,y,k]=panoramaPoint(cam,root,trunk)
      const lean=direction===1?.12:-.16
      const distance=(squirrel.x-x-lean*(squirrel.y-y))*direction/k
      assert.ok(distance>25 && distance<45)
      assert.ok(Math.hypot(frog.x-frog.support[0],frog.y+28*frog.scale-frog.support[1])<.001)
    }
  }
})
test('seated guests land on a stump, lunar tread, anemone and flower in the actual ground drawing',()=>{
  for(const [width,height] of [[320,568],[390,844],[440,956]]){
    for(const [id,x,z] of [[4,-47,263],[7,63,249],[8,79,309],[9,49,306]]){
      const f=view(id,id===8?.36:4,{phase:'seated',width,height})
      const g=poses(f)[0],[a,b]=project(f).p(x,0,z)
      assert.ok(Math.abs(a-g.x)<5,names[id])
      assert.ok(Math.abs(b-g.y)<40*g.scale,names[id])
    }
  }
})
test('holiday entrances, flight time and room clocks are independent of visit length',()=>{
  for(const id of [11,12,13]){
    const f=view(id,4),g=poses(f)[0]
    const resume=view(id,340,{guestStart:336,orbitTime:4})
    assert.deepEqual(poses(resume),poses(f))
    const tap=poses({...f,guestTap:{id,number:0,at:3.5}})[0]
    assert.equal(tap.tapAge,.5)
    assert.equal(poses({...f,guestTap:{id,number:0,at:2}})[0].tapAge,undefined)
    const before=poses(view(id,.8))[0]
    assert.ok(!before || Math.hypot(g.x-before.x,g.y-before.y)>30)
  }
})

