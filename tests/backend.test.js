const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { resolve } = require('node:path')
const { createHistory } = require('../miniprogram/services/history')
const { DAY_MS, dateKey, validateSession } = require('../miniprogram/services/rules')
const { createHandler } = require('../cloudfunctions/visitHistory/store')

const now = Date.parse('2026-12-02T14:00:00+08:00')
const alice = { APPID: 'sample-app', OPENID: 'alice' }
function visit(n, endedAt = now) {
  return { id: 'session_number_' + n, startedAt: endedAt - 9000, endedAt, effortsMs: [1501, 2499] }
}

// Optimistic snapshots with version conflict retries. Tests interleave actual
// handler calls at each await and keep failed transactions out of the store.
function memoryDatabase() {
  const records = new Map()
  const versions = new Map()
  const expr = { in:list=>list, gt:value=>({gt:value}), lt:value=>({lt:value}), expr:arg=>({$expr:arg}), aggregate:{} }
  for (const op of ['lt','eq','neq','gte','lte','subtract','multiply','and','cond','sum','max','add','ifNull','first','push']) {
    expr.aggregate[op] = args => ({ op, args })
  }
  expr.aggregate.pipeline = () => {
    const stages = []
    return {match(arg){stages.push(['match', arg]);return this},group(arg){stages.push(['group', arg]);return this},done(){return stages}}
  }
  function evaluate(node, row) {
    if (typeof node === 'string' && node[0] === '$') return node.slice(1).split('.').reduce((r,k)=>r == null ? undefined : r[k],row)
    if (!node || typeof node !== 'object') return node
    const { op, args } = node
    if (!op) return Object.fromEntries(Object.entries(node).map(([k,v])=>[k,evaluate(v,row)]))
    if (op === 'cond') return evaluate(evaluate(args.if, row) ? args.then : args.else, row)
    const values=args.map(value=>evaluate(value,row))
    const [first,second]=values
    if (op==='ifNull') return first ?? second
    if (op==='add') return values.reduce((acc,v)=>acc+v,0)
    if (op==='subtract') return first-second
    if (op==='multiply') return first*second
    if (op==='neq') return first!==second
    if (op==='and') return values.every(Boolean)
    if (op==='gte') return first>=second
    if (op==='lte') return first<=second
    if (op === 'lt') return first < second
    if (op === 'eq') return first === second
    throw new Error(op)
  }
  return {
    command: expr, failWeek: false, retries: 0, records,
    async runTransaction(callback, retries) {
      for (let attempt = 0; attempt <= retries; attempt++) {
        const snapshot = new Map(records)
        const before = new Map(versions)
        const writes = new Map()
        const read = new Set()
        const tx = { collection: name => ({ doc: id => {
          const key = name + '/' + id
          return {
            get: async () => { read.add(key); return { data: structuredClone(snapshot.get(key) || null) } },
            update: async ({ data }) => {
              assert.ok(snapshot.has(key))
              writes.set(key, { ...structuredClone(snapshot.get(key)), ...structuredClone(data) })
            },
            set: async ({ data }) => {
              if (this.failWeek && name === 'loo_weeks') throw new Error('SIMULATED_WRITE_FAILURE')
              writes.set(key, { ...structuredClone(data), _id: id })
            }
          }
        } }) }
        await callback(tx)
        if ([...read].some(key => before.get(key) !== versions.get(key))) {
          this.retries++
          continue
        }
        for (const [key, data] of writes) {
          records.set(key, data)
          versions.set(key, (versions.get(key) || 0) + 1)
        }
        return
      }
      throw new Error('TRANSACTION_CONFLICT')
    },
    collection(name) {
      const db=this
      const rows = () => [...records].filter(([key]) => key.startsWith(name + '/')).map(([, value]) => value)
      return {
        where: ({ _id }) => ({
          limit: n => ({ get: async () => ({ data: rows().filter(row => _id.includes(row._id)).slice(0, n) }) })
        }),
        aggregate(variables = {}) {
          let selected=rows()
          return {
            match(filter) {
              selected=selected.filter(row=>Object.entries(filter).every(([key,value])=>
                key==='$expr' ? evaluate(value,{...row,...variables}) :
                Array.isArray(value) ? value.includes(row[key]) : typeof value==='object' ?
                ('lt' in value ? row[key]<value.lt : row[key]>value.gt) : row[key]===value))
              return this
            },
            lookup(options) {
              selected=selected.map(row=>{
                const bindings=Object.fromEntries(Object.entries(options.let).map(([key,value])=>['$'+key,evaluate(value,row)]))
                const sub=db.collection(options.from).aggregate(bindings)
                for (const [op,value] of options.pipeline) sub[op](value)
                return {...row,[options.as]:sub.rows()}
              })
              return this
            },
            unwind(field) {
              const key=field.slice(1)
              selected=selected.flatMap(row=>row[key].map(value=>({...row,[key]:value})))
              return this
            },
            rows(){return selected},
            sort(fields) {
              selected.sort((a,b)=>{
                for (const [k,dir] of Object.entries(fields)) if(a[k]!==b[k])return (a[k]>b[k]?1:-1)*dir
                return 0
              })
              return this
            },
            group(fields) {
              const buckets=new Map()
              for(const row of selected) {
                const id=evaluate(fields._id,row), encoded=JSON.stringify(id)
                const bucket=buckets.get(encoded)||{_id:id}
                for(const [k,expr] of Object.entries(fields)) {
                  if(k==='_id')continue
                  const v=evaluate(expr.args,row)
                  if(expr.op==='first'){if(!(k in bucket))bucket[k]=v}
                  else if(expr.op==='push')(bucket[k]||=[]).push(v)
                  else if(expr.op==='sum')bucket[k]=(bucket[k]||0)+v
                  else if(expr.op==='max')bucket[k]=Math.max(bucket[k]??-Infinity,v)
                  else throw Error('Unsupported group '+expr.op)
                }
                buckets.set(encoded,bucket)
              }
              selected=[...buckets.values()];return this
            },
            limit(n){selected=selected.slice(0,n);return this},
            async end(){return {list:selected}}
          }
        }
      }
    }
  }
}

