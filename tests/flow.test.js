const assert = require('node:assert/strict')
const test = require('node:test')
const { createFlow, ENTER_MS, SCULPT_AT_MS, CONFIRM_MS, REWIND_MS } = require('../miniprogram/flow')
const summit = require('../miniprogram/summit-clock')

const T = Date.UTC(2026, 11, 2, 4, 0, 0)

function seatedSession() {
  const flow = createFlow()
  flow.frame(T)
  flow.start(T)
  const seated = T + ENTER_MS
  assert.equal(flow.frame(seated).phase, 'seated')
  return { flow, seated }
}

test('one upward gesture enters once and effort input starts only after sitting', () => {
  const f = createFlow()
  assert.equal(f.frame(T).phase, 'idle')
  assert.equal(f.press(T), false)
  assert.equal(f.finish(T), false)
  assert.ok(f.start(T + 5))
  assert.equal(f.start(T + 15), false)
  assert.equal(f.press(T + 16), false)
  assert.equal(f.frame(T + 5 + ENTER_MS - 1).phase, 'enter')
  assert.equal(f.frame(T + 5 + ENTER_MS).phase, 'seated')
})

test('tap, exact threshold, long press, duplicate press and duplicate release', () => {
  const { flow: f, seated: s } = seatedSession()
  assert.ok(f.press(s + 10))
  f.lift(s + 10)
  assert.equal(f.frame(s + 12).effortCount, 0)
  f.press(s + 100)
  assert.equal(f.lift(s + 299), 199)
  assert.equal(f.frame(s + 299).effortCount, 0)
  f.press(s + 1800)
  assert.equal(f.press(s + 1900), false)
  assert.ok(f.frame(s + 1999).pressed)
  assert.equal(f.lift(s + 2000), 200)
  assert.equal(f.lift(s + 3400), false)
  assert.equal(f.frame(s + 3400).effortCount, 1)
  f.press(s + 3500)
  f.lift(s + 6001)
  const snapshot = f.frame(s + 6050)
  assert.equal(snapshot.effortCount, 2)
  assert.equal(snapshot.bestMs, 2501)
  assert.equal(snapshot.meanMs, 1350.5)
})

test('interrupted gestures and downswipe never add a phantom long hold', () => {
  const { flow: f, seated: s } = seatedSession()
  f.press(s + 50)
  f.cancelPress(s + 4050)
  assert.equal(f.frame(s+4050).releaseHoldMs,4000)
  assert.equal(f.frame(s+4050).release,1)
  assert.equal(f.frame(s+4050).impact,0)
  assert.equal(f.frame(s + 4051).pressed, false)
  assert.equal(f.frame(s + 4051).effortCount, 0)
  f.press(s + 4200)
  f.finish(s + 7000)
  assert.equal(f.frame(s + 7000).phase, 'rewind')
  assert.equal(f.frame(s + 7000).hasPressed, false)
  assert.equal(f.frame(s + 7000).effortCount, 0)
  assert.equal(f.lift(s + 7020), false)
})

test('idle scratching follows seated foreground time and remembers the interrupted pose',()=>{
  const {flow:f,seated:s}=seatedSession()
  assert.equal(f.frame(s+10000).idleSeatSeconds,10)
  f.press(s+10400)
  assert.deepEqual(f.frame(s+10400).idleInterrupted,{seconds:10.4,age:0})
  assert.equal(f.frame(s+16000).idleSeatSeconds,0)
  f.lift(s+16100)
  assert.equal(f.frame(s+16200).idleSeatSeconds,.1)
  f.seatInput(s+20000)
  f.pause(s+21000)
  const saved=f.snapshot(s+60000)
  const restored=createFlow(saved)
  assert.equal(restored.frame(s+65000).idleSeatSeconds,1)
  assert.equal(restored.frame(s+74000).idleSeatSeconds,10)
})

test('leg numbness starts strictly after five minutes of sitting', () => {
  const { flow: f, seated: s } = seatedSession()
  assert.ok(!f.frame(s + 299999).numb)
  assert.ok(!f.frame(s + 300000).numb)
  assert.ok(f.frame(s + 300001).numb)
  assert.equal(f.frame(s + 300001).numbTime, .001)
  const restored = createFlow(f.snapshot(s + 301000))
  assert.equal(restored.frame(s + 314500).numbTime, 14.5)
  restored.finish(s + 315000)
  assert.equal(restored.frame(s + 315000).numbTime, 15)
})

