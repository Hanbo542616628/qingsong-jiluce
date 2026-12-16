const { EXIT_MS, beats, riseClock, SCULPT_AT_MS, CONFIRM_MS, closingForVersion } = require('./exit-beats')
const { EFFORT_MS } = require('./services/rules')
const { festivalAt, restoreFestival } = require('./services/festivals')
const { ENTER_MS, ORIGINAL_ENTER_MS, entryPace, emptyReturnClock } = require('./entry-timing')
const {restoreDeparture}=require('./scene/seat-departure')
const CLOSE_MS = Math.round(EXIT_MS * beats.lidClosed)
const RETURN_MS = 900
const summit = require('./summit-clock')
const {paperBeats,returnProgress}=require('./calendar-paper-clock')
const CURRENT_VERSION = 12
const timing = {
  1: { enter: 2400, exit: 2800, close: 2408 },
  2: { enter: ORIGINAL_ENTER_MS, exit: 4300, close: 3784 },
  3: { enter: ORIGINAL_ENTER_MS, exit: EXIT_MS, close: CLOSE_MS },
  4: { enter: ORIGINAL_ENTER_MS, exit: SCULPT_AT_MS, close: SCULPT_AT_MS },
  5: { enter: ORIGINAL_ENTER_MS, exit: SCULPT_AT_MS, close: SCULPT_AT_MS },
  6: { enter: ORIGINAL_ENTER_MS, exit: SCULPT_AT_MS, close: SCULPT_AT_MS },
  7: { enter: ORIGINAL_ENTER_MS, exit: SCULPT_AT_MS, close: SCULPT_AT_MS },
  8: { enter: entryPace(8).enterMs, exit: SCULPT_AT_MS, close: SCULPT_AT_MS },
  9: { enter: ENTER_MS, exit: SCULPT_AT_MS, close: SCULPT_AT_MS },
  10: { enter: ENTER_MS, exit: SCULPT_AT_MS, close: SCULPT_AT_MS },
  11: { enter: ENTER_MS, exit: SCULPT_AT_MS, close: SCULPT_AT_MS },
  12: { enter: ENTER_MS, exit: SCULPT_AT_MS, close: SCULPT_AT_MS }
}
const confirmDuration=version=>version<6 ? 900 : closingForVersion(version).duration

const neutral = { height:0, consistency:-1 }
const bounded = n => Math.max(-1,Math.min(1,n))
const nearest = n => n <= -.5 ? -1 : n >= .5 ? 1 : 0
const stepped = s => ({height:nearest(s.height),consistency:nearest(s.consistency)})
const validShape = s => s && Number.isFinite(s.height) && Number.isFinite(s.consistency)

