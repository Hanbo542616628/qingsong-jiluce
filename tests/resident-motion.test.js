const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const {makeResidentMotion,unpackPose,preloadEntry}=require('../miniprogram/scene/resident-motion')
const {makeWipeCloseup}=require('../miniprogram/scene/wipe-closeup')
const {beats,EXIT_MS}=require('../miniprogram/exit-beats')
const data=require('../miniprogram/scene/resident-motion-data')
const root=path.join(__dirname,'../miniprogram')
const buffers=data.packs.map(p=>zlib.brotliDecompressSync(fs.readFileSync(path.join(root,p.file))))

test('integer-millisecond callbacks keep adjacent samples through turns, including a reverse pass',()=>{
  const {makeFrameSampler,indexAt}=require('../miniprogram/scene/motion-player')
  const step=1000/data.fps
  for(const [name,reverse] of [['enter',false],['enter',true],['rewind',false],['exit',false]]){
    const stream=data.streams[name],direction=reverse ? -1 : 1
    const first=name==='exit' ? 164 : reverse ? 145 : name==='enter' ? 32 : 1
    // Sweep callback alignments, including exact half-frame boundaries.
    for(let offset=0;offset<step;offset+=.25){
      const sample=makeFrameSampler(data.fps)
      let prev
      for(let i=0;i<42;i++){
        const ms=Math.floor(stream.start+step*(first+i*direction)+offset)
        const index=sample(stream,ms,reverse)
        assert.equal(sample(stream,ms,reverse),index,'warm and paint must select the same frame')
        if(i)assert.equal(index-prev,direction,name+' at '+ms)
        assert.ok(Math.abs(stream.start+index*step-ms)<=step*.64)
        prev=index
      }
      const jump=stream.start+step*(first+direction*46)
      assert.equal(sample(stream,jump,reverse),indexAt(stream,jump,data.fps))
      assert.equal(sample(stream,jump+direction*8,reverse),indexAt(stream,jump+direction*8,data.fps))
      assert.equal(sample(stream,stream.end,false),stream.frames.length-1)
    }
  }
})

test('the seated hands match the thigh and its inside shadow stays continuous through the bent knee',()=>{
  const row=data.streams.enter.frames.at(-1)
  const pixels=new Uint32Array(row[4]*row[5])
  assert.ok(unpackPose(buffers[row[0]],row,pixels,row[4],new Uint32Array(256)))
  const rgba=new Uint8Array(pixels.buffer)
  // Reference coordinates are on the 390×844 seated camera. Its knees
  // remain anchored to the width-fitted camera at height * .325.
  function sample(x,y){
    const scale=row[8] || data.scale,zoom=data.width/390
    const col=Math.round(x*zoom*scale)-row[2]
    const line=Math.round((data.height*.325+(y-844*.325)*zoom)*scale)-row[3]
    const at=(line*row[4]+col)*4
    return rgba.subarray(at,at+4)
  }
  const base=sample(54,415)
  for(const hand of [sample(61,600),sample(344,610)]){
    assert.equal(hand[3],255)
    for(let channel=0;channel<3;channel++)assert.ok(Math.abs(hand[channel]-base[channel])<8)
  }
  // The shin used to punch a light notch into the shaded thigh. On each
  // row across this joint the side shadow should turn into light only once.
  for(let y=382;y<=402;y++){
    let lit=false
    for(let x=278;x<=310;x++){
      const color=sample(x,y)
      assert.equal(color[3],255)
      if(color[0]<220)continue // outer ink ends beside the jeans
      if(color[1]>=base[1]-7)lit=true
      else assert.ok(!lit,'shadow reappeared inside the lit knee at '+[x,y])
    }
    assert.ok(lit)
  }
})