test('only confirming the airborne selection presents the frozen visit totals', () => {
  const { flow: f, seated: s } = seatedSession()
  f.press(s + 100)
  f.lift(s + 1700)
  const exit = s + 2100
  assert.ok(f.finish(exit))
  assert.equal(f.finish(exit + 10), false)
  const endedAt=exit+SCULPT_AT_MS
  assert.equal(f.frame(endedAt-1).phase,'exit')
  assert.equal(f.frame(endedAt).phase,'sculpt')
  const later=endedAt+80000
  assert.equal(f.frame(later).elapsed,(endedAt-T)/1000)
  assert.equal(f.frame(later).session,null)
  assert.equal(f.frame(later).sculptHint,true)
  assert.ok(f.setStool({height:1,consistency:-1},later))
  assert.ok(f.confirm(later+600))
  assert.equal(f.confirm(later+650),false)
  const deadline=later+600+summit.forHeight(1).duration
  assert.equal(f.frame(deadline-1).session,null)
  const closed = f.frame(deadline)
  assert.ok(closed.showResult)
  assert.deepEqual(closed.session.effortsMs, [1600])
  assert.equal(closed.session.startedAt, T)
  assert.equal(closed.session.endedAt, endedAt)
  assert.deepEqual(closed.session.stool,{height:1,consistency:-1,edition:3})
  const late = f.frame(later + 60 * 60 * 1000)
  assert.equal(late.phase, 'summary')
  assert.deepEqual(late.session, closed.session)
})

test('confirmed height changes only the climb and survives suspension, even on an immediate tap', () => {
  const b=summit.summitBeats
  const source=beat=>summit.launchMs+Math.round(beat*b.durationMs)
  for(const [height,climbMs] of [[-1,4500],[0,5700],[1,6900]])for(const consistency of [-1,0,1]){
    const {flow,seated}=seatedSession()
    flow.press(seated);flow.lift(seated+280);flow.finish(seated+600)
    const tap=seated+600+SCULPT_AT_MS
    assert.ok(flow.setStool({height,consistency},tap))
    assert.ok(flow.confirm(tap))
    const at=ms=>flow.frame(tap+ms)
    const peak=source(b.impact)+climbMs, start=source(b.pullStart)
    assert.equal(at(start).phaseTime*1000,start)
    const half=(start+peak)/2
    const midway=at(half)
    assert.equal(midway.phaseTime*1000,(start+source(b.reportIn))/2)
    const draft=flow.snapshot(tap+half)
    assert.equal(draft.phaseAge,half)
    const resumed=createFlow(draft),later=tap+80000
    assert.equal(resumed.frame(later).progress,midway.progress)
    assert.equal(resumed.frame(later+peak-half-1).summitReport,false)
    assert.equal(resumed.frame(later+peak-half).summitReport,true)
    assert.equal(at(peak-1).summitReport,false)
    assert.equal(at(peak).summitReport,true)
    const full=peak+1650,out=full+4500
    assert.equal(Math.round(at(full).phaseTime*1000),source(b.reportFull))
    assert.equal(Math.round(at(out).phaseTime*1000),source(b.reportOut))
    const offset=climbMs-5700
    for(const mark of [summit.roomStart,summit.fallStart,summit.contact,summit.press]) {
      assert.equal(Math.round(at(mark+offset).phaseTime*1000),mark)
    }
    assert.equal(at(CONFIRM_MS+offset-1).session,null)
    const receipt=at(CONFIRM_MS+offset).session
    assert.equal(receipt.endedAt,tap)
    assert.deepEqual(receipt.stool,{height,consistency,edition:3})
  }
})

