const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib')
const { createFlow, ENTER_MS, REWIND_MS, SCULPT_AT_MS, CONFIRM_MS, RETURN_MS } = require('../miniprogram/flow')
const { createRenderBudget } = require('../miniprogram/services/render-budget')
const { makeMotionPlayer, sourceMotionTime, indexAt } = require('../miniprogram/scene/motion-player')
const { makeResidentMotion } = require('../miniprogram/scene/resident-motion')
const { entryPace } = require('../miniprogram/entry-timing')
const motion = require('../miniprogram/scene/lite-motion-data')
const clear = require('../miniprogram/scene/clear-motion-data')
const resident = require('../miniprogram/scene/resident-motion-data')
const residentFiles = new Map(resident.packs.map(pack => [pack.file.slice(1),
  zlib.brotliDecompressSync(fs.readFileSync(path.join(__dirname, '../miniprogram', pack.file)))]))

// Model ownership of each native image. An async decode yields between display
// callbacks, while the real manifests, clocks and player control what to load.
function trackedPlayer(profile, decodeMs, source) {
  const packages = new Set(), live = new Set()
  const pending = []
  let clock = 0, bytes = 0, peak = 0, duplicateLoads = 0, duplicateReleases = 0
  function tick(now) {
    clock = now
    while (pending.length && pending[0].at <= clock) pending.shift().resolve()
  }
  const manifest = {
    ...source,
    async loadPack(id) {
      if (packages.has(id)) duplicateLoads++
      packages.add(id)
    },
    releaseTexture(image) {
      if (!live.delete(image)) duplicateReleases++
      bytes -= image.bytes
    }
  }
  const player = makeMotionPlayer({ createImage() {} }, manifest, async path => {
    await new Promise(resolve => pending.push({ at: clock + decodeMs, resolve }))
    const [width, height] = source.sizes[path.split('/').pop()]
    const image = { bytes: width * height * 4 }
    live.add(image)
    bytes += image.bytes
    peak = Math.max(peak, bytes)
    return image
  }, profile)
  return { player, tick, get bytes() { return bytes }, get peak() { return peak },
    get duplicateLoads() { return duplicateLoads }, get duplicateReleases() { return duplicateReleases } }
}

for (const [device, width, height, decodeMs] of [
  [{ platform: 'ios' }, 440, 956, 17],
  [{ platform: 'android', benchmarkLevel: 6, memorySize: 2048 }, 360, 780, 34]
]) {
  test(device.platform + ' atlas stays within its allowance across eight consecutive visits', async t => {
    const reserve = makeResidentMotion({getFileSystemManager:()=>({
      readCompressedFile({filePath,success}){queueMicrotask(()=>success({data:residentFiles.get(filePath)}))}
    }),createOffscreenCanvas:()=>({ getContext:()=>({
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}
    }) })},{...resident,loadPack:async()=>true})
    const profile = reserve.budget(createRenderBudget(device).profile)
    const source = clear
    const tracker = trackedPlayer(profile, decodeMs, source)
    const flow = createFlow(), pace = entryPace(motion.version)
    let now = 200000
    const visits = []
    let counts
    async function advance(ms) {
      const end = now + ms
      while (now < end) {
        tracker.tick(now)
        await new Promise(resolve => setImmediate(resolve))
        const frame = { ...flow.frame(now), width, height, plateApproach: true }
        reserve.warm(frame)
        const plate = tracker.player.prepare(frame, false, true)
        const { name, sourceMs } = sourceMotionTime(frame, pace)
        const stream = motion.streams[name]
        if (stream && sourceMs >= stream.start && sourceMs <= stream.end && stream.frames[indexAt(stream, sourceMs, motion.fps)]) {
          const action = counts[frame.phase] || (counts[frame.phase] = { visible: 0, ready: 0 })
          action.visible++
          const take = plate || reserve.prepare(frame)
          if (take && !take.emptyWearer && take.paintPlate({ drawImage() {} })) action.ready++
        }
        await new Promise(resolve => setImmediate(resolve))
        now = Math.min(end, now + 17)
      }
      return flow.frame(now).phase
    }
    try {
      for (let round = 0; round < 8; round++) {
        counts = {}
        await advance(85)
        assert.equal(flow.start(now), true)
        assert.equal(await advance(ENTER_MS + 85), 'seated')
        if (round % 2 === 0) {
          flow.rewind(now)
          assert.equal(await advance(REWIND_MS + 17), 'idle')
        } else {
          flow.press(now)
          await advance(300)
          flow.lift(now)
          await advance(800)
          flow.finish(now)
          assert.equal(await advance(SCULPT_AT_MS + 17), 'sculpt')
          flow.confirm(now)
          assert.equal(await advance(CONFIRM_MS + RETURN_MS + 17), 'summary')
          assert.ok(flow.dismiss(now))
          assert.equal(flow.frame(now).phase, 'idle')
        }
        visits.push(counts)
        for (const phase of ['enter', round % 2 === 0 ? 'rewind' : 'exit']) {
          const { visible, ready } = counts[phase]
          assert.ok(visible > 40 && ready / visible > .97, `visit ${round + 1} ${phase}: ${ready}/${visible} exact atlas frames`)
        }
        assert.ok(tracker.peak <= Math.min(profile.cacheBytes, source.cacheBytes), 'peak decoded bytes ' + tracker.peak)
        if (round === 3) {
          tracker.player.pause()
          assert.equal(tracker.bytes, 0, 'pausing releases every retained image')
        }
      }
    } finally {
      tracker.player.dispose()
      tracker.tick(Infinity)
      await new Promise(resolve => setImmediate(resolve))
      reserve.dispose()
    }
    assert.equal(tracker.bytes, 0, 'unloading releases every retained image')
    assert.equal(tracker.duplicateLoads, 0, 'revisiting a route reuses its loaded subpackages')
    assert.equal(tracker.duplicateReleases, 0, 'each native image has exactly one owner')
    const lowest = Math.min(...visits.flatMap(count => Object.values(count).map(action => action.ready / action.visible)))
    t.diagnostic(`Lowest per-action exact sharp pose coverage ${(lowest * 100).toFixed(1)}%; peak retained PNG pixels ${(tracker.peak / 2**20).toFixed(1)} MiB`)
  })
}