function wxPlatform(call) {
  const storage = new Map()
  return {
    storage,
    getStorageInfoSync: () => ({ keys: [...storage.keys()] }),
    getStorageSync: key => structuredClone(storage.get(key)),
    setStorageSync: (key, value) => storage.set(key, structuredClone(value)),
    removeStorageSync: key => storage.delete(key),
    cloud: { init() {}, callFunction: async ({ name, data }) => {
      assert.equal(name, 'visitHistory')
      return { result: await call(data) }
    } }
  }
}

test('weighted reference uses 700 visits, inclusive hour cutoff and whole user-days across accounts', async () => {
  const db=memoryDatabase(), handle=createHandler(db,()=>now)
  const read=()=>handle({action:'dashboard',referenceVersion:1},alice)
  const save=(v,who=alice)=>handle({action:'commit',session:{...v,referenceConsent:1}},who)
  const baseline=(await read()).reference
  assert.deepEqual(baseline,{seedVisits:700,observedVisits:0,observedDays:0,dailyRate:1.25,
    typicalStool:{edition:3,height:-1,consistency:0},personalDailyRate:null,comparisonVisits:0,
    comparedOn:dateKey(now),percentBelow:null})
  const lasting=(n,duration)=>({...visit(n),startedAt:now-duration,stool:{edition:3,height:1,consistency:1}})
  const [edge,long]=[lasting(1,3600000),lasting(2,3600001)]
  await Promise.all([save(edge),save(long),save(edge)])
  await save(lasting(3,9000))
  await save(lasting(4,9000))
  const historical=visit(6,now-40*DAY_MS)
  await save(historical,{...alice,OPENID:'bob'})
  await save(visit(7),{...alice,APPID:'another-app'})
  let d=await read()
  assert.equal(d.reference.observedVisits,4)
  assert.equal(d.reference.observedDays,2)
  assert.equal(d.reference.dailyRate,704/562)
  assert.equal(d.reference.personalDailyRate,3)
  assert.equal(d.days.at(-1).count,4)
  const fifth=lasting(5,3600001)
  await Promise.all([save(fifth),save(fifth)])
  d=await read()
  assert.equal(d.reference.observedVisits,1)
  assert.equal(d.reference.dailyRate,701/561)
  assert.equal(d.reference.personalDailyRate,null)
  assert.equal(d.days.at(-1).count,5)
  // A deletion request removes the old source visit. Even a stale week bucket
  // cannot keep its contribution in a subsequent population reading.
  for (const [key,value] of db.records) if(value.id===historical.id)db.records.delete(key)
  assert.deepEqual((await read()).reference,baseline)
})

