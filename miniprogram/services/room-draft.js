const key='dundun.room.draft.v1'
const recoveryKey=key+'.onhide'

// Gestures can arrive while the native storage worker is still saving the
// previous pose. Serialize writes, keeping only the newest waiting snapshot.
// onHide also saves synchronously. If an older write is in flight, put that
// last background snapshot under its own key so the old write cannot undo it.
function createDraftStore(platform) {
  let writing=false, waiting, latest, hasRecovery=false
  function persist(data) {
    if(data===null)platform.removeStorageSync(key)
    else platform.setStorageSync(key,data)
  }
  function clearRecovery() {
    if(hasRecovery) {
      platform.removeStorageSync(recoveryKey)
      hasRecovery=false
    }
  }
  function read() {
    if(writing)return latest
    const saved=platform.getStorageSync(recoveryKey)
    if(saved && Object.prototype.hasOwnProperty.call(saved,'draft')) {
      hasRecovery=true
      try {persist(saved.draft);clearRecovery()} catch (_) {}
      return saved.draft
    }
    return platform.getStorageSync(key)
  }
  function send(data) {
    writing=true
    function complete(success) {
      if(waiting!==undefined) {
        const value=waiting
        waiting=undefined
        send(value)
        return
      }
      writing=false
      latest=undefined
      try {
        if(!success)persist(data)
        clearRecovery()
      } catch (_) {} // The completed visit has its own durable history entry.
    }
    const callbacks={key,success:()=>complete(true),fail:()=>complete(false)}
    try {
      if(data===null)platform.removeStorage(callbacks)
      else platform.setStorage({...callbacks,data})
    } catch (_) {complete(false)}
  }
  function write(data,immediate=false) {
    if(writing) {
      latest=waiting=data
      if(immediate) {
        platform.setStorageSync(recoveryKey,{draft:data})
        hasRecovery=true
      }
    } else if(immediate || typeof platform.setStorage!=='function' || typeof platform.removeStorage!=='function') {
      persist(data)
      clearRecovery()
    } else {
      latest=data
      send(data)
    }
  }
  return {read,write}
}

let platform,store
function roomDraft() {
  if(platform!==wx){platform=wx;store=createDraftStore(wx)}
  return store
}
module.exports={roomDraft,createDraftStore}
