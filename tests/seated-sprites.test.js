const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { makeAdaptiveSeatedSprites } = require('../miniprogram/scene/seated-sprites')
const { shot, projection } = require('../miniprogram/scene/camera')
const { images, compactImages } = require('../miniprogram/scene/seated-art-data')

const tick = () => new Promise(resolve => setImmediate(resolve))
function setup() {
  const compactReads = [], hdReads = []
  let packages = 0
  const canvas = { width: 440, createImage() { return {
    set src(path) {
      this.path = path
      compactReads.push(this)
      queueMicrotask(() => this.onload())
    }
  } } }
  function read(path, active) {
    return new Promise((resolve, reject) => hdReads.push({ path, active, finish: () => resolve({ path }), reject }))
  }
  const sprites = makeAdaptiveSeatedSprites(canvas, null, read, async () => { packages++ }, async () => {})
  const frame = { phase: 'seated', width: 440, height: 956, time: 0 }
  const state = shot(frame), camera = projection(state.cam, frame.width, frame.height)
  function draw() {
    const used = []
    const ctx = { save() {}, restore() {}, transform() {}, drawImage(image) { used.push(image) } }
    assert.ok(sprites.supports(frame))
    assert.ok(sprites.draw(ctx, camera, state.actor, frame))
    assert.ok(used.length > 0)
    return used
  }
  return { sprites, compactReads, hdReads, draw, packages: () => packages }
}

test('the same native grip survives repeated budgets and trim, including HD texture promotion', async () => {
  const { sprites, compactReads, hdReads, draw, packages } = setup()
  sprites.allowWarm(true)
  await tick()
  const first = draw()
  for (let i = 0; i < 10; i++) {
    sprites.setBudget({ tier: i % 2 ? 'balanced' : 'low' })
    sprites.trim()
    assert.ok(draw().every((image, n) => image === first[n]))
  }
  assert.equal(hdReads.length, 0)
  sprites.allowWarm(false)
  sprites.setBudget({ tier: 'high' })
  await tick()
  assert.equal(hdReads.length, 0)
  sprites.allowWarm(true)
  await tick()
  for (let i = 0; i < images; i++) {
    assert.equal(hdReads.length, i + 1)
    assert.equal(hdReads[i].path, '/motion/grip-detail/motion-' + i + '.br')
    assert.ok(draw().every((image, n) => image === first[n]))
    hdReads[i].finish()
    await tick()
  }
  sprites.allowWarm(false)
  assert.ok(draw().every(image => image.path.endsWith('.br')))
  sprites.setBudget({ tier: 'balanced' })
  assert.ok(draw().every((image, n) => image === first[n]))
  assert.equal(hdReads.length, images)
  assert.equal(compactReads.length, compactImages)
  assert.equal(packages(), 1)
  sprites.dispose()
  assert.equal(sprites.ready, false)
})

test('starting a gesture cancels late decode and the following grip read until a fresh quiet window', async () => {
  const { sprites, hdReads, draw } = setup()
  sprites.setBudget({ tier: 'high' })
  sprites.allowWarm(true)
  await tick()
  hdReads[0].finish()
  await tick()
  assert.equal(hdReads.length, 2)
  sprites.allowWarm(false)
  assert.equal(hdReads[1].active(), false)
  hdReads[1].finish()
  await tick()
  assert.equal(hdReads.length, 2)
  assert.ok(draw().every(image => image.path.endsWith('.png')))
  sprites.allowWarm(true)
  assert.equal(hdReads[2].path, hdReads[1].path)
  sprites.allowWarm(false)
  sprites.allowWarm(true)
  assert.equal(hdReads.length, 3, 'a returning idle window must wait for the cancelled native read')
  assert.equal(hdReads[2].active(), false)
  hdReads[2].finish()
  await tick()
  assert.equal(hdReads[3].path, hdReads[1].path)
  sprites.dispose()
  assert.equal(hdReads[3].active(), false)
  hdReads[3].finish()
  sprites.allowWarm(true)
  await tick()
  assert.equal(hdReads.length, 4)
  assert.equal(sprites.ready, false)
})

test('an unavailable HD grip keeps displaying the compact grip through future quiet windows', async () => {
  const { sprites, hdReads, draw } = setup()
  sprites.setBudget({ tier: 'high' })
  sprites.allowWarm(true)
  await tick()
  hdReads[0].reject(new Error('could not decode'))
  await tick()
  sprites.allowWarm(false)
  sprites.allowWarm(true)
  assert.ok(draw().every(image => image.path.endsWith('.png')))
  assert.equal(hdReads.length, 1)
  sprites.dispose()
})

