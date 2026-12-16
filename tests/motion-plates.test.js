const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {brotliDecompressSync}=require('node:zlib')
const manifest=require('../miniprogram/scene/motion-plates')
const {makeMotionPlayer}=require('../miniprogram/scene/motion-player')
const {makePackedImageLoader}=require('../miniprogram/scene/packed-image')
const {entryPace}=require('../miniprogram/entry-timing')
const {createRenderBudget}=require('../miniprogram/services/render-budget')
const mini=path.join(__dirname,'../miniprogram')
const tick=()=>new Promise(resolve=>setImmediate(resolve))

function readPackedWebP(file){
  assert.equal(path.extname(file),'.br')
  const bytes=brotliDecompressSync(fs.readFileSync(file))
  assert.equal(bytes.toString('ascii',0,4),'RIFF')
  assert.equal(bytes.toString('ascii',8,12),'WEBP')
  assert.equal(bytes.readUInt32LE(4)+8,bytes.length)
  return bytes
}

test('the preview ships every reachable idle HD pose and keeps the remaining masters offline',()=>{
  const config=require('../project.config.json').packOptions
  assert.ok(config.ignore.some(rule=>rule.type==='suffix' && rule.value==='.br'))
  const included=(path)=>config.include.some(rule=>rule.type==='file' ? rule.value===path :
    rule.type==='suffix' && path.endsWith(rule.value))
  const {enter,exit}=manifest.streams
  const first=enter.frames.findIndex(Boolean)
  const window=createRenderBudget({platform:'android',benchmarkLevel:80}).profile.lookAhead
  const visible=new Set([...enter.frames.slice(first,first+window),...enter.frames.slice(-window),
    ...exit.frames.slice(0,window)].filter(Boolean))
  for(const stream of Object.values(manifest.streams))for(const row of stream.frames){
    if(!row)continue
    const filename='motion/pack'+String(row[0]).padStart(2,'0')+'/'+row[1]
    assert.equal(included(filename),visible.has(row),filename)
  }
  for(const {file} of require('../miniprogram/scene/resident-motion-data').packs)
    assert.ok(included(file.slice(1)),file)
  const seated=require('../miniprogram/scene/seated-art-data')
  for(let n=0;n<seated.images;n++)assert.ok(included('motion/grip-detail/motion-'+n+'.br'))
})

test('every authored pose references a shipped image in a declared subpackage',()=>{
  const config=require('../miniprogram/app.json')
  const sizes=new Map(),names=new Set()
  for(const stream of Object.values(manifest.streams)){
    assert.equal(stream.frames.length,Math.ceil((stream.end-stream.start)*manifest.fps/1000)+1)
    for(const item of stream.frames){
      if(!item)continue
      const [id,name,x,y,w,h]=item
      const root='motion/pack'+String(id).padStart(2,'0')
      assert.ok(config.subpackages.some(p=>p.root===root))
      const file=path.join(mini,root,name)
      assert.ok(!names.has(file));names.add(file)
      readPackedWebP(file)
      sizes.set(root,(sizes.get(root)||0)+fs.statSync(file).size)
      assert.ok(x>=-manifest.bleed.x && y>=-manifest.bleed.y && w>0 && h>0)
    }
  }
  for(const size of sizes.values())assert.ok(size<2*1024*1024)
  const seated=require('../miniprogram/scene/seated-art-data')
  for(let i=0;i<seated.images;i++)readPackedWebP(path.join(mini,'motion/grip-detail','motion-'+i+'.br'))
})

// Use the real package bytes in these mocks. The filesystem returns an
// ArrayBuffer, just as the WeChat callback does on the phone.
function packedImageFixture(rejectMemory){
  const reads=[],sources=[],writes=new Map(),directories=[]
  const userDir='wxfile://usr',platform={
    env:{USER_DATA_PATH:userDir},
    arrayBufferToBase64:data=>Buffer.from(data).toString('base64'),
    getFileSystemManager:()=>({
      readCompressedFile({filePath,compressionAlgorithm,success}){
        assert.equal(compressionAlgorithm,'br')
        assert.ok(!filePath.startsWith('/'))
        reads.push(filePath)
        const bytes=readPackedWebP(path.join(mini,filePath))
        success({data:Uint8Array.from(bytes).buffer})
      },
      mkdir({dirPath,recursive,success}){
        assert.equal(recursive,true)
        directories.push(dirPath);success({})
      },
      writeFile({filePath,data,success}){
        assert.ok(data instanceof ArrayBuffer)
        writes.set(filePath,Buffer.from(data));success({})
      }
    })
  }
  const canvas={createImage:()=>({
    set src(value){
      this.source=value;sources.push(value)
      queueMicrotask(()=>{
        if(rejectMemory && value.startsWith('data:'))this.onerror(Error('Unsupported data URI'))
        else this.onload()
      })
    }
  })}
  const files=manifest.streams.enter.frames.filter(Boolean).slice(0,2).map(([id,name])=>
    'motion/pack'+String(id).padStart(2,'0')+'/'+name)
  return {load:makePackedImageLoader(canvas,platform),reads,sources,writes,directories,userDir,files}
}

