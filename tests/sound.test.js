const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {createFlow,ENTER_MS,REWIND_MS,SCULPT_AT_MS,CONFIRM_MS}=require('../miniprogram/flow')
const {beats,EXIT_MS,riseClock}=require('../miniprogram/exit-beats')
const {paperBeats}=require('../miniprogram/calendar-paper-clock')
const clock=require('../miniprogram/summit-clock')
const {createSound,SOUND_FILES,roomCues}=require('../miniprogram/sound')
const {names,festivalRooms}=require('../miniprogram/scene/rooms')

function device() {
  const events=[],players=[],store=new Map()
  const platform={
    getStorageSync:key=>store.get(key),setStorageSync:(key,value)=>store.set(key,value),
    createInnerAudioContext() {
      const player={volume:1,stops:0,destroyed:false,
        stop(){this.stops++},destroy(){this.destroyed=true},
        play(){events.push(path.basename(this.src,'.wav'))}}
      players.push(player)
      return player
    }
  }
  return {platform,players,events}
}

function limitedAudio(maxPlayers) {
  const assigned=[],played=[],players=[]
  const platform={getStorageSync(){},createInnerAudioContext(){
    if(players.length>=maxPlayers)throw Error('No additional audio player')
    let source
    const player={
      set src(value){source=path.basename(value,'.wav');assigned.push(source)},
      play(){played.push(source);this.playing=true},
      stop(){this.playing=false},destroy(){this.destroyed=true}
    }
    players.push(player)
    return player
  }}
  return {sound:createSound(platform),assigned,played,players}
}

test('home spreads three short source loads across quiet callbacks and only adds the closing lid on return',()=>{
  const {sound,assigned,played,players}=limitedAudio(8),flow=createFlow()
  sound.resume(flow.frame(0));sound.prepareEntry()
  assert.deepEqual(assigned,['hinge','steps'])
  sound.frame(flow.frame(205),true)
  assert.deepEqual(assigned,['hinge','steps'])
  for(const t of [210,220,370,400,540,680]){
    const before=assigned.length
    sound.frame(flow.frame(t))
    assert.ok(assigned.length-before<=1)
  }
  assert.deepEqual(assigned,['hinge','steps','pivot','fabric','sit'])
  assert.deepEqual(played,[])
  assert.equal(players.length,5)
  flow.start(700);sound.action('open')
  for(let ms=700;ms<700+ENTER_MS+20;ms+=10)sound.frame(flow.frame(ms))
  const stand=700+ENTER_MS+30
  flow.rewind(stand)
  for(let ms=stand;ms<stand+4000;ms+=10)sound.frame(flow.frame(ms))
  assert.deepEqual(played,['hinge','steps','steps','steps','pivot','pivot','fabric','sit',
    'fabric','pivot','pivot','steps','steps','steps','lid'])
  assert.deepEqual(assigned,['hinge','steps','pivot','fabric','sit','lid'])
  sound.destroy()
  assert.ok(players.every(p=>p.destroyed && !p.playing))
})

test('optional warmed clips can be recycled when a device only has five native players',()=>{
  const {sound,played,players}=limitedAudio(5)
  sound.prepareEntry()
  for(let i=0;i<5;i++)sound.frame({phase:'idle',time:i,phaseTime:i})
  sound.action('open')
  sound.frame({phase:'seated',pressed:true,hold:.3})
  sound.action('release',300)
  sound.action('room',1,0)
  assert.deepEqual(played,['hinge','strain','plop',roomCues[0]])
  assert.equal(players.length,5)
  sound.suspend()
  assert.ok(players.every(p=>!p.playing))
})