// Animation time pauses in the background. Session time always uses wall time.
function createFlow(saved) {
  const restored = saved && timing[saved.version] && Number.isInteger(saved.version) &&
    ['enter','seated','rewind','empty','exit','sculpt','confirm','summary'].includes(saved.phase)
  // An in-flight closing shot and an already-saved receipt keep the exact end
  // time of the version in which the user swiped down.
  // Earlier versions displayed a message after an untouched downswipe.
  // Resume those unfinished visits at the seated end of the return shot.
  const legacyEmpty=restored && saved.phase==='empty'
  let phase = legacyEmpty ? 'rewind' : restored ? saved.phase : 'idle'
  let alignedReturn=Boolean(restored && saved.version>=11 && saved.phase==='rewind' && saved.alignedReturn)
  const migratingEditor = restored && saved.version===4 && !['confirm','summary'].includes(phase)
  const keepVersion=restored && (saved.version<4 || ['enter','rewind','confirm','summary'].includes(saved.phase))
  // Older interactive exits already migrated to the version-10 closing
  // sequence. Preserve its linear rise clock if it was saved mid-turn.
  const oldRise=restored && saved.phase==='exit' && saved.version<CURRENT_VERSION
  let version = keepVersion ? saved.version : oldRise ? Math.max(10,saved.version) : CURRENT_VERSION
  let anchor = null
  let animationBase = restored ? saved.time : 0
  let paused = false
  let phaseAt = restored && !legacyEmpty ? animationBase - saved.phaseAge : animationBase
  let orbitBase = restored ? saved.orbitBase : 0
  let paperReturning=false
  let startedAt = restored ? saved.startedAt : null
  let visitFestival = restored ? restoreFestival(saved.festival, startedAt) : null
  let finishAt = restored ? saved.finishAt : null
  let departure=(phase==='exit' || phase==='rewind') && restored ? restoreDeparture(saved.departure) : null
  let seatedAt = restored ? saved.seatedAt : null
  let efforts = restored ? saved.efforts.slice() : []
  let hasPressed = Boolean(restored && (saved.hasPressed || efforts.length))
  let bestMs = efforts.reduce((best, value) => Math.max(best, value), 0)
  let totalMs = efforts.reduce((total, value) => total + value, 0)
  let heldAt = null
  let lastSeatInput = restored && Number.isFinite(saved.lastSeatInput) ? saved.lastSeatInput : (restored ? animationBase : 0)
  let interruptedAt = restored && Number.isFinite(saved.interruptedAt) ? saved.interruptedAt : -Infinity
  let interruptedSeconds = restored ? saved.interruptedSeconds || 0 : 0
  let releaseHoldMs = restored && Number.isFinite(saved.releaseHoldMs) ? saved.releaseHoldMs : 0
  let releasedAt = restored && Number.isFinite(saved.releasedAt) ? saved.releasedAt : -Infinity
  let impactedAt = restored && Number.isFinite(saved.impactedAt) ? saved.impactedAt : -Infinity
  let dismissed = false
  let sculptTouched = Boolean(restored && (saved.sculptTouched || (migratingEditor && saved.sculptReady)))
  let hintStoppedAt=restored && Number.isFinite(saved.hintStoppedAt) ? saved.hintStoppedAt : -Infinity
  let hintPhaseTime=restored && Number.isFinite(saved.hintPhaseTime) ? saved.hintPhaseTime : 0
  // Measured in the editor's clock, including a partially released hint.
  // Keep this small piece of the camera state across backgrounding as well.
  let sculptAnchor=restored && saved.sculptAnchor || null
  let selected = restored && validShape(saved.stool) && (!migratingEditor || saved.sculptReady)
    ? stepped(saved.stool) : {...neutral}
  if(restored && version===12 && (saved.finaleTiming || 1)<6 && (phase==='confirm' || phase==='summary')) {
    const sourceAge=summit.resumeFinaleAge(phase,saved.phaseAge,saved.finaleTiming)
    if(phase==='confirm' && !sculptAnchor)sculptAnchor={time:(animationBase-sourceAge)/1000,hint:null}
    const elapsed=phase==='confirm' ? summit.forHeight(selected.height).timeAtSource(sourceAge) : sourceAge
    phaseAt=animationBase-elapsed
  }
  let shapeFrom = selected, shapeAim = selected, shapeAt = 0, shapeDuration = 0

  function currentShape(t) {
    const left = shapeDuration ? Math.max(0,1-(t-shapeAt)/shapeDuration) ** 2 : 0
    if (!left) return shapeAim
    return {
      height:shapeAim.height+(shapeFrom.height-shapeAim.height)*left,
      consistency:shapeAim.consistency+(shapeFrom.consistency-shapeAim.consistency)*left
    }
  }

  function aimShape(value,t) {
    const next={height:bounded(value.height),consistency:bounded(value.consistency)}
    if (next.height===shapeAim.height && next.consistency===shapeAim.consistency) return
    shapeFrom=currentShape(t)
    shapeAim=next
    shapeAt=t
    const travel=Math.max(Math.abs(next.height-shapeFrom.height),Math.abs(next.consistency-shapeFrom.consistency))
    shapeDuration=60+Math.min(1,travel)*185
  }

  function time(now) {
    if (anchor === null) anchor = now
    const t=animationBase + (paused ? 0 : Math.max(0, now - anchor))
    // The still behind the calendar and the first frame on return must
    // show the same camera bearing and decor even after a long read.
    return phase==='calendarLid' && !paperReturning ? Math.min(t,phaseAt+paperBeats.duration) : t
  }

  function orbit(t) {
    return orbitBase + ((phase === 'idle' || phase === 'summary' || phase === 'calendarLid') ? t - phaseAt : 0)
  }

  function noteSeatInput(t) {
    if (phase!=='seated') return
    const idleSeconds=(t-lastSeatInput)/1000
    if (heldAt===null && idleSeconds>=10) {
      interruptedAt=t
      interruptedSeconds=idleSeconds
    }
    lastSeatInput=t
  }

  function returnToIdle(t) {
    orbitBase = orbit(t)
    paperReturning=false
    phase = 'idle'
    phaseAt = t
    startedAt = finishAt = seatedAt = heldAt = null
    visitFestival = null
    efforts = []
    bestMs = totalMs = 0
    hasPressed = dismissed = false
    departure=null
  }

  function advance(now) {
    const t = time(now)
    if(phase==='calendarLid' && paperReturning && t-phaseAt>=paperBeats.returnMs)
      returnToIdle(phaseAt+paperBeats.returnMs)
    const { enter: enterMs, exit: exitMs } = timing[version]
    if (phase === 'enter' && t - phaseAt >= enterMs) {
      phase = 'seated'
      phaseAt += enterMs
      lastSeatInput=phaseAt
      interruptedAt=-Infinity
      seatedAt = now - (t - phaseAt)
    }
    const lead=departure ? departure.duration : 0
    if (phase === 'exit' && t - phaseAt >= lead+exitMs) {
      phase = version>=4 ? 'sculpt' : 'summary'
      phaseAt += lead+exitMs
      departure=null
    }
    if (phase === 'confirm') {
      const confirmMs=version>=12 ? summit.forHeight(selected.height).duration : confirmDuration(version)
      if(t-phaseAt>=confirmMs) {
        phase='summary'
        phaseAt+=confirmMs
      }
    }
    if (phase === 'rewind') {
      const duration=alignedReturn ? emptyReturnClock.duration : entryPace(version).rewindMs
      if(t-phaseAt>=lead+duration)returnToIdle(phaseAt+lead+duration)
    }
    if (phase === 'summary' && dismissed && t - phaseAt >= (version>=12 ? summit.homeMs : RETURN_MS)) {
      returnToIdle(t)
    }
    return t
  }

  function frame(now = Date.now()) {
    const t = advance(now)
    const phaseAge=t-phaseAt
    const elapsedShot=departure ? Math.max(0,phaseAge-departure.duration) : phaseAge
    const timedReturn=phase==='rewind' && alignedReturn
    // Store elapsed time in drafts. The camera, report, audio and haptics
    // all consume a single authored pose clock, even after a background pause.
    let age=elapsedShot
    if(timedReturn)age=emptyReturnClock.sourceTime(elapsedShot)
    const finale=phase==='confirm' && version>=12 ? summit.forHeight(selected.height) : null
    if(finale)age=finale.sourceTime(elapsedShot)
    const { enter: enterMs, exit: exitMs, close: closeMs } = timing[version]
    const closed = phase === 'summary' || (version<4 && phase==='exit' && age>=closeMs)
    let end = finishAt === null ? now : finishAt
    if (finishAt !== null && phase!=='rewind') end += phase === 'exit' ? Math.min(phaseAge,closeMs) : closeMs
    const departing = phase==='rewind' || phase==='exit'
    const seatedClock = departing ? finishAt + phaseAge : now
    const numbTime = phase === 'seated' || departing ? Math.max(0, seatedClock - seatedAt - 300000) / 1000 : 0
    let progress = 0
    const pace=entryPace(version)
    const reverseSourceMs=phase==='rewind' && version>=8 ?
      (timedReturn ? emptyReturnClock.entryTime(elapsedShot) : enterMs*(1-age/pace.rewindMs)) : undefined
    if (phase === 'calendarLid') progress = paperReturning ? returnProgress(age) : Math.min(1, age / summit.calendarLidMs)
    if (phase === 'enter') progress = version>=8 ? pace.poseAtTime(age) : age/enterMs
    if (phase === 'rewind') progress = version>=8
      ? 1-pace.poseAtTime(reverseSourceMs) : age/pace.rewindMs
    if (phase === 'summary') progress = Math.min(1, age / (version>=12 ? summit.homeMs : RETURN_MS))
    if (phase === 'confirm') progress = age / confirmDuration(version)
    if (phase === 'exit' && version >= 3) progress = version>=11 ? riseClock.poseAtTime(age) : age/EXIT_MS
    if (phase === 'exit' && version < 3) {
      progress = age < closeMs ? age * beats.lidClosed / closeMs
        : beats.lidClosed + (1 - beats.lidClosed) * (age - closeMs) / (exitMs - closeMs)
    }
    const session=closed ? {startedAt,endedAt:end,effortsMs:efforts} : null
    if (session && version>=4) session.stool=version===4 ? {...selected} : {...selected,edition:version>=7 ? 3 : 2}
    return {
      canSkipReport:!!finale && !paused && finale.reading(elapsedShot),
      summitReport:phase==='confirm' && version>=12 &&
        age>=summit.launchMs+summit.summitBeats.reportIn*summit.summitBeats.durationMs &&
        age<summit.launchMs+summit.summitBeats.reportGone*summit.summitBeats.durationMs,
      phase, paperReturning, time: t / 1000, phaseTime: age / 1000, orbitTime: orbit(t) / 1000,
      festival: phase === 'idle' || phase === 'calendarLid' ? festivalAt(now) : visitFestival,
      departure,departureAge:phaseAge,reverseSourceMs,
      progress, timingVersion:version, pacedEntry:version>=8, interactiveStool:version>=4, visibleClosure:version>=6,
      sculptHint:phase==='sculpt' && !sculptTouched, stool:currentShape(t),
      hintRelease:t-hintStoppedAt<180 ? {at:hintPhaseTime,age:(t-hintStoppedAt)/1000} : null,
      sculptAnchor:phase==='confirm' ? sculptAnchor : null,
      hasPressed,
      stoolSelection:stepped(shapeAim), heightMotion:t<shapeAt+shapeDuration ? Math.sign(shapeAim.height-shapeFrom.height) : 0,
      elapsed: startedAt === null ? 0 : Math.max(0, end - startedAt) / 1000,
      pressed: heldAt !== null, hold: heldAt === null ? 0 : Math.max(0, now - heldAt) / 1000,
      releaseHoldMs, release: Math.max(0, 1 - (t - releasedAt) / 700),
      idleSeatSeconds:phase==='seated' && heldAt===null ? (t-lastSeatInput)/1000 : 0,
      idleInterrupted:t-interruptedAt<280 ? {seconds:interruptedSeconds,age:(t-interruptedAt)/1000} : null,
      impact: Math.max(0, 1 - (t - impactedAt) / 650),
      numb: numbTime > 0, numbTime,
      effortCount: efforts.length, bestMs, meanMs: efforts.length ? totalMs / efforts.length : 0,
      session,
      showResult: closed
    }
  }

  function leaveSeat(now,rewindOnly,visiblePose) {
    const t=advance(now)
    if(phase!=='seated' || paused || (rewindOnly && hasPressed))return false
    noteSeatInput(t)
    heldAt=null
    finishAt=now
    departure=restoreDeparture(visiblePose)
    phaseAt=t
    phase=hasPressed ? 'exit' : 'rewind'
    alignedReturn=phase==='rewind' && version>=11
    if(hasPressed)version=CURRENT_VERSION
    return true
  }

  return {
    get phase(){return phase},
    frame,
    openCalendar(now=Date.now()) {
      const t=advance(now)
      if (phase!=='idle' || paused) return false
      orbitBase=orbit(t)
      phase='calendarLid'
      phaseAt=t
      return true
    },
    finishCalendar(now=Date.now()) {
      if(phase!=='calendarLid' || paperReturning)return false
      const t=advance(now)
      if(t-phaseAt<paperBeats.duration){returnToIdle(t);return false}
      orbitBase=orbit(t)
      animationBase=phaseAt=t
      anchor=now
      paperReturning=true
      return true
    },
    start(now = Date.now()) {
      const t = advance(now)
      if (phase !== 'idle') return false
      version = CURRENT_VERSION
      selected = shapeFrom = shapeAim = {...neutral}
      sculptTouched = false
      shapeDuration = 0
      orbitBase = orbit(t)
      phase = 'enter'
      phaseAt = t
      startedAt = now
      visitFestival = festivalAt(now)
      releasedAt = impactedAt = -Infinity
      releaseHoldMs = 0
      return true
    },
    seatInput(now = Date.now()) { noteSeatInput(advance(now)) },
    press(now = Date.now()) {
      const t=advance(now)
      if (phase !== 'seated' || heldAt !== null || paused) return false
      noteSeatInput(t)
      heldAt = now
      return true
    },
    lift(now = Date.now()) {
      const t = advance(now)
      if (heldAt === null) return false
      const duration = Math.max(0, now - heldAt)
      noteSeatInput(t)
      heldAt = null
      hasPressed = true
      releaseHoldMs = duration
      releasedAt = t
      if (duration >= EFFORT_MS) {
        efforts.push(duration)
        totalMs += duration
        bestMs = Math.max(bestMs, duration)
        impactedAt = t
      }
      return duration
    },
    cancelPress(now=heldAt,preserveRelease=false) {
      const wasPressed = heldAt !== null
      if (wasPressed) {
        const t=advance(now)
        noteSeatInput(t)
        // The page already recovers from the last visible pose. Do not
        // replay a second release for a swipe that never showed a grip.
        if(!preserveRelease){
          releasedAt=t
          releaseHoldMs=Math.max(0,now-heldAt)
        }
      }
      heldAt = null
      return wasPressed
    },
    rewind(now = Date.now(),visiblePose) {
      return leaveSeat(now,true,visiblePose)
    },
    finish(now = Date.now(),visiblePose) {
      return leaveSeat(now,false,visiblePose)
    },
    stopSculptHint(now=Date.now()) {
      const t=advance(now)
      if (phase==='sculpt' && !sculptTouched) {
        hintStoppedAt=t
        hintPhaseTime=(t-phaseAt)/1000
        sculptTouched=true
      }
    },
    previewStool(value,now=Date.now()) {
      const t=advance(now)
      if (phase!=='sculpt' || paused || !validShape(value)) return false
      sculptTouched=true
      aimShape(value,t)
      return true
    },
    setStool(value,now=Date.now()) {
      const t=advance(now)
      if (phase!=='sculpt' || paused || !validShape(value)) return false
      sculptTouched=true
      selected=stepped(value)
      aimShape(selected,t)
      return true
    },
    cancelStool(now=Date.now()) {
      const t=advance(now)
      if (phase==='sculpt') aimShape(selected,t)
    },
    confirm(now=Date.now()) {
      const t=advance(now)
      if (phase!=='sculpt' || paused) return false
      const hint=t-hintStoppedAt<180 ? {at:hintPhaseTime,age:(t-hintStoppedAt)/1000} :
        !sculptTouched ? {at:(t-phaseAt)/1000,age:0} : null
      sculptAnchor={time:t/1000,hint}
      sculptTouched=true
      aimShape(selected,t)
      if(version>=7)version=CURRENT_VERSION
      phase='confirm'
      phaseAt=t
      return true
    },
    skipReport(now=Date.now()) {
      const t=advance(now)
      if(paused || phase!=='confirm' || version<12)return false
      const pace=summit.forHeight(selected.height)
      if(!pace.reading(t-phaseAt))return false
      // Cut only the unused reading time. The wind, cloud light and orbit
      // keep their clocks, and the whole retreat still plays from its start.
      phaseAt=t-pace.returnAt
      return true
    },
    dismiss(now = Date.now()) {
      if (!frame(now).showResult) return false
      dismissed = true
      advance(now)
      return true
    },
    pause(now = Date.now()) {
      if (!paused) animationBase = advance(now)
      if (heldAt!==null) noteSeatInput(animationBase)
      paused = true
      heldAt = null
    },
    resume(now = Date.now()) {
      if (paused) anchor = now
      paused = false
    },
    snapshot(now = Date.now()) {
      const t = advance(now)
      if (phase === 'idle' || phase==='calendarLid') return null
      const draft={ version, phase, time:t, phaseAge:t-phaseAt, orbitBase, startedAt, festival:visitFestival, seatedAt, finishAt, hasPressed, efforts:efforts.slice() }
      if(version>=12 && (phase==='confirm' || phase==='summary'))draft.finaleTiming=6
      if(phase==='confirm' && sculptAnchor)draft.sculptAnchor=sculptAnchor
      if (phase==='seated') draft.lastSeatInput=heldAt===null ? lastSeatInput : t
      if(departure)draft.departure=departure
      if(phase==='rewind' && alignedReturn)draft.alignedReturn=true
      if (t-interruptedAt<280) Object.assign(draft,{interruptedAt,interruptedSeconds})
      if (t-releasedAt<700) Object.assign(draft,{releasedAt,releaseHoldMs})
      if (t-impactedAt<650) draft.impactedAt=impactedAt
      if (t-hintStoppedAt<180) Object.assign(draft,{hintStoppedAt,hintPhaseTime})
      if (version>=4) Object.assign(draft,{sculptTouched,stool:{...selected}})
      return draft
    }
  }
}

module.exports = { createFlow, ENTER_MS, EXIT_MS, CLOSE_MS, SCULPT_AT_MS, CONFIRM_MS, RETURN_MS, REWIND_MS:emptyReturnClock.duration, EFFORT_MS }