test('real shape votes can overtake the seed; legacy forms and visits with no shape remain readable',async()=>{
  const db=memoryDatabase(),handle=createHandler(db,()=>now)
  // Model historical visit documents without appId and multiple week rows for one person.
  for(const week of ['2025-11-24','2025-12-01']) {
    db.records.set('loo_weeks/'+week,{appId:alice.APPID,owner:'legacy-owner',week,referenceConsent:1})
  }
  for(let i=0;i<701;i++){
    const v=visit(i,now-(400+i)*DAY_MS)
    db.records.set('loo_sessions/'+i,{...v,owner:'legacy-owner',day:dateKey(v.endedAt),referenceConsent:1,
      stool:{height:1,consistency:1}})
  }
  const read=async()=>(await handle({action:'dashboard',referenceVersion:1},alice)).reference
  assert.deepEqual((await read()).typicalStool,{edition:3,height:1,consistency:1})
  delete db.records.get('loo_sessions/0').stool
  const tied=await read()
  assert.deepEqual(tied.typicalStool,{edition:3,height:-1,consistency:0})
  assert.equal(tied.observedVisits,701)
  assert.equal(tied.observedDays,701)
})

test('pending visits update the comparable personal rate, while only synced visits enter the public reference',async()=>{
  const db=memoryDatabase(),handle=createHandler(db,()=>now)
  const device=createHistory(wxPlatform(event=>handle(event,alice)),'env',()=>now,()=>true,0)
  for(let i=0;i<4;i++)device.saveSession(visit(i))
  let d=await device.refresh()
  assert.equal(d.reference.personalDailyRate,4)
  assert.equal(d.reference.observedVisits,4)
  d=device.saveSession(visit(5))
  assert.equal(d.reference.personalDailyRate,null)
  assert.equal(d.reference.observedVisits,4)
  d=await device.refresh()
  assert.equal(d.reference.observedVisits,0)
  assert.equal(d.days.at(-1).count,5)
  const local=createHistory(wxPlatform(()=>{throw Error('network request in local mode')}),'',()=>now)
  local.saveSession(visit(6))
  local.saveSession({...visit(7),startedAt:now-3600001})
  const fallback=await local.refresh()
  assert.equal(fallback.reference.dailyRate,1.25)
  assert.equal(fallback.reference.personalDailyRate,1)
  assert.equal(fallback.reference.updatedAt,null)
})

test('relative frequency weights peer visits in the last 30 days, excludes self and counts ties only in the denominator',async()=>{
  const db=memoryDatabase(),handle=createHandler(db,()=>now)
  const bulk=async(label,who,counts)=>{
    for(const [offset,count] of counts.entries()){
      for(let i=0;i<count;i++)await handle({action:'commit',session:{...visit(label+offset+'_'+i,now-offset*DAY_MS),referenceConsent:1}},who)
    }
  }
  const read=async()=>(await handle({action:'dashboard',referenceVersion:1},alice)).reference
  await bulk('a',alice,[2,1,1,1]) // 5/4, equal to the seed
  assert.equal((await read()).percentBelow,0)
  await bulk('t',{...alice,OPENID:'tie'},[2,1,1,1])
  await bulk('l',{...alice,OPENID:'lower'},Array(30).fill(1))
  await bulk('h',{...alice,OPENID:'higher'},[3,4])
  await bulk('x',{...alice,OPENID:'excluded'},[5])
  await handle({action:'commit',session:{...visit('too_old',now-30*DAY_MS),referenceConsent:1}},{...alice,OPENID:'old'})
  let reference=await read()
  assert.equal(reference.comparisonVisits,42)
  assert.equal(reference.percentBelow,Math.floor(100*30/742))
  await bulk('a_extra',alice,[1])
  reference=await read()
  assert.equal(reference.personalDailyRate,1.5)
  assert.equal(reference.percentBelow,Math.floor(100*(700+35)/742))
})

test('post-save personal sync skips global aggregation, a calendar opened mid-sync gets its full reading',async()=>{
  const db=memoryDatabase(),handle=createHandler(db,()=>now), queries=[]
  let notify,release
  const started=new Promise(resolve=>{notify=resolve}), gate=new Promise(resolve=>{release=resolve})
  const device=createHistory(wxPlatform(async event=>{
    if(event.action==='dashboard'){
      queries.push(event)
      if(event.skipPopulation){notify();await gate}
    }
    return handle(event,alice)
  }),'env',()=>now,()=>true,0)
  device.saveSession(visit('slim'))
  const compact=device.refresh(false)
  await started
  const full=device.refresh()
  release()
  assert.equal((await compact).reference.updatedAt,null)
  assert.equal((await full).reference.observedVisits,1)
  assert.deepEqual(queries.map(q=>Boolean(q.skipPopulation)),[true,false])
})