test('a finished native context can move lanes, but a delayed end cannot interrupt its new sound',()=>{
  const played=[]
  let player,ended
  const sound=createSound({getStorageSync(){},createInnerAudioContext(){
    if(player)throw Error('only one voice')
    player={
      onEnded(fn){ended=fn},
      play(){this.paused=false;played.push(this.src)},
      stop(){this.paused=true},destroy(){}
    }
    return player
  }})
  sound.action('open')
  player.paused=true;ended()
  sound.action('release',560)
  ended()
  sound.action('room',1,1)
  assert.deepEqual(played,[SOUND_FILES.hinge,SOUND_FILES.plop])
  player.paused=true;ended()
  sound.action('room',1,2)
  assert.deepEqual(played,[SOUND_FILES.hinge,SOUND_FILES.plop,SOUND_FILES[roomCues[2]]])
  sound.destroy()
})

test('a complete visit plays its physical cues once at the matching gesture or contact',()=>{
  const {platform,events}=device(),sound=createSound(platform),flow=createFlow()
  let now=100
  const tick=()=>{const f=flow.frame(now);sound.frame(f);sound.frame(f)}
  sound.resume(flow.frame(0));flow.start(now);sound.action('open');tick()
  for(;now<100+ENTER_MS;now+=20)tick()
  tick()
  assert.deepEqual(events,['hinge','steps','steps','steps','pivot','pivot','fabric','sit'])
  const entryEnd=events.length
  flow.press(now);now+=190;tick()
  sound.action('release',flow.lift(now));tick()
  flow.press(now);now+=200;tick()
  sound.action('release',flow.lift(now));tick()
  assert.deepEqual(events.slice(entryEnd),['relax','strain','plop'])
  const releaseEnd=events.length
  const exit=now
  flow.finish(now);tick()
  for(;now<exit+SCULPT_AT_MS+6000;now+=20) tick()
  assert.equal(events.includes('flush'),false)
  now+=200;flow.confirm(now);tick()
  const tap=now
  for(now=tap+10;now<tap+CONFIRM_MS+100;now+=10) {
    tick()
    assert.equal(events.includes('flush'),false,'the lid needs a short settling beat before the water starts')
  }
  tick()
  assert.deepEqual(events.slice(releaseEnd),['wipe','wipe','wipe','pivot','quest','bloom','impact','result','fall','splash','lid','flush'])
})

test('tap to end the reading hold preserves a single splash, lid and flush on their original contacts',()=>{
  for(const height of [-1,0,1]){
    const {platform,events}=device(),pulses=[]
    const flow=createFlow(),sound=createSound(platform,strength=>pulses.push(strength))
    flow.start(0);flow.press(ENTER_MS);flow.lift(ENTER_MS+280);flow.finish(ENTER_MS+600)
    const tap=ENTER_MS+600+SCULPT_AT_MS,pace=clock.forHeight(height)
    flow.setStool({height,consistency:0},tap);flow.confirm(tap)
    const now=tap+pace.reportAt+clock.reportRollMs+150
    sound.resume(flow.frame(now))
    assert.ok(flow.skipReport(now))
    const out=clock.forHeight(0).returnAt
    for(const [ms,cue] of [[out,null],[clock.fallStart-1,null],[clock.fallStart,'fall'],
      [clock.contact-1,null],[clock.contact,'splash'],[clock.press,null],
      [clock.duration-1,null],[clock.duration,'lid'],[clock.duration+99,null],[clock.duration+100,'flush']]){
      const f=flow.frame(now+ms-out)
      sound.frame(f);sound.frame(f)
      assert.deepEqual(events.splice(0),cue ? [cue] : [])
    }
    assert.deepEqual(pulses,['medium','light'])
    sound.destroy()
  }
})