test('canvas setup shares the first page download and a failed startup request can be retried',async()=>{
  const calls=[]
  const preloaded=preloadEntry({...data,loadPack(id){
    calls.push(id)
    return calls.length===1 ? Promise.reject(Error('temporarily offline')) : Promise.resolve(id)
  }})
  await Promise.resolve()
  assert.deepEqual(calls,[0])
  await assert.rejects(preloaded.loadPack(0),/temporarily offline/)
  assert.equal(await preloaded.loadPack(0),0)
  assert.equal(await preloaded.loadPack(1),1)
  assert.deepEqual(calls,[0,0,1])
})

test('all resident poses unpack using their original time and transparent pixels',()=>{
  const source=require('../miniprogram/scene/clear-motion-data')
  const palette=new Uint32Array(256)
  const ratio=data.scale/source.scale
  assert.ok(data.scale>=1.1)
  for(const [name,s] of Object.entries(data.streams)){
    assert.equal(s.frames.length,source.streams[name].frames.length)
    for(const [i,row] of s.frames.entries()){
      if(!row){assert.equal(source.streams[name].frames[i],null);continue}
      const [, , x,y,srcW,srcH,progress]=source.streams[name].frames[i]
      const left=Math.round(x*ratio) || 0,top=Math.round(y*ratio) || 0
      assert.deepEqual(row.slice(2,7),[left,top,Math.max(1,Math.round((x+srcW)*ratio)-left),
        Math.max(1,Math.round((y+srcH)*ratio)-top),progress])
      const w=row[4],h=row[5],stride=w+3,pixels=new Uint32Array(h*stride)
      pixels.fill(0xfedcba98)
      assert.equal(unpackPose(buffers[row[0]],row,pixels,stride,palette),true)
      for(let y=0;y<h;y++)assert.equal(pixels[y*stride+w],0xfedcba98)
      // The first offscreen shoulder sliver has less than one texel of
      // coverage. Every pose inside the reference phone must have real ink.
      if(x<=source.width*source.scale)assert.ok(pixels.some(value=>value!==0xfedcba98 && value>>>24))
    }
  }
})

test('after warmup both directions draw immediately on a shared surface without reading another file',async()=>{
  let surfaces=0,reads=0,uploads=0
  const native={getFileSystemManager:()=>({readCompressedFile({filePath,success}){
    const id=data.packs.findIndex(p=>p.file==='/'+filePath)
    reads++
    success({data:Uint8Array.from(buffers[id]).buffer})
  }}),createOffscreenCanvas:({width,height})=>{
    surfaces++
    return {width,height,getContext:()=>({
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:()=>{uploads++}
    })}
  }}
  const p=makeResidentMotion(native,{...data,loadPack:async()=>true})
  p.warm()
  await new Promise(done=>setImmediate(done))
  const count=reads
  assert.equal(count,data.packs.length)
  for(const name of ['rewind','exit']){
    const stream=data.streams[name],i=stream.frames.findIndex(Boolean),row=stream.frames[i]
    const f={phase:name,progress:row[6],phaseTime:(stream.start+i*1000/data.fps)/1000,
      width:440,height:956,plateApproach:true,timingVersion:data.version}
    // An exact endpoint can round a fraction outside the interval in seconds.
    f.phaseTime+=1e-8
    const take=p.prepare(f);assert.ok(take && take.residentPose)
    assert.equal(take.progress,row[6])
    let paints=0
    const target={drawImage(...args){assert.equal(args.length,9);paints++}}
    assert.ok(take.paintPlate(target));assert.ok(take.paintPlate(target));assert.equal(paints,2)
  }
  assert.equal(reads,count);assert.equal(surfaces,1);assert.equal(uploads,2)
  p.dispose()
})