test('legacy cloud history and queued visits cannot be opted in retroactively; raw legacy visits still trigger the cutoff',async()=>{
  const db=memoryDatabase(),handle=createHandler(db,()=>now),platform=wxPlatform(q=>handle(q,alice))
  const legacy=createHistory(platform,'env',()=>now)
  legacy.saveSession(visit('old_queued'))
  const fresh=createHistory(platform,'env',()=>now,()=>true,now-10000)
  fresh.saveSession(visit('old_queued'))
  fresh.saveSession({...visit('old_draft'),startedAt:now-10001})
  fresh.saveSession(visit('new_visit'))
  let d=await fresh.refresh()
  assert.equal(d.days.at(-1).count,3)
  assert.equal(d.reference.observedVisits,1)
  await handle({action:'commit',session:{...visit('old_queued'),referenceConsent:1}},alice)
  await handle({action:'commit',session:visit('old_client')},alice)
  assert.equal((await fresh.refresh()).reference.observedVisits,1)
  fresh.saveSession(visit('fifth_new'))
  d=await fresh.refresh()
  assert.equal(d.days.at(-1).count,5)
  assert.equal(d.reference.observedVisits,0)
})

test('both deployment packages use identical date and validation rules', () => {
  const content = file => fs.readFileSync(resolve(__dirname, '..', file), 'utf8')
  assert.equal(content('miniprogram/services/rules.js'), content('cloudfunctions/visitHistory/rules.js'))
  for (const invalid of [[199], [0], [1900, 8000], [NaN], [2100.1], [null]]) {
    assert.throws(() => validateSession({ ...visit(1), effortsMs: invalid }, now), /INVALID/)
  }
  assert.throws(() => validateSession(visit(1, now + DAY_MS), now), /TIME_INVALID/)
  assert.deepEqual(validateSession({ ...visit(1), effortsMs: [] }, now).effortsMs, [])
  const stacked={height:1,consistency:-1,edition:3}
  const accepted=validateSession({...visit(1),effortsMs:[200,201,1500],stool:stacked},now)
  assert.deepEqual(accepted.effortsMs,[200,201,1500])
  assert.deepEqual(accepted.stool,stacked)
})

test('hosted backend and original function share history, document IDs and duplicate protection', async t => {
  const { buildVisitRun } = require('../scripts/build-visit-run')
  const { relay } = require('../cloudfunctions/visitHistory/relay')
  const key = require('node:crypto').randomBytes(32).toString('hex')
  const dir = buildVisitRun(require('node:os').tmpdir())
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  assert.deepEqual(fs.readdirSync(dir).sort(), [
    'index.js', 'package-lock.json', 'package.json', 'reference.js', 'relay.js', 'rules.js', 'store.js'
  ])
  const { hostedHandler, openDatabase } = require(dir)
  assert.throws(() => openDatabase({}), /CLOUD_RUN_CONTEXT_REQUIRED/)
  const db = memoryDatabase()
  const legacy = createHandler(db, () => now)
  const hosted = hostedHandler(() => db, key, () => now)
  t.mock.method(Date, 'now', () => now)
  const client = {
    async callContainer({name, path, method, data}) {
      assert.deepEqual([name, path, method], ['visit-history', '/', 'POST'])
      assert.doesNotMatch(data.payload, /OPENID|alice|spoof/)
      return { statusCode: 200, data: await hosted(JSON.parse(JSON.stringify(data))) }
    }
  }
  const send = (event, actor = alice) => relay(client, 'visit-history', key, event, actor)
  const read = { action:'dashboard', referenceVersion:1, skipPopulation:true }
  const old = { action:'commit', session:visit(921, now - DAY_MS * 36) }
  await legacy(old, alice)
  const page = {action:'calendar', page:1}
  assert.deepEqual(await send(page), await legacy(page, alice))
  const entry = { action:'commit', session:{ ...visit(922), stool:{ edition:3, height:-1, consistency:1 } },
    OPENID:'spoof', owner:'spoof', headers:{'X-WX-OPENID':'spoof'} }
  await Promise.all([send(entry), send(entry), legacy(entry, alice)])
  const snapshot = await send(read)
  assert.equal(snapshot.weekCount, 1)
  assert.deepEqual(snapshot, await legacy(read, alice))
  assert.equal((await send(read, { ...alice, OPENID:'bob' })).weekCount, 0)
  assert.equal((await send(read, { ...alice, APPID:'second-app' })).weekCount, 0)
  await assert.rejects(send({...entry, session:{...entry.session, effortsMs:[400]}}), /SESSION_ID_CONFLICT/)
  await assert.rejects(send({action:'calendar', page:-1}), /CALENDAR_PAGE_INVALID/)
})

