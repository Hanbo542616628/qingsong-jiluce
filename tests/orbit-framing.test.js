const test=require('node:test')
const assert=require('node:assert/strict')
const {projection,shot}=require('../miniprogram/scene/camera')
const {cubicPieces}=require('../miniprogram/scene/ink')

test('idle camera turns smoothly through centre without vertical bob from the side correction',()=>{
  for(const [width,height] of [[320,568],[390,844],[440,956],[844,390]]){
    const at=beat=>shot({width,height,phase:'idle',orbitTime:(beat-.46)*52/(2*Math.PI)}).cam
    const front=at(Math.PI)
    for(const sign of [-1,1]){
      const near=at(Math.PI+sign*.0001)
      assert.ok(Math.abs(near.k-front.k)<1e-7)
      for(let i=0;i<=48;i++){
        const state=at(Math.PI+sign*i*Math.PI/96)
        const cam=projection(state,width,height)
        const [x,y]=cam.p(0,60,-6)
        assert.ok(Math.abs(y-height*state.center)<1e-6)
        assert.ok(Math.abs(x-width/2)<width*.04)
        if(i===48)assert.ok((x-width/2)*sign>0)
      }
    }
  }
})

test('the subdivided crest and hillside outlines follow the same cubic throughout a swipe',()=>{
  const curve=[-69,62,-7,144,-1,8,60,60]
  const cubic=(p,t,k)=>p[k]*(1-t)**3+3*p[k+2]*t*(1-t)**2+3*p[k+4]*t*t*(1-t)+p[k+6]*t**3
  for(const n of [5,7,8]){
    const pieces=cubicPieces(n,...curve)
    let start=curve.slice(0,2)
    for(let i=0;i<n;i++){
      const part=start.concat(pieces.slice(i*7+1,i*7+7))
      for(const t of [0,.17,.5,.88,1])for(const k of [0,1])
        assert.ok(Math.abs(cubic(curve,(i+t)/n,k)-cubic(part,t,k))<1e-9)
      start=part.slice(-2)
    }
  }
})