test('the native room keeps its warmed atlas across a motion downshift without new moving-shot HD reads', async t => {
  const hd = require('../miniprogram/scene/motion-plates')
  const scene = require('../miniprogram/scene/index')
  t.mock.method(motion, 'loadPack', async () => {})
  t.mock.method(clear, 'loadPack', async () => {})
  t.mock.method(hd, 'loadPack', async () => {})
  t.mock.method(scene, 'renderScene', (ctx, frame) => {
    if (frame.paintPlate && frame.phase === 'enter') frame.paintPlate(ctx)
  })
  let definition, image, moving = false, quietReads = 0, movingReads = 0
  const fileSystem = { readCompressedFile(options) {
    if (/motion\/pack\d+\//.test(options.filePath)) {
      if (moving) movingReads++
      else quietReads++
    }
    options.success({ data: new ArrayBuffer(1) })
  } }
  global.wx = { env: { USER_DATA_PATH: '/local' }, getFileSystemManager: () => fileSystem,
    arrayBufferToBase64: () => 'AA==' }
  global.Page = page => { definition = page }
  const pagePath = require.resolve('../miniprogram/pages/room/index')
  t.after(() => { delete require.cache[pagePath]; delete global.Page; delete global.wx })
  require(pagePath)
  const room = Object.create(definition)
  room.data = { ...definition.data }
  room.canvas = { createImage() { return { set src(path) {
    this.path = path
    queueMicrotask(() => this.onload())
  } } } }
  room.ctx = { drawImage(bitmap) { image = bitmap } }
  room.renderBudget = createRenderBudget({ platform: 'android', benchmarkLevel: 40 })
  room.configurePlates()
  t.after(() => room.releasePlates())
  const player = room.motionPlayer, grip = room.seatedSprites
  const flow = createFlow()
  function draw(now) {
    image = null
    const frame = { ...flow.frame(now), width: 440, height: 956 }
    room.drawRoom(frame)
    return frame
  }
  draw(0)
  await new Promise(resolve => setImmediate(resolve))
  draw(450)
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(quietReads > 0, 'record real HD reads during the quiet home camera as a positive control')
  room.parkDetail()
  const start = 500
  flow.start(start)
  moving = true
  let sampledAt = start, paintedDetail = false
  for (; sampledAt < start + ENTER_MS * .8; sampledAt += 17) {
    const frame = draw(sampledAt)
    await new Promise(resolve => setImmediate(resolve))
    if (image && image.path.startsWith('data:')) paintedDetail = true
    if (frame.progress > .5 && image && image.path.startsWith('/clearMotion/')) break
  }
  assert.equal(movingReads, 0, 'native HD motion decodes must stay parked through the camera move')
  assert.ok(paintedDetail, 'predecoded HD art is still presented on its exact display frame')
  assert.ok(image && image.path.startsWith('/clearMotion/'), 'an exact high-density native atlas was ready halfway through the shot')
  const priorImage = image
  for (let n = 0; n <= 3; n++) room.renderBudget.observe(flow.frame(sampledAt), sampledAt + 90 * n)
  assert.equal(room.renderBudget.profile.tier, 'high', 'do not resize the canvas during a moving shot')
  room.applyMotionBudget(room.renderBudget.motionProfile)
  assert.equal(room.renderBudget.motionProfile.tier, 'balanced')
  draw(sampledAt)
  assert.equal(image, priorImage, 'the new budget must present the same high-density native PNG immediately')
  moving = false
  const seatedAt = start + ENTER_MS + 34
  assert.ok(room.renderBudget.observe(flow.frame(seatedAt), seatedAt))
  room.configurePlates()
  assert.equal(room.motionPlayer, player, 'resizing at rest reuses the native players')
  assert.equal(room.seatedSprites, grip, 'resizing at rest keeps the seated artwork')
})

