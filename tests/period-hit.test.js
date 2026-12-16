const test=require('node:test')
const assert=require('node:assert/strict')
const {framing,onPortrait}=require('../miniprogram/scene/period-hit')
const {names}=require('../miniprogram/scene/period-themes')

// Check independent, recognisable points on each original illustration.
// Each row contains an eye, a paw/ear/wing, the print and a piece of scenery
// immediately outside the character. Coordinates are in 887 x 1774 units.
const landmarks={
  '07':[[333,725],[180,645],[447,1127],[110,852]],
  '08':[[487,589],[682,824],[440,1086],[100,1100]],
  '09':[[347,611],[776,1012],[442,1062],[75,767]],
  '10':[[573,634],[761,675],[446,1065],[763,531]],
  '11':[[344,737],[151,1067],[455,1091],[764,750]],
  '12':[[300,735],[172,1094],[456,1096],[171,492]],
  '13':[[211,762],[759,509],[423,1035],[541,615]],
  '14':[[341,715],[170,993],[446,1024],[162,724]],
  '15':[[409,790],[222,613],[445,1096],[142,1254]],
  '16':[[558,675],[248,526],[444,1161],[746,631]]
}
const phones=[[320,568],[375,667],[390,844],[360,800],[440,956]]

test('cover framing uses the same crop for portrait drawing and touch conversion',()=>{
  const crops=[.90,.5,.35,.71,.5,.72,.5,.5,.91,.91]
  for(const index of names.keys()){
    assert.deepEqual(framing(index,887,1774),{left:0,top:0,scale:1})
    for(const [width,height] of phones){
      const scale=Math.max(width/887,height/1774)
      assert.deepEqual(framing(index,width,height),{
        left:(width-887*scale)/2,top:(height-1774*scale)*crops[index],scale
      })
    }
  }
})

test('faces, limbs and all three drops are inside the recording surface on every phone',()=>{
  for(const [index,id] of names.entries()){
    const [eye,limb,[x,y],scenery]=landmarks[id]
    for(const [width,height] of phones){
      const {left,top,scale}=framing(index,width,height)
      const hit=([u,v])=>onPortrait(index,left+u*scale,top+v*scale,width,height)
      for(const point of [eye,limb,[x,y],[x-128,y],[x+128,y],[x,y-78],[x,y+78]]){
        assert.ok(hit(point),id+' '+point+' at '+width)
      }
      assert.ok(!hit(scenery),id+' scenery at '+width)
      assert.ok(onPortrait(index,.5*width,.45*height,width,height))
    }
  }
})

test('a swipe can start on background above, beside or below the animal',()=>{
  for(const [width,height] of phones){
    for(const index of names.keys()){
      assert.ok(!onPortrait(index,.04*width,.28*height,width,height))
      assert.ok(!onPortrait(index,.5*width,.8*height,width,height))
      assert.ok(!onPortrait(index,-1,.5*height,width,height))
    }
    // The kitten's blanket is scenery. The squirrel's tail and paw are not.
    assert.equal(onPortrait(1,width*.11,height*.61,width,height),false)
    assert.equal(onPortrait(4,width*.11,height*.61,width,height),true)
  }
  assert.equal(onPortrait(100,195,400,390,844),false)
})
