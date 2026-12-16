const test = require('node:test')
const assert = require('node:assert/strict')
const scene = require('../miniprogram/scene/period-pond')
const { names } = require('../miniprogram/scene/period-themes')
const themeKey = 'dundun.period.theme.v1'
const journal = 'dundun.period.v1'
const day = '2026-12-13'
const active = { start: day, end: null, flow: {} }
const tap = dataset => ({ currentTarget: { dataset } })
const finger = (x, y, identifier = 1) => ({ clientX: x, clientY: y, identifier })
const down = (page, x, y) => page.down({ touches: [finger(x, y)] })
const move = (page, x, y) => page.move({ touches: [finger(x, y)] })
const up = (page, x, y, id) => page.up({ touches: [], changedTouches: [finger(x, y, id)] })

function device(t, rows = [], theme) {
  t.mock.method(Date, 'now', () => new Date(day + 'T15:00:00').getTime())
  const values = new Map([[journal, structuredClone(rows)]])
  if (theme !== undefined) values.set(themeKey, theme)
  const changes = [], images = [], offsets = [], settled = [], hints = [], pages = []
  const info = { windowWidth: 390, windowHeight: 844, pixelRatio: 2, statusBarHeight: 22 }
  const menu = { top: 28, height: 32, left: 290 }
  const platform = {
    getWindowInfo: () => info,
    getMenuButtonBoundingClientRect: () => menu,
    getStorageInfoSync: () => ({ keys: [...values.keys()] }),
    getStorageSync: k => values.get(k),
    setStorageSync(k, value) { changes.push(k); values.set(k, structuredClone(value)) },
    createInnerAudioContext: () => ({ play() {}, stop() {}, destroy() {} })
  }
  t.mock.method(scene, 'pond', (...args) => {
    images.push(args.at(-1))
    return {
      themeDrag: offset => offsets.push(offset), themeEnd: theme => settled.push(theme),
      stopHint: () => hints.push(true), drag() {}, set() {}, resume() {}, pause() {}, dispose() {}
    }
  })
  let definition
  const name = require.resolve('../miniprogram/pages/period/index')
  global.wx = platform
  global.Page = def => { definition = def }
  delete require.cache[name]
  t.after(() => {
    for (const page of pages) if (!page.dead) page.onUnload()
    delete require.cache[name]
    delete global.Page
    delete global.wx
  })
  require(name)
  function open() {
    const page = Object.create(definition)
    pages.push(page)
    page.data = structuredClone(definition.data)
    page.setData = patch => Object.assign(page.data, patch)
    page.createSelectorQuery = () => ({
      select() { return this }, fields() { return this },
      exec(cb) { cb([{ node: {}, width: info.windowWidth, height: info.windowHeight }]) }
    })
    page.onLoad()
    page.onShow()
    page.onReady()
    return page
  }
  return { open, info, menu, changes, values, images, offsets, settled, hints, platform }
}

test('idle header swipes follow the finger, wrap across all ten themes, and persist independently', t => {
  assert.deepEqual(names, ['07', '08', '09', '10', '11', '12', '13', '14', '15', '16'])
  const { open, changes, values, images, offsets, settled, hints } = device(t, [], 'broken')
  const p = open()
  assert.deepEqual(images, [0])
  for (const index of names.keys()) {
    const expected = (index + 1) % names.length
    down(p, 320, 116)
    move(p, 242, 121)
    assert.equal(offsets.at(-1), -.2)
    assert.equal(p.data.theme, index)
    up(p, 164, 121)
    assert.equal(offsets.at(-1), -.4)
    assert.equal(settled.at(-1), expected)
    assert.equal(p.data.theme, expected)
  }
  down(p, 100, 95)
  move(p, 590, 96)
  assert.equal(offsets.at(-1), 1)
  up(p, 320, 96)
  const last = names.length - 1
  assert.equal(p.data.theme, last)
  p.onHide()
  p.onUnload()
  assert.equal(open().data.theme, last)
  assert.deepEqual(images, [0, last])
  assert.deepEqual(changes, Array(names.length + 1).fill(themeKey))
  assert.deepEqual(values.get(journal), [])
  assert.deepEqual(hints, [])
})