test('hosted backend rejects mismatched identity, expired or modified requests before touching storage', async t => {
  const { buildVisitRun } = require('../scripts/build-visit-run')
  const { makeRequest, relay } = require('../cloudfunctions/visitHistory/relay')
  const key = require('node:crypto').randomBytes(32).toString('hex')
  const dir = buildVisitRun(require('node:os').tmpdir())
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const handler = require(dir).hostedHandler(() => assert.fail('unexpected database access'), key, () => now)
  const input = { action:'dashboard' }
  const data = makeRequest(input, alice, key, now)
  for (const invalid of [input, { ...data, payload:data.payload.replace('dashboard','commit') },
    { ...data, signature:'abcd' }, makeRequest(input,alice,key,now-61000), makeRequest(input,alice,key,now+6000),
    makeRequest(input,alice,require('node:crypto').randomBytes(32).toString('hex'),now)]) {
    await assert.rejects(handler(invalid), /RELAY_UNAUTHORIZED/)
  }
  assert.throws(() => makeRequest(input, {}, key), /WECHAT_IDENTITY_REQUIRED/)
  assert.throws(() => makeRequest(input, alice, ''), /RELAY_KEY_REQUIRED/)
  assert.throws(() => makeRequest({action:'unknown'}, alice, key), /ACTION_INVALID/)
  await assert.rejects(relay({callContainer:async()=>({statusCode:503})}, 'visit-history', key, input, alice),
    /VISIT_SERVICE_UNAVAILABLE/)
})

test('concurrent retries, distinct sessions, cloud-computed metrics, account isolation and rollback', async () => {
  const db = memoryDatabase()
  const handle = createHandler(db, () => now)
  const save = (session, identity = alice) => handle({ action: 'commit', session, OPENID: 'spoof' }, identity)
  const read = (who = alice) => handle({ action: 'dashboard', OPENID: 'alice' }, who)
  const bob = { ...alice, OPENID: 'bob' }
  await Promise.all([save(visit(1)), save(visit(2)), save(visit(1)), save(visit(1), bob)])
  assert.ok(db.retries > 0)
  assert.equal((await read()).weekCount, 2)
  assert.equal((await read(bob)).weekCount, 1)
  assert.equal((await read({ ...alice, APPID: 'different' })).weekCount, 0)
  assert.equal((await read()).rank, null)
  const sample = [...db.records].find(([key]) => key.startsWith('loo_sessions/'))[1]
  assert.equal(sample.durationMs, 9000)
  assert.equal(sample.effortCount, 2)
  assert.equal(sample.effortTotalMs, 4000)
  assert.equal(sample.longestEffortMs, 2499)
  assert.equal(sample.averageEffortMs, 2000)
  await assert.rejects(save({ ...visit(1), effortsMs: [1600] }), /CONFLICT/)
  await assert.rejects(read({}), /IDENTITY_REQUIRED/)
  db.failWeek = true
  await assert.rejects(save(visit(3)), /WRITE_FAILURE/)
  assert.equal((await read()).weekCount, 2)
  assert.equal([...db.records.keys()].filter(id => id.startsWith('loo_sessions/')).length, 3)
})

test('calendar uses China completion date, Monday boundary and exactly thirty days', async () => {
  const handle = createHandler(memoryDatabase(), () => now)
  const midnight = Date.parse('2026-11-30T00:00:02+08:00')
  for (const [n, end] of [midnight, midnight - 3000, now - 29 * DAY_MS, now - 30 * DAY_MS].entries()) {
    await handle({ action: 'commit', session: visit(n, end) }, alice)
  }
  const { days, week, weekCount } = await handle({ action: 'dashboard' }, alice)
  assert.equal(days.length, 30)
  assert.equal(week, '2026-11-30')
  assert.equal(weekCount, 1)
  assert.deepEqual(days[0], { date: dateKey(now - 29 * DAY_MS), count: 1 })
  assert.equal(days.reduce((sum, day) => sum + day.count, 0), 3)
})

