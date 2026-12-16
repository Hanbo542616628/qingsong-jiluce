const test=require('node:test')
const assert=require('node:assert/strict')
const {hitToilet,lidPoint}=require('../miniprogram/scene/toilet-hit')
const {shot,projection}=require('../miniprogram/scene/camera')
const {styles}=require('../miniprogram/scene/toilet-styles')
const {names}=require('../miniprogram/scene/rooms')

// Match the phase of the home orbit, including both ±48 degree extremes.
const at=turns=>52*(turns+1-.46/(2*Math.PI))
function frame(roomId,turns,width=390,height=844) {
  return {phase:'idle',roomId,width,height,orbitTime:at(turns),roomDrag:0,fixtureHop:null}
}
const camera=f=>projection(shot(f).cam,f.width,f.height)

test('all home fixtures follow the orbit on short, tall and wide screens',()=>{
  assert.equal(styles.length,names.length)
  for(const [width,height] of [[320,568],[390,844],[440,956],[360,912],[844,390]]) {
    for(const turns of [0,.125,.25,.5,.75,.875])for(let id=0;id<names.length;id++) {
      const f=frame(id,turns,width,height),cam=camera(f)
      const [rx,rz,top]=styles[id].reservoir
      const check=(p,expected)=>assert.equal(hitToilet(f,...p),expected,
        names[id]+' '+width+'×'+height+' orbit '+turns+' at '+p)
      const hint=lidPoint(f)
      assert.ok(hint && hint[0]>0 && hint[0]<width && hint[1]>0 && hint[1]<height)
      check(hint,true)
      check(cam.p(0,72,81),true) // front lip
      check(cam.p(0,top,-86-rz),true) // cistern cap
      check(cam.p(0,top-26,-86),true)
      check(cam.p(0,42,78),true) // curved bowl
      check(cam.p(0,2,53),true) // pedestal
      for(const side of [-1,1]) {
        check(cam.p(side*39,73,26),true)
        check(cam.p(side*(rx+20),top-5,-86-rz),false)
      }
      check(cam.p(0,0,130),false)
      check(cam.p(0,top+25,-86-rz),false)
    }
  }
})

test('the narrowing beside the tank is background even within the width of the seat',()=>{
  for(let id=0;id<styles.length;id++) {
    const f=frame(id,0),cam=camera(f),[rx,,top]=styles[id].reservoir
    for(const side of [-1,1]) {
      const x=side*(rx+7)
      assert.equal(hitToilet(f,...cam.p(x,top-19,-86)),false)
      assert.equal(hitToilet(f,...cam.p(x,65,10)),true)
    }
  }
})

test('the hint rides the lid in logical pixels and leaves with the home view',()=>{
  const f=frame(4,.25)
  const [x,y]=lidPoint(f)
  assert.deepEqual(lidPoint({...f,pixelScale:2.3}),[x,y])
  assert.ok(x<f.width/2 && lidPoint(frame(4,.75))[0]>f.width/2)
  for(const change of [{phase:'enter'},{phase:'seated'},{phase:'calendarLid'},
    {roomDrag:.2},{fixtureHop:0},{fixtureHop:-.5},{heldPose:{}},{width:0}]) {
    const other={...f,...change}
    assert.equal(lidPoint(other),null)
    assert.equal(hitToilet(other,x,y),false)
  }
  assert.equal(lidPoint(null),null)
  assert.equal(hitToilet(null,x,y),false)
  for(const p of [[NaN,y],[x,Infinity],[-1,y],[x,f.height],[0,0],[f.width-1,f.height-1]])
    assert.equal(hitToilet(f,...p),false)
})
