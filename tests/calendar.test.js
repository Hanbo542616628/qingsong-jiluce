const test=require('node:test')
const assert=require('node:assert/strict')
const history=require('../miniprogram/services/history')
const {calendarMethods}=require('../miniprogram/pages/history/calendar')
const {recentDates}=require('../miniprogram/services/rules')
const fs=require('node:fs'),path=require('node:path')

test('user-visible views and accessibility labels omit rankings, samples and developer tools',()=>{
  const pages=path.join(__dirname,'../miniprogram/pages')
  for(const folder of ['history','room']){
    for(const file of fs.readdirSync(path.join(pages,folder)).filter(f=>/\.(wxml|json)$/.test(f))){
      const markup=fs.readFileSync(path.join(pages,folder,file),'utf8')
      assert.doesNotMatch(markup,/全国|模拟|榜单|参考样本|排名|示例数据|动画采样|画布未能加载|云端已同步|隐私与同步|[Dd]emo|ticket\.people|×2 多次记录/)
    }
  }
  const page={...calendarMethods,setData(update){this.data=update}}
  const days=recentDates(Date.UTC(2026,11,1,4)).map(date=>({date,count:0}))
  const hidden={rank:{percent:99},monthRank:{percent:97},reference:{seedVisits:700,percentBelow:94}}
  page.display({days,...hidden,dayFrequency:{recorded:0,valid:30}})
  assert.equal(page.data.ticket,null)
  days[29].count=2
  page.display({days,...hidden,dayFrequency:{recorded:1,valid:30}})
  assert.equal(page.data.ticket.value,3)
  assert.equal(page.data.cells.at(-1).count,2)
  assert.doesNotMatch(JSON.stringify(page.data),/模拟|全国|排名|超过|seedVisits|percentBelow|monthRank/)
})

test('neither calendar entry can render a record settings button or panel',()=>{
  const pages=path.join(__dirname,'../miniprogram/pages')
  for(const folder of ['history','room']){
    for(const name of fs.readdirSync(path.join(pages,folder)).filter(file=>file.endsWith('.wxml'))){
      const source=fs.readFileSync(path.join(pages,folder,name),'utf8')
      assert.doesNotMatch(source,/记录设置|record-settings|privacy\.wxml|bindtap="(?:openPrivacy|chooseStorage)"/)
    }
  }
})

test('history keeps the date, repeat count and latest shape in distinct fields',()=>{
  const dates=recentDates(Date.UTC(2026,11,1,4))
  const stool={edition:3,height:1,consistency:0}
  const page={...calendarMethods,setData(update){this.data=update}}
  page.display({days:dates.map((date,i)=>({date,count:i===29 ? 3 : 0,latest:i===29 ? {stool} : null})),
    syncStatus:'local',reference:{dailyRate:1.25,personalDailyRate:3,typicalStool:stool,seedVisits:700,observedVisits:0}})
  const {cells}=page.data
  assert.equal(cells.filter(c=>!c.blank).length,30)
  assert.equal(cells.at(-1).today,true)
  assert.equal(cells.at(-1).day,1)
  assert.equal(cells.at(-1).count,3)
  assert.equal(cells.at(-1).icon,'/assets/stools-v3/2-1.png')
  assert.equal(page.data.total,3)
  assert.equal(page.data.activeDays,1)
  assert.equal(page.data.weekRows,Math.ceil(cells.length/7))
  assert.equal(page.data.hasRepeat,true)
  assert.ok(Object.keys(page.data).every(key=>!/reference|rank|basis|percent/i.test(key)))
  assert.equal(page.data.average,'3')
})

test('an empty or legacy-only calendar works offline and never reads the national comparison',()=>{
  const dates=recentDates(Date.UTC(2026,11,27,4))
  const page={...calendarMethods,setData(update){this.data=update}}
  const days=dates.map(date=>({date,count:0}))
  const data={days,syncStatus:'local',get reference(){throw Error('calendar read national reference')}}
  page.display(data)
  assert.equal(page.data.cells.filter(c=>!c.blank).length,30)
  assert.equal(page.data.total,0)
  assert.equal(page.data.modalIcon,'')
  assert.equal(page.data.hasRepeat,false)
  days[29].count=123
  page.display(data)
  assert.equal(page.data.hasLegacy,true)
  assert.equal(page.data.hasRepeat,true)
  assert.equal(page.data.cells.at(-1).count,123)
})

test('a late response cannot reopen or update a departed calendar',async t=>{
  let finish
  t.mock.method(history,'refresh',includePopulation=>{
    assert.equal(includePopulation,false)
    return new Promise(resolve=>{finish=resolve})
  })
  const page={...calendarMethods,visit:1,visible:true,display(){assert.fail('stale calendar paint')}}
  const pending=page.refresh()
  page.visible=false;page.visit++
  finish();await pending
})

test('journal swipe ignores taps, vertical movement, cancellation and multi-touch',()=>{
  const pages=[]
  const page={...calendarMethods,swipeMonth(step){pages.push(step)}}
  const contact=(x,y,identifier=3)=>({identifier,clientX:x,clientY:y})
  function stroke(x,y){page.swipeStart({touches:[contact(150,120)]});page.swipeEnd({changedTouches:[contact(x,y)]})}
  stroke(150,120);stroke(172,127);stroke(228,325)
  page.swipeStart({touches:[contact(150,120)]})
  page.swipeCancel()
  page.swipeEnd({changedTouches:[contact(44,200)]})
  page.swipeStart({touches:[contact(150,120),contact(36,120,4)]})
  page.swipeEnd({changedTouches:[contact(44,120)]})
  assert.deepEqual(pages,[])
  stroke(25,139);stroke(291,113)
  assert.deepEqual(pages,[1,-1])
})

test('a late response cannot overwrite a newer journal page or add today to a historical grid',async t=>{
  const pending=[]
  const at=Date.UTC(2026,11,13)
  const days=n=>recentDates(at-n*30*86400000).map(date=>({date,count:0,unavailable:n!==0}))
  t.mock.method(history,'getDashboard',n=>({days:days(n)}))
  t.mock.method(history,'earlier',()=>new Promise(resolve=>pending.push(resolve)))
  const page={...calendarMethods,visit:1,visible:true,data:{pageIndex:0},setData(update){Object.assign(this.data,update)}}
  assert.equal(page.swipeMonth(1),false)
  page.swipeMonth(-1)
  assert.equal(page.data.cells.some(c=>c.today),false)
  assert.equal(page.data.incomplete,true)
  page.swipeMonth(-1)
  pending[0]({days:days(1)})
  await Promise.resolve()
  assert.equal(page.data.pageIndex,2)
  page.swipeMonth(1);page.swipeMonth(1)
  assert.equal(page.data.cells.at(-1).today,true)
  pending[1]({days:days(2)})
  pending[2]({days:days(1)})
  await Promise.resolve()
  assert.equal(page.data.pageIndex,0)
  assert.equal(page.data.incomplete,false)
})