test('a cancelled drag, tiny stroke, wrong finger or vertical start returns to the original image', t => {
  const { open, changes, offsets, settled, hints } = device(t, [active], 3)
  const p = open()
  down(p, 220, 120)
  up(p, 200, 124)
  assert.equal(settled.at(-1), 3)
  offsets.length = 0
  down(p, 220, 120)
  move(p, 215, 150)
  up(p, 30, 180)
  assert.deepEqual(offsets, [])
  for (const stop of [
    () => p.cancelTouch(),
    () => p.down({ touches: [finger(130, 130), finger(130, 350, 2)] }),
    () => p.move({ touches: [finger(130, 130), finger(130, 350, 2)] }),
    () => up(p, 20, 130, 2),
    () => p.onResize(),
    () => p.onHide()
  ]) {
    down(p, 240, 120)
    move(p, 107, 122)
    stop()
    up(p, 107, 122)
    assert.equal(p.data.theme, 3)
    assert.equal(p.touch, null)
  }
  assert.deepEqual(settled, Array(8).fill(3))
  assert.deepEqual(hints, [])
  assert.deepEqual(changes, [])
})

test('only a centre gesture stops the animation hint; the gesture owner cannot change mid-stroke', t => {
  const { open, hints, changes, values, settled } = device(t, [active])
  const p = open()
  down(p, 310, 151)
  move(p, 200, 161)
  up(p, 32, 370)
  assert.equal(p.data.theme, 1)
  assert.deepEqual(changes, [themeKey])
  assert.equal(p.data.canUndo, false)
  assert.equal(hints.length, 0)
  down(p, 200, 380)
  move(p, 163, 380)
  up(p, 54, 140)
  assert.equal(p.data.color, 1)
  assert.equal(p.data.theme, 1)
  assert.deepEqual(settled, [1])
  down(p, 282, 378)
  up(p, 282, 378)
  assert.equal(p.data.pain, 2)
  assert.equal(hints.length, 2)
  p.openCalendar()
  down(p, 210, 116)
  up(p, 210, 158)
  assert.equal(hints.length, 2)
  assert.equal(p.data.selectedLevel, 2)
  assert.deepEqual(values.get(journal), [{ ...active, flow: { [day]: 2 }, color: { [day]: 1 }, pain: { [day]: 2 } }])
  assert.deepEqual(settled, [1])
})

test('summary previews are not saved until release and a selected reading can be cleared and undone alone', t => {
  const { open, changes, values } = device(t, [active])
  const p = open()
  assert.deepEqual(p.data.summary.map(item => item.value), [0, 0, 1])
  p.inspect(tap({ field: 'color' }))
  assert.equal(p.data.detail.text, '未填')
  p.clearField()
  down(p, 180, 370)
  move(p, 180, 475)
  assert.equal(p.data.detail, null)
  assert.equal(p.data.summary[0].value, 3)
  assert.deepEqual(changes, [])
  up(p, 180, 475)
  down(p, 180, 370)
  up(p, 225, 370)
  down(p, 180, 370)
  up(p, 180, 370)
  assert.deepEqual(p.data.summary.map(item => item.text), ['多', '暗红', '中'])
  const saved = structuredClone(values.get(journal))
  for (const [field, key] of [['level', 'flow'], ['color', 'color'], ['pain', 'pain']]) {
    p.inspect(tap({ field }))
    assert.equal(p.data.detail.field, field)
    assert.deepEqual(values.get(journal), saved)
    p.clearField()
    assert.equal(p.data.detail, null)
    const expected = structuredClone(saved)
    if (key === 'flow') expected[0].flow = {}
    else delete expected[0][key]
    assert.deepEqual(values.get(journal), expected)
    p.undo()
    assert.deepEqual(values.get(journal), saved)
  }
})

