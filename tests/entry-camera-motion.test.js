const test = require('node:test')
const assert = require('node:assert/strict')
const { shot, projection } = require('../miniprogram/scene/camera')
const { ENTER_MS, REWIND_MS, entryPoseAtTime, entryPace } = require('../miniprogram/entry-timing')
const {beats,EXIT_MS,riseClock}=require('../miniprogram/exit-beats')
const {pose}=require('../miniprogram/scene/anatomy')
const {createFlow}=require('../miniprogram/flow')

test('retiming preserves the direction and cue time of every sampled pose',()=>{
  for(const [clock,duration] of [[entryPace(11),ENTER_MS],[riseClock,EXIT_MS]]){
    let previous=-1
    for(let ms=0;ms<=duration;ms+=.75){
      const q=clock.poseAtTime(ms)
      assert.ok(q>previous)
      assert.ok(Math.abs(clock.timeAtPose(q)-ms)<.0001)
      previous=q
    }
  }
  for(const q of [0,beats.swingEnd,beats.turnEnd,beats.riseStart,beats.holdEnd,1])
    assert.ok(Math.abs(riseClock.timeAtPose(q)-q*EXIT_MS)<1e-8)
})

test('resuming halfway through an older rise preserves its original pose and clock',()=>{
  const f=createFlow()
  f.start(0);f.press(ENTER_MS);f.lift(ENTER_MS+350);f.finish(ENTER_MS+700)
  const age=3200,ms=ENTER_MS+700+age
  const draft=f.snapshot(ms)
  for(const version of [10,11]){
    const resumed=createFlow({...draft,version}).frame(ms+60000)
    assert.equal(resumed.timingVersion,version)
    assert.equal(resumed.progress,version===10 ? age/EXIT_MS : riseClock.poseAtTime(age))
  }
})

// Measure the distance travelled by the same joints on successive display
// frames. A change in sampling offset must not hide a short burst of motion.
function jointTravel(phase,version) {
  const width=390,height=844,pace=entryPace(version)
  const duration=phase==='enter' ? ENTER_MS : phase==='rewind' ? REWIND_MS : beats.turnEnd*EXIT_MS
  const moves=[]
  for(const offset of [1.7,5.2,9.3,12.5]){
    let last=[]
    const start=phase==='exit' ? beats.swingEnd*EXIT_MS : 0
    for(let ms=start+offset;ms<duration;ms+=1000/60) {
      const progress=phase==='enter' ? pace.poseAtTime(ms) : phase==='rewind'
        ? 1-pace.poseAtTime(ENTER_MS*(1-ms/REWIND_MS)) : version===10 ? ms/EXIT_MS : riseClock.poseAtTime(ms)
      const f={width,height,phase,progress,timingVersion:version,orbitTime:6,time:ms/1000}
      const {actor,cam}=shot(f)
      if(!actor){last=[];continue}
      const r=pose(actor,f),view=projection(cam,width,height)
      const joints=r.arms.flatMap(a=>[a.shoulder,a.elbow,a.wrist]).concat(r.localLegs.flatMap(l=>[l.hip,l.knee,l.ankle]))
      last=joints.map((local,i)=>{
        const world=r.world(local),p=view.p(...world)
        if(!view.inFront(...world) || p[0]<4 || p[1]<4 || p[0]>width-4 || p[1]>height-4)return null
        if(last[i])moves.push(Math.hypot(p[0]-last[i][0],p[1]-last[i][1]))
        return p
      })
    }
  }
  moves.sort((a,b)=>a-b)
  return {p99:moves[Math.floor((moves.length-1)*.99)],peak:moves.at(-1)}
}

test('entry, empty return and rising reduce projected limb motion at display cadence',()=>{
  for(const phase of ['enter','rewind','exit']){
    const before=jointTravel(phase,10),after=jointTravel(phase,11)
    assert.ok(after.p99<before.p99*.9,phase+' 99th percentile')
    assert.ok(after.peak<before.peak*.85,phase+' peak')
  }
})