test('the full resident-only preview paints the next exact pose across cold start and six visits',async t=>{
  const flow=createFlow(),pace=entryPace(resident.version),jobs=[],mounted=new Set(),stats=new Map()
  const {captureDeparture,departingView}=require('../miniprogram/scene/seat-departure')
  const {seatedMotion}=require('../miniprogram/scene/anatomy')
  const mountMs=280,readMs=48
  let now=10000,activeMounts=0,peakMounts=0,activeReads=0,peakReads=0,submitted=0
  function later(ms,done){jobs.push({at:now+ms,done})}
  const fsNative={readCompressedFile({filePath,success}){
    peakReads=Math.max(peakReads,++activeReads)
    later(readMs,()=>{activeReads--;success({data:residentFiles.get(filePath)})})
  }}
  const player=makeResidentMotion({getFileSystemManager:()=>fsNative,createOffscreenCanvas:()=>({
    getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})
  })},{...resident,loadPack(id){
    assert.ok(!mounted.has(id),'already mounted package '+id)
    peakMounts=Math.max(peakMounts,++activeMounts)
    return new Promise(resolve=>later(mountMs,()=>{activeMounts--;mounted.add(id);resolve()}))
  }})
  player.budget({tier:'low',cacheBytes:20*1024*1024})
  const target={drawImage(){submitted++}}
  let visit=0
  async function advance(ms){
    const until=now+ms
    while(now<until){
      for(let j=jobs.length-1;j>=0;j--)if(jobs[j].at<=now)jobs.splice(j,1)[0].done()
      await new Promise(resolve=>setImmediate(resolve))
      const clockFrame=flow.frame(now)
      const f={...clockFrame,...(clockFrame.departure ? departingView(clockFrame.departure,clockFrame.departureAge) : null),
        width:360,height:780,plateApproach:true}
      player.warm(f)
      const src=sourceMotionTime(f,pace),s=resident.streams[src.name]
      if(s && src.sourceMs>=s.start && src.sourceMs<=s.end && s.frames[indexAt(s,src.sourceMs,resident.fps)]){
        const key=visit+'/'+f.phase,counts=stats.get(key) || {visible:0,ready:0}
        const plate=player.prepare(f)
        counts.visible++
        if(plate && !plate.emptyWearer && plate.paintPlate(target))counts.ready++
        stats.set(key,counts)
      }
      await new Promise(resolve=>setImmediate(resolve))
      now=Math.min(now+1000/60,until)
    }
    return flow.frame(now).phase
  }
  try{
    await advance(17)
    for(visit=1;visit<=6;visit++){
      assert.ok(flow.start(now));assert.equal(await advance(ENTER_MS+34),'seated')
      if(visit%2){assert.ok(flow.rewind(now,captureDeparture(null)));assert.equal(await advance(REWIND_MS+17),'idle')}
      else{
        assert.ok(flow.press(now));await advance(230);flow.lift(now);await advance(64)
        const departure=captureDeparture(seatedMotion(flow.frame(now)))
        assert.ok(flow.finish(now,departure));assert.equal(await advance(SCULPT_AT_MS+departure.duration+34),'sculpt')
        assert.ok(flow.confirm(now));assert.equal(await advance(CONFIRM_MS+RETURN_MS+17),'summary')
        assert.ok(flow.dismiss(now))
      }
    }
    assert.equal(stats.size,12)
    let worst=1
    for(const [key,{visible,ready}] of stats){
      worst=Math.min(worst,ready/visible)
      assert.ok(visible>50 && ready/visible>=.97,key+': '+ready+' / '+visible)
    }
    assert.ok(peakMounts<=3);assert.equal(peakReads,1)
    t.diagnostic('Cold first gesture after 17 ms; mounts '+mountMs+' ms; reads '+readMs+' ms; actual pose submissions '+
      submitted+'; worst ready share '+(worst*100).toFixed(1)+'%; max concurrent mounts '+peakMounts+', inflations '+peakReads)
  }finally{player.dispose()}
})