test('only the settled report can be skipped and its return clock survives a draft at every height',()=>{
  const out=summit.launchMs+Math.round(summit.summitBeats.reportOut*summit.summitBeats.durationMs)
  for(const height of [-1,0,1])for(const consistency of [-1,0,1])for(const delay of [0,1300,4499]){
    const {flow,seated}=seatedSession()
    assert.equal(flow.skipReport(seated),false)
    flow.press(seated);flow.lift(seated+340);flow.finish(seated+700)
    const tap=seated+700+SCULPT_AT_MS
    flow.setStool({height,consistency},tap);flow.confirm(tap)
    const pace=summit.forHeight(height),start=tap+pace.reportAt+summit.reportRollMs
    assert.equal(flow.skipReport(start-1),false)
    assert.equal(flow.frame(start-1).canSkipReport,false)
    const click=start+delay,before=flow.frame(click)
    assert.equal(before.canSkipReport,true)
    assert.equal(flow.skipReport(click),true)
    const after=flow.frame(click)
    assert.equal(after.canSkipReport,false)
    assert.equal(after.summitReport,true)
    assert.equal(after.time,before.time)
    assert.equal(after.elapsed,before.elapsed)
    assert.equal(after.phaseTime*1000,out)
    assert.equal(flow.skipReport(click),false)
    const again=createFlow(flow.snapshot(click)),later=click+70000
    assert.equal(again.frame(later).phaseTime,after.phaseTime)
    for(const mark of [summit.roomStart,summit.fallStart,summit.contact,summit.press,summit.duration-1]){
      const next=again.frame(later+mark-out)
      assert.equal(Math.round(next.phaseTime*1000),mark)
      assert.equal(next.session,null)
    }
    const closed=again.frame(later+summit.duration-out)
    assert.equal(closed.phase,'summary')
    assert.equal(closed.session.endedAt,tap)
    assert.deepEqual(closed.session.effortsMs,[340])
    assert.deepEqual(closed.session.stool,{height,consistency,edition:3})
    assert.equal(again.skipReport(later+summit.duration-out),false)
  }
})

test('the natural report timeout owns its boundary and a paused report ignores input',()=>{
  const {flow,seated}=seatedSession()
  flow.press(seated);flow.lift(seated+300);flow.finish(seated+500)
  const tap=seated+500+SCULPT_AT_MS
  flow.confirm(tap)
  const end=tap+summit.forHeight(0).returnAt
  flow.pause(end-200)
  assert.equal(flow.skipReport(end+10000),false)
  flow.resume(end+10000)
  assert.equal(flow.frame(end+10199).canSkipReport,true)
  assert.equal(flow.skipReport(end+10200),false)
  assert.equal(flow.frame(end+10200).canSkipReport,false)
})

test('older single-speed climbs resume at the same pose and preserve the remaining reading time',()=>{
  for(const height of [-1,1])for(const age of [770,3325,9470,summit.fallStart+112,summit.press]){
    const draft={version:12,finaleTiming:5,phase:'confirm',phaseAge:age,time:30000,orbitBase:2300,
      startedAt:T,seatedAt:T+3200,finishAt:T+8000,efforts:[600],stool:{height,consistency:1}}
    const restored=createFlow(draft),now=T+60000
    assert.equal(Math.round(restored.frame(now).phaseTime*1000),age)
    const saved=restored.snapshot(now)
    assert.equal(saved.finaleTiming,6)
    const again=createFlow(saved)
    assert.equal(Math.round(again.frame(now).phaseTime*1000),age)
    if(age>=9470)assert.equal(again.frame(now+CONFIRM_MS-age).phase,'summary')
  }
})

test('skipping frames cannot bypass selection, and reopening resets both axes', () => {
  const { flow: f, seated: s } = seatedSession()
  f.press(s)
  f.lift(s + 60)
  const exit = s + 1000
  f.finish(exit)
  const resumed = exit + 60000
  const snapshot = f.frame(resumed)
  assert.equal(snapshot.phase, 'sculpt')
  assert.equal(snapshot.session,null)
  assert.ok(f.confirm(resumed),'the very first tap confirms the default specimen')
  const ready=resumed+CONFIRM_MS
  assert.equal(f.frame(ready).session.endedAt,exit+SCULPT_AT_MS)
  assert.deepEqual(f.frame(ready).session.stool,{height:0,consistency:-1,edition:3})
  f.dismiss(ready)
  assert.equal(f.frame(ready+1000).phase,'idle')
  f.start(ready+1200)
  const next = f.frame(ready+1200+ENTER_MS)
  assert.equal(next.phase, 'seated')
  assert.equal(next.effortCount, 0)
  assert.deepEqual(next.stool,{height:0,consistency:-1})
  assert.ok(!next.showResult)
})