test('real-user weekly percentile suppresses small samples and excludes ties and other apps', async () => {
  const handle = createHandler(memoryDatabase(), () => now)
  const save = (user, n) => handle({ action: 'commit', session: visit(n) }, user)
  const rank = async () => (await handle({ action: 'dashboard' }, alice)).rank
  await save(alice, 1)
  await save(alice, 2)
  for (let i = 0; i < 18; i++) await save({ ...alice, OPENID: 'peer' + i }, 1)
  await save({ ...alice, APPID: 'another-app' }, 1)
  assert.equal(await rank(), null)
  const tied = { ...alice, OPENID: 'tie' }
  await save(tied, 1)
  assert.deepEqual(await rank(), { percent: 100, sampleSize: 20 })
  await save(tied, 2)
  assert.deepEqual(await rank(), { percent: 94, sampleSize: 20 })
})

test('calendar chooses the last selected shape by finish time across devices, retries and local merges', async () => {
  const db = memoryDatabase()
  const handle = createHandler(db, () => now)
  const commit = session => handle({action:'commit',session},alice)
  const serverDay = async () => (await handle({action:'dashboard'},alice)).days.at(-1)
  const older = {...visit('older',now-5000), stool:{height:1,consistency:-1}}
  const newest = {...visit('newest'), stool:{height:-1,consistency:1}}
  await Promise.all([commit(newest),commit(older),commit(newest)])
  assert.deepEqual((await serverDay()).latest,{id:newest.id,endedAt:now,stool:newest.stool})
  assert.equal((await serverDay()).count,2)
  await assert.rejects(commit({...newest,stool:older.stool}),/SESSION_ID_CONFLICT/)
  for(const stool of [{height:2,consistency:0},{height:0,consistency:.5},{height:'1',consistency:1},null,{}]) {
    await assert.rejects(commit({...visit('invalid'),stool}),/SESSION_STOOL_INVALID/)
  }
  const device = wxPlatform(event=>handle(event,alice))
  let local = createHistory(device,'env',()=>now)
  await local.refresh()
  const offlineOlder={...visit('offline',now-1000),stool:{height:0,consistency:0}}
  assert.equal(local.saveSession(offlineOlder).days.at(-1).latest.id,newest.id)
  const tie={...visit('z'),stool:{height:1,consistency:1}}
  assert.equal(local.saveSession(tie).days.at(-1).latest.id,tie.id)
  local=createHistory(device,'env',()=>now)
  assert.deepEqual(local.getDashboard().days.at(-1).latest.stool,tie.stool)
  const last=(await local.refresh()).days.at(-1)
  assert.equal(last.count,4)
  assert.equal(last.latest.id,tie.id)
  assert.deepEqual((await serverDay()).latest,last.latest)
})

test('rolling ranks exclude out-of-window days in partial weeks, ties, other apps and accounts with no recent visits',async()=>{
  const db=memoryDatabase(), handle=createHandler(db,()=>now)
  const save=(who,id,end)=>handle({action:'commit',session:visit(id,end)},who)
  const snapshot=()=>handle({action:'dashboard'},alice)
  await save(alice,1,now);await save(alice,2,now-29*DAY_MS)
  for(let i=0;i<18;i++)await save({...alice,OPENID:'monthly'+i},1,now-12*DAY_MS)
  await save({...alice,OPENID:'expired'},1,now-30*DAY_MS)
  await save({...alice,APPID:'other-app'},1,now)
  assert.equal((await snapshot()).monthRank,null)
  const tie={...alice,OPENID:'tied'}
  await save(tie,1,now-2*DAY_MS);await save(tie,2,now-29*DAY_MS)
  const d=await snapshot()
  assert.deepEqual(d.monthRank,{percent:94,sampleSize:20})
  assert.equal(d.rank,null)
})

