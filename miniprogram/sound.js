const { EXIT_MS, EFFORT_MS } = require('./flow')
const { entryPace } = require('./entry-timing')
const { beats, riseClock } = require('./exit-beats')
const { paperBeats } = require('./calendar-paper-clock')

// A short foreground cue can overlap the water or the receipt's music without
// allocating a native player for every sound. Gains are mixed for a phone speaker.
const cues = {
  hinge: ['motion', .63], lid: ['motion', .71], steps: ['feet', .51], pivot: ['feet', .34],
  fabric: ['motion', .32], sit: ['feet', .69],
  strain: ['pressure', .31], relax: ['hands', .26], plop: ['water', .80], wipe: ['motion', .27],
  quest: ['accent', .53], bloom: ['accent', .51], impact: ['motion', .64], fall: ['motion', .39],
  splash: ['water', .74], flush: ['water', .43], result: ['accent', .54], stamp: ['motion', .45],
  'room-next': ['motion', .38], 'room-prev': ['motion', .38],
  'fixture-launch': ['motion', .30], 'fixture-land': ['motion', .42],
  'paper-flight': ['hands', .37], 'paper-unfold': ['hands', .43]
}
const roomCues = ['enamel-rack','coastal-ceramic','corner-slippers','brass-latch','courtyard-leaves',
  'roof-rain','wide-key','arched-pipe','night-refill','tea-bamboo','laundry-drum',
  'frost-bells','courtyard-gong','rose-duet']
const roomMix = [.40,.42,.42,.39,.38,.45,.36,.37,.41,.40,.42,.36,.39,.40]
roomCues.forEach((sound, id) => {cues[sound] = ['accent', roomMix[id]]})
const SOUND_FILES = Object.freeze(Object.keys(cues).reduce((files,name)=>{
  files[name]='/assets/'+name+'.wav'
  return files
},{}))
const MUTE_KEY = 'dundun.sound.muted.v1'
const summit=require('./summit-clock')
const stroke=(beats.swingEnd-beats.swingStart)/3
const seatContact=.938
const calendarContacts=[
  [paperBeats.crack,'hinge',.35], [paperBeats.emerge,'paper-flight',1],
  [paperBeats.catch,'paper-unfold',1,'light'], [paperBeats.close,'lid',.29]
]
const returnContacts=[
  [.89,'paper-unfold',.61], [paperBeats.close,'hinge',.32],
  [paperBeats.catch,'paper-flight',.72], [.02,'lid',.47]
]
const timeline = {
  // Individual landings follow the ankle tracks. The quieter last two
  // contacts are the sole turning in place beside the toilet.
  enter: [[.205784,'steps',.54],[.244216,'steps',.77],[.283593,'steps'],[.345,'pivot',.69],
    [.445,'pivot',.81],[.496,'fabric'],[seatContact,'sit']],
  rewind: [[.122,'fabric',.82],[.6225,'pivot',.79],[.69,'pivot',.62],
    [.74548,'steps',.82],[.775,'steps',.58],[.80452,'steps',.36]],
  exit: [
    ...[.94,.78,.60].map((volume,i)=>[beats.swingStart+i*stroke,'wipe',volume]),
    [.507,'pivot',.8],[beats.revealStart,'quest',1]
  ]
}