test('backgrounding during the closing motion keeps the visible timer monotonic', () => {
  const { flow: f, seated: s } = seatedSession()
  f.press(s)
  f.lift(s + 60)
  const exit = s + 300
  f.finish(exit)
  f.pause(exit + 200)
  f.resume(exit + 120200)
  const resumed = f.frame(exit + 120200)
  const sculpt = f.frame(exit + 120000 + SCULPT_AT_MS)
  assert.equal(resumed.phase, 'exit')
  assert.ok(resumed.elapsed <= sculpt.elapsed)
  assert.equal(sculpt.elapsed,(exit+SCULPT_AT_MS-T)/1000)
  assert.equal(sculpt.session,null)
})

test('restoring a saved draft retains completed efforts and drops an unfinished press', () => {
  const { flow: f, seated: s } = seatedSession()
  f.press(s + 100)
  f.lift(s + 1700)
  f.press(s + 2000)
  const saved = JSON.parse(JSON.stringify(f.snapshot(s + 4200)))
  const restored = createFlow(saved)
  const resumed = restored.frame(s + 10000)
  assert.equal(resumed.phase, 'seated')
  assert.equal(resumed.pressed, false)
  assert.equal(resumed.effortCount, 1)
  assert.equal(resumed.bestMs, 1600)
  assert.equal(resumed.elapsed, (s + 10000 - T) / 1000)
})

test('older in-flight exits and receipts keep the recorded lid-close timestamp after an upgrade', () => {
  const exit = T + 20000
  for (const [version, close, duration] of [[1,2408,2800],[2,3784,4300],[3,6016,6400]]) {
    const saved = { version, phase:'exit', time:8000, phaseAge:close-120, orbitBase:0,
      startedAt:T, seatedAt:T+3450, finishAt:exit, efforts:[1650] }
    const restoreAt = exit + close - 120
    const flow = createFlow(saved)
    assert.equal(flow.frame(restoreAt).showResult,false)
    assert.equal(flow.frame(restoreAt+119).session,null)
    assert.equal(flow.frame(restoreAt+120).session.endedAt,exit+close)
    const summary = flow.snapshot(exit+duration+100)
    assert.equal(summary.phase,'summary')
    const receipt = createFlow(summary).frame(exit+86400000)
    assert.equal(receipt.session.endedAt,exit+close)
    assert.equal(receipt.session.stool,undefined)
    assert.equal(receipt.bestMs,1650)
  }
})

test('dragging previews fractional shapes; cancelling or restoring selects the last released detent', () => {
  const {flow:f,seated}=seatedSession()
  f.press(seated)
  f.lift(seated)
  f.finish(seated)
  const t=seated+SCULPT_AT_MS
  f.previewStool({height:1,consistency:0},t)
  const moving=f.frame(t+110)
  assert.ok(moving.stool.height>0 && moving.stool.height<1)
  assert.equal(moving.heightMotion,1)
  f.cancelStool(t+110)
  assert.deepEqual(f.frame(t+500).stool,{height:0,consistency:-1})
  f.setStool({height:-.65,consistency:.74},t+520)
  f.previewStool({height:0,consistency:0},t+900)
  const restored=createFlow(f.snapshot(t+940))
  const frame=restored.frame(t+30000)
  assert.deepEqual(frame.stool,{height:-1,consistency:1})
  assert.equal(frame.sculptHint,false)
  assert.equal(frame.session,null)
  restored.confirm(t+30000)
  const bright=createFlow(restored.snapshot(t+30300))
  assert.equal(bright.frame(t+50000).phase,'confirm')
  const receipt=bright.frame(t+50000+summit.forHeight(-1).duration-300)
  assert.deepEqual(receipt.session.stool,{height:-1,consistency:1,edition:3})
  assert.equal(receipt.session.endedAt,t)
})

test('the upgrade preserves the shape edition of an already confirmed receipt',()=>{
  const old={version:4,phase:'sculpt',phaseAge:200,time:12000,orbitBase:0,
    startedAt:T,seatedAt:T+3450,finishAt:T+8000,efforts:[],stool:{height:0,consistency:0}}
  const waiting=createFlow({...old,sculptReady:false})
  assert.deepEqual(waiting.frame(T+15000).stool,{height:0,consistency:-1})
  const edited=createFlow({...old,sculptReady:true,stool:{height:-1,consistency:1}})
  assert.equal(edited.frame(T+15000).sculptHint,false)
  assert.ok(edited.confirm(T+15000))
  assert.deepEqual(edited.frame(T+15000+summit.forHeight(-1).duration).session.stool,{height:-1,consistency:1,edition:3})
  for(const phase of ['confirm','summary']) {
    const oldReceipt=createFlow({...old,phase,sculptReady:true})
    oldReceipt.frame(T+15000)
    assert.deepEqual(oldReceipt.frame(T+16000).session.stool,old.stool)
  }
})