test('monthly histograms merge old cloud visits with local selections, independently of latest and retry order',async()=>{
  const db=memoryDatabase(),handle=createHandler(db,()=>now)
  const commit=session=>handle({action:'commit',session},alice)
  const current={edition:2,height:0,consistency:-1},legacy={height:0,consistency:-1}
  const entries=[{...visit(21,now-10000),stool:current},{...visit(22,now-9000),stool:current},
    {...visit(23),stool:legacy},visit(24)]
  for(const row of entries)await commit(row)
  await commit(entries[1])
  const device=wxPlatform(event=>handle(event,alice)),local=createHistory(device,'env',()=>now)
  const cloud=await local.refresh(), day=cloud.days.at(-1)
  assert.equal(day.count,4)
  assert.deepEqual(day.latest.stool,legacy)
  assert.deepEqual(day.shapes,{'2-1-0':2,'1-1-0':1})
  const delayed={...visit(25,now-12000),stool:current}
  local.saveSession(delayed)
  for(let i=0;i<3;i++)assert.equal(local.getDashboard().days.at(-1).shapes['2-1-0'],3)
  assert.equal((await local.refresh()).days.at(-1).shapes['2-1-0'],3)
  assert.equal(local.getDashboard().days.at(-1).count,5)
  const editionUpgrade={...visit(26),stool:legacy}
  await commit(editionUpgrade)
  await commit({...editionUpgrade,stool:current})
  const up=(await handle({action:'dashboard'},alice)).days.at(-1)
  assert.equal(up.count,6);assert.deepEqual(up.shapes,{'2-1-0':4,'1-1-0':1})
  const stacked={...visit(88,now-DAY_MS),effortsMs:[200],stool:{...current,edition:3}}
  local.saveSession(stacked)
  await local.refresh()
  await commit(stacked)
  const synced=await local.refresh()
  assert.deepEqual(synced.days.at(-2).shapes,{'3-1-0':1})
  assert.equal(synced.days.at(-2).count,1)
  assert.equal(require('../miniprogram/ui').monthSummary(synced).average,'3.5')
  await assert.rejects(commit({...visit(27),stool:{...current,edition:7}}),/SESSION_STOOL_INVALID/)
})

test('a missing shape acknowledgement keeps the selection offline and upgrades the same legacy document once', async () => {
  const db=memoryDatabase(), handle=createHandler(db,()=>now)
  let legacyHandler=true
  const platform=wxPlatform(event=>{
    if(legacyHandler && event.action==='commit') {
      const {stool,...legacySession}=event.session
      return handle({...event,session:legacySession},alice)
    }
    return handle(event,alice)
  })
  let history=createHistory(platform,'env',()=>now)
  const selected={...visit('upgrading'),stool:{height:1,consistency:0}}
  history.saveSession(selected)
  assert.equal((await history.refresh()).pendingCount,1)
  const unmarked=(await handle({action:'dashboard'},alice)).days.at(-1)
  assert.deepEqual(unmarked,{date:dateKey(now),count:1})
  legacyHandler=false
  history=createHistory(platform,'env',()=>now)
  assert.deepEqual(history.getDashboard().days.at(-1).latest.stool,selected.stool)
  const synced=await history.refresh()
  assert.equal(synced.pendingCount,0)
  assert.equal(synced.days.at(-1).count,1)
  assert.deepEqual(synced.days.at(-1).latest.stool,selected.stool)
  assert.deepEqual([...db.records.values()].find(v=>v.id===selected.id).stool,selected.stool)
})

test('offline restart and missing cloud acknowledgement merge once after retry', async () => {
  const handle = createHandler(memoryDatabase(), () => now)
  let drop = true
  const platform = wxPlatform(async action => {
    const result = await handle(action, alice)
    if (drop && action.action === 'commit') throw new Error('network lost after write')
    return result
  })
  let history = createHistory(platform, 'env', () => now)
  assert.equal(history.saveSession(visit(1)).days.at(-1).count, 1)
  assert.equal((await history.refresh()).syncStatus, 'offline')
  history = createHistory(platform, 'env', () => now)
  assert.equal(history.getDashboard().weekCount, 1)
  assert.equal(history.getDashboard().pendingCount, 1)
  drop = false
  const snapshot = await history.refresh()
  assert.equal(snapshot.weekCount, 1)
  assert.equal(snapshot.pendingCount, 0)
  assert.equal(snapshot.syncStatus, 'synced')
  assert.equal(history.saveSession(visit(1)).pendingCount, 0)
})

test('concurrent refreshes and visits arriving during a response keep both receipts', async () => {
  const handle = createHandler(memoryDatabase(), () => now)
  let unblock
  let announce
  const started = new Promise(resolve => { announce = resolve })
  const wait = new Promise(resolve => { unblock = resolve })
  let first = true
  const platform = wxPlatform(async action => {
    const result = await handle(action, alice)
    if (first && action.action === 'dashboard') { first = false; announce(); await wait }
    return result
  })
  const history = createHistory(platform, 'env', () => now)
  history.saveSession(visit(1))
  const refresh = history.refresh()
  await started
  history.saveSession(visit(2))
  assert.equal(history.refresh(), refresh)
  unblock()
  assert.equal((await refresh).weekCount, 2)
  assert.equal(history.getDashboard().pendingCount, 0)
})