function createSound(platform, pulse) {
  const voices = new Map(), lanes = new Map()
  // These short clips otherwise keep replacing the footsteps and lid files
  // at the exact instants where the character pivots, bends and sits down.
  const entryClips = ['pivot','fabric','sit']
  let prepared=false, nextClip=0, nextWarmAt=0
  let muted = false, volume = 1, active = true, disposed = false
  let lastFrame = null, soundedPress = false, lastRoom
  try { muted = platform.getStorageSync(MUTE_KEY) === true } catch (_) {}

  function silenceLoop(player) {
    // The audio bridge can accept play() while the file is still loading.
    // Shut off the signal and repetition even if stop() hasn't taken effect.
    try { player.volume=0 } catch (_) {}
    try { player.loop=false } catch (_) {}
    try { player.stop() } catch (_) {}
  }
  function releaseLoop() {
    const voice=voices.get('pressure')
    if(!voice)return
    voices.delete('pressure')
    lanes.delete('pressure')
    silenceLoop(voice.player)
    // Never hand a context with a queued native loop to the next gesture.
    try { voice.player.destroy() } catch (_) {}
  }
  function stopAll() {
    releaseLoop()
    for (const voice of lanes.values()) {
      try { voice.player.stop() } catch (_) {}
    }
    lanes.clear()
  }
  function stopStrain() {
    if (!soundedPress) return
    soundedPress = false
    releaseLoop()
  }
  function voiceFor(key) {
    let voice=voices.get(key)
    if(!voice) {
      try {
        voice={player:platform.createInnerAudioContext(),src:'',gain:0,loop:null,volume:null}
        const player=voice.player
        // Free a finished lane even on clients with a small context pool.
        // A delayed ended callback must not release a newer playing clip.
        if(player.onEnded)player.onEnded(()=>{
          if(voices.get('pressure')===voice || player.paused===false || player.src!==voice.src)return
          for(const [lane,current] of lanes)if(current===voice)lanes.delete(lane)
        })
      } catch (error) {
        // Leave every playing lane alone. A client with a small native
        // player limit can reclaim a silent preloaded voice for a new lane.
        if(entryClips.includes(key))throw error
        const activeVoices=new Set(lanes.values())
        for(const [oldKey,available] of voices)if(!activeVoices.has(available)){
          voices.delete(oldKey);voice=available;break
        }
        if(!voice)throw error
      }
      voices.set(key,voice)
    }
    return voice
  }
  function setFile(voice,name) {
    if(voice.src!==SOUND_FILES[name]) {
      voice.player.src=SOUND_FILES[name]
      voice.src=SOUND_FILES[name]
    }
  }
  function prepareEntry() {
    if(!active || disposed)return
    prepared=true
    if(muted)return
    for(const name of ['hinge','steps']) {
      const lane=cues[name][0]
      if(voices.has(lane))continue
      try {setFile(voiceFor(lane),name)} catch (_) {}
    }
  }
  function warmHome(f) {
    if(!prepared || nextClip===entryClips.length || muted || f.time<nextWarmAt || f.phaseTime<.20)return
    nextWarmAt=f.time+.15
    const name=entryClips[nextClip++]
    try {setFile(voiceFor(name),name)} catch (_) { /* Use the shared lane on this device. */ }
  }
  function applyVolume(voice) {
    const next=volume*voice.gain
    if(voice.volume!==next){voice.player.volume=next;voice.volume=next}
  }
  function play(name, gain=1, strength, lateMs=0) {
    if (!active || disposed) return
    if (strength && pulse) pulse(strength,lateMs)
    if (muted || !volume) return
    const [lane,mix] = cues[name]
    try {
      const cached=voices.get(name)
      const voice=cached && cached.src===SOUND_FILES[name] ? cached : voiceFor(lane)
      const player = voice.player
      const previous=lanes.get(lane)
      if (previous) previous.player.stop()
      const loop=name==='strain'
      if(loop && player.onPlay)player.onPlay(()=>{
        // A late callback belongs to the retired context, never a new press.
        if(voices.get('pressure')!==voice)silenceLoop(player)
      })
      setFile(voice,name)
      voice.gain = gain * mix
      if(voice.loop!==loop){player.loop=loop;voice.loop=loop}
      applyVolume(voice)
      const pending = player.play()
      lanes.set(lane,voice)
      if (pending && typeof pending.catch === 'function') pending.catch(()=>{})
    } catch (_) {
      if(name==='strain')releaseLoop()
    }
  }
  function frame(f,interacting=false) {
    if (!active || disposed || !f) return
    if(f.phase==='idle' && !interacting)warmHome(f)
    const prev = lastFrame
    lastFrame = f
    if (!prev) return
    const pace=entryPace(f.timingVersion)
    const marks = timeline[f.phase]
    if (marks) {
      const from = prev.phase === f.phase ? prev.progress : 0
      const duration = f.progress > 0 && f.phaseTime > 0 ? f.phaseTime / f.progress
        : (f.phase === 'enter' ? pace.enterMs : EXIT_MS) / 1000
      for (const [pose,name,gain] of marks) {
        const at=name==='sit' && !f.pacedEntry ? .912 : pose
        if(from>=at || f.progress<at)continue
        let late=(f.progress-at)*duration
        if(f.pacedEntry && f.phase==='enter')late=f.phaseTime-pace.timeAtPose(at)/1000
        if(f.pacedEntry && f.phase==='rewind')late=f.phaseTime-
          pace.rewindMs*(1-pace.timeAtPose(1-at)/pace.enterMs)/1000
        if(f.phase==='exit' && f.timingVersion>=11)late=f.phaseTime-riseClock.timeAtPose(at)/1000
        // Drop stale footsteps/rubs when a busy frame skips over them.
        const timely=late<(name==='steps' || name==='pivot' ? .075 : name==='sit' ? .24 : .15)
        if (timely)play(name,gain,name==='sit' ? 'medium' : undefined,late*1000)
      }
    }
    // A slow drawing frame can cross both the seat contact and the end of
    // the faster entry shot. Keep the impact and subsequent hum together.
    if(f.phase==='seated' && f.pacedEntry && prev.phase==='enter' && prev.progress<seatContact) {
      const lateMs=f.phaseTime*1000+pace.enterMs-pace.timeAtPose(seatContact)
      if(lateMs<240)play('sit',1,'medium',lateMs)
    }
    if(f.phase==='idle' && prev.phase==='rewind' && f.phaseTime<.15)
      play('lid',.82,'light',f.phaseTime*1000)
    if (f.phase!=='seated' || !f.pressed || f.hold<prev.hold) stopStrain()
    if (f.phase==='seated' && f.pressed && !soundedPress && f.hold*1000>=EFFORT_MS) {
      soundedPress=true
      play('strain',1,'light',f.hold*1000-EFFORT_MS)
    }
    if (f.phase==='confirm' && prev.phase!=='confirm' && f.phaseTime<.15)
      play('bloom',1,'light',f.phaseTime*1000)
    if(f.timingVersion>=12 && (f.phase==='confirm' || f.phase==='summary')) {
      // Flow converts every mountain height to these same source beats.
      // The closing contact and water valve are separate, frame-driven
      // events so suspending, skipping the report or resuming cannot queue FX.
      const ms=f.phaseTime*1000+(f.phase==='summary' ? summit.duration : 0)
      const before=prev.phase==='summary' ? summit.duration+prev.phaseTime*1000 :
        prev.phase==='confirm' ? prev.phaseTime*1000 : 0
      const at=(mark,name,gain,strength)=>{
        const lateMs=ms-mark
        if(before<mark && lateMs>=0 && lateMs<150)play(name,gain,strength,lateMs)
      }
      at(summit.launchMs+summit.summitBeats.impact*summit.summitBeats.durationMs,'impact',1,'medium')
      at(summit.launchMs+summit.summitBeats.reportIn*summit.summitBeats.durationMs,'result')
      at(summit.fallStart,'fall')
      at(summit.contact,'splash',1,'medium')
      at(summit.duration,'lid',1,'light')
      at(summit.duration+100,'flush')
    }
    if(f.phase==='calendarLid' && f.paperReturning) {
      const before=prev.paperReturning ? prev.progress : 1
      for(const [at,name,gain,strength] of returnContacts){
        const late=(at-f.progress)*(paperBeats.returnMs-paperBeats.settleMs)/paperBeats.flat
        if(before>at && late>=0 && late<200)play(name,gain,strength,late)
      }
    }else if(f.phase==='calendarLid') {
      const before=prev.phase===f.phase ? prev.progress : 0
      for(const [at,name,gain,strength] of calendarContacts) {
        const late=(f.progress-at)*paperBeats.duration
        if(before<at && late>=0 && late<200)play(name,gain,strength,late)
      }
    }
    if (f.phase==='idle' && prev.phase==='calendarLid' && prev.paperReturning &&
        prev.progress>.02 && f.phaseTime<.10)play('lid',.47)
    if (!(f.timingVersion>=12) && !prev.showResult && f.showResult) {
      play('flush',1,'light',f.phase==='summary' ? (f.phaseTime||0)*1000 : 0)
      play('result')
    }
  }
  function action(name, value, roomId) {
    if (!active || disposed) return
    if (name==='open') play('hinge',1,'light')
    if (name==='fixture-launch') play('fixture-launch')
    if (name==='fixture-land') play('fixture-land',1,'light')
    if (name==='shape') play('stamp',1,'light')
    if (name==='visitor' && Number.isInteger(roomId) && roomCues[roomId]) play(roomCues[roomId],.72)
    if (name==='petals') play(value==='start'?'rose-duet':value==='end'?'tea-bamboo':'stamp',value==='flow'?.55:.8,'light')
    if (name==='cancel') stopStrain()
    if (name==='release' && Number.isFinite(value) && value>=0) {
      stopStrain()
      if(value>=EFFORT_MS)play('plop',1,'medium')
      else play('relax')
    }
    if (name==='room' && (value===1 || value===-1)) {
      if (roomId != null && roomId===lastRoom) return
      lastRoom = roomId
      if (Number.isInteger(roomId) && roomCues[roomId]) {
        play(roomCues[roomId],1,lastFrame && lastFrame.phase==='seated' ? 'light' : undefined)
      } else play(value===1 ? 'room-next' : 'room-prev',1,'light')
    }
  }
  return {
    frame, action, prepareEntry,
    get muted() { return muted },
    readMuted() {
      try { muted=platform.getStorageSync(MUTE_KEY)===true } catch (_) {}
      if(muted)stopAll()
      return muted
    },
    setMuted(value) {
      muted = Boolean(value)
      if (muted) stopAll()
      try { platform.setStorageSync(MUTE_KEY,muted) } catch (_) {}
      return muted
    },
    setVolume(value) {
      if (!Number.isFinite(value)) return
      volume = Math.max(0,Math.min(1,value))
      for (const voice of lanes.values()) {
        try { applyVolume(voice) } catch (_) {}
      }
    },
    resume(f) {
      if (disposed) return
      active = true
      lastFrame = f || null
      soundedPress = Boolean(f && f.pressed)
    },
    suspend() {
      active = false
      if(pulse && pulse.cancelPending)pulse.cancelPending()
      lastFrame = null
      soundedPress = false
      stopAll()
    },
    destroy() {
      disposed = true
      if(pulse && pulse.cancelPending)pulse.cancelPending()
      stopAll()
      for (const {player} of voices.values()) {
        try { player.destroy() } catch (_) {}
      }
      voices.clear()
    }
  }
}

module.exports = { createSound, SOUND_FILES, roomCues }
