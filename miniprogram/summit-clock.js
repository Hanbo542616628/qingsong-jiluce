const launchMs = 420
const impactMs = 350
const pullStartMs = 580
const reportInMs = impactMs + 5700
const reportRollMs = 1650
const full = reportInMs + reportRollMs
const readMs = 4500
const summitMs = full + readMs + 1110
const summitBeats = Object.freeze({
  durationMs:summitMs, impact:impactMs/summitMs, pullStart:pullStartMs/summitMs,
  reportIn:reportInMs/summitMs, reportFull:full/summitMs, reportOut:(full+readMs)/summitMs,
  reportGone:(full+readMs+170)/summitMs
})
const roomStart = launchMs + summitMs
const roomBlendStart = roomStart - 350
const fallStart = roomStart + 200
const contact = fallStart + 960
const handStart = contact + 110
const press = handStart + 190
const duration = press + 310
const homeMs = 540
const calendarLidMs = require('./calendar-paper-clock').paperBeats.duration

// The impact and its brief settling motion are common to every visit.
// Change the time spent on the climb only, then resume the original camera,
// score reels, sounds and physical contacts at one source second per second.
const climbStart=launchMs+pullStartMs
const reportStart=launchMs+reportInMs
function mapClimb(ms,from,to) {
  if(ms<=climbStart || from===to)return ms
  if(ms>=from)return ms+(to-from)
  return climbStart+(ms-climbStart)*(to-climbStart)/(from-climbStart)
}
function ascentPace(landingToReportMs) {
  const reportAt=launchMs+impactMs+landingToReportMs
  const settledAt=reportAt+reportRollMs,returnAt=settledAt+readMs
  return Object.freeze({
    reportAt, returnAt, duration:duration+reportAt-reportStart,
    reading:ms=>ms>=settledAt && ms<returnAt,
    sourceTime:ms=>mapClimb(ms,reportAt,reportStart),
    timeAtSource:ms=>mapClimb(ms,reportStart,reportAt)
  })
}
const low=ascentPace(4500),middle=ascentPace(5700),high=ascentPace(6900)
function forHeight(height) {
  return height===-1 ? low : height===1 ? high : middle
}

// Resume a pending visit made with the longer first edition on the same
// action. In particular, its old reading and water-contact clocks differ.
function resumeFinaleAge(phase,age,edition) {
  if(phase==='summary')return edition>=2 ? age : age*homeMs/900
  if(edition>=5)return age
  const at=beat=>launchMs+Math.round(beat*summitMs)
  if(edition===4) {
    return migrate(age,[0,6470,6750,11250,14130],
      [0,at(summitBeats.reportIn),at(summitBeats.reportFull),at(summitBeats.reportOut),duration])
  }
  // The previous cloud climb used the same hovering and closing beats.
  // Keep the exact relative position on those shots, including the pause.
  if(edition===3) {
    return migrate(age,[0,770,885,3620,3900,8400,8570,9510,9710,10350,10460,10650,10960],
      [0,at(summitBeats.impact),at(summitBeats.pullStart),at(summitBeats.reportIn),at(summitBeats.reportFull),
        at(summitBeats.reportOut),at(summitBeats.reportGone),roomStart,fallStart,contact,handStart,press,duration])
  }
  const old=edition===2 ? [0,420,750,1400,1550,6050,6200,6560,7200,7310,7500,7810] :
    [0,740,1928,5140,5580,7780,8220,9540,10630,10840,11150,11580]
  const next=[0,launchMs,at(summitBeats.impact),at(summitBeats.reportIn),at(summitBeats.reportFull),
    at(summitBeats.reportOut),at(summitBeats.reportGone),fallStart,contact,handStart,press,duration]
  return migrate(age,old,next)
}
function migrate(age,old,next) {
  for(let i=1;i<old.length;i++) {
    if(age<=old[i])return next[i-1]+(age-old[i-1])/(old[i]-old[i-1])*(next[i]-next[i-1])
  }
  return duration+age-old[old.length-1]
}

module.exports = {summitBeats,launchMs,roomBlendStart,roomStart,fallStart,contact,handStart,press,duration,homeMs,readMs,reportRollMs,calendarLidMs,resumeFinaleAge,forHeight}