test('a closing shot resumes at the same lid position, while a legacy confirmation keeps its original deadline',()=>{
  const common={phase:'confirm',phaseAge:700,time:30000,orbitBase:2400,startedAt:T,seatedAt:T+3450,
    finishAt:T+8000,efforts:[2000],stool:{height:0,consistency:-1}}
  for(const version of [4,5,6,9,10,11,12]) {
    const flow=createFlow({...common,version,finaleTiming:5})
    const now=T+50000, original=flow.frame(now)
    const duration=version<6 ? 900 : version<10 ? 2400 : version<12 ? 1780 : CONFIRM_MS
    assert.equal(original.visibleClosure,version>=6)
    assert.equal(original.progress,700/duration)
    flow.pause(now+91)
    const restored=createFlow(flow.snapshot(now+3000)), resumed=restored.frame(now+4000)
    assert.equal(resumed.progress,791/duration)
    assert.equal(resumed.showResult,false)
    const after=restored.frame(now+4000+duration-791)
    assert.equal(after.showResult,true)
    assert.equal(after.session.endedAt,common.finishAt+SCULPT_AT_MS)
    assert.equal(after.session.stool.edition,version===4 ? undefined : version<7 ? 2 : 3)
  }
})

test('the actual editor bob and partially released hint survive a complete climb and a restart',()=>{
  const {flow:f,seated}=seatedSession()
  const clock=require('../miniprogram/summit-clock')
  const {confirmedHoverFrame,airborneLayout}=require('../miniprogram/scene/reveal')
  f.press(seated+40);f.lift(seated+460);f.finish(seated+850)
  const editorAt=seated+850+SCULPT_AT_MS,tap=editorAt+3412
  f.stopSculptHint(tap-40)
  const dimensions={width:390,height:844}
  const editor=airborneLayout({...f.frame(tap),...dimensions})
  assert.ok(Math.abs(editor.hintX)>1)
  f.confirm(tap)
  const restored=createFlow(f.snapshot(tap+3500))
  const now=tap+120000
  restored.frame(now)
  const held=restored.frame(now+clock.roomStart-3500)
  assert.deepEqual(airborneLayout(confirmedHoverFrame({...held,...dimensions})),editor)
})

test('earlier finales resume at the corresponding climb, reading, hover, splash and lid beats',()=>{
  const clock=require('../miniprogram/summit-clock')
  assert.equal(Math.round((clock.summitBeats.reportOut-clock.summitBeats.reportFull)*clock.summitBeats.durationMs),4500)
  assert.equal(clock.fallStart-clock.roomStart,200)
  const full=clock.launchMs+Math.round(clock.summitBeats.reportFull*clock.summitBeats.durationMs)
  const out=full+4500
  assert.equal(Math.round((clock.summitBeats.reportIn-clock.summitBeats.impact)*clock.summitBeats.durationMs),5700)
  for(const [edition,age,expected] of [[1,5580,full],[1,7780,out],[1,10630,clock.contact],[1,11150,clock.press],
    [2,1550,full],[2,6050,out],[2,7200,clock.contact],[2,7500,clock.press],
    [3,3900,full],[3,8400,out],[3,9593,clock.roomStart+83],[3,10350,clock.contact],[3,10650,clock.press],
    [4,6750,full],[4,11250,out],[4,13520,clock.contact]]) {
    const draft={version:12,finaleTiming:edition,phase:'confirm',phaseAge:age,time:30000,orbitBase:0,startedAt:T,seatedAt:T+3200,
      finishAt:T+8000,efforts:[600],stool:{height:0,consistency:0}}
    const flow=createFlow(draft)
    assert.equal(Math.round(flow.frame(T+15000).phaseTime*1000),expected)
    assert.equal(Math.round(createFlow(flow.snapshot(T+15000)).frame(T+16000).phaseTime*1000),expected)
  }
})