test('packed images can decode directly from WebP bytes in memory',async()=>{
  const {load,reads,sources,writes,directories,files}=packedImageFixture(false)
  const [file]=files
  const image=await load('/'+file)
  const dataURI='data:image/webp;base64,'+readPackedWebP(path.join(mini,file)).toString('base64')
  assert.deepEqual(reads,[file])
  assert.deepEqual(sources,[dataURI])
  assert.equal(image.source,dataURI)
  assert.equal(writes.size,0)
  assert.deepEqual(directories,[])
})

test('a rejected memory image retries the same WebP via wxfile and reuses the directory',async()=>{
  const {load,reads,sources,writes,directories,userDir,files}=packedImageFixture(true)
  const [first,second]=files
  const firstImage=await load('/'+first)
  const secondImage=await load('/'+second)
  assert.deepEqual(reads,[first,second])
  assert.deepEqual(directories,[userDir+'/wearer-textures'])
  assert.match(sources[0],/^data:image\/webp;base64,/)
  assert.deepEqual(sources.slice(1),[firstImage.source,secondImage.source])
  assert.equal(writes.size,2)
  for(const [file,image] of [[first,firstImage],[second,secondImage]]){
    assert.ok(image.source.startsWith(directories[0]+'/'))
    assert.match(image.source,/\.webp$/)
    assert.deepEqual(writes.get(image.source),readPackedWebP(path.join(mini,file)))
  }
})

test('idle preloads the first visible poses and a delayed package falls back to the live figure',async()=>{
  const cache=[]
  let allow
  const waiting=new Promise(resolve=>{allow=resolve})
  const player=makeMotionPlayer({createImage(){return {
    set src(file){cache.push(file);queueMicrotask(()=>this.onload())}
  }}},{...manifest,loadPack:()=>waiting})
  const start={width:440,height:922,timingVersion:11,plateApproach:true,orbitTime:5}
  player.prepare({...start,phase:'idle'})
  const ix=manifest.streams.enter.frames.findIndex(Boolean)
  const time=manifest.streams.enter.start+ix*1000/manifest.fps
  const f={...start,phase:'enter',phaseTime:time/1000,progress:entryPace(11).poseAtTime(time)}
  assert.equal(player.prepare(f),null)
  allow();await tick()
  assert.ok(cache.length>0)
  const sampled=player.prepare(f)
  assert.ok(sampled && sampled.paintPlate)
  let calls=0
  assert.ok(sampled.paintPlate({drawImage(...args){calls++;assert.equal(args.length,5)}}))
  assert.equal(calls,1)
  player.pause()
  assert.equal(player.prepare(f),null)
  player.dispose()
  assert.equal(player.prepare(f),null)
})

test('a pending decode discarded by trim immediately retries the same wanted pose and disposal cancels retries',async()=>{
  const requests=[],released=[]
  // Keep a spare decoder slot so prepare actually consumes the new request
  // while the stale generation still owns its key.
  const player=makeMotionPlayer({createImage(){}},{...manifest,maxParallel:2,lookahead:1,
    loadPack:async()=>true,releaseTexture:image=>released.push(image)},path=>
    new Promise(done=>requests.push({path,done})))
  const stream=manifest.streams.enter,first=stream.frames.findIndex(Boolean)
  const ms=stream.start+first*1000/manifest.fps
  const frame={width:390,height:844,phase:'enter',progress:entryPace(manifest.version).poseAtTime(ms),
    phaseTime:ms/1000,timingVersion:manifest.version,plateApproach:true,orbitTime:0}
  const stale={id:'stale'},fresh={id:'fresh'},late={id:'after disposal'}
  try{
    assert.equal(player.prepare(frame),null)
    await tick()
    assert.equal(requests.length,1)
    player.trim()
    assert.equal(player.prepare(frame),null)
    await tick()
    assert.equal(requests.length,1)
    requests[0].done(stale)
    await tick() // No prepare call intervenes between the stale completion and retry.
    assert.deepEqual(released,[stale])
    assert.equal(requests.length,2)
    assert.equal(requests[1].path,requests[0].path)
    requests[1].done(fresh)
    await tick()
    let drawn
    assert.equal(player.prepare(frame).paintPlate({drawImage(image){drawn=image}}),true)
    assert.equal(drawn,fresh)

    player.pause()
    player.prepare(frame)
    await tick()
    assert.equal(requests.length,3)
    player.trim()
    player.prepare(frame)
    player.dispose()
    requests[2].done(late)
    await tick()
    assert.equal(player.prepare(frame),null)
    assert.equal(requests.length,3)
    assert.deepEqual(released,[stale,fresh,late])
  }finally{player.dispose()}
})

