const test=require('node:test')
const assert=require('node:assert/strict')
const {shot,projection}=require('../miniprogram/scene/camera')
const {tank,toilet}=require('../miniprogram/scene/fixtures')
const {styles}=require('../miniprogram/scene/toilet-styles')
const {airborneCamera,hopPose}=require('../miniprogram/scene/fixture-hop')

// Record the actual model vertices in painter order, before screen projection.
function vertices(draw) {
  const ctx=new Proxy({globalAlpha:1},{get:(obj,key)=>obj[key] || (()=>{})})
  const cam=projection(shot({width:390,height:844,phase:'idle'}).cam,390,844)
  const points=[],project=cam.projectInto
  cam.projectInto=(out,x,y,z)=>{
    points.push([x,y,z])
    return project(out,x,y,z)
  }
  draw(ctx,cam)
  return points
}

test('the deck is drawn beneath the reservoir and supports its full footprint',()=>{
  for(const [id,style] of styles.entries()){
    const cistern=vertices((ctx,cam)=>tank(ctx,cam,id))
    const bottom=cistern.filter(p=>p[1]===cistern[0][1])
    const joints=vertices((ctx,cam)=>toilet(ctx,cam,0,id)).filter(p=>p[1]===bottom[0][1])
    const carrier=joints.slice(0,bottom.length)
    assert.deepEqual(joints.slice(bottom.length,2*bottom.length),bottom,style.shape)
    for(const [x,,z] of bottom)for(let i=0;i<carrier.length;i++){
      const [a,,b]=carrier[i],[c,,d]=carrier[(i+1)%carrier.length]
      assert.ok((c-a)*(z-b)-(d-b)*(x-a)>0,style.shape+' unsupported tank corner '+[x,z,a,b,c,d])
    }
  }
})

test('the tank stays inside both lateral edges on orbit, takeoff and touchdown',()=>{
  const shapes=styles.map((_,id)=>vertices((ctx,cam)=>tank(ctx,cam,id)))
  for(const [width,height] of [[320,568],[440,956],[844,390]]) {
    for(let degrees=-48;degrees<=48;degrees+=4) {
      const orbitTime=(Math.asin(degrees/48)-.46)*52/(2*Math.PI)
      const state=shot({width,height,phase:'idle',orbitTime}).cam
      for(const travel of [0,.14,.16,.18,.87,.95,-.14,-.16,-.18,-.87,-.95]){
        const cam=airborneCamera(state,width,height,hopPose(travel))
        const out=[]
        for(const points of shapes)for(const [x,y,z] of points){
          cam.projectInto(out,x,y,z)
          if(out[1]<-4)continue
          const margin=1.5*cam.k+.5
          if(out[0]<margin || out[0]>width-margin)assert.fail([degrees,travel,width,x,y,z,out[0],margin].join(' '))
        }
      }
    }
  }
})

