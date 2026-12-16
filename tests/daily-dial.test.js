const test=require('node:test')
const assert=require('node:assert/strict')
const {createDial}=require('../miniprogram/daily/dial')

function surface(browser=false){
  let frame=null,id=0
  const c=new Proxy({
    globalAlpha:1,stack:[],images:0,paths:0,runner:[],
    save(){this.stack.push(this.globalAlpha)},
    restore(){assert.ok(this.stack.length);this.globalAlpha=this.stack.pop()},
    drawImage(){this.images++},
    beginPath(){this.paths++},
    translate(x,y){
      if(Math.abs(Math.hypot(x,y)-129)<.0001)this.runner=[x,y]
    }
  },{get(target,key){
    if(key in target)return target[key]
    if(String(key).startsWith('create'))return undefined
    return (...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v))}
  }})
  const scheduler={
    requestAnimationFrame(fn){assert.equal(frame,null);frame=fn;return ++id},
    cancelAnimationFrame(handle){assert.equal(handle,id);frame=null}
  }
  const node={getContext:()=>c}
  if(browser)node.ownerDocument={defaultView:scheduler,createElement:()=>surface().node}
  else Object.assign(node,scheduler)
  return {node,c,pending:()=>!!frame,tick(){
    assert.ok(frame)
    const fn=frame;frame=null;fn()
    assert.equal(c.stack.length,0)
    assert.equal(c.globalAlpha,1)
  }}
}

test('fitness dial preserves fractional strides over second ticks, pauses and resumes',t=>{
  let now=10000
  t.mock.method(Date,'now',()=>now)
  const screen=surface(),track=surface()
  const dial=createDial(screen.node,320,320,{createOffscreenCanvas:()=>track.node},3)
  dial.set('run',true,0)
  dial.resume();dial.resume()
  const paths=track.c.paths
  assert.ok(paths>70)
  const at=seconds=>{
    const a=seconds*Math.PI/6
    const [x,y]=screen.c.runner
    assert.ok(Math.abs(x-129*Math.sin(a))<.0001)
    assert.ok(Math.abs(y+129*Math.cos(a))<.0001)
  }
  for(let i=1;i<=61;i++){
    now+=200
    dial.set('run',true,Math.floor(i/5),i===21)
    screen.tick()
    at(i/5)
    assert.equal(track.c.paths,paths)
  }
  dial.set('run',false,12)
  now+=5300;screen.tick();at(12.2)
  dial.pause();dial.pause()
  assert.ok(!screen.pending())
  now+=2000
  dial.set('run',true,12)
  dial.resume();at(12.2)
  now+=500;screen.tick();at(12.7)
  dial.dispose();dial.resume()
  assert.ok(!screen.pending())
})

test('fitness dial uses browser scheduling and survives losing a cached surface',t=>{
  let now=10000
  t.mock.method(Date,'now',()=>now)
  const screen=surface(true)
  const dial=createDial(screen.node,240,240,{},2)
  dial.resume()
  assert.equal(screen.c.images,1)
  screen.c.drawImage=()=>{throw Error('evicted')}
  const paths=screen.c.paths
  now+=52;screen.tick()
  assert.ok(screen.c.paths>paths+70)
  dial.dispose()
  assert.ok(!screen.pending())
})