test('parking keeps the ready pose and stops a late packed read before Base64 conversion or native decode',async()=>{
  const reads=[],decoded=[],native=[]
  const platform={
    env:{USER_DATA_PATH:'wxfile://usr'},
    arrayBufferToBase64(data){decoded.push(data);return 'AA=='},
    getFileSystemManager:()=>({readCompressedFile(request){reads.push(request)}})
  }
  const canvas={createImage:()=>({set src(url){native.push(url);queueMicrotask(()=>this.onload())}})}
  const player=makeMotionPlayer(canvas,{...manifest,loadPack:async()=>true,maxParallel:1,lookahead:3},
    makePackedImageLoader(canvas,platform))
  const pace=entryPace(manifest.version),stream=manifest.streams.enter
  const first=stream.frames.findIndex(Boolean)
  const idle={width:440,height:956,phase:'idle',timingVersion:manifest.version,plateApproach:true,orbitTime:0}
  function entry(index){
    const ms=stream.start+index*1000/manifest.fps
    return {...idle,phase:'enter',phaseTime:ms/1000,progress:pace.poseAtTime(ms)}
  }
  const finish=request=>request.success({data:new Uint8Array([0]).buffer})
  try{
    assert.equal(player.ready(entry(first)),null)
    await tick()
    assert.equal(reads.length,0)
    player.prepare(idle)
    await tick()
    finish(reads[0]);await tick()
    assert.equal(reads.length,2)
    player.parkLoads();player.parkLoads()
    assert.equal(player.ready(entry(first+1)),null)
    assert.ok(player.ready(entry(first)).paintPlate({drawImage(){}}))
    finish(reads[1]);await tick()
    assert.equal(native.length,1)
    assert.equal(decoded.length,1)
    assert.equal(reads.length,2)
    player.prepare(idle);await tick()
    assert.equal(reads.length,3)
    assert.equal(reads[1].filePath,reads[2].filePath)
    finish(reads[2]);await tick()
    assert.ok(player.ready(entry(first+1)))
  }finally{player.dispose()}
})

test('parking a wxfile write prevents it from starting a late native image decode',async()=>{
  let active=true,write,images=0
  const platform={env:{USER_DATA_PATH:'wxfile://usr'},getFileSystemManager:()=>({
    readCompressedFile({success}){success({data:new ArrayBuffer(1)})},
    mkdir({success}){success({})},
    writeFile(request){write=request}
  })}
  const load=makePackedImageLoader({createImage(){images++;return {}}},platform)
  const pending=load('/motion/pack00/first.br',()=>active)
  await tick()
  active=false
  write.success({})
  assert.equal(await pending,null)
  assert.equal(images,0)
})

test('window-only preload fetches only the selected texture packages in home and seated positions',async()=>{
  for(const demandOnly of [false,true]){
    const packages=new Set()
    const player=makeMotionPlayer({createImage(){}},{...manifest,windowPacksOnly:true,
      demandOnly,lookahead:1,loadPack:async id=>{packages.add(id)}},async()=>({}))
    const frame={width:440,height:956,timingVersion:manifest.version}
    try{
      const start=manifest.streams.enter.frames.find(Boolean)
      player.prepare({...frame,phase:'idle'})
      await tick()
      assert.deepEqual([...packages],[start[0]])
      player.parkLoads()
      player.prepare({...frame,phase:'seated'})
      await tick()
      const seated=[manifest.streams.enter.frames.at(-1),manifest.streams.exit.frames[0]].filter(Boolean)
      assert.deepEqual(packages,new Set([start[0],...seated.map(t=>t[0])]))
    }finally{player.dispose()}
  }
})