test('all heights keep the report, fall, splash, lid and tactile contacts on their actual display frame',()=>{
  for(const [height,offset] of [[-1,-1200],[0,0],[1,1200]]) {
    const {platform,events}=device(),pulses=[],heard=[]
    const flow=createFlow(),sound=createSound(platform,strength=>pulses.push([ms,strength]))
    let ms=0
    flow.start(0);flow.press(ENTER_MS);flow.lift(ENTER_MS+280);flow.finish(ENTER_MS+600)
    const tap=ENTER_MS+600+SCULPT_AT_MS
    flow.setStool({height,consistency:-1},tap)
    sound.resume(flow.frame(tap))
    flow.confirm(tap)
    for(;ms<=clock.duration+offset+clock.homeMs;ms+=2){
      const frame=flow.frame(tap+ms)
      sound.frame(frame);sound.frame(frame)
      for(const event of events.splice(0))heard.push([ms,event])
    }
    assert.deepEqual(heard,[[0,'bloom'],[770,'impact'],[6470+offset,'result'],[clock.fallStart+offset,'fall'],
      [clock.contact+offset,'splash'],[clock.duration+offset,'lid'],[clock.duration+offset+100,'flush']])
    assert.deepEqual(pulses,[[0,'light'],[770,'medium'],[clock.contact+offset,'medium'],[clock.duration+offset,'light']])
    sound.destroy()
  }
})

test('a stalled frame after the lid settles cannot start the flush late',()=>{
  const {platform,events}=device(),flow=createFlow(),sound=createSound(platform)
  flow.start(0);flow.press(ENTER_MS);flow.lift(ENTER_MS+280);flow.finish(ENTER_MS+600)
  const tap=ENTER_MS+600+SCULPT_AT_MS
  flow.confirm(tap)
  const close=tap+clock.duration
  sound.resume(flow.frame(close-1))
  sound.frame(flow.frame(close))
  sound.frame(flow.frame(close+clock.homeMs-1))
  sound.frame(flow.frame(close+clock.homeMs+20))
  assert.deepEqual(events,['lid'])
})

test('each wipe sounds once during its own swing, followed by a planted pivot and the reveal',()=>{
  const {platform,events}=device(),flow=createFlow(),sound=createSound(platform)
  const leave=ENTER_MS+600
  flow.start(0);flow.press(ENTER_MS);flow.lift(ENTER_MS+280)
  sound.resume(flow.frame(leave))
  flow.finish(leave)
  const heard=[]
  for(let ms=0;ms<=SCULPT_AT_MS;ms++) {
    const f=flow.frame(leave+ms)
    sound.frame(f);sound.frame(f)
    for(const name of events.splice(0))heard.push([name,ms])
  }
  assert.deepEqual(heard.map(([name])=>name),['wipe','wipe','wipe','pivot','quest'])
  const sweep=(beats.swingEnd-beats.swingStart)*EXIT_MS/3
  for(let i=0;i<3;i++){
    const start=beats.swingStart*EXIT_MS+i*sweep
    assert.ok(Math.abs(heard[i][1]-start)<=1)
  }
  assert.ok(Math.abs(heard[3][1]-riseClock.timeAtPose(.507))<=1)
  assert.ok(Math.abs(heard[4][1]-riseClock.timeAtPose(beats.revealStart))<=1)
})

test('an untouched return plays clothing, steps and lid once, including across a pause',()=>{
  const {platform,events}=device(),sound=createSound(platform)
  sound.resume({phase:'seated',progress:0})
  for(let i=0;i<=100;i++) {
    const frame={phase:'rewind',progress:i/100,phaseTime:2.6*i/100,showResult:false}
    sound.frame(frame);sound.frame(frame)
    if(i===75) {sound.suspend();sound.resume(frame)}
  }
  const home={phase:'idle',progress:0,phaseTime:0,showResult:false}
  sound.frame(home);sound.frame(home)
  assert.deepEqual(events,['fabric','pivot','pivot','steps','steps','steps','lid'])
})

test('empty return closes once at the home frame, with no water even after the settling interval',()=>{
  const {platform,events}=device(),flow=createFlow(),sound=createSound(platform)
  flow.start(0)
  const leave=ENTER_MS+100,home=leave+REWIND_MS
  flow.rewind(leave)
  sound.resume(flow.frame(home-400))
  sound.frame(flow.frame(home-1))
  assert.deepEqual(events,[])
  sound.frame(flow.frame(home));sound.frame(flow.frame(home+100));sound.frame(flow.frame(home+350))
  assert.deepEqual(events,['lid'])
})