test('disk failure after server commit retains queue and converges on restart', async () => {
  const handle = createHandler(memoryDatabase(), () => now)
  const platform = wxPlatform(action => handle(action, alice))
  const write = platform.setStorageSync
  platform.setStorageSync = (key, value) => {
    if (key.endsWith('.snapshot')) throw new Error('disk full')
    write(key, value)
  }
  let history = createHistory(platform, 'env', () => now)
  history.saveSession(visit(1))
  assert.equal((await history.refresh()).pendingCount, 1)
  platform.setStorageSync = write
  history = createHistory(platform, 'env', () => now)
  assert.equal((await history.refresh()).weekCount, 1)
  assert.equal(history.getDashboard().pendingCount, 0)
})

test('local mode survives restarts and updates the calendar across Monday midnight', async () => {
  let current = Date.parse('2026-11-29T23:59:58+08:00')
  const platform = wxPlatform(() => { throw new Error('unexpected network call') })
  let history = createHistory(platform, '', () => current)
  history.saveSession(visit(1, current))
  assert.equal((await history.refresh()).syncStatus, 'local')
  current += 3000
  history = createHistory(platform, '', () => current)
  assert.equal(history.getDashboard().weekCount, 0)
  assert.deepEqual(history.getDashboard().days.at(-2), { date: '2026-11-29', count: 1 })
  assert.equal(history.getDashboard().days.at(-1).count, 0)
})

test('a phone clock corrected after saving one future visit does not block subsequent records', async () => {
  let serverTime = now
  let phoneTime = now + DAY_MS
  const handle = createHandler(memoryDatabase(), () => serverTime)
  const platform = wxPlatform(action => handle(action, alice))
  const history = createHistory(platform, 'env', () => phoneTime)
  history.saveSession(visit('ahead', phoneTime))
  phoneTime = now
  history.saveSession(visit('valid', phoneTime))
  const pending = await history.refresh()
  assert.equal(pending.pendingCount, 1)
  assert.equal(pending.weekCount, 1)
  assert.equal((await handle({ action: 'dashboard' }, alice)).weekCount, 1)
  phoneTime += DAY_MS
  serverTime = phoneTime
  const synced = await history.refresh()
  assert.equal(synced.pendingCount, 0)
  assert.equal(synced.weekCount, 2)
})

test('older calendar pages are consecutive, owner-scoped, and do not replace the current dashboard',async()=>{
  const db=memoryDatabase()
  const handle=createHandler(db,()=>now)
  for(const offset of [0,29,30,59,60])await handle({action:'commit',session:{...visit('past_'+offset,now-offset*DAY_MS),stool:{height:0,consistency:0,edition:3}}},alice)
  await handle({action:'commit',session:visit('not_alice',now-30*DAY_MS)},{...alice,OPENID:'bob'})
  const platform=wxPlatform(data=>handle(data,alice))
  const history=createHistory(platform,'env',()=>now)
  const live=await history.refresh(false)
  const past=await history.earlier(1)
  assert.equal(past.days.length,30)
  assert.equal(past.days[0].count,1)
  assert.equal(past.days[29].count,1)
  assert.equal(past.days[29].latest.stool.edition,3)
  assert.equal(past.days[29].date,dateKey(now-30*DAY_MS))
  assert.equal(live.days[0].date,dateKey(now-29*DAY_MS))
  assert.equal((await history.earlier(2)).days[29].count,1)
  assert.deepEqual(history.getDashboard(),live)
  for(const page of [0,-1,1.5,'1',1201])await assert.rejects(handle({action:'calendar',page},alice),/CALENDAR_PAGE_INVALID/)
  await assert.rejects(handle({action:'calendar',page:1},{}),/WECHAT_IDENTITY_REQUIRED/)
})

test('local calendar reaches old visits with no network; unknown remote dates are not marked empty',async()=>{
  const platform=wxPlatform(()=>assert.fail('network'))
  const history=createHistory(platform,'',()=>now)
  history.saveSession(visit('far_past',now-30*DAY_MS))
  assert.equal(history.getDashboard(1).days.at(-1).count,1)
  assert.equal(history.getDashboard(0).days.some(d=>d.count),false)
  assert.equal(await history.earlier(1),undefined)
  const online=createHistory(platform,'env',()=>now)
  assert.ok(online.getDashboard(1).days.every(d=>d.unavailable))
})
