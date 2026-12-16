const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const hd=require('../miniprogram/scene/motion-plates')
const lite=require('../miniprogram/scene/lite-motion-data')
const {makeLiteMotionPlayer,makeDeviceMotionAtlas}=require('../miniprogram/scene/lite-motion')
const clear=require('../miniprogram/scene/clear-motion-data')
const {createRenderBudget}=require('../miniprogram/services/render-budget')
const {entryPace}=require('../miniprogram/entry-timing')

function checkTransparentPNG(file,width,height){
  const png=fs.readFileSync(file)
  assert.deepEqual(png.subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]))
  assert.equal(png.toString('ascii',12,16),'IHDR')
  assert.equal(png.readUInt32BE(16),width)
  assert.equal(png.readUInt32BE(20),height)
  const colorType=png[25]
  if(colorType===6 || colorType===4)return // RGBA or greyscale with alpha
  assert.equal(colorType,3,file+' must carry alpha or a palette transparency table')
  for(let at=8;at+12<=png.length;){
    const size=png.readUInt32BE(at)
    assert.ok(at+12+size<=png.length)
    if(png.toString('ascii',at+4,at+8)==='tRNS'){
      const alpha=png.subarray(at+8,at+8+size)
      assert.ok(alpha.includes(0),file+' needs a transparent exterior')
      assert.ok(alpha.some(x=>x>0 && x<255),file+' needs antialiased edges')
      assert.ok(alpha.every(x=>x<240 || x===255),file+' must keep solid cloth swatches opaque')
      return
    }
    at+=12+size
  }
  assert.fail(file+' has no transparent palette entries')
}

test('a memory downshift keeps the high-density native sequence and limits its working window',async t=>{
  for(const source of [lite,clear])t.mock.method(source,'loadPack',async()=>true)
  const requests=[]
  const atlas=makeDeviceMotionAtlas({createImage:()=>({set src(value){
    requests.push(value)
    queueMicrotask(()=>this.onload())
  }})})
  const budget=createRenderBudget({platform:'ios'})
  const balanced=budget.profile
  const base={width:440,height:956,timingVersion:clear.version,plateApproach:true}
  const step=()=>new Promise(done=>setImmediate(done))
  atlas.setBudget(balanced)
  atlas.prepare({...base,phase:'idle'})
  await step()
  assert.ok(requests.length && requests.every(p=>p.startsWith('/clearMotion/')))
  const stream=clear.streams.enter,i=stream.frames.findIndex(Boolean),ms=stream.start+1000*i/clear.fps
  const moving={...base,phase:'enter',phaseTime:ms/1000,progress:entryPace(clear.version).poseAtTime(ms)}
  atlas.setBudget(budget.memoryWarning())
  assert.ok(atlas.prepare(moving,false,true)?.paintPlate)
  await step()
  assert.ok(requests.every(p=>p.startsWith('/clearMotion/')))
  requests.length=0
  atlas.prepare({...base,phase:'idle'})
  await step()
  assert.ok(requests.every(p=>p.startsWith('/clearMotion/')))
  requests.length=0
  atlas.setBudget(balanced)
  atlas.prepare({...base,phase:'idle'})
  await step()
  assert.ok(requests.every(p=>p.startsWith('/clearMotion/')))
  atlas.dispose()
})

test('compact motion samples the same camera and pose and every atlas crop fits',()=>{
  const root=path.join(__dirname,'../miniprogram')
  const pages=new Map()
  assert.equal(lite.nativePNG,true)
  assert.equal(lite.width,hd.width)
  assert.equal(lite.height,hd.height)
  assert.equal(lite.fps,hd.fps)
  for(const [name,stream] of Object.entries(lite.streams)){
    const source=hd.streams[name]
    assert.equal(stream.start,source.start)
    assert.equal(stream.end,source.end)
    assert.equal(stream.frames.length,Math.ceil((stream.end-stream.start)*lite.fps/1000)+1)
    for(const [index,f] of stream.frames.entries()){
      const s=source.frames[Math.min(index*hd.fps/lite.fps,source.frames.length-1)]
      if(!f){assert.equal(s,null);continue}
      assert.equal(f[6],s[6])
      assert.equal(f[2],Math.round(s[2]*lite.scale/hd.scale))
      assert.equal(f[3],Math.round(s[3]*lite.scale/hd.scale))
      const [width,height]=lite.sizes[f[1]]
      assert.ok(width<=1024 && height<=1024)
      assert.ok(f[7]>=0 && f[8]>=0 && f[7]+f[4]<=width && f[8]+f[5]<=height)
      const last=pages.get(f[1]) || []
      for(const other of last)assert.ok(f[7]>=other[7]+other[4] || f[8]>=other[8]+other[5] ||
        f[7]+f[4]<=other[7] || f[8]+f[5]<=other[8])
      if(!last.length){
        const dir=path.join(root,lite.assetRoot,'pack'+String(f[0]).padStart(2,'0'))
        assert.match(f[1],/\.png$/)
        checkTransparentPNG(path.join(dir,f[1]),width,height)
      }
      last.push(f);pages.set(f[1],last)
    }
  }
  assert.equal(pages.size,Object.keys(lite.sizes).length)
})

test('adjacent poses draw separate crops of one directly loaded PNG without an offscreen mask',async t=>{
  t.mock.method(clear,'loadPack',async()=>true)
  const urls=[]
  let allocations=0
  const canvas={createImage(){return {set src(file){this.file=file;urls.push(file);queueMicrotask(()=>this.onload())}}}}
  const platform={createOffscreenCanvas(){allocations++;throw Error('No intermediate surface')}}
  const player=makeLiteMotionPlayer(canvas,platform)
  const frame={width:390,height:844,timingVersion:clear.version,plateApproach:true}
  const stream=clear.streams.enter,i=stream.frames.findIndex(Boolean),first=stream.frames[i]
  const pace=entryPace(clear.version)
  player.prepare({...frame,phase:'idle'})
  await new Promise(resolve=>setImmediate(resolve))
  const seen=[]
  for(const index of [i,i+1]){
    const t=stream.start+index*1000/clear.fps
    const result=player.prepare({...frame,phase:'enter',phaseTime:t/1000,progress:pace.poseAtTime(t)})
    assert.equal(result.paintPlate({drawImage(...args){seen.push(args)}}),true)
  }
  assert.equal(seen[0].length,9)
  assert.equal(seen[0][0],seen[1][0])
  assert.notDeepEqual(seen[0].slice(1,3),seen[1].slice(1,3))
  assert.ok(seen[0][0].file.endsWith('/'+first[1]))
  assert.equal(urls.filter(url=>url.endsWith('/'+first[1])).length,1)
  assert.ok(urls.every(url=>url.startsWith('/clearMotion/') && Object.hasOwn(clear.sizes,path.basename(url))))
  assert.equal(new Set(urls).size,urls.length)
  player.dispose()
  assert.equal(allocations,0)
})