test('a cold or evicted compact grip resumes one page at a time when a low-tier user rests', async t => {
  let clock=10000,mounts=0
  t.mock.method(Date,'now',()=>clock)
  const reads=[],canvas={createImage(){return {set src(path){this.path=path;reads.push(this)}}}}
  const sprites=makeAdaptiveSeatedSprites(canvas,null,null,async()=>{
    if(++mounts===1)throw Error('offline')
  })
  const home={phase:'idle'},move={phase:'enter'},pressed={phase:'seated',pressed:true}
  const wait=frame=>sprites.allowWarm(false,frame)
  try{
    await tick();wait(home);assert.equal(mounts,1)
    clock+=3100;wait(move);assert.equal(mounts,1)
    wait(home);await tick();assert.equal(mounts,2);assert.equal(reads.length,1)
    wait(move);reads[0].onload();await tick()
    assert.equal(reads.length,1,'cold mount cannot launch remaining decodes during the approach')
    wait(home);await tick()
    reads[1].onerror(Error('decode failed'));await tick()
    clock+=3100;wait(pressed);assert.equal(reads.length,2)
    wait(home);await tick()
    assert.equal(reads[2].path,reads[1].path,'reuse the page decoded before the failed one')
    const requests=compactImages+1 // second page failed once
    for(let i=2;i<requests;i++){
      assert.equal(sprites.ready,false)
      assert.equal(reads.length,i+1)
      reads[i].onload();await tick()
    }
    assert.ok(sprites.ready)
    const frame={phase:'seated',width:440,height:956,time:0},state=shot(frame)
    const cam=projection(state.cam,frame.width,frame.height)
    assert.equal(sprites.draw({save(){},restore(){},transform(){},drawImage(){throw Error('texture evicted')}},cam,state.actor,frame),false)
    assert.equal(sprites.ready,false)
    clock+=3100;wait(pressed);assert.equal(reads.length,requests)
    wait(home);await tick()
    for(let i=0;i<compactImages;i++){
      assert.equal(reads.length,requests+i+1)
      assert.equal(reads[requests+i].path,'/motion/grip/motion-'+i+'.png')
      reads[requests+i].onload();await tick()
    }
    assert.ok(sprites.ready);assert.equal(mounts,2)
  }finally{sprites.dispose()}
})

test('compact seated crops keep the authored lap and hand geometry with enough pixels at rest and between poses', () => {
  const atlas=require('../miniprogram/scene/seated-art-data')
  const sizes=Array.from({length:atlas.compactImages},(_,i)=>{
    const bytes=fs.readFileSync(path.join(__dirname,'../miniprogram/motion/grip','motion-'+i+'.png'))
    return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)]
  })
  assert.ok(sizes.reduce((sum,[w,h])=>sum+w*h*4,0)<=15*1024*1024)
  const checked=sizes.map(()=>[])
  function check(part,minScale){
    const [page,x,y,w,h]=part.compact
    const [pw,ph]=sizes[page]
    assert.ok(w>=part.w*minScale && h>=part.h*minScale)
    assert.ok(x>=2 && y>=2 && x+w<=pw-2 && y+h<=ph-2)
    for(const [cx,cy,cw,ch] of checked[page])
      assert.ok(x+w+4<=cx || cx+cw+4<=x || y+h+4<=cy || cy+ch+4<=y)
    checked[page].push([x,y,w,h])
  }
  check(atlas.lap,.875)
  for(const sides of [atlas.hands,atlas.sleeves,atlas.feet])
    for(const poses of sides)for(const [i,part] of poses.entries()){
      const held=i===0 || i===poses.length-1
      check(part,held ? (sides===atlas.hands ? .8125 : .75) : .5625)
    }
})

test('idle scratches, rubs and an interrupted reach keep the stationary limbs on native textures',async()=>{
  const {sprites}=setup()
  await tick()
  const frame={width:440,height:956,phase:'seated',time:14}
  const {seatedMotion}=require('../miniprogram/scene/anatomy')
  let rubAge=0
  while(!seatedMotion({...frame,numb:true,numbTime:rubAge}).rub)rubAge+=.1
  for(const action of [{idleSeatSeconds:10.8},{numb:true,numbTime:rubAge},
    {pressed:true,hold:.04,idleInterrupted:{seconds:10.9,age:.03}}]){
    const f={...frame,...action},state=shot(f),cam=projection(state.cam,f.width,f.height)
    assert.ok(sprites.supports(f))
    const ctx={globalAlpha:1,lineCap:'round',lineJoin:'round'}
    let vectors=0,images=0
    for(const method of ['beginPath','moveTo','lineTo','bezierCurveTo','quadraticCurveTo',
      'closePath','fill','stroke','clip','save','restore','transform'])ctx[method]=()=>{vectors++}
    ctx.drawImage=()=>{images++}
    assert.ok(sprites.draw(ctx,cam,state.actor,f))
    assert.ok(images>=5,'legs, feet and the opposite arm must still use ready native textures')
    assert.ok(vectors>10 && vectors<2300,'draw only the working arm in full detail')
  }
  sprites.dispose()
})
