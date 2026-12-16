const test=require('node:test')
const assert=require('node:assert/strict')
const {names}=require('../miniprogram/scene/period-themes')
const {render}=require('../miniprogram/periodArt/marker')
const gradient={addColorStop(){}}

// Compare draw commands at the same instant, including any idle blink,
// without needing a browser, native graphics library or image fixtures.
function sample(id,pain,time=1,burst=0){
  const commands=[],stack=[]
  const c=new Proxy({
    globalAlpha:1,
    save(){stack.push(this.globalAlpha)},
    restore(){assert.ok(stack.length);this.globalAlpha=stack.pop()},
    createRadialGradient(){return gradient}
  },{
    get(target,key){
      if(key in target)return target[key]
      return (...args)=>{
        for(const arg of args)if(typeof arg==='number')assert.ok(Number.isFinite(arg))
        commands.push([key,...args])
      }
    },
    set(target,key,value){
      if(key==='globalAlpha')assert.ok(value>=0 && value<=1)
      commands.push([key,value])
      target[key]=value
      return true
    }
  })
  const patch=render(c,id,{time,pain,burst})
  assert.equal(stack.length,0)
  assert.equal(c.globalAlpha,1)
  return {commands,patch}
}

test('missing pain shares the relaxed level-one face even during a blink or a tap',()=>{
  for(const id of names.keys()){
    for(const [time,burst] of [[1,0],[3.1,0],[1,.7]]){
      assert.deepEqual(sample(id,0,time,burst),sample(id,1,time,burst),names[id])
    }
  }
})

test('each portrait has three distinct settled expressions and keeps the same print during transitions',()=>{
  for(const id of names.keys()){
    const poses=[1,2,3].map(pain=>sample(id,pain))
    const drawings=poses.map(pose=>JSON.stringify(pose.commands))
    assert.equal(new Set(drawings).size,3,names[id])
    assert.deepEqual(drawings.map(d=>/#b7e3e9|#75bdde/.test(d)),[false,false,true])
    for(const [a,b] of [[0,2],[1,2],[2,3],[3,1]]){
      for(let i=0;i<=15;i++){
        const frame=sample(id,a+(b-a)*i/15,1+i/60,Math.sin(i*Math.PI/15))
        assert.deepEqual(frame.patch,poses[0].patch,names[id])
      }
    }
  }
})