test('slipper contacts follow the planted steps through both nonlinear camera shots',()=>{
  const {approach,departure}=require('../miniprogram/scene/camera')
  const {platform,events}=device(),flow=createFlow(),sound=createSound(platform)
  sound.resume(flow.frame(0));flow.start(0)
  for(const reverse of [false,true]){
    const begin=reverse ? ENTER_MS : 0
    if(reverse)flow.rewind(begin)
    const end=begin+(reverse ? REWIND_MS : ENTER_MS)
    let landed=0
    for(let now=begin;now<end;now++){
      const f=flow.frame(now)
      sound.frame(f)
      for(const cue of events.splice(0)){
        if(cue!=='steps' && cue!=='pivot')continue
        const gait=reverse ? departure(1-f.progress) : approach(f.progress)
        const contact=(reverse ? 4 : 3)*gait.walk+2*gait.turn
        landed++
        assert.ok(Math.abs(contact-landed)<.02, `${cue} at stride ${contact}`)
        assert.equal(cue,(reverse ? landed<=2 : landed>3) ? 'pivot' : 'steps')
      }
    }
    assert.equal(landed,5,'the last outward step is already outside the shot')
  }
})

test('the returning fabric rustles during the first lift of the actual gripped waistband',()=>{
  const {shot}=require('../miniprogram/scene/camera')
  for(const version of [8,9,12]) {
    const {platform,events}=device(),sound=createSound(platform)
    const flow=createFlow({version,phase:'rewind',time:4000,phaseAge:0,startedAt:0,
      seatedAt:3200,finishAt:4000,orbitBase:0,efforts:[]})
    sound.resume(flow.frame(0))
    let heard=false
    for(let t=4;t<1500;t+=4) {
      const f=flow.frame(t),count=events.length
      sound.frame(f)
      if(events.length===count || events.at(-1)!=='fabric')continue
      const {actor}=shot({...f,width:390,height:844})
      assert.ok(actor.grab>.999 && actor.lower>.9 && actor.lower<1)
      assert.equal(heard,false)
      heard=true
    }
    assert.ok(heard)
  }
})

test('pressure starts at 200 ms, loops for the held gesture and cuts off at release or swipe',()=>{
  const {platform,events,players}=device(),sound=createSound(platform)
  const seat=hold=>({phase:'seated',pressed:hold>0,hold})
  sound.resume(seat(0));sound.frame(seat(.12));sound.action('cancel');sound.frame(seat(0))
  sound.frame(seat(.199));assert.deepEqual(events,[])
  sound.frame(seat(.2));const effort=players[0]
  assert.equal(effort.loop,true)
  for(const seconds of [.3,1,3,25])sound.frame(seat(seconds))
  assert.deepEqual(events,['strain'])
  const before=effort.stops
  sound.action('cancel');sound.frame(seat(0))
  assert.equal(effort.stops,before+1)
  assert.equal(effort.loop,false)
  assert.equal(effort.volume,0)
  assert.equal(effort.destroyed,true)
  assert.deepEqual(events,['strain'])
  sound.frame(seat(.33))
  const next=players.at(-1)
  assert.notEqual(next,effort)
  assert.equal(next.loop,true)
  sound.action('release',330);sound.frame(seat(0))
  assert.deepEqual(events,['strain','strain','plop'])
  assert.equal(next.destroyed,true)
  assert.equal(players.at(-1).loop,false)
  assert.equal(players.at(-1).src,SOUND_FILES.plop)
  sound.frame(seat(1));sound.suspend();sound.resume(seat(.4));sound.frame(seat(.6))
  sound.frame(seat(0))
  assert.deepEqual(events,['strain','strain','plop','strain'])
})

