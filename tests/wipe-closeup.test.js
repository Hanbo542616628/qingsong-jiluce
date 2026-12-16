const test=require('node:test')
const assert=require('node:assert/strict')
const {shot,projection}=require('../miniprogram/scene/camera')
const {beats}=require('../miniprogram/exit-beats')
const art=require('../miniprogram/scene/wipe-closeup-data')
const {closeupRect,makeWipeCloseup}=require('../miniprogram/scene/wipe-closeup')
const tick=()=>new Promise(resolve=>setImmediate(resolve))

test('prime a cold close-up once beneath a quiet opaque frame, never under a moving pose',async()=>{
  const canvas={createImage:()=>({set src(path){queueMicrotask(()=>this.onload())}})}
  const wipe=makeWipeCloseup(canvas,()=>Promise.resolve())
  const f={phase:'seated',width:390,height:844,timingVersion:12}
  const calls=[],ctx={drawImage(...args){calls.push(args)}}
  wipe.budget({tier:'low',cacheBytes:20*1024*1024})
  wipe.prepare(f,ctx)
  await tick()
  for(const extra of [{pressed:true},{roomDrag:.5},{departure:{}},{phase:'exit',progress:.1}])
    wipe.prepare({...f,...extra},ctx)
  assert.equal(calls.length,0)
  wipe.prepare(f,ctx);wipe.prepare(f,ctx)
  assert.equal(calls.length,1)
  assert.deepEqual(calls[0].slice(-4),[0,0,2,2])
  wipe.dispose()
})

test('one lossless wearer image follows every real swing without perspective drift',()=>{
  const base={phase:'exit',progress:beats.leanEnd,width:art.width,height:art.height,timingVersion:12}
  const src=projection(shot(base).cam,base.width,base.height)
  for(const [width,height] of [[440,956],[390,844],[320,568],[360,800],[390,914]])for(const tile of [art.low,art.normal]){
    for(let i=0;i<=180;i++){
      const f={...base,width,height,progress:beats.leanEnd+(beats.swingEnd-beats.leanEnd)*i/180}
      const cam=shot(f).cam,dst=projection(cam,width,height),rect=closeupRect(f,cam,tile)
      assert.ok(rect,width+'×'+height+' full paint at '+i)
      const angle=cam.roll,co=Math.cos(angle),si=Math.sin(angle)
      for(const world of [[-30,2,110],[20,24,117],[0,9,133],[36,65,103],[-50,79,160]]){
        const [sx,sy]=src.p(...world),[dx,dy]=dst.p(...world)
        const x=rect[0]+(sx*tile.scale-tile.x)*rect[2]/tile.w
        const y=rect[1]+(sy*tile.scale-tile.y)*rect[3]/tile.h
        assert.ok(Math.hypot(width/2+x*co-y*si-dx,height*.36+x*si+y*co-dy)<1e-8)
      }
    }
  }
})

test('a restored wipe and a trimmed wipe load just one correct native image at each tier',async()=>{
  const paths=[],canvas={createImage:()=>({set src(path){paths.push(path);queueMicrotask(()=>this.onload())}})}
  const wipe=makeWipeCloseup(canvas,()=>Promise.resolve())
  const f={phase:'exit',progress:.26,width:440,height:956,timingVersion:12}
  const ctx={save(){},restore(){},translate(){},rotate(){},drawImage(){this.count++},count:0}
  for(const tier of ['balanced','low']){
    wipe.trim()
    wipe.budget({tier,cacheBytes:24*1024*1024})
    assert.equal(wipe.prepare(f),null)
    assert.equal(wipe.prepare(f),null)
    await tick()
    for(let i=0;i<25;i++)assert.equal(wipe.prepare({...f,progress:.14+i*.01}).paintPlate(ctx),true)
    assert.equal(wipe.prepare({...f,progress:.47}),null)
  }
  assert.deepEqual(paths,[art.normal.src,art.low.src])
  assert.equal(ctx.count,50)
  wipe.dispose()
  assert.equal(wipe.prepare(f),null)
})

