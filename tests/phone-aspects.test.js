const test=require('node:test')
const assert=require('node:assert/strict')
const hd=require('../miniprogram/scene/motion-plates')
const lite=require('../miniprogram/scene/lite-motion-data')
const {makeMotionPlayer}=require('../miniprogram/scene/motion-player')
const {entryPace}=require('../miniprogram/entry-timing')

// A short, wide portrait window exposes more of the shoulder and trouser
// outline. Keep the real cropping guard active; supply immediately decodable
// image handles so a cache miss cannot mask a geometry regression.
for(const manifest of [hd,lite]){
  for(const [width,height] of [[320,568],[360,640],[360,780],[390,844],[440,956]]){
    test('every authored wearer crop covers '+width+'×'+height+' at '+manifest.scale+'x',async()=>{
      const player=makeMotionPlayer({createImage(){}},{...manifest,loadPack:async()=>true},async()=>({}))
      const pace=entryPace(manifest.version)
      let unique=0,reused=0
      try{
        for(const name of ['enter','return-seated','rewind','exit']){
          const reverse=name==='return-seated'
          const stream=manifest.streams[reverse?'enter':name]
          const indices=Array.from(stream.frames.keys())
          if(reverse)indices.reverse()
          for(const index of indices){
            const tuple=stream.frames[index]
            if(!tuple || (reverse && tuple[6]<.445))continue
            const progress=reverse?1-tuple[6]:tuple[6]
            // A tiny inward bias avoids crossing either inclusive endpoint
            // during the renderer's seconds-to-milliseconds conversion.
            const at=Math.max(stream.start+1e-6,
              Math.min(stream.end-1e-6,stream.start+index*1000/manifest.fps))
            const ms=reverse?pace.rewindMs*(1-pace.timeAtPose(tuple[6])/pace.enterMs):at
            const frame={width,height,phase:reverse?'rewind':name,progress,phaseTime:ms/1000,
              timingVersion:manifest.version,plateApproach:true,orbitTime:0}
            player.prepare(frame)
            await new Promise(resolve=>setImmediate(resolve))
            const result=player.prepare(frame)
            assert.ok(result && result.paintPlate({drawImage(){}}),name+' frame '+index)
            assert.ok(Math.abs(result.progress-progress)<1e-7,'Exact pose at '+name+' frame '+index)
            if(reverse)reused++
            else unique++
          }
        }
        assert.ok(unique>=400 && reused>90)
      }finally{player.dispose()}
    })
  }
}
