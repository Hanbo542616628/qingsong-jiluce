const test = require('node:test')
const assert = require('node:assert/strict')
const { createHaptics } = require('../miniprogram/haptics')
const { createSound } = require('../miniprogram/sound')
const { createFlow, ENTER_MS, REWIND_MS, SCULPT_AT_MS } = require('../miniprogram/flow')
const clock = require('../miniprogram/summit-clock')
const { paperBeats } = require('../miniprogram/calendar-paper-clock')

function device() {
  let now = 0
  const pulses = [], flow = createFlow()
  const platform = {getStorageSync:()=>true, vibrateShort:options=>pulses.push([now,options.type])}
  const sound = createSound(platform,createHaptics(platform,()=>now))
  sound.resume(flow.frame(0))
  function tick(ms, frame=flow.frame(ms)) {
    now=ms
    sound.frame(frame)
    sound.frame(frame)
  }
  function action(ms, ...args) {
    now=ms
    sound.action(...args)
  }
  return {pulses, sound, flow, tick, action}
}

test('a muted visit keeps physical contacts, with a quiet wipe, report and flush', () => {
  const {pulses,flow,tick,action} = device()
  flow.start(0)
  for (let ms=0; ms<=ENTER_MS; ms+=10) tick(ms)
  assert.deepEqual(pulses.map(([,strength])=>strength),['medium'])
  flow.press(ENTER_MS)
  tick(ENTER_MS+200)
  const release=ENTER_MS+460
  action(release,'release',flow.lift(release))
  tick(release)
  const end = release+180, confirm = end+SCULPT_AT_MS
  flow.finish(end)
  for(let t=end;t<confirm;t+=10)tick(t)
  tick(confirm)
  assert.deepEqual(pulses.slice(1),[[ENTER_MS+200,'light'],[release,'medium']])
  assert.ok(flow.confirm(confirm))
  for(let ms=0;ms<=clock.duration+clock.homeMs;ms+=10)tick(confirm+ms)
  const landing=clock.launchMs+clock.summitBeats.impact*clock.summitBeats.durationMs
  assert.deepEqual(pulses.slice(3),[
    [confirm,'light'], [confirm+landing,'medium'],
    [confirm+clock.contact,'medium'], [confirm+clock.duration,'light']
  ])
})

test('a cancelled hold has no release, and an empty return taps only when the lid has shut', () => {
  const {pulses,sound,flow,tick,action} = device()
  flow.start(0)
  sound.resume(flow.frame(ENTER_MS))
  flow.press(ENTER_MS)
  tick(ENTER_MS+200)
  flow.cancelPress(ENTER_MS+400)
  action(ENTER_MS+400,'cancel')
  const start=ENTER_MS+420, shut=start+REWIND_MS
  assert.ok(flow.rewind(start))
  for(let t=start;t<shut;t+=15)tick(t)
  assert.deepEqual(pulses,[[ENTER_MS+200,'light']])
  tick(shut+8)
  tick(shut+300)
  assert.deepEqual(pulses,[[ENTER_MS+200,'light'],[shut+8,'light']])
})

test('resuming mid-film and slow frames never queue old contacts; a fresh lid cue survives a skipped boundary', () => {
  const {pulses,sound,tick,action} = device()
  const shot = ms => ms>=clock.duration
    ? {phase:'summary',phaseTime:(ms-clock.duration)/1000,progress:0,showResult:true,timingVersion:12}
    : {phase:'confirm',phaseTime:ms/1000,progress:ms/clock.duration,timingVersion:12}
  sound.resume(shot(0))
  sound.suspend()
  tick(500,shot(clock.contact))
  action(600,'release',340)
  sound.resume(shot(clock.contact-10))
  tick(clock.contact+180,shot(clock.contact+180))
  assert.deepEqual(pulses,[])
  tick(clock.duration+10,shot(clock.duration+10))
  tick(clock.duration+20,shot(clock.duration+20))
  assert.deepEqual(pulses,[[clock.duration+10,'light']])
  sound.destroy()
  sound.resume(shot(0))
  action(clock.duration+400,'release',450)
  assert.deepEqual(pulses,[[clock.duration+10,'light']])
})

