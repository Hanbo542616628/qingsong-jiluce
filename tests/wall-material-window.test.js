const test=require('node:test')
const assert=require('node:assert/strict')
const {innerFace,shell,HEIGHT}=require('../miniprogram/scene/privacy-stall')
const {projection,shot}=require('../miniprogram/scene/camera')
const {wallFinish}=require('../miniprogram/scene/wall-materials')

test('the cropped wall material contains every in-frame sample as the eye moves through the stall',()=>{
  const noop=()=>{}
  const ctx=new Proxy({}, {get(){return noop}})
  let checked=0,narrow=0
  for(const phase of ['enter','rewind','exit'])for(let i=0;i<=100;i++){
    const view=shot({phase,progress:i/100,width:390,height:844,plateApproach:true,interactiveStool:true})
    const cam=projection(view.cam,390,844)
    for(const segment of shell){
      const {axis,length}=segment, origin=[segment.a[0],0,segment.a[1]]
      innerFace(ctx,cam,origin,axis,0,length,(_g,b)=>{
        if(!b)return
        if(b.bottom-b.top<HEIGHT*.6)narrow++
        for(let s=0;s<=length;s+=Math.max(1,length/10))for(let y=0;y<=HEIGHT;y+=8){
          const x=origin[0]+axis[0]*s,z=origin[2]+axis[2]*s
          if(cam.lens*cam.depth(x,y,z)>.84)continue
          const p=cam.p(x,y,z)
          if(p[0]<0 || p[0]>cam.w || p[1]<0 || p[1]>cam.h)continue
          assert.ok(b.left<=s && b.right>=s && b.top<=-y && b.bottom>=-y)
          checked++
        }
      },HEIGHT,null,true)
    }
  }
  assert.ok(checked>1000 && narrow>5)
})

test('close crops of stone and ceramic omit off-screen tile decoration',()=>{
  for(const id of [0,2,3,5,6]){
    let calls=0
    const noop=()=>{calls++}
    const ctx=new Proxy({}, {get(){return noop}})
    wallFinish(ctx,id,-137,137,248)
    const complete=calls
    calls=0
    wallFinish(ctx,id,-137,137,248,{left:-20,right:20,top:-38,bottom:0})
    assert.ok(calls<complete*.72,'room '+id+' drew '+calls+' of '+complete+' material commands')
  }
})
