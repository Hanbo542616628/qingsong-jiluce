const {retimeShot}=require('./shot-timing')
const summit = require('./summit-clock')
const EXIT_MS = 6400
// Fractions of the same continuous shot, shared by the camera, art and audio.
const beats = Object.freeze({
  leanEnd: .125,
  swingStart: .14,
  swingEnd: .425,
  turnEnd: .635,
  revealStart: .635,
  riseStart: .64,
  riseEnd: .73,
  holdEnd: .805,
  revealEnd: .862,
  closeStart: .865,
  lidClosed: .94
})

const SCULPT_AT_MS = Math.round(EXIT_MS * beats.holdEnd)
// Keep all three wipes and the start of the reveal on their original beats.
// Move time from the quiet ends of the turn into the close pass over the knees.
const riseClock=retimeShot({poseAtTime:ms=>ms/EXIT_MS,timeAtPose:q=>q*EXIT_MS},[
  [beats.swingEnd,0],[.448,-15],[.485,10],[.523,46],[.556,47],[.607,22],[beats.turnEnd,0]
])
// The flash and the flight back to the toilet keep their wall-clock timing.
// The hand can start pressing while the last of that camera motion settles.
function closingShot(handStart,handContact,lowerStart,duration) {
  return Object.freeze({duration,
    descentStart:336/duration, glowPeak:612/duration, glareEnd:1320/duration, descentEnd:1536/duration,
    handStart:handStart/duration, handContact:handContact/duration, lowerStart:lowerStart/duration
  })
}
const previousClosing=closingShot(1032,1488,1536,2400)
const closing=closingShot(1040,1360,1360,1780)
const mountainClosing=Object.freeze({
  duration:summit.duration, descentStart:summit.fallStart/summit.duration,
  descentEnd:summit.contact/summit.duration, handStart:summit.handStart/summit.duration,
  handContact:summit.press/summit.duration, lowerStart:summit.press/summit.duration
})
const CONFIRM_MS=summit.duration
function closingForVersion(version) {
  if (version>=12) return mountainClosing
  return version<10 ? previousClosing : closing
}

module.exports = { EXIT_MS, beats, riseClock, closing, closingForVersion, SCULPT_AT_MS, CONFIRM_MS }
