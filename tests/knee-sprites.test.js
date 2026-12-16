const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const {makeKneeSprites}=require('../miniprogram/scene/knee-sprites')
const art=require('../miniprogram/scene/knee-art-data')

const tick=()=>new Promise(resolve=>setImmediate(resolve))
const camera={w:440,h:956,k:440/137}
const packages=new Map(Object.values(art).map(a=>[a.file.slice(1),
  zlib.brotliDecompressSync(fs.readFileSync(path.join(__dirname,'../miniprogram',a.file)))]))

test('five-minute knees use one delayed native texture at the active density and keep each leg independent',async()=>{
  const requests=[],textures=[],draws=[]
  let put=0,lastPixels
  const make=(w,h)=>({width:w,height:h,getContext:()=>({
    createImageData:(width,height)=>({data:new Uint8ClampedArray(width*height*4)}),
    putImageData(image){put++;lastPixels=new Uint32Array(image.data.buffer).slice()}
  })})
  const platform={
    getFileSystemManager:()=>({readCompressedFile(options){requests.push(options)}}),
    createOffscreenCanvas({width,height}){textures.push(make(width,height));return textures.at(-1)}
  }
  const player=makeKneeSprites(platform,async()=>{},async()=>{})
  const paint=(l,r)=>player.draw({drawImage(image,...box){draws.push(box)}},camera,{tremorLeft:l,tremorRight:r})
  player.warm({phase:'seated',elapsed:10});await tick();assert.equal(requests.length,0)
  player.budget({tier:'low'});player.warm({phase:'seated',elapsed:280});await tick()
  assert.equal(requests[0].filePath,art.low.file.slice(1))
  const finish=request=>request.success({data:new Uint8Array(packages.get(request.filePath)).buffer})
  finish(requests[0]);await tick()
  assert.equal(textures.length,1)
  assert.ok(paint(0,0));const rest=lastPixels
  assert.ok(paint(1,0));const w=art.low.width
  let rightChanged=0
  for(let i=0;i<rest.length;i++){
    if(rest[i]===lastPixels[i])continue
    assert.ok(i%w>=w/2,'wearer right is on the right of the screen')
    rightChanged++
  }
  assert.ok(rightChanged>100)
  assert.ok(paint(1,0));assert.equal(put,2,'same knee pose should not upload again')
  player.warm({phase:'exit'});assert.equal(textures[0].width,1)
  assert.equal(paint(0,1),false)
  player.budget({tier:'high'});player.warm({phase:'seated',numb:true});await tick()
  assert.equal(requests[1].filePath,art.normal.file.slice(1))
  player.dispose();finish(requests[1]);await tick()
  assert.equal(textures.length,1,'late read must not resurrect a surface')
})