test('low-memory playback keeps only two inflated packs and follows the new swipe direction',async()=>{
  const reads=[]
  const native={getFileSystemManager:()=>({readCompressedFile({filePath,success}){
    const id=data.packs.findIndex(p=>p.file==='/'+filePath)
    reads.push(id)
    success({data:buffers[id]})
  }}),createOffscreenCanvas(){}}
  const player=makeResidentMotion(native,{...data,loadPack:async()=>true})
  const reduced=player.budget({tier:'low',cacheBytes:20*1024*1024})
  assert.ok(reduced.cacheBytes>8*1024*1024)
  const step=()=>new Promise(resolve=>setImmediate(resolve))
  const frame=(phase,stream)=>{
    const index=stream.frames.findIndex(row=>row && row[4]>10),ms=stream.start+index*1000/data.fps
    return {phase,phaseTime:ms/1000,progress:stream.frames[index][6],width:440,height:956,timingVersion:12}
  }
  const enter=frame('enter',data.streams.enter),exit=frame('exit',data.streams.exit)
  try {
    player.warm({phase:'idle'});await step()
    assert.equal(reads.length,2)
    assert.ok(player.lookup(enter))
    assert.equal(player.lookup(exit),null)
    player.warm({phase:'seated',hasPressed:true});await step()
    assert.equal(reads.length,4)
    assert.ok(player.lookup(exit))
    assert.equal(player.lookup(enter),null)
  } finally {player.dispose()}
})

const tick=()=>new Promise(resolve=>setImmediate(resolve))
function device(reads,onUpload=()=>{},read=(id,done)=>done({data:buffers[id]})){
  return {getFileSystemManager:()=>({readCompressedFile({filePath,success}){
    const id=data.packs.findIndex(pack=>pack.file==='/'+filePath)
    reads.push(id);read(id,success)
  }}),createOffscreenCanvas:()=>({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:onUpload
  })})}
}
function poseIn(name,pack){
  const s=data.streams[name],i=s.frames.findIndex(row=>row && row[0]===pack)
  assert.ok(i>=0)
  return {phase:name,phaseTime:(s.start+i*1000/data.fps)/1000,progress:s.frames[i][6],
    timingVersion:12,width:440,height:956,plateApproach:true}
}

for(const tier of ['low','balanced','high']){
  test(tier+' pivot pins the two rise packs and submits smaller exact-pixel buffers',async()=>{
    const reads=[],uploads=[]
    const native=device(reads,tile=>uploads.push(tile))
    const player=makeResidentMotion(native,{...data,loadPack:async()=>true})
    const base={width:440,height:956,timingVersion:12,plateApproach:true,hasPressed:true}
    const seated={...base,phase:'seated'}
    const {frames}=data.streams.exit
    const turn=frames.filter(row=>row && row[6]>=.5)
    const maxWidth=Math.max(...frames.filter(Boolean).map(row=>row[4]))
    const pivotHeight=Math.max(...turn.map(row=>row[5]))
    try{
      player.budget({tier,cacheBytes:({low:20,balanced:36,high:56})[tier]*1024**2})
      for(let i=0;i<6;i++){player.warm(seated);await tick()}
      player.warm({...base,phase:'exit',phaseTime:1.32,progress:.2},true)
      await tick()
      const count=reads.length,colors=new Uint32Array(256)
      uploads.length=0
      for(let i=0;i<frames.length;i++){
        const row=frames[i],ms=Math.min(i*1000/data.fps,data.streams.exit.end)
        if(ms<=beats.swingEnd*EXIT_MS)continue
        const f={...base,phase:'exit',phaseTime:ms/1000,progress:row ? row[6] : ms/EXIT_MS}
        player.warm(f);await tick()
        if(!row || row[6]<.5)continue
        const plate=player.prepare(f)
        assert.equal(plate.progress,row[6])
        assert.ok(plate.paintPlate({drawImage(){}}))
        const buffer=uploads.at(-1).data
        assert.equal(buffer.byteLength,maxWidth*pivotHeight*4)
        const reference=new Uint32Array(maxWidth*row[5])
        assert.ok(unpackPose(buffers[row[0]],row,reference,maxWidth,colors))
        for(let y=0;y<row[5];y++){
          const from=y*maxWidth*4,bytes=row[4]*4
          assert.ok(Buffer.from(reference.buffer,from,bytes).equals(Buffer.from(buffer.buffer,from,bytes)))
        }
      }
      assert.equal(reads.length,count,'the next walk-in must wait until the pan ends')
      assert.equal(uploads.length,turn.length)
      assert.equal(new Set(uploads).size,1,'reuse the same compact buffer')
      assert.ok(pivotHeight<Math.max(...frames.filter(Boolean).map(row=>row[5]))/3)
    }finally{player.dispose()}
  })
}