test('the rear-quarter move carries the same floor marking continuously in either direction', () => {
  const width=390,height=844,landmark=[-45,0,155]
  for(const phase of ['enter','rewind']) {
    const duration=phase==='enter' ? ENTER_MS : REWIND_MS
    let previous=null,peak=0,visiblePairs=0
    for(let ms=0;ms<duration;ms+=1000/60) {
      const pose=entryPoseAtTime(phase==='enter' ? ms : ENTER_MS*(1-ms/duration))
      if(pose<.46 || pose>.605)continue
      const progress=phase==='enter' ? pose : 1-pose
      const view=projection(shot({phase,width,height,progress}).cam,width,height)
      const [x,y]=view.p(...landmark)
      if(x<0 || y<0 || x>width || y>height){previous=null;continue}
      if(previous){visiblePairs++;peak=Math.max(peak, Math.hypot(x-previous[0],y-previous[1]))}
      previous=[x,y]
    }
    assert.ok(visiblePairs>=5)
    assert.ok(peak<24,`${phase} moved a fixed floor point ${peak.toFixed(1)} px in one frame`)
  }
})

// A smooth mathematical camera can still whip left, right and back again.
// Measure the movement a viewer actually sees on stationary parts of the floor.
function reversedTravel(values) {
  let distance = 0
  for (let i = 1; i < values.length; i++) distance += Math.abs(values[i] - values[i - 1])
  return (distance - Math.abs(values.at(-1) - values[0])) / 2
}

test('the late waistband pull and descent frame the footwell without a second sweep', () => {
  const landmarks = [[0, 0, 130], [-2.58, 0, 189.7]] // Between the feet and on the postal-room floor mat.
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [844, 390]]) {
    const tracks = landmarks.map(() => [])
    const steps = Math.ceil(ENTER_MS * 120 / 1000)
    for (let step = 0; step <= steps; step++) {
      const progress = entryPoseAtTime(ENTER_MS * step / steps)
      const { cam, actor } = shot({ width, height, phase: 'enter', progress })
      if (!actor || actor.lower < .75) continue
      const view = projection(cam, width, height)
      landmarks.forEach((point, index) => {
        const p=view.p(...point)
        tracks[index].push(p[0]>=0 && p[0]<=width && p[1]>=0 && p[1]<=height ? p : null)
      })
    }
    for (const [index, points] of tracks.entries()) {
      assert.ok(points.filter(Boolean).length > 2, 'the descent must include visible motion samples')
      for (const [axis, extent] of [width, height].entries()) {
        // A marking can leave a narrow or landscape crop while the camera
        // rounds the shoulder. Only a continuous visible run can look like
        // a second sweep; screen-space motion outside the crop is not seen.
        const runs=[[]]
        for(const point of points) {
          if(point)runs.at(-1).push(point[axis])
          else if(runs.at(-1).length)runs.push([])
        }
        const travel = Math.max(0,...runs.filter(run=>run.length>1).map(reversedTravel))
        // Allow a gentle curve into the seated view; a tenth of the screen in
        // the opposite direction is a second, clearly distinguishable sweep.
        assert.ok(travel < extent * .10,
          `${width}×${height} landmark ${index} ${axis ? 'vertical' : 'horizontal'} reversal: ${travel.toFixed(1)}px`)
      }
    }
  }
})

test('a floor marking keeps its width once the eye arrives over the seated legs', () => {
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [844, 390]]) {
    const widths = []
    for (let ms = 0; ms <= ENTER_MS; ms += 4) {
      const progress = entryPoseAtTime(ms)
      const state = shot({ width, height, phase: 'enter', progress })
      if (!state.actor || state.actor.sit < .6) continue
      const view = projection(state.cam, width, height)
      const left = view.p(-10, 0, 168), right = view.p(10, 0, 168)
      widths.push(Math.hypot(right[0] - left[0], right[1] - left[1]))
    }
    assert.ok(widths.length > 20, 'sample the whole descent at display cadence')
    const breathing = (Math.max(...widths) - Math.min(...widths)) / widths.at(-1)
    assert.ok(breathing < .02,
      `${width}×${height} stationary floor marking changes width by ${(breathing * 100).toFixed(2)}%`)
  }
})

