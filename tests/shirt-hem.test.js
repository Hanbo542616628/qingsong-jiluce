const test=require('node:test')
const assert=require('node:assert/strict')
const {shot,projection}=require('../miniprogram/scene/camera')
const {pose}=require('../miniprogram/scene/anatomy')
const {backHemDrop,drapedHem}=require('../miniprogram/scene/shirt-hem')

function frontEdge(rig) {
  let edge=[]
  drapedHem({
    group:(_,draw)=>draw(),atJoint:(_,draw)=>draw(),
    mark(points,fill){if(!fill)edge=points}
  },rig)
  return edge
}

test('the T-shirt rests over both upper thighs, with a loose span underneath the hands',()=>{
  const frame={phase:'seated',width:390,height:844,time:3}
  const scene=shot(frame),rig=pose(scene.actor,frame),cam=projection(scene.cam,frame.width,frame.height)
  const edge=frontEdge(rig)
  const centre=edge.reduce((a,b)=>Math.abs(a[0])<Math.abs(b[0])?a:b)
  for(const leg of rig.localLegs) {
    const crown=edge.filter(p=>leg.side*p[0]>0).reduce((a,b)=>a[1]>b[1]?a:b)
    assert.ok(crown[1]>centre[1]+5,'the fabric should dip between the thighs')
    const thighLength=leg.knee[2]-leg.hip[2],along=(crown[2]-leg.hip[2])/thighLength
    assert.ok(along>.32 && along<.62,'the first-person hem must cover the upper thigh and reveal the knee')
    const project=p=>cam.p(...rig.world(p))[1]
    assert.ok(project(crown)>project(leg.knee)+75 && project(crown)<frame.height-100)
  }
  assert.ok(Math.abs(centre[0])<1)
})

test('the side vent clears the grasped waistband while the back tail covers the jeans',()=>{
  assert.equal(backHemDrop(-31,0,1,0),0)
  assert.ok(backHemDrop(-31,-1,1,0)>6)
  assert.equal(backHemDrop(12,-1,1,0),0)
  assert.equal(backHemDrop(-31,-1,1,.4),0)
})
