const test = require('node:test')
const assert = require('node:assert/strict')
const { shot, projection } = require('../miniprogram/scene/camera')
const { stoolForm } = require('../miniprogram/scene/stool-form')
const { hitSculpt, sculptTarget } = require('../miniprogram/scene/reveal')
const { createFlow, ENTER_MS, SCULPT_AT_MS } = require('../miniprogram/flow')

const blocks = (height,consistency) => stoolForm({height,consistency}).groups.flatMap(group=>group.blocks)

test('touching the moving hint transfers its actual position into the confirmation',()=>{
  const flow=createFlow()
  flow.start(0);flow.press(ENTER_MS);flow.lift(ENTER_MS+500);flow.finish(ENTER_MS+600)
  const time=ENTER_MS+600+SCULPT_AT_MS+3380
  const target=now=>sculptTarget({...flow.frame(now),width:390,height:844})
  const before=target(time)
  flow.stopSculptHint(time)
  assert.deepEqual(target(time),before)
  flow.confirm(time)
  assert.deepEqual(target(time),before)
  let x=before.x
  for(let i=10;i<=180;i+=10) {
    const moved=target(time+i)
    assert.ok(moved.x>=x && moved.x-x<1.3)
    x=moved.x
  }
  assert.ok(x-before.x>13)
})
function heightOf(shape) {
  return Math.max(...shape.map(b=>b.y+b.h))-Math.min(...shape.map(b=>b.y))
}

test('the firm coil, soft mound and spread puddle each have one connected outline and a readable height change',()=>{
  for(const consistency of [-1,0,1]) {
    const samples=[-1,0,1].map(h=>blocks(h,consistency))
    for(const height of [-1,0,1]) {
      const {groups}=stoolForm({height,consistency})
      assert.equal(groups.length,height+2)
      for(const [n,layer] of groups.entries()) {
        for(let i=1;i<layer.blocks.length;i++) {
          const upper=layer.blocks[i-1],lower=layer.blocks[i]
          assert.ok(Math.abs(upper.y+upper.h-lower.y)<1e-8)
          assert.ok(Math.min(upper.x+upper.w,lower.x+lower.w)-Math.max(upper.x,lower.x)>.1)
        }
        if(n) assert.ok(layer.blocks.some(a=>groups[n-1].blocks.some(b=>
          Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>.05 &&
          Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.4)),
          'adjacent deposits must have a joined footprint when settled')
      }
    }
    const bottom=shape=>Math.max(...shape.map(row=>row.y+row.h))
    assert.ok(Math.abs(bottom(samples[0])-bottom(samples[2]))<1e-8,'base moved while height changed')
    // At 390 CSS px wide, even a single liquid detent changes the top by
    // roughly forty pixels. The formed specimen changes twice that distance.
    assert.ok((heightOf(samples[2])-heightOf(samples[1]))*390*.116>38)
  }
  const wet=blocks(0,1),normal=blocks(0,-1)
  const width=shape=>Math.max(...shape.map(row=>row.x+row.w))-Math.min(...shape.map(row=>row.x))
  assert.ok(width(wet)>heightOf(wet)*3.2)
  assert.ok(width(normal)<heightOf(normal))
})

test('adding or removing a deposit moves its real raster bands as one piece and keeps each lower deposit planted',()=>{
  for(const consistency of [-1,-.6,0,.45,1])for(const height of [-1,0]) {
    const get=amount=>stoolForm({height:height+amount,consistency}).groups
    const lower=get(0),landed=get(1)
    const top=landed[landed.length-1].blocks
    let previousY=-Infinity
    for(const amount of [.01,.18,.36,.5,.82,.99,1]) {
      const current=get(amount)
      assert.deepEqual(current.slice(0,-1),lower,'dragging the new layer changed an old one')
      const arriving=current[current.length-1].blocks
      const dx=arriving[0].x-top[0].x,dy=arriving[0].y-top[0].y
      assert.ok(dy<=0 && dy>previousY,'the incoming piece must descend from above')
      for(let i=0;i<top.length;i++) {
        assert.deepEqual(arriving[i].runs,top[i].runs)
        assert.equal(arriving[i].w,top[i].w)
        assert.equal(arriving[i].h,top[i].h)
        assert.ok(Math.abs(arriving[i].x-top[i].x-dx)<1e-10 && Math.abs(arriving[i].y-top[i].y-dy)<1e-10)
      }
      previousY=dy
    }
  }
})

test('the airborne object demonstrates two strokes per axis after three seconds and touch ends the hint',()=>{
  const f={phase:'sculpt',width:390,height:844,time:10,sculptHint:true,stool:{height:0,consistency:-1}}
  const rest=sculptTarget({...f,sculptHint:false})
  for(const phaseTime of [0,2.999,3,3.9,5.4,8.25,14,15.69]) {
    assert.deepEqual(sculptTarget({...f,phaseTime}),rest,'no travel in the interval between strokes')
  }
  for(const [phaseTime,dx,dy] of [[3.38,-1,0],[4.50,1,0],[6.53,0,-1],[7.65,0,1],[16.08,-1,0]]) {
    const frame={...f,phaseTime},p=sculptTarget(frame)
    assert.equal(Math.sign(p.x-rest.x),dx)
    assert.equal(Math.sign(p.y-rest.y),dy)
    assert.ok(Math.hypot(p.x-rest.x,p.y-rest.y)>12)
    assert.ok(hitSculpt(frame,p.x,p.y))
    assert.deepEqual(sculptTarget({...frame,sculptHint:false}),rest)
  }
})

test('three heights retain their ratios throughout the three materials and horizontal morphs are continuous',()=>{
  for(const consistency of [-1,0,1]) {
    const normal=heightOf(blocks(0,consistency))
    assert.ok(Math.abs(heightOf(blocks(-1,consistency))/normal-.5)<.025)
    assert.ok(Math.abs(heightOf(blocks(1,consistency))/normal-1.5)<.035)
  }
  for(const height of [-1,0,1]) {
    let previous=blocks(height,-1)
    for(let i=1;i<=100;i++) {
      const next=blocks(height,-1+2*i/100)
      assert.equal(next.length,previous.length)
      next.forEach((b,index)=>{
        for(const key of ['x','y','w','h']) assert.ok(Math.abs(b[key]-previous[index][key])<.18,
          'a material block jumped between adjacent drag positions')
      })
      previous=next
    }
  }
})

test('the lid and tank leave the airborne shot and all nine shapes have a tappable centre and room at the edges',()=>{
  for(const [width,height] of [[320,568],[390,844],[430,932],[844,390]]) {
    const f={phase:'sculpt',width,height,interactiveStool:true,sculptReady:true,time:5}
    const cam=projection(shot(f).cam,width,height)
    for(const x of [-70,70])for(const z of [-130,94]) {
      assert.ok(cam.p(x,173,z)[1]>height,'the fixture is still in the airborne frame')
    }
    for(const h of [-1,0,1])for(const s of [-1,0,1]) {
      const frame={...f,stool:{height:h,consistency:s}}
      const point=sculptTarget(frame)
      assert.ok(hitSculpt(frame,point.x,point.y))
      for(let y=0;y<height;y+=7)for(const x of [width*.025,width*.975]) {
        assert.ok(!hitSculpt(frame,x,y),'the shape reaches the viewport edge')
      }
    }
  }
})
