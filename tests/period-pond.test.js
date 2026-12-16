const test=require('node:test')
const assert=require('node:assert/strict')
const {pond,cue,CUE_DELAY}=require('../miniprogram/scene/period-pond')
const artwork=require('../miniprogram/scene/period-portraits')

// Exercise native frame scheduling without a browser or an image dependency.
function canvas(){
  const frames=new Map()
  let id=0
  const ctx=new Proxy({
    stack:[],globalAlpha:1,blits:0,rects:0,paths:0,changes:[],
    save(){this.stack.push(this.globalAlpha)},
    restore(){assert.ok(this.stack.length);this.globalAlpha=this.stack.pop()},
    fillRect(){this.rects++},
    beginPath(){this.paths++},
    translate(x,y){this.changes.push([x,y])},
    drawImage(){this.blits++}
  },{get(obj,prop){
    if(prop in obj)return obj[prop]
    if(String(prop).startsWith('create'))return undefined
    return (...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n))}
  }})
  return {
    ctx,frames,getContext:()=>ctx,
    requestAnimationFrame(fn){frames.set(++id,fn);return id},
    cancelAnimationFrame(key){frames.delete(key)},
    tick(){
      assert.equal(frames.size,1)
      const [[key,fn]]=frames
      frames.delete(key)
      ctx.changes.length=0
      fn()
      assert.equal(ctx.stack.length,0)
      assert.equal(ctx.globalAlpha,1)
    }
  }
}

test('period animation caches the landscape, can pause and resume, and never doubles the RAF loop',t=>{
  let time=100000
  t.mock.method(Date,'now',()=>time)
  const screen=canvas(),background=canvas()
  const scene=pond(screen,440,956,{createOffscreenCanvas:()=>background},3,false,0)
  const drawn=background.ctx.paths
  assert.ok(drawn>10)
  assert.ok(screen.width*screen.height<=1482000)
  scene.resume()
  scene.resume()
  assert.equal(screen.frames.size,1)
  for(let frame=0;frame<155;frame++){
    if(frame===6)scene.set(true,0,'start')
    if(frame===13)scene.set(true,1,'flow')
    if(frame===19)scene.set(true,3,'flow')
    if(frame===81)scene.set(false,3,'end')
    time+=16
    screen.tick()
    assert.equal(background.ctx.paths,drawn)
  }
  assert.equal(screen.ctx.blits,156)
  const lastFrame=screen.ctx.changes.slice()
  scene.pause()
  assert.equal(screen.frames.size,0)
  time+=60000
  screen.ctx.changes.length=0
  scene.resume()
  assert.deepEqual(screen.ctx.changes,lastFrame)
  scene.dispose()
  assert.equal(screen.frames.size,0)
})

test('swipe hints demonstrate two motions per axis, separated by rests',()=>{
  for(const t of [-1,0,.88,1.91,2.48,3.35,4.38,6.4,10.99])assert.equal(cue(t),null)
  const right=cue(.32),left=cue(1.32),down=cue(2.82),up=cue(3.82)
  assert.ok(right.x>0 && left.x<0 && down.y>0 && up.y<0)
  assert.equal(right.y+left.y+down.x+up.x,0)
  assert.ok(!right.vertical && !left.vertical && down.vertical && up.vertical)
  assert.equal(cue(11.32).x,right.x)
})

function portraitClock(t,started,ready){
  const screen=canvas()
  let now=100000,frame
  screen.createImage=()=>({})
  t.mock.method(Date,'now',()=>now)
  t.mock.method(artwork,'portraits',()=>({
    ready:()=>ready,paint(_ctx,next){frame=next},
    stopPeek(){},themeDrag(){},themeEnd(){},close(){}
  }))
  const scene=pond(screen,390,844,{},2,started,2,1,false,3)
  scene.resume()
  t.after(()=>scene.dispose())
  return {scene,loaded(){ready=true},advance(ms){
    for(let elapsed=0;elapsed<ms;elapsed+=20){
      now+=20
      screen.tick()
      assert.deepEqual([frame.amount,frame.pain,frame.color],[2,1,3])
    }
    return frame.hint
  }}
}

test('the full first swipe starts 800 ms after the initial portrait loads or recording begins',t=>{
  assert.equal(CUE_DELAY,.8)
  const {scene,advance,loaded}=portraitClock(t,true,false)
  assert.equal(advance(2300),null)
  loaded()
  advance(20)
  assert.equal(advance(800),null)
  assert.ok(advance(40).x>0)
  scene.set(false,2,'undo',1,false,3)
  assert.equal(advance(1060),null)
  scene.set(true,2,'start',1,false,3)
  assert.equal(advance(800),null)
  const early=advance(40)
  assert.ok(early.x>0 && early.x<1 && early.alpha<.5)
  assert.equal(advance(280).x,14)
})

test('switching themes resets the cue delay but cannot revive a dismissed hint',t=>{
  const {scene,advance}=portraitClock(t,true,true)
  assert.ok(advance(900))
  scene.themeDrag(-.6)
  assert.equal(advance(100),null)
  scene.themeEnd(1)
  assert.equal(advance(800),null)
  assert.ok(advance(40).x>0)
  scene.stopHint()
  assert.equal(advance(140),null)
  scene.themeEnd(2)
  assert.equal(advance(1120),null)
})

test('animated swipes stay finite through fractional colour, amount and independent pain frames',t=>{
  let time=200000
  t.mock.method(Date,'now',()=>time)
  const screen=canvas()
  const scene=pond(screen,375,812,{createOffscreenCanvas:()=>canvas()},2,true,1,1)
  scene.resume()
  for(let i=0;i<320;i++){
    if(i===18)scene.set(true,1,'flow',1)
    if(i>25 && i<=125)scene.drag({liveAmount:1+(i-25)/50,liveColor:1,dx:0,dy:9})
    if(i>125 && i<=225)scene.drag({liveAmount:3,liveColor:1+(i-125)/50,dx:10,dy:0})
    if(i===226)scene.set(true,3,'flow',3,false,3)
    if(i===260)scene.set(true,2,'flow',2)
    if(i===290)scene.set(false,2,'end',2,true)
    time+=17
    screen.tick()
    for(const coords of screen.ctx.changes)assert.ok(coords.every(Number.isFinite))
  }
  scene.dispose()
  assert.equal(screen.frames.size,0)
})

test('missing or evicted offscreen canvas falls back to a live garden in the same frame',()=>{
  for(const platform of [{},{createOffscreenCanvas:()=>canvas()}]){
    const screen=canvas()
    screen.ctx.drawImage=()=>{throw Error('evicted')}
    const scene=pond(screen,320,568,platform,1,true,2)
    scene.resume()
    assert.ok(screen.ctx.rects>0)
    assert.ok(screen.ctx.paths>65)
    assert.equal(screen.ctx.stack.length,0)
    scene.dispose()
  }
})