test('rewinding a visit with only cancelled touches resumes its original camera orbit without a receipt', () => {
  const flow = createFlow()
  flow.frame(T)
  flow.start(T + 2100)
  const seated = T + 2100 + ENTER_MS
  flow.press(seated)
  flow.cancelPress()
  assert.equal(flow.rewind(seated + 800), true)
  const begin = flow.frame(seated + 800)
  assert.equal(begin.phase, 'rewind')
  assert.equal(begin.progress, 0)
  assert.equal(begin.session, null)
  assert.equal(flow.finish(seated + 801), false)

  const saved = flow.snapshot(seated + 800 + REWIND_MS / 2)
  const beforePause = flow.frame(seated + 800 + REWIND_MS / 2)
  const resumed = createFlow(saved)
  const now = seated + 150000
  assert.equal(resumed.frame(now).progress,beforePause.progress)
  const idle = resumed.frame(now + REWIND_MS / 2)
  assert.equal(idle.phase, 'idle')
  assert.equal(idle.orbitTime, 2.1)
  assert.equal(idle.session, null)
  assert.equal(resumed.snapshot(now + REWIND_MS / 2), null)
  assert.equal(resumed.frame(now + REWIND_MS / 2 + 300).orbitTime, 2.4)
})

test('an untouched downswipe rewinds and old empty-calendar drafts resume from seated', () => {
  const {flow,seated}=seatedSession()
  assert.equal(flow.finish(seated),true)
  assert.equal(flow.frame(seated).phase,'rewind')
  const began=flow.snapshot(seated)
  flow.pause(seated+500)
  const resumed=createFlow(flow.snapshot(seated+50000))
  const now=seated+60000
  const held=resumed.frame(now)
  assert.equal(held.phase,'rewind')
  assert.equal(held.showResult,false)
  assert.equal(resumed.frame(now+REWIND_MS-501).phase,'rewind')
  assert.equal(resumed.frame(now+REWIND_MS-500).phase,'idle')

  // An already-open notice from the previous version has no session to save.
  const old=createFlow({...began,version:7,phase:'empty',time:began.time+1400,phaseAge:1400})
  assert.equal(old.frame(now).progress,0)
  assert.equal(old.frame(now).phase,'rewind')
  assert.equal(old.frame(now+REWIND_MS).session,null)
  assert.equal(old.snapshot(now+REWIND_MS),null)
})

test('a version 8 draft resumes at its saved pose on the original entry and return clocks', () => {
  // At pose .90 the v8 entry still had 135 ms left. The return retraced
  // those same keyframes in 2600 ms, compared with its 2820 ms entry.
  const entryAge=2685,returnAge=2600*(1-entryAge/2820)
  for(const [phase,age,duration,q] of [['enter',entryAge,2820,.90],['rewind',returnAge,2600,.10]]) {
    const old=createFlow({version:8,phase,time:4000,phaseAge:age,orbitBase:0,
      startedAt:0,seatedAt:2820,finishAt:phase==='rewind'?4000-age:null,efforts:[]})
    assert.ok(Math.abs(old.frame(T).progress-q)<1e-12)
    assert.equal(old.snapshot(T).version,8)
    assert.equal(old.frame(T+duration-age-1).phase,phase)
    assert.equal(old.frame(T+duration-age+1).phase,phase==='enter'?'seated':'idle')
  }
})

test('short taps survive restart without earning an effort, and legacy drafts retain known presses', () => {
  const {flow, seated} = seatedSession()
  flow.press(seated)
  flow.lift(seated + 30)
  const saved = flow.snapshot(seated + 40)
  const restored = createFlow(saved)
  assert.equal(restored.frame(seated + 100).effortCount, 0)
  assert.equal(restored.frame(seated + 100).hasPressed, true)
  assert.equal(restored.rewind(seated + 100), false)
  assert.ok(restored.finish(seated + 150))
  assert.equal(restored.frame(seated + 150).phase, 'exit')

  delete saved.hasPressed
  assert.equal(createFlow(saved).frame(seated + 200).hasPressed, false)
  saved.efforts = [1600]
  const old = createFlow(saved)
  assert.equal(old.frame(seated + 200).hasPressed, true)
  assert.equal(old.rewind(seated + 200), false)
})
