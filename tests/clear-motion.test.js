const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const hd=require('../miniprogram/scene/motion-plates')
const clear=require('../miniprogram/scene/clear-motion-data')

test('clear native atlas keeps every 60 Hz camera pose, continuous alpha edges and its download budget',()=>{
  assert.equal(clear.nativePNG,true)
  assert.equal(clear.fps,60)
  assert.equal(clear.fps,hd.fps)
  assert.equal(clear.version,hd.version)
  assert.equal(clear.width,hd.width)
  assert.equal(clear.height,hd.height)
  assert.ok(clear.scale>=1.25,'retain close-up detail at 440 × 956 points')
  const pages=new Map(),packBytes=new Map()
  let total=0,poses=0
  const ratio=clear.scale/hd.scale
  for(const [name,stream] of Object.entries(hd.streams)){
    const actual=clear.streams[name]
    assert.equal(actual.start,stream.start)
    assert.equal(actual.end,stream.end)
    assert.equal(actual.frames.length,stream.frames.length)
    for(const [index,src] of stream.frames.entries()){
      const row=actual.frames[index]
      if(!src){assert.equal(row,null);continue}
      poses++
      const [pack,file,x,y,w,h,q,u,v]=row
      assert.equal(q,src[6])
      assert.equal(x,Math.round(src[2]*ratio))
      assert.equal(y,Math.round(src[3]*ratio))
      assert.equal(w,Math.max(1,Math.round((src[2]+src[4])*ratio)-x))
      assert.equal(h,Math.max(1,Math.round((src[3]+src[5])*ratio)-y))
      const [pageW,pageH]=clear.sizes[file]
      assert.ok(pageW<=1440 && pageH<=1440)
      assert.ok(u>=2 && v>=2 && u+w+2<=pageW && v+h+2<=pageH)
      const crops=pages.get(file) || []
      for(const [left,top,width,height] of crops)
        assert.ok(u>=left+width+4 || v>=top+height+4 || left>=u+w+4 || top>=v+h+4)
      if(!crops.length){
        const dir=path.join(__dirname,'../miniprogram',clear.assetRoot,'pack'+String(pack).padStart(2,'0'))
        const png=fs.readFileSync(path.join(dir,file))
        assert.deepEqual(png.subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]))
        assert.equal(png.readUInt32BE(16),pageW)
        assert.equal(png.readUInt32BE(20),pageH)
        assert.equal(png[25],3)
        let alphas=null
        for(let at=8;at+12<=png.length;){
          const size=png.readUInt32BE(at)
          assert.ok(at+12+size<=png.length)
          if(png.toString('ascii',at+4,at+8)==='tRNS'){alphas=png.subarray(at+8,at+8+size);break}
          at+=size+12
        }
        assert.ok(alphas && alphas.includes(0) && alphas.some(a=>a>0 && a<255))
        assert.ok(alphas.every(a=>a<240 || a===255),'solid cloth swatches must hide the floor')
        total+=png.length
        packBytes.set(pack,(packBytes.get(pack)||0)+png.length)
      }
      crops.push([u,v,w,h])
      pages.set(file,crops)
    }
  }
  // The longer rise keeps two more silhouettes in the bottom overscan
  // for taller devices. Preserve each stream's visible poses separately.
  assert.deepEqual(['enter','rewind','exit'].map(name=>clear.streams[name].frames.filter(Boolean).length),
    [145,44,232])
  assert.equal(poses,145+44+232)
  assert.equal(pages.size,Object.keys(clear.sizes).length)
  assert.equal(packBytes.size,clear.packCount)
  assert.ok([...packBytes.values()].every(n=>n<1.7*1024*1024))
  assert.ok(total<16.5*1024*1024)
})