test('a blocked cold download does not block an available pose on a new route',async()=>{
  const reads=[],first=data.streams.enter.frames.find(Boolean)[0],start=data.streams.exit.frames.find(Boolean)[0]
  let finish
  const slow=new Promise(resolve=>{finish=resolve})
  const player=makeResidentMotion(device(reads),{...data,loadPack:id=>id===first ? slow : Promise.resolve()})
  try{
    player.budget({tier:'low',cacheBytes:20*1024*1024})
    player.warm({phase:'idle'});await tick()
    assert.ok(!reads.includes(first))
    player.warm({phase:'seated',hasPressed:true});await tick()
    assert.ok(player.prepare(poseIn('exit',start)).paintPlate({drawImage(){}}))
    finish();await tick()
    assert.ok(!reads.includes(first),'the obsolete download must not inflate after the route changed')
  }finally{finish();player.dispose()}
})

test('last sitting pose retains the actual return route in a two-pack window',async()=>{
  const reads=[],player=makeResidentMotion(device(reads),{...data,loadPack:async()=>{}})
  const entered=data.streams.enter.frames,tail=entered.at(-1),last=tail[0],previous=last-1
  const {returnTurnPose}=require('../miniprogram/entry-timing')
  const join=entered.find(row=>row && row[6]>=returnTurnPose),outward=data.streams.rewind.frames.find(Boolean)[0]
  try{
    player.budget({tier:'low',cacheBytes:20*1024*1024})
    player.warm(poseIn('enter',last));await tick()
    assert.deepEqual(reads,[last,previous])
    player.warm({phase:'seated',hasPressed:false});await tick()
    assert.deepEqual(reads,[last,previous],'no reload on seat contact')
    player.warm({...poseIn('enter',join[0]),phase:'rewind',progress:1-join[6]});await tick()
    assert.deepEqual(reads.slice(-2),[join[0],outward])
  }finally{player.dispose()}
})

test('idle primes the first exact pose; a reclaimed surface temporarily falls back and recovers',async t=>{
  let clock=10000,uploads=0
  t.mock.method(Date,'now',()=>clock)
  const player=makeResidentMotion(device([],()=>{uploads++}),{...data,loadPack:async()=>{}})
  const home={phase:'idle'},f=poseIn('enter',data.streams.enter.frames.find(Boolean)[0])
  try{
    player.warm(home);await tick();player.warm(home)
    assert.equal(uploads,1)
    assert.ok(player.prepare(f).paintPlate({drawImage(){}}))
    assert.equal(uploads,1,'the first moving draw only submits the primed surface')
    assert.equal(player.prepare(f).paintPlate({drawImage(){throw Error('context lost')}}),false)
    assert.equal(player.prepare(f),null)
    clock+=3001
    player.warm(home)
    assert.ok(player.prepare(f).paintPlate({drawImage(){}}));assert.equal(uploads,2)
  }finally{player.dispose()}
})

test('a truncated file falls back and retries even when the user stays on the same route',async t=>{
  let clock=10000,attempts=0
  t.mock.method(Date,'now',()=>clock)
  const first=data.streams.enter.frames.find(Boolean)[0],reads=[]
  const platform=device(reads,()=>{},(id,done)=>done({data:id===first && ++attempts===1 ? new ArrayBuffer(1) : buffers[id]}))
  const player=makeResidentMotion(platform,{...data,loadPack:async()=>{}})
  const home={phase:'idle'},f=poseIn('enter',first)
  try{
    player.warm(home);await tick();assert.equal(player.prepare(f),null)
    player.warm(home);await tick();assert.equal(attempts,1)
    clock+=3001;player.warm(home);await tick()
    assert.ok(player.prepare(f).paintPlate({drawImage(){}}));assert.equal(attempts,2)
  }finally{player.dispose()}
})

