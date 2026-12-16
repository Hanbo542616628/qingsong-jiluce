const test=require('node:test')
const assert=require('node:assert/strict')
const {hopPose,airborneCamera}=require('../miniprogram/scene/fixture-hop')
const {roomViews,shot,projection}=require('../miniprogram/scene')
const {wrap,names}=require('../miniprogram/scene/rooms')

test('home changes the backdrop only while both toilets are completely offscreen',()=>{
  for(const direction of [-1,1]){
    for(let id=0;id<names.length;id++){
      const frame={phase:'idle',width:390,height:844,roomId:id,orbitTime:19}
      for(let n=0;n<=100;n++){
        const travel=direction*n/100
        const {state,pages,hop}=roomViews({...frame,fixtureHop:travel})
        assert.deepEqual(state.cam,shot(frame).cam)
        if(!hop.hidden)assert.equal(Math.abs(hop.backdrop),hop.incoming?1:0)
        if(Math.abs(hop.backdrop)>0 && Math.abs(hop.backdrop)<1)assert.equal(hop.hidden,true)
        if(n===50){
          assert.deepEqual(pages.map(p=>p.id),[id,wrap(id+direction)])
          assert.ok(Math.abs(pages[0].offset+direction*195)<1e-9)
          assert.ok(Math.abs(pages[1].offset-direction*195)<1e-9)
        }
      }
      assert.equal(roomViews({...frame,phase:'seated',fixtureHop:.5,roomDrag:.25}).hop,null)
    }
  }
  assert.ok(hopPose(.14).stretch<1)
  assert.ok(hopPose(.95).stretch<1)
  assert.equal(hopPose(1).stretch,1)
})

test('every orbit clears the top of the viewport and lands at the original angle and floor level',()=>{
  for(const [w,h] of [[320,568],[390,844],[440,956],[844,390]]){
    for(let time=0;time<=52;time+=2){
      const cam=shot({width:w,height:h,phase:'idle',orbitTime:time}).cam
      for(const direction of [-1,1]){
        for(const travel of [.319999,.680001]){
          const air=airborneCamera(cam,w,h,hopPose(direction*travel))
          for(const x of [-70,70])for(const z of [-141,91])
            assert.ok(air.p(x,0,z)[1]<0,`toilet still visible at ${w}×${h}, ${time}, ${travel}`)
        }
        for(const end of [0,1]){
          const air=airborneCamera(cam,w,h,hopPose(direction*end))
          for(const p of [[0,0,12],[33,16,28],[-48,139,-100]])
            assert.deepEqual(air.p(...p),projection(cam,w,h).p(...p))
        }
      }
    }
  }
})
