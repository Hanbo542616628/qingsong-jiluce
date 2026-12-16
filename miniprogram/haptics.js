// Receives only foreground contact cues, from the same clock as the foley.
function createHaptics(platform, now=Date.now) {
  if (!platform || typeof platform.vibrateShort !== 'function') return () => {}
  // Some clients implement typed taps even when their capability table omits
  // the type field. Try the native call and only downgrade on an explicit refusal.
  let graded = true, contactId = 0, lastTap = -Infinity
  function pulse(strength, lateMs=0) {
    // A quick press and release can straddle the 200 ms threshold by one
    // frame. Coalesce those contacts on the device, never queue a second buzz.
    const started=now()
    if (lateMs>150 || (started>=lastTap && started-lastTap<160)) return
    lastTap=started
    const id=++contactId
    function attempt(typed) {
      function fail(error) {
        if(!typed || !graded || !/style|type|strength/i.test(String(error && (error.errMsg || error.message))))return
        graded=false
        const retryAt=now()
        if(id===contactId && lateMs+retryAt-started<=150){
          lastTap=retryAt
          attempt(false)
        }
      }
      try {
        const pending=platform.vibrateShort(typed ? {type:strength,fail} : {fail})
        if(pending && typeof pending.catch==='function')pending.catch(fail)
      } catch(error){fail(error)}
    }
    attempt(graded)
  }
  pulse.cancelPending=()=>{contactId++;lastTap=-Infinity}
  return pulse
}

module.exports = { createHaptics }
