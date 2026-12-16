const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const {shot}=require('../miniprogram/scene/camera')
const {pose,sub}=require('../miniprogram/scene/anatomy')
const {unpackPose}=require('../miniprogram/scene/resident-motion')
const data=require('../miniprogram/scene/resident-motion-data')

test('during the post-wipe pivot the shoulders follow the gaze without dragging the feet',()=>{
  const distance=(a,b)=>Math.hypot(...sub(a,b))
  for(let i=477;i<=570;i++){
    const f={phase:'exit',progress:i/1000,width:440,height:956,timingVersion:12}
    const {actor,cam}=shot(f)
    const rig=pose(actor,f),untwisted=pose({...actor,torsoTwist:0},f)
    assert.deepEqual(rig.legs,untwisted.legs)
    for(const [j,arm] of rig.arms.entries()){
      const ref=untwisted.arms[j]
      for(const end of ['shoulder','wrist']){
        assert.ok(Math.abs(distance(arm.elbow,arm[end])-distance(ref.elbow,ref[end]))<1e-8)
      }
    }
    if(i>=507){
      const [dx,,dz]=sub(rig.shoulders[1],rig.shoulders[0])
      assert.ok(Math.abs(Math.atan2(-dz,dx)-(cam.a-Math.PI))<1e-8)
    }
  }
})

test('the resident turn has a visible knee and no sleeve sweeping across the right edge',()=>{
  const bytes=new Map(),palette=new Uint32Array(256)
  let sampled=0
  for(const row of data.streams.exit.frames){
    if(!row || row[6]<.514 || row[6]>.548)continue
    const [pack,,left,top,w,h,q]=row,scale=row[8]||data.scale
    if(!bytes.has(pack)){
      const file=path.join(__dirname,'../miniprogram',data.packs[pack].file)
      bytes.set(pack,zlib.brotliDecompressSync(fs.readFileSync(file)))
    }
    const pixels=new Uint32Array(w*h)
    assert.ok(unpackPose(bytes.get(pack),row,pixels,w,palette))
    let knee=0
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=(left+x)/(scale*data.width),v=(top+y)/(scale*data.height)
      if(u<0 || u>1 || v>1 || pixels[y*w+x]>>>24<128)continue
      // The leg leaves through the bottom of the portrait crop. A sleeve
      // crossing the eye used to fill the upper part of this margin.
      assert.ok(u<.94 || v>.86,'unexpected foreground over the floor at '+q)
      if(u>.42 && u<.87 && v>.82)knee++
    }
    assert.ok(knee>1000,'missing foreground knee at '+q)
    sampled++
  }
  assert.ok(sampled>=12)
})