test('a hold taps once, does not repeat, and a nearby release merges into the first tap',()=>{
  for(const [frames,release,expected] of [
    [[100,199],199,[]],
    [[199],200,[[200,'medium']]],
    [[199,200],359,[[200,'light']]],
    [[199,200],360,[[200,'light'],[360,'medium']]],
    [[200,201,400,1079,1080,1081,1930,1960,5410],5500,[[200,'light'],[5500,'medium']]],
    [[199,351,1080,1960],2000,[[2000,'medium']]]
  ]){
    const {pulses,sound,flow,tick,action}=device()
    flow.start(0)
    sound.resume(flow.frame(ENTER_MS))
    flow.press(ENTER_MS)
    for(const ms of frames)tick(ENTER_MS+ms)
    action(ENTER_MS+release,'release',flow.lift(ENTER_MS+release))
    tick(ENTER_MS+release)
    assert.deepEqual(pulses.map(([t,s])=>[t-ENTER_MS,s]),expected,'release at '+release)
  }
})

test('only catching the calendar paper vibrates, including a long read and reverse flight',()=>{
  const {pulses,flow,tick}=device()
  assert.ok(flow.openCalendar(0))
  for(let t=0;t<=paperBeats.duration;t+=8)tick(t)
  const end=paperBeats.duration+6000
  tick(end)
  assert.ok(flow.finishCalendar(end))
  for(let t=0;t<=paperBeats.returnMs+20;t+=10)tick(end+t)
  assert.equal(flow.phase,'idle')
  assert.deepEqual(pulses,[[paperBeats.catch*paperBeats.duration,'light']])
})

test('the motor ignores stale cues and enforces one 160ms gap across strengths',()=>{
  let now=0
  const calls=[]
  const pulse=createHaptics({vibrateShort:({type})=>calls.push([now,type])},()=>now)
  pulse('medium',151)
  pulse('light',150)
  now=159
  pulse('medium')
  now=160
  pulse('medium')
  now=320
  pulse('light',151)
  pulse('light',0)
  assert.deepEqual(calls,[[0,'light'],[160,'medium'],[320,'light']])
})

test('old clients retry a refused style once and keep the cooldown on untyped taps', async () => {
  let now=0
  const options = []
  const platform = {
    canIUse:key=>key==='vibrateShort.object.type',
    vibrateShort(value) { options.push(value); return Promise.reject({errMsg:'vibrateShort:fail style is not support'}) }
  }
  const pulse = createHaptics(platform,()=>now)
  pulse('light',0)
  await Promise.resolve()
  assert.deepEqual(options.map(v=>v.type),['light',undefined])
  now=159
  pulse('medium',5)
  assert.equal(options.length,2)
  now=160
  pulse('medium',0)
  assert.deepEqual(options.map(v=>v.type),['light',undefined,undefined])
})

test('a delayed style downgrade starts the gap at the actual untyped vibration',()=>{
  let now=0
  const calls=[]
  const pulse=createHaptics({vibrateShort:options=>calls.push(options)},()=>now)
  pulse('light')
  now=130
  const refused={errMsg:'vibrateShort:fail unsupported type'}
  calls[0].fail(refused)
  calls[0].fail(refused)
  assert.deepEqual(calls.map(c=>c.type),['light',undefined])
  now=289
  pulse('medium')
  assert.equal(calls.length,2)
  now=290
  pulse('medium')
  assert.deepEqual(calls.map(c=>c.type),['light',undefined,undefined])
})

test('a delayed native refusal cannot replay a stale or backgrounded contact',()=>{
  for(const reason of ['late','suspend','destroy']){
    let now=0
    const calls=[]
    const platform={getStorageSync:()=>true,canIUse:()=>false,vibrateShort:options=>calls.push(options)}
    const sound=createSound(platform,createHaptics(platform,()=>now))
    sound.action('release',450)
    assert.equal(calls[0].type,'medium')
    if(reason==='late')now=151
    else sound[reason]()
    calls[0].fail({errMsg:'vibrateShort:fail unsupported type'})
    assert.equal(calls.length,1,reason)
  }
})

test('missing or unavailable motors never block gestures',()=>{
  createHaptics({})('medium',0)
  createHaptics({vibrateShort(){throw Error('no native motor')}})('medium',0)
})
