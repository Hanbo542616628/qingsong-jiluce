const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createDraftStore}=require('../miniprogram/services/room-draft')

function device(){
  const files=new Map(), requests=[],sync=[]
  const platform={
    getStorageSync:key=>files.get(key),
    setStorageSync(key,data){sync.push(key);files.set(key,data)},
    removeStorageSync(key){sync.push(key);files.delete(key)},
    setStorage(options){requests.push(options)},
    removeStorage(options){requests.push(options)}
  }
  function finish(success=true){
    const op=requests.shift()
    if(!success){op.fail();return}
    if('data' in op)files.set(op.key,op.data)
    else files.delete(op.key)
    op.success()
  }
  return {platform,files,requests,sync,finish}
}

test('entry and gestures never wait for disk; a later draft or idle removal wins',()=>{
  const {platform,files,requests,sync,finish}=device(), store=createDraftStore(platform)
  store.write({phase:'enter'})
  store.write({phase:'seated'})
  store.write({phase:'rewind'})
  assert.equal(store.read().phase,'rewind')
  assert.equal(requests.length,1)
  assert.deepEqual(sync,[])
  finish()
  assert.equal(requests[0].data.phase,'rewind')
  store.write(null)
  finish()
  finish()
  assert.equal(files.size,0)
})

test('a hide checkpoint survives losing the process and a delayed older write',()=>{
  for(const background of [null,{phase:'rewind',time:621}]){
    const {platform,files,requests}=device(), store=createDraftStore(platform)
    store.write({phase:'enter'})
    store.write(background,true)
    // The platform finishes the older write after onHide. Kill the process
    // before its success callback, losing all pending JavaScript state.
    const old=requests.shift()
    files.set(old.key,old.data)
    const reopened=createDraftStore(platform)
    assert.deepEqual(reopened.read(),background)
    assert.ok(!files.has(old.key+'.onhide'))
    assert.deepEqual(reopened.read() || null,background)
  }
})

test('older background snapshots cannot win after resume, including an async failure',()=>{
  const {platform,finish}=device(), store=createDraftStore(platform)
  store.write({phase:'enter'})
  store.write({phase:'seated'},true)
  store.write({phase:'exit'})
  finish()
  finish(false)
  assert.equal(createDraftStore(platform).read().phase,'exit')
})