for(const [tier,width,height] of [['low',360,800],['high',440,956]]){
  test(tier+' preview submits all 48 bend poses without starting another read or allocating a full-frame buffer',async()=>{
    const reads=[],uploads=[],draws=[]
    const mounted=[]
    const player=makeResidentMotion(device(reads,img=>uploads.push(img)),{...data,loadPack:async id=>{mounted.push(id)}})
    const canvas={createImage:()=>({set src(value){queueMicrotask(()=>this.onload())}})}
    const closeup=makeWipeCloseup(canvas,async()=>{})
    const profile={tier,cacheBytes:(tier==='low' ? 20 : 56)*1024**2}
    const seat={phase:'seated',width,height,timingVersion:12,hasPressed:true,release:.5}
    const frames=data.streams.exit.frames
    const lean=frames.filter(row=>row && row[6]<beats.leanEnd)
    const stride=lean[0][4]+1,firstHeight=lean[0][5]
    const reference=new Uint32Array(stride*firstHeight),colors=new Uint32Array(256)
    const target={drawImage(...args){draws.push(args)}}
    try{
      player.budget(closeup.budget(profile))
      player.warm(seat);closeup.prepare(seat);await tick()
      const firstRise=frames.findIndex(row=>row && row[6]>beats.swingEnd)
      const risePack=frames[firstRise][0]
      assert.ok(mounted.includes(risePack),'mount rise assets before the swipe')
      if(tier==='low')assert.ok(!reads.includes(risePack),'wait for the swing before inflating')
      // A swipe made during release still shows the last fist settling.
      // The first leaning pose must be ready before the moving camera starts.
      player.warm({...seat,departure:{duration:120}})
      assert.equal(uploads.length,1)
      const readsAtStart=reads.length
      assert.equal(lean.length,48)
      for(const [i,row] of lean.entries()){
        const f={...seat,phase:'exit',phaseTime:i/data.fps,progress:row[6],handMotion:{}}
        assert.equal(closeup.prepare(f),null)
        player.warm(f,false)
        const plate=player.prepare(f)
        assert.ok(plate && plate.residentPose)
        assert.equal(plate.progress,row[6])
        assert.equal(plate.paintPlate(target),true)
        assert.equal(draws.length,i+1)
        assert.equal(uploads.length,i+1)
        assert.equal(uploads[i],uploads[0])
        assert.equal(uploads[i].data.byteLength,row[4]*firstHeight*4)
        // Compare the fast path to the original padded-row decoder. This
        // includes the alpha and every pixel outside the phone's crop.
        assert.ok(unpackPose(buffers[row[0]],row,reference,stride,colors))
        for(let y=1;y<row[5];y++)reference.copyWithin(y*row[4],y*stride,y*stride+row[4])
        const size=row[4]*row[5]*4
        assert.ok(Buffer.from(reference.buffer,0,size).equals(Buffer.from(uploads[i].data.buffer,0,size)))
        await tick()
      }
      assert.equal(reads.length,readsAtStart)
      const view=ms=>({...seat,phase:'exit',phaseTime:ms/1000,progress:ms/EXIT_MS,handMotion:{}})
      const firstSwing=view(beats.leanEnd*EXIT_MS)
      assert.ok(closeup.prepare(firstSwing))
      player.warm(firstSwing,true);await tick()
      const rise=view(firstRise*1000/data.fps)
      assert.equal(closeup.prepare(rise),null)
      assert.ok(player.prepare(rise).paintPlate(target))
      if(tier==='low')assert.equal(reads[readsAtStart],frames[firstRise][0])
    }finally{player.dispose();closeup.dispose()}
  })
}