test('a delayed native start after release stays silent even during a new hold',()=>{
  const players=[]
  const platform={createInnerAudioContext(){
    const player={
      onPlay(fn){this.started=fn},onEnded(fn){this.ended=fn},
      play(){this.paused=true},
      stop(){if(!this.paused)this.paused=true},
      destroy(){this.destroyed=true},
      startLate(){this.paused=false;this.started()}
    }
    players.push(player)
    return player
  }}
  const sound=createSound(platform)
  const held={phase:'seated',pressed:true,hold:.215}
  const up={phase:'seated',pressed:false,hold:0}
  sound.resume(up);sound.frame(held)
  const first=players[0]
  // Some bridges report an end during a loop boundary or while an
  // earlier one-shot assigned to the same context finishes unloading.
  first.ended()
  sound.action('release',220)
  const splash=players[1]
  assert.equal(first.volume,0)
  assert.equal(first.loop,false)
  assert.equal(first.destroyed,true)
  sound.frame(up);sound.frame(held)
  const second=players[2]
  second.startLate()
  // Model a backend where a pending play restores its original options.
  first.loop=true;first.volume=1;first.startLate()
  assert.ok(first.paused && !first.loop && !first.volume)
  assert.ok(!second.paused && second.loop && second.volume>0)
  assert.ok(!splash.destroyed && !splash.loop && splash.volume>0)
  sound.action('release',240)
  assert.ok(second.paused && second.destroyed)
  sound.destroy()
})

test('all paths out of a held gesture silence an uncooperative loop before retiring it',()=>{
  for(const exit of ['release','cancel','muted','suspend','standing','destroy']){
    const {platform,players,events}=device(),sound=createSound(platform)
    const held={phase:'seated',pressed:true,hold:1}
    sound.resume({phase:'seated',pressed:false,hold:0});sound.frame(held)
    const pressure=players[0], calls=[]
    pressure.stop=()=>{
      calls.push([pressure.volume,pressure.loop])
      throw Error('stop unavailable during decode')
    }
    if(exit==='release')sound.action('release',1020)
    if(exit==='cancel')sound.action('cancel')
    if(exit==='muted'){sound.setMuted(true);sound.setMuted(false);sound.frame(held)}
    if(exit==='suspend'){sound.suspend();sound.resume(held);sound.frame(held)}
    if(exit==='standing')sound.frame({phase:'exit',progress:0,phaseTime:0})
    if(exit==='destroy')sound.destroy()
    assert.deepEqual(calls,[[0,false]],exit)
    assert.equal(pressure.destroyed,true,exit)
    assert.deepEqual(events,exit==='release' ? ['strain','plop'] : ['strain'],exit)
    sound.destroy()
    assert.equal(calls.length,1,exit)
  }
})

test('the discovery cue plays once as light appears, without replay on resume or after a long skipped frame',()=>{
  const {platform,events}=device(),sound=createSound(platform)
  const exit=q=>({phase:'exit',progress:q,phaseTime:q*EXIT_MS/1000})
  sound.resume(exit(beats.turnEnd-.01))
  sound.frame(exit(beats.revealStart));sound.frame(exit(beats.riseEnd))
  sound.suspend();sound.resume(exit(beats.riseEnd));sound.frame(exit(beats.holdEnd))
  assert.deepEqual(events,['quest'])
  sound.resume(exit(beats.swingEnd));sound.frame(exit(beats.holdEnd))
  assert.deepEqual(events,['quest'])
})

test('shape changes click once per selection and still give tactile feedback when muted',()=>{
  const {platform,events}=device(),pulses=[],sound=createSound(platform,strength=>pulses.push(strength))
  sound.resume({phase:'sculpt'})
  sound.action('shape');sound.frame({phase:'sculpt'})
  sound.setMuted(true);sound.action('shape')
  assert.deepEqual(events,['stamp'])
  assert.deepEqual(pulses,['light','light'])
})