function device(tile,mode){
  const image={width:tile.w,height:tile.h,set src(path){queueMicrotask(()=>this.onload())}}
  const canvas={createImage:()=>image}
  const player=makeWipeCloseup(canvas,async()=>{})
  player.budget({tier:tile===art.low ? 'low' : 'balanced',cacheBytes:36*1024**2})
  const ctx={
    saves:0,reads:0,draws:[],
    save(){this.saves++},restore(){this.saves--},
    setTransform(){},fillRect(){},translate(){},rotate(){},
    drawImage(...args){this.draws.push(args)},
    getImageData(x,y,w,h){
      this.reads++
      const data=new Uint8ClampedArray(w*h*4)
      if(mode==='lost')return {data}
      for(let i=0;i<data.length;i+=4)data.set([206,75,135,255],i)
      if(mode!=='transparent')data.set([78,108,128,255],16)
      if(mode==='black')data.set([0,0,0,255],8)
      return {data}
    }
  }
  return {image,player,ctx}
}
const atSeat={width:440,height:956,timingVersion:12,phase:'seated'}
const swinging={...atSeat,phase:'exit',progress:.226}

test('an invalid transparent channel, blank decode or truncated texture never replaces the live wearer',async()=>{
  for(const mode of ['black','transparent','short','lost']){
    const {player,image,ctx}=device(art.normal,mode)
    if(mode==='short')image.height--
    player.prepare(atSeat,ctx)
    await tick()
    player.prepare(atSeat,ctx)
    assert.equal(ctx.saves,0)
    const before=ctx.draws.length
    for(let i=0;i<120;i++)assert.equal(player.prepare({...swinging,progress:.125+i*.0025},ctx),null)
    assert.equal(ctx.draws.length,before)
    assert.equal(ctx.reads,mode==='short' ? 0 : 1)
    player.dispose()
  }
})

test('late arrivals stay off the moving camera, rejected or reclaimed textures fall through on that frame',async()=>{
  for(const mode of ['evicted','throw','trim']){
    const {player,image,ctx}=device(art.low)
    player.prepare(swinging,ctx)
    await tick()
    assert.equal(player.prepare(swinging,ctx),null)
    player.prepare({...atSeat,handMotion:{scratch:1}},ctx)
    assert.equal(ctx.reads,0)
    player.prepare(atSeat,ctx)
    assert.equal(ctx.reads,1)
    const take=player.prepare(swinging,ctx)
    assert.ok(take)
    if(mode==='evicted') image.width=0
    if(mode==='throw') ctx.drawImage=()=>{throw Error('texture lost')}
    if(mode==='trim') player.trim()
    assert.equal(take.paintPlate(ctx),false)
    assert.equal(ctx.saves,0)
    assert.equal(player.prepare(swinging,ctx),null)
    assert.equal(ctx.reads,1)
    player.dispose()
  }
})

test('native crop stays within the texture and preserves the entire projected swing at full density',async()=>{
  for(const tile of [art.low,art.normal]){
    const {player,ctx}=device(tile)
    player.prepare(atSeat,ctx);await tick();player.prepare(atSeat,ctx)
    ctx.draws=[]
    for(const [width,height] of [[440,956],[320,568],[390,914],[768,1024]]){
      const windows=new Set()
      for(let i=0;i<=180;i++){
        const f={...swinging,width,height,progress:.125+.3*i/180}
        const cam=shot(f).cam,[x,y,w,h]=closeupRect(f,cam,tile)
        const plate=player.prepare(f,ctx)
        assert.ok(plate.paintPlate(ctx))
        const [,sx,sy,sw,sh,dx,dy,dw,dh]=ctx.draws.pop()
        windows.add([sx,sy,sw,sh].join(','))
        assert.ok([sx,sy,sw,sh].every(Number.isInteger))
        assert.ok(sx>=0 && sy>=0 && sw<tile.w && sx+sw<=tile.w && sy+sh<=tile.h)
        assert.ok(Math.abs(w/tile.w-dw/sw)<1e-9 && Math.abs(h/tile.h-dh/sh)<1e-9)
        assert.ok(Math.abs(dx-x-sx*dw/sw)<1e-9 && Math.abs(dy-y-sy*dh/sh)<1e-9)
        const c=Math.cos(cam.roll),s=Math.sin(cam.roll)
        for(const u of [-.5,.5])for(const v of [-.36,.64]){
          const px=u*width*c+v*height*s,py=-u*width*s+v*height*c
          assert.ok(px>=dx+dw/sw && px<=dx+dw-dw/sw && py<=dy+dh-dh/sh)
        }
      }
      assert.equal(windows.size,1)
    }
    assert.equal(ctx.reads,1)
    assert.equal(ctx.saves,0)
    player.dispose()
  }
})
