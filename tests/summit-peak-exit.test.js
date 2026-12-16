const test=require('node:test')
const assert=require('node:assert/strict')
const {summitShot}=require('../miniprogram/scene/summit')
const {summitBeats:b,forHeight,launchMs}=require('../miniprogram/summit-clock')

function eachView(check){
  for(const [width,height] of [[320,568],[390,844],[440,956],[360,914],[844,390]]){
    for(const size of [-1,0,1])for(const consistency of [-1,0,1])
      check({width,height,stoolSelection:{height:size,consistency}},forHeight(size))
  }
}
const tip=cam=>cam.project(cam.terrain.landing.x,cam.terrain.top)

test('all tiers, people and the soft crown share a rigid projection throughout both camera moves',()=>{
  eachView(f=>{
    for(let i=0;i<=250;i++){
      const cam=summitShot(f,i/250),m=cam.terrain
      const [x,y]=tip(cam)
      for(const [wx,wy] of [[m.left,m.base],[m.right,m.top],m.people[i%m.people.length]]){
        const [px,py]=cam.project(wx,wy)
        assert.ok(Math.abs(px-x-(wx-m.landing.x)*cam.zoom)<1e-8)
        assert.ok(Math.abs(py-y-(wy-m.top)*cam.zoom)<1e-8)
        assert.equal(cam.scale(wy),cam.zoom)
      }
    }
  })
})

test('the visible slope keeps descending without stalling and accelerating again near the peak',()=>{
  eachView(f=>{
    const speed=[Infinity,Infinity,Infinity,Infinity]
    let prev
    for(let i=600;i<=970;i++){
      const cam=summitShot(f,b.pullStart+(b.reportIn-b.pullStart)*i/1000)
      const m=cam.terrain
      const points=speed.map((_,j)=>cam.project(m.landing.x,m.top+(m.base-m.top)*j/4)[1])
      if(prev)points.forEach((y,j)=>{
        if(y<0 || y>f.height)return
        const v=(y-prev[j])/f.height*1000
        assert.ok(v>0,'a visible terrace stopped or reversed')
        // A small variation in the far lower lip is fine. A second surge
        // following the slowdown was previously several times as fast.
        if(i>=670) {
          speed[j]=Math.min(speed[j],v)
          assert.ok(v<speed[j]*1.15,'a visible terrace accelerated again')
        }
      })
      prev=points
    }
  })
})

test('the actual blurred summit travels out below the frame before the cloud report',()=>{
  eachView((f,pace)=>{
    const at=ms=>summitShot(f,(pace.sourceTime(ms)-launchMs)/b.durationMs)
    const start=pace.timeAtSource(launchMs+(.75*b.reportIn+.25*b.pullStart)*b.durationMs)
    let previous=at(start),visibleBlur=0,crossed=false
    assert.ok(tip(previous)[1]<.90*f.height)
    for(let ms=start+5;ms<=pace.reportAt;ms+=5){
      const cam=at(ms),[x,y]=tip(cam),move=(y-tip(previous)[1])/f.height
      assert.equal(x,f.width/2)
      assert.ok(move>=-1e-8 && move<.008,'tip reversed or jumped')
      assert.ok(cam.focus>=previous.focus-1e-9)
      if(cam.focus>.18 && cam.focus<.98 && y<f.height && move>0)visibleBlur+=5
      if(y<f.height)assert.equal(cam.peakBelow,false)
      if(y>=f.height)crossed=true
      previous=cam
    }
    assert.ok(visibleBlur>=125,'blur and visible downward travel must overlap')
    assert.ok(crossed)
    for(const p of [b.reportIn,(b.reportIn+b.reportFull)/2,b.reportFull,b.reportOut]){
      const cam=summitShot(f,p)
      assert.ok(tip(cam)[1]-cam.zoom*cam.terrain.unit*.27>f.height)
      assert.equal(cam.peakBelow,true)
    }
  })
})

test('the return starts below the screen even at the earliest permitted report tap',()=>{
  eachView(f=>{
    const early=summitShot(f,b.reportFull),end=summitShot(f,b.reportOut)
    assert.deepEqual(tip(early),tip(end))
    assert.equal(early.zoom,end.zoom)
    let previous=tip(end)[1],crossed=false
    for(let i=1;i<=500;i++){
      const cam=summitShot(f,b.reportOut+i/1000*(1-b.reportOut))
      const y=tip(cam)[1]
      if(!crossed)assert.ok(y<=previous+1e-7)
      assert.ok(Math.abs(y-previous)<.006*f.height)
      if(y<f.height){
        crossed=true
        assert.equal(cam.peakBelow,false)
      }
      previous=y
    }
    assert.ok(crossed)
  })
})

test('the return glides to the confirmed hover without a second zoom or upward overshoot',()=>{
  eachView(f=>{
    const start=summitShot(f,b.reportOut),end=summitShot(f,1)
    const count=Math.ceil((1-b.reportOut)*b.durationMs*.06)
    let prev=start
    for(let i=1;i<=count;i++){
      const current=summitShot(f,b.reportOut+(1-b.reportOut)*i/count)
      const [,y]=tip(current),[,oldY]=tip(prev)
      assert.ok(y>=tip(end)[1]-1e-7 && y<=oldY+1e-7,'crown reversed during the retreat')
      assert.ok(Math.abs(current.project(0,0)[0]-f.width*.5)<.001,'a static confirmation should not pan sideways')
      assert.ok(oldY-y<.024*f.height,'crown moved over 2.4% of the screen in one frame')
      assert.ok(current.zoom<=prev.zoom && current.zoom/prev.zoom>=.98,'uneven retreat zoom')
      if(y<f.height)assert.ok((current.terrain.right-current.terrain.left)*current.zoom<=1.5*f.width)
      prev=current
    }
  })
})