test('the calendar catches the sheet once and the return lands when the lid is fully down',()=>{
  const {platform,events}=device(),pulses=[],flow=createFlow()
  let ms=0
  const sound=createSound(platform,strength=>pulses.push([ms,strength]))
  sound.resume(flow.frame(0));flow.openCalendar(0)
  const heard=[]
  function tick(){
    const f=flow.frame(ms)
    sound.frame(f);sound.frame(f)
    for(const name of events.splice(0))heard.push([name,ms])
  }
  const {duration,returnMs,settleMs,flat,crack,emerge,catch:catchAt,close}=paperBeats
  for(;ms<=duration;ms++)tick()
  flow.finishCalendar(duration)
  for(;ms<=duration+returnMs+150;ms++)tick()
  const returning=q=>duration+returnMs-q*(returnMs-settleMs)/flat
  const expected=[['hinge',duration*crack],['paper-flight',duration*emerge],
    ['paper-unfold',duration*catchAt],['lid',duration*close],['paper-unfold',returning(.89)],
    ['hinge',returning(close)],['paper-flight',returning(catchAt)],['lid',returning(.02)]]
  assert.deepEqual(heard.map(([name])=>name),expected.map(([name])=>name))
  expected.forEach(([name,at],i)=>assert.ok(Math.abs(heard[i][1]-at)<=1,name+' at '+heard[i][1]))
  assert.deepEqual(pulses,[[duration*catchAt,'light']])
})

test('a slow final calendar frame that crosses directly into home still closes the lid once',()=>{
  const {platform,events}=device(),flow=createFlow(),sound=createSound(platform)
  flow.openCalendar(0);flow.finishCalendar(paperBeats.duration)
  const home=paperBeats.duration+paperBeats.returnMs
  sound.resume(flow.frame(home-41))
  sound.frame(flow.frame(home+4));sound.frame(flow.frame(home+50))
  assert.deepEqual(events,['lid'])
})

test('each holiday has a matching short signature within the main package sound allowance',()=>{
  let bytes=0
  for(const [holiday,name] of Object.entries({christmas:'frost-bells',spring:'courtyard-gong',valentine:'rose-duet'})){
    assert.equal(roomCues[festivalRooms[holiday]],name)
    bytes+=fs.statSync(path.join(__dirname,'../miniprogram',SOUND_FILES[name])).size
  }
  assert.ok(bytes<=60000,'holiday sounds exceed 60 kB')
})

test('room changes play the destination signature once, independent of direction, drag and frame rate',()=>{
  assert.equal(roomCues.length,names.length)
  assert.equal(new Set(roomCues).size,names.length)
  const {platform,events,players}=device(),sound=createSound(platform)
  sound.resume({phase:'idle',progress:0})
  for(let i=0;i<31;i++)sound.frame({phase:'idle',progress:0,roomId:0,roomDrag:i/60})
  sound.action('room',0,1)
  assert.deepEqual(events,[])
  for(let id=0;id<roomCues.length;id++){
    const direction=id%2?1:-1
    sound.action('room',direction,id);sound.action('room',direction,id)
    assert.deepEqual(events.slice(id),[roomCues[id]])
  }
  assert.equal(players.length,1)
  sound.action('room',-1)
  assert.equal(events.at(-1),'room-prev')
  assert.equal(players.length,2)
})

test('home fixture jump and landing leave headroom for the room sound and tap once even in mute',()=>{
  const {platform,events,players}=device(),taps=[],sound=createSound(platform,strength=>taps.push(strength))
  sound.resume({phase:'idle'})
  sound.action('fixture-launch');sound.action('fixture-land');sound.action('room',1,1)
  assert.deepEqual(events,['fixture-launch','fixture-land',roomCues[1]])
  assert.deepEqual(taps,['light'])
  assert.equal(players.length,2)
  assert.ok(players.every(voice=>voice.volume<=.60))
  sound.setMuted(true)
  sound.action('fixture-launch');sound.action('room',1,2);sound.action('fixture-land')
  assert.deepEqual(taps,['light','light'])
  sound.resume({phase:'seated'});sound.action('room',1,3)
  assert.deepEqual(taps,['light','light','light'])
  assert.equal(events.length,3)
  sound.suspend();sound.action('fixture-land')
  assert.equal(taps.length,3)
})