test('calendar and photo buttons flank the date, clear of modes, sound and capsule', t => {
  const { open, info, menu } = device(t)
  const p = open()
  for (const [width, height, left] of [[320, 568, 205], [320, 568, 220], [320, 568, 320],
    [375, 667, 278], [390, 844, 390], [430, 932, 330], [440, 956, 440]]) {
    Object.assign(info, { windowWidth: width, windowHeight: height })
    menu.left = left
    p.onResize()
    const { handleX, calendarX, handleY, toolSize, top, barSize, soundX, soundOffset, tabs, headerX, headerWidth, headerTop, compact } = p.data
    assert.ok(toolSize>=44 && calendarX>=8 && handleX+toolSize<=width-8)
    assert.ok(calendarX+toolSize<headerX-headerWidth/2 && handleX>headerX+headerWidth/2)
    assert.equal(handleY+toolSize/2,headerTop+(compact?49:59)/2)
    assert.equal(headerX-calendarX, handleX+toolSize-headerX)
    for(const start of [calendarX,handleX]){
      const clear = (x, y, w, h) => x+w<=start || start+toolSize<=x || y+h<=handleY || handleY+toolSize<=y
      assert.ok(clear(soundX,top+soundOffset,barSize,barSize))
      assert.ok(clear(left,top,width-left,menu.height))
      assert.ok(tabs.every(tab => clear(tab.x,top,barSize,barSize)))
    }
    assert.ok(p.themeBottom <= height * .28)
  }
})

test('a missing animation adapter or failed theme storage never overwrites the period journal', t => {
  const { open, platform, values } = device(t, [active], 4)
  const p = open()
  p.scene = null
  platform.setStorageSync = () => { throw new Error('full') }
  down(p, 100, 132)
  up(p, 216, 131)
  assert.equal(p.data.theme, 3)
  assert.match(p.data.error, /未保存/)
  assert.equal(values.get(themeKey), 4)
  assert.deepEqual(values.get(journal), [active])
})

test('a tap advances exactly once, a drag from a button never also activates it, and the calendar is independent',t=>{
  const {open,values,changes}=device(t,[active],9)
  const p=open()
  const press=(tool,dx=0)=>{
    const x=(tool==='theme'?p.data.handleX:p.data.calendarX)+20,y=p.data.handleY+20
    p.down({...tap({tool}),touches:[finger(x,y)]})
    if(dx)move(p,x+dx,y)
    up(p,x+dx,y)
    p.headerTap(tap({tool}))
  }
  press('theme')
  assert.equal(p.data.theme,0)
  press('theme',-140)
  assert.equal(p.data.theme,1)
  press('calendar',140)
  assert.equal(p.data.theme,0)
  assert.equal(p.data.open,false)
  press('calendar')
  assert.equal(p.data.open,true)
  assert.deepEqual(changes,[themeKey,themeKey,themeKey])
  assert.deepEqual(values.get(journal),[active])
})

test('side background swipes cycle every artwork without setting pain, colour or flow',t=>{
  const {open,changes,values}=device(t,[active])
  const p=open()
  for(let i=1;i<=names.length;i++){
    down(p,16,237)
    move(p,133,247)
    up(p,226,280)
    assert.equal(p.data.theme,(names.length-i)%names.length)
  }
  assert.deepEqual(changes,Array(names.length).fill(themeKey))
  assert.deepEqual(values.get(journal),[active])
  p.openCalendar()
  assert.equal(p.data.cells.find(c=>c.day===day).pain,0)
})

test('a tap advances exactly once, a drag from a button never also activates it, and the calendar is independent',t=>{
  const {open,values,changes}=device(t,[active],9)
  const p=open()
  const press=(tool,dx=0)=>{
    const x=(tool==='theme'?p.data.handleX:p.data.calendarX)+20,y=p.data.handleY+20
    p.down({...tap({tool}),touches:[finger(x,y)]})
    if(dx)move(p,x+dx,y)
    up(p,x+dx,y)
    p.headerTap(tap({tool}))
  }
  press('theme')
  assert.equal(p.data.theme,0)
  press('theme',-140)
  assert.equal(p.data.theme,1)
  press('calendar',140)
  assert.equal(p.data.theme,0)
  assert.equal(p.data.open,false)
  press('calendar')
  assert.equal(p.data.open,true)
  assert.deepEqual(changes,[themeKey,themeKey,themeKey])
  assert.deepEqual(values.get(journal),[active])
})

test('side background swipes cycle every artwork without setting pain, colour or flow',t=>{
  const {open,changes,values}=device(t,[active])
  const p=open()
  for(let i=1;i<=names.length;i++){
    down(p,16,237)
    move(p,133,247)
    up(p,226,280)
    assert.equal(p.data.theme,(names.length-i)%names.length)
  }
  assert.deepEqual(changes,Array(names.length).fill(themeKey))
  assert.deepEqual(values.get(journal),[active])
  p.openCalendar()
  assert.equal(p.data.cells.find(c=>c.day===day).pain,0)
})
