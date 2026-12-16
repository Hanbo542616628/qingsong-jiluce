const {retimeShot}=require('./shot-timing')

// During the fold, milliseconds per unit of pose change linearly, then hold.
const ORIGINAL_ENTER_MS=3450
const rampStart=.60,rampEnd=.80

function makePace(finalRate,rewindMs) {
  const span=rampEnd-rampStart
  const rateChange=(ORIGINAL_ENTER_MS-finalRate)/span
  const startMs=rampStart*ORIGINAL_ENTER_MS
  const endMs=startMs+span*(ORIGINAL_ENTER_MS+finalRate)/2
  const enterMs=Math.round(endMs+(1-rampEnd)*finalRate)

  function timeAtPose(pose) {
    if(pose<=rampStart)return Math.max(0,pose)*ORIGINAL_ENTER_MS
    if(pose>=rampEnd)return enterMs-(1-Math.min(1,pose))*finalRate
    const q=pose-rampStart
    return startMs+q*(ORIGINAL_ENTER_MS-rateChange*q/2)
  }
  function poseAtTime(ms) {
    if(ms<=startMs)return Math.max(0,ms)/ORIGINAL_ENTER_MS
    if(ms>=endMs)return 1-(enterMs-Math.min(ms,enterMs))/finalRate
    const elapsed=ms-startMs
    return rampStart+2*elapsed/(ORIGINAL_ENTER_MS+
      Math.sqrt(ORIGINAL_ENTER_MS**2-2*rateChange*elapsed))
  }
  return {enterMs,rewindMs,timeAtPose,poseAtTime}
}

// Preserve the clock of a saved transition. New visits leave time for the
// hand to reach the pooled denim and to open at the end of the stroke.
const previous=makePace(1350,2600)
const original=makePace(2250,2850)
// Let the planted step and shoulder-to-eye transfer occupy more display
// intervals. The approach, the reach and the end of the sit keep their cues.
const current=retimeShot(original,[
  [.14,0],[.213,-51],[.297,95],[.445,0],[.54,0],[.63,-28],[.725,-115],
  [.79,-48],[.85,14],[.884,20],[.915,7],[.952,10],[.977,-7],[1,0]
])
function entryPace(version) { return version<=8 ? previous : version<=10 ? original : current }

// Until the wearer is dressed, the return uses the entry drawings in reverse.
// Then it uses a separately authored forward walk. Each sequence should play
// one source second per displayed second, with the same pose at their join.
const returnTurnPose=.445
const turnSource=current.timeAtPose(returnTurnPose)
const returnTurnTime=current.enterMs-turnSource
const outwardStart=current.rewindMs*(1-turnSource/current.enterMs)
const returnDelay=returnTurnTime-outwardStart
const emptyReturnClock={
  duration:Math.round(current.rewindMs+returnDelay),
  sourceTime(elapsed){
    return elapsed<=returnTurnTime ? elapsed*current.rewindMs/current.enterMs : elapsed-returnDelay
  },
  entryTime(elapsed){
    return elapsed<=returnTurnTime ? current.enterMs-elapsed :
      turnSource-(elapsed-returnTurnTime)*current.enterMs/current.rewindMs
  }
}

// The mountain ending reuses the exact v11 wearer poses.
const wearerVersion=version=>version===12 ? 11 : version

module.exports={wearerVersion,ORIGINAL_ENTER_MS,ENTER_MS:current.enterMs,REWIND_MS:current.rewindMs,
  entryTimeAtPose:current.timeAtPose,entryPoseAtTime:current.poseAtTime,entryPace,emptyReturnClock,returnTurnPose}
