const test = require('node:test')
const assert = require('node:assert/strict')
const config = require('../miniprogram/services/config')
const { weekKey, recentDates } = require('../miniprogram/services/rules')

function device(t) {
  t.mock.method(Date, 'now', () => Date.UTC(2026, 11, 1, 8))
  const values = new Map()
  const requests = []
  const initialized = []
  const platform = {
    getStorageInfoSync: () => ({ keys: [...values.keys()] }),
    getStorageSync: key => structuredClone(values.get(key)),
    setStorageSync: (key, value) => values.set(key, structuredClone(value)),
    removeStorageSync: key => values.delete(key),
    cloud: {
      init: options => initialized.push(options.env),
      callFunction: ({data}) => new Promise(resolve => {
        requests.push({ data, reply: result => resolve({ result }) })
      })
    }
  }
  const path = require.resolve('../miniprogram/services/history')
  const original = config.cloudEnv
  t.after(() => {
    config.cloudEnv = original
    delete global.wx
    delete require.cache[path]
  })
  global.wx = platform
  function open(env = 'production') {
    config.cloudEnv = env
    delete require.cache[path]
    return require(path)
  }
  return { open, platform, requests, initialized }
}

function visit(id) {
  const endedAt = Date.now()
  return { id: 'privacy_visit_' + id, startedAt: endedAt - 1000, endedAt, effortsMs: [300] }
}

function snapshot(count) {
  const now = Date.now()
  const days = recentDates(now).map(date => ({ date, count: 0 }))
  days[29].count = count
  return { week: weekKey(now), days, updatedAt: now }
}

test('only explicit consent in this environment enables sync and local visits stay local', async t => {
  const { open, initialized, requests } = device(t)
  let app = open('')
  assert.equal(app.privacyMode(), 'offline')
  const local = visit(1)
  app.saveSession(local)
  app = open()
  assert.equal(app.privacyMode(), 'undecided')
  assert.equal(app.initCloud(), false)
  assert.equal((await app.refresh()).weekCount, 1)
  app.setPrivacyMode('local')
  app = open()
  assert.equal(app.privacyMode(), 'local')
  assert.equal((await app.refresh()).syncStatus, 'local')
  assert.deepEqual(initialized, [])
  assert.deepEqual(requests, [])
  app.setPrivacyMode('cloud')
  app = open()
  assert.equal(app.privacyMode(), 'cloud')
  assert.equal(app.getDashboard().weekCount, 0)
  assert.throws(() => app.saveSession(local), /LOCAL_ONLY_VISIT/)
  const restored = visit(2)
  assert.equal(app.saveSession(restored, 'local').syncStatus, 'local')
  assert.equal(app.saveSession(restored, 'local').weekCount, 2)
  assert.equal(app.getDashboard().pendingCount, 0)
  const refresh = app.refresh()
  assert.deepEqual(initialized, ['production'])
  assert.deepEqual(requests[0].data, { action: 'dashboard', referenceVersion: 1 })
  requests[0].reply(snapshot(8))
  assert.equal((await refresh).weekCount, 8)
  assert.equal(open('staging').privacyMode(), 'undecided')
  app = open()
  app.setPrivacyMode('local')
  assert.equal(app.getDashboard().weekCount, 2)
  app.setPrivacyMode('cloud')
  assert.equal(app.getDashboard().weekCount, 8)
})

test('withdrawing during a commit stops the batch and preserves cloud visits for a later opt-in', async t => {
  const { open, requests } = device(t)
  let app = open()
  app.setPrivacyMode('cloud')
  app.saveSession(visit(1))
  app.saveSession(visit(2))
  const sync = app.refresh()
  const other = app.refresh()
  app.setPrivacyMode('local')
  app.saveSession(visit(3))
  requests[0].reply({ savedId: requests[0].data.session.id })
  assert.equal((await sync).weekCount, 1)
  assert.equal((await other).syncStatus, 'local')
  assert.equal(requests.length, 1)
  app = open()
  app.setPrivacyMode('cloud')
  assert.equal(app.getDashboard().pendingCount, 2)
})

test('old cloud permission prompts once for the new use, but an old local choice stays local',async t=>{
  const {open,platform,requests}=device(t)
  const key='loo.privacy.v1.production'
  platform.setStorageSync(key,'cloud')
  let app=open()
  assert.equal(app.privacyMode(),'undecided')
  await app.refresh()
  assert.equal(requests.length,0)
  app.setPrivacyMode('cloud')
  assert.equal(open().privacyMode(),'cloud')
  platform.setStorageSync(key,'local')
  app=open()
  assert.equal(app.privacyMode(),'local')
})

test('re-enabling sync before an old reply arrives cannot overwrite the new snapshot', async t => {
  const { open, requests } = device(t)
  const app = open()
  app.setPrivacyMode('cloud')
  const old = app.refresh()
  app.setPrivacyMode('local')
  app.setPrivacyMode('cloud')
  const current = app.refresh()
  requests[1].reply(snapshot(2))
  await current
  requests[0].reply(snapshot(1))
  assert.equal((await old).weekCount, 2)
  assert.equal(open().getDashboard().weekCount, 2)
})

test('a failed consent write or withdrawal blocks sync even after relaunch', async t => {
  const { open, platform, requests } = device(t)
  let app = open()
  app.setPrivacyMode('cloud')
  platform.setStorageSync = () => { throw new Error('disk full') }
  assert.throws(() => app.setPrivacyMode('local'), /disk full/)
  assert.equal((await app.refresh()).syncStatus, 'local')
  app = open()
  assert.equal(app.privacyMode(), 'undecided')
  assert.throws(() => app.setPrivacyMode('cloud'), /disk full/)
  assert.equal(app.initCloud(), false)
  assert.deepEqual(requests, [])
})