test('muting persists, backgrounding stops every voice and resuming a receipt does not replay it',()=>{
  const {platform,events,players}=device(),sound=createSound(platform)
  sound.action('open');sound.action('release',1950)
  sound.setVolume(.25)
  assert.ok(players.every(p=>p.volume>0 && p.volume<=.25))
  sound.setMuted(true)
  assert.ok(players.every(p=>p.stops>0))
  sound.action('open')
  const reopened=createSound(platform)
  assert.equal(reopened.muted,true)
  reopened.action('open');reopened.action('stamp');assert.equal(events.length,2)
  sound.setMuted(false)
  sound.suspend()
  sound.action('release',2000);sound.action('room',1,3);sound.action('stamp')
  const closed={phase:'summary',showResult:true,phaseTime:.6,progress:.7}
  sound.frame(closed);sound.resume(closed);sound.frame(closed)
  assert.deepEqual(events,['hinge','plop'])
  sound.destroy();sound.resume();sound.action('open')
  assert.ok(players.every(p=>p.destroyed))
  assert.equal(events.length,2)
})

test('a skipped animation frame drops stale foley instead of playing a burst',()=>{
  const {platform,events}=device(),sound=createSound(platform)
  sound.resume({phase:'idle',progress:0})
  sound.frame({phase:'enter',phaseTime:2.95,progress:.855})
  assert.deepEqual(events,[])
  sound.frame({phase:'enter',phaseTime:3.18,progress:.922})
  assert.deepEqual(events,['sit'])
})

test('seat contact starts one sound as weight reaches the seat, including across a skipped final frame',()=>{
  const {entryTimeAtPose}=require('../miniprogram/entry-timing')
  const {shot}=require('../miniprogram/scene/camera')
  const {pose}=require('../miniprogram/scene/anatomy')
  const contact=entryTimeAtPose(.938)
  for(const next of [contact+1,ENTER_MS+20,ENTER_MS+400]){
    const {platform,events}=device(),sound=createSound(platform),flow=createFlow()
    flow.start(0)
    sound.resume(flow.frame(contact-1))
    const f={...flow.frame(contact),width:390,height:844}
    assert.ok(Math.abs(pose(shot(f).actor,f).hip[1]-69)<1)
    sound.frame(flow.frame(next))
    sound.frame(flow.frame(next+12))
    assert.deepEqual(events,next<ENTER_MS+200?['sit']:[])
  }
})

function readWav(file) {
  const b=fs.readFileSync(file)
  assert.equal(b.toString('ascii',0,4),'RIFF')
  assert.equal(b.toString('ascii',8,16),'WAVEfmt ')
  assert.equal(b.readUInt16LE(20),1);assert.equal(b.readUInt16LE(22),1)
  assert.equal(b.readUInt32LE(24),22050);assert.equal(b.readUInt16LE(34),16)
  assert.equal(b.toString('ascii',36,40),'data')
  assert.equal(b.readUInt32LE(40),b.length-44)
  let peak=0,energy=0
  for(let i=44;i<b.length;i+=2){
    const s=b.readInt16LE(i)
    peak=Math.max(peak,Math.abs(s));energy+=s*s
  }
  assert.ok(peak>3000&&peak<32767,'silent or clipped PCM in '+file)
  assert.ok(Math.sqrt(energy/((b.length-44)/2))>250,'insufficient audible signal in '+file)
  assert.ok(Math.abs(b.readInt16LE(44))<4 && Math.abs(b.readInt16LE(b.length-2))<4,'unfaded endpoint in '+file)
  return createHash('sha256').update(b).digest('hex')
}

test('all shipped local cues and audition mixes are distinct, decodable PCM with peak headroom',()=>{
  const root=path.resolve(__dirname,'..')
  const hashes=Object.values(SOUND_FILES).map(file=>readWav(path.join(root,'miniprogram',file)))
  for(const name of ['sound-demo.wav','room-sounds.wav','effort-audition.wav','paper-audition.wav'])
    hashes.push(readWav(path.join(root,'previews/v2',name)))
  assert.equal(new Set(hashes).size,hashes.length)
})
