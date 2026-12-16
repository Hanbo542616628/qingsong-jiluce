const test=require('node:test')
const assert=require('node:assert/strict')
const {shot,projection,waterY,waterZ}=require('../miniprogram/scene/camera')
const {lidContact}=require('../miniprogram/scene/fixtures')
const {styles}=require('../miniprogram/scene/toilet-styles')
const {fallStart,contact,press,duration,homeMs}=require('../miniprogram/summit-clock')

function eachOrbit(check) {
  for(const [width,height] of [[320,568],[390,844],[440,956],[360,914],[768,1024],[844,390]]) {
    for(const orbitTime of [0,5,9.2,20,26,35.2,42,49]) {
      const frame={width,height,orbitTime,timingVersion:12,interactiveStool:true,visibleClosure:true}
      function view(phase,progress) {
        const age=phase==='summary'?progress*homeMs/1000:0
        const state=shot({...frame,phase,progress,orbitTime:orbitTime+age})
        return {...state,view:projection(state.cam,width,height)}
      }
      check(view,width,height)
    }
  }
}

test('the rim, cistern and floor keep one uniform scale through impact and recovery',()=>{
  const marks=[[0,66,86],[0,66,-64],[0,43,17],[0,160,-125],[-58,80,-110],[58,80,-110],[0,0,120]]
  eachOrbit((at,w)=>{
    const end=at('confirm',1)
    assert.deepEqual(end.cam,at('summary',0).cam)
    assert.equal(end.cam.a,at('idle',0).cam.a)
    let previous
    for(let ms=contact-480;ms<=duration+homeMs;ms+=10) {
      const {view}=ms<duration ? at('confirm',ms/duration) : at('summary',(ms-duration)/homeMs)
      for(const point of marks)assert.equal(view.scaleAt(...point),view.k)
      const points=marks.map(p=>view.p(...p))
      if(previous && ms>contact)for(let i=0;i<points.length;i++) {
        const [x,y]=points[i],[u,v]=previous[i]
        if(ms<=duration)assert.ok(Math.hypot(x-u,y-v)<1e-7,'fixture drifted while the lid closed')
        else assert.ok(Math.hypot(x-u,y-v)<w*.008,'fixture jumped during the return')
      }
      previous=points
    }
  })
})

test('the falling shot lands without a rebound and leaves room for the hand on every lid',()=>{
  eachOrbit((at,w,h)=>{
    assert.deepEqual(at('confirm',fallStart/duration).cam,at('sculpt',0).cam)
    let previous=Infinity
    for(let ms=fallStart;ms<=contact;ms+=2){
      const {view}=at('confirm',ms/duration)
      const water=view.p(0,waterY,waterZ)[1]
      assert.ok(water<=previous+1e-7,'the water reversed direction')
      if(ms===contact)assert.ok(previous-water<.0002*h,'the view stopped abruptly')
      previous=water
    }
    for(let ms=press;ms<=duration;ms+=5){
      const {open,hand,view}=at('confirm',ms/duration)
      assert.equal(hand,1)
      for(let id=0;id<styles.length;id++) {
        const [x,y]=view.p(...lidContact(id,open))
        assert.ok(x>12 && x<w-12 && y>12 && y<h-12,'finger contact left the frame')
      }
    }
  })
})

test('the lowest visible edge descends continuously as the selection shrinks into the water',()=>{
  const {drawLanding}=require('../miniprogram/scene/reveal')
  const {stoolForm}=require('../miniprogram/scene/stool-form')
  let origin,unit
  const ignore=()=>{}
  const c=new Proxy({
    translate(x,y){origin=y},
    scale(x,y){assert.equal(x,y);unit=y}
  },{get:(target,key)=>key in target?target[key]:ignore})
  for(const [width,height] of [[320,568],[390,844],[440,956],[360,914],[844,390]]) {
    for(const size of [-1,0,1])for(const consistency of [-1,0,1]){
      const stool={height:size,consistency},foot=stoolForm(stool).base+.057
      for(const orbitTime of [0,8,22,41]){
        let prior=-Infinity,priorScale
        for(let i=0;i<=60;i++){
          const ms=fallStart+(contact-fallStart)*i/60
          const frame={width,height,stool,orbitTime,phase:'confirm',visibleClosure:true,timingVersion:12,
            progress:ms/duration,time:ms/1000,phaseTime:ms/1000}
          const cam=projection(shot(frame).cam,width,height)
          origin=unit=undefined
          drawLanding(c,cam,frame)
          const edge=origin+foot*unit
          assert.ok(edge>=prior-1e-6,'object lifted off its descent path')
          if(priorScale)assert.ok(unit/priorScale>.95 && unit<=priorScale+1e-8,'abrupt shrink before impact')
          if(i===60)assert.ok(Math.abs(edge-cam.p(0,waterY,waterZ)[1])<.001)
          prior=edge;priorScale=unit
        }
      }
    }
  }
})