test('the floor ahead has no second sweep during the final seated descent', () => {
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [844, 390]]) {
    const positions = [[], []]
    for (let ms = 0; ms <= ENTER_MS; ms += 4) {
      const progress = entryPoseAtTime(ms)
      const state = shot({ width, height, phase: 'enter', progress })
      if (!state.actor || state.actor.sit < .6) continue
      const view = projection(state.cam, width, height)
      for (const [index, distance] of [240, 300].entries())
        positions[index].push(view.p(0, 0, distance)[1])
    }
    for (const values of positions) {
      const travel = Math.max(...values) - Math.min(...values)
      assert.ok(travel < height * .05,
        `${width}×${height} floor ahead shifts by ${travel.toFixed(1)}px during the final descent`)
      assert.ok(reversedTravel(values)<1,'the visible floor reversed direction during the final descent')
    }
  }
})

test('the rear quarter shot stays still while the forward bend is being shown',()=>{
  for(const [width,height]of [[320,568],[390,844],[430,932],[844,390]]) {
    const reference=shot({width,height,phase:'enter',progress:.61}).cam
    for(let i=62;i<=71;i++) {
      const actual=shot({width,height,phase:'enter',progress:i/100}).cam
      for(const key of Object.keys(reference))assert.ok(Math.abs(actual[key]-reference[key])<1e-9,
        `the bend was obscured by camera motion: ${key}`)
    }
  }
})

test('the wrist and knee stay in proportion through the shoulder pass and its reverse',()=>{
  for(const [width,height] of [[320,568],[390,844],[440,956],[768,1024],[844,390]]){
    for(let i=790;i<=910;i++){
      const f={width,height,phase:'enter',progress:i/1000,plateApproach:true,timingVersion:12}
      const {cam,actor}=shot(f),view=projection(cam,width,height),rig=pose(actor,f)
      const {ankle,knee}=rig.localLegs[0],{elbow,wrist}=rig.arms[0]
      const project=v=>view.p(...rig.world(v))
      const span=(a,b)=>Math.hypot(...project(a).map((v,j)=>v-project(b)[j]))
      const [x,,z]=ankle
      const instep=span([x-10,3,z+10],[x+10,3,z+10])
      assert.ok(span(elbow,wrist)<4.5*instep,'forearm magnified at '+i)
      assert.ok(span(knee,ankle)<3*instep,'shin magnified at '+i)
      assert.ok(view.scaleAt(...rig.world(knee))<1.9*view.scaleAt(...rig.world(ankle)))
      const reverse=shot({...f,phase:'rewind',progress:1-f.progress})
      const back=projection(reverse.cam,width,height).p(...rig.world(wrist))
      assert.ok(Math.hypot(...project(wrist).map((v,j)=>v-back[j]))<1e-6)
    }
  }
})

test('the visible knee follows the ankle out of frame instead of bouncing up on the rise',()=>{
  for(const [width,height] of [[320,568],[390,844],[440,956],[430,932]]){
    let lowest=0,samples=0
    for(let i=4650;i<=5450;i++){
      const f={width,height,phase:'exit',progress:i/10000,timingVersion:12,interactiveStool:true}
      const {cam,actor}=shot(f),rig=pose(actor,f)
      const [x,y]=projection(cam,width,height).p(...rig.legs[0].knee)
      if(x<0 || x>width || y>height)continue
      lowest=Math.max(lowest,y)
      assert.ok(lowest-y<2,'knee reversed at '+i+' on '+width+'x'+height)
      samples++
    }
    assert.ok(samples>100)
  }
})
