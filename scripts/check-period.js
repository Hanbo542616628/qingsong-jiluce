// Exercise the generated WXML, handlers and local storage in fresh browser contexts.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { names } = require('../miniprogram/scene/period-themes')
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), bundled] }))
const folder = path.resolve(process.argv[2] || path.join(__dirname, '../previews/v2'))
const today = '2026-12-13'
const url = pathToFileURL(path.join(folder, 'interactive.html')).href + '?day=' + today + '&room=2'
const active = { start: today, end: null, flow: { [today]: 2 } }
const backfill = { start: '2026-12-02', end: '2026-12-06', flow: {} }
const dayCell = day => '.period-day[data-day="' + day + '"]'

async function expectData(page, records) {
  const snapshot = await page.evaluate(() => {
    const dashboard = load('services/history').getDashboard()
    return {
      periods: wx.getStorageSync('dundun.period.v1'),
      week: dashboard.weekCount,
      month: dashboard.days.reduce((n, day) => n + day.count, 0),
      visits: wx.getStorageInfoSync().keys.filter(key => key.includes('.visit.'))
    }
  })
  assert.deepEqual(snapshot, { periods: records, week: 0, month: 0, visits: [] })
}

async function home(page) {
  await page.locator('.room-page[data-room="2"][data-phase="idle"] .period-switch').waitFor()
  assert.equal(await page.locator('.period-page').count(), 0)
  assert.equal(await page.evaluate(() => stack.length), 1)
}

async function expectState(page, state) {
  await page.locator('.period-page[data-state="' + state + '"]').waitFor()
  assert.equal(await page.locator('.period-page').count(), 1)
  assert.equal(await page.evaluate(() => stack.length), 2)
}

async function swipe(page, selector, dx, dy) {
  const box=await page.locator(selector).boundingBox()
  const x=box.x+box.width/2, y=box.y+box.height/2
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x+dx,y+dy,{steps:12})
  await page.mouse.up()
}
async function verifyThemes(page) {
  // Respect the same bundled image URLs that Canvas uses on the device.
  await page.locator('#pond').evaluate(async (canvas, names) => {
    for (const name of names) {
      const image = canvas.createImage()
      image.src = (Number(name) < 13 ? '/periodArt/' : '/periodDream/') + name + '.jpg'
      if (!image.getAttribute('src').startsWith('data:image/jpeg;base64,')) throw Error('Not bundled: ' + image.src)
      await image.decode()
      if (image.naturalWidth !== 887 || image.naturalHeight !== 1774) throw Error('Wrong dimensions: ' + image.src)
    }
  }, names)
  async function change(start, distance, theme) {
    await swipe(page,start,distance,0)
    await page.locator('.period-page[data-theme="' + theme + '"]').waitFor()
    assert.equal(await page.evaluate(() => wx.getStorageSync('dundun.period.theme.v1')),theme)
  }
  for (let i=1; i<=names.length; i++) await change('.p-theme-handle',-94,i%names.length)
  await change('.p-header',94,names.length-1)
  await page.locator('.p-theme-handle').click()
  await page.locator('.period-page[data-theme="0"]').waitFor()
  const {width,height}=page.viewportSize()
  // Wait for the panel to finish sliding before touching the real artwork.
  for(let i=1;i<=names.length;i++){
    await page.waitForTimeout(430)
    await page.mouse.move(width*.04,height*.28)
    await page.mouse.down()
    await page.mouse.move(width*.65,height*.30,{steps:6})
    await page.mouse.up()
    const next=(names.length-i)%names.length
    await page.locator('.period-page[data-theme="'+next+'"]').waitFor()
    assert.equal(await page.evaluate(()=>wx.getStorageSync('dundun.period.theme.v1')),next)
  }
  await page.waitForTimeout(450)
}
async function verifyLayout(page){
  const issues=await page.evaluate(()=>{
    const errors=[]
    const inside=(rect,container)=>rect.left>=container.left-1 && rect.top>=container.top-1 &&
      rect.bottom<=container.bottom+1 && rect.right<=container.right+1
    for(const text of document.querySelectorAll('.p-option wx-text,.p-cta wx-text,.p-tag wx-text,.p-jump wx-text,.p-n wx-text,.p-day-symbol,.p-n .p-bolts')){
      const rect=text.getBoundingClientRect(), parent=text.closest('button').getBoundingClientRect()
      if(!inside(rect,parent))errors.push('label outside button '+text.textContent)
      if(!text.closest('.period-day') && Math.abs(rect.top+rect.height/2-parent.top-parent.height/2)>1)
        errors.push('vertical offset '+text.textContent)
    }
    for(const symbol of document.querySelectorAll('.has-pain .p-day-symbol')){
      const bolts=symbol.parentNode.querySelector('.p-bolts').getBoundingClientRect()
      if (bolts.right>symbol.getBoundingClientRect().left) errors.push('overlapping pain and colour')
    }
    const cells=Array.from(document.querySelectorAll('.period-day .p-n wx-text'))
    for(let i=0;i<cells.length;i++)if(Math.abs(cells[i].getBoundingClientRect().y-cells[i-i%7].getBoundingClientRect().y)>.7)
      errors.push('shifted day in row '+Math.floor(i/7))
    const sheet=document.querySelector('.p-calendar')
    if(sheet && sheet.clientHeight+1<sheet.scrollHeight)errors.push('scroll range '+(sheet.scrollHeight-sheet.clientHeight))
    return errors
  })
  assert.deepEqual(issues,[])
}
async function checkScreen(browser, viewport, output) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1.5, timezoneId: 'Asia/Shanghai' })
  const errors = []
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(6500)
    page.on('pageerror', error => errors.push(error.message))
    const click = selector => page.locator(selector).click()
    const enter = async state => {
      await click('.period-switch')
      await expectState(page, state)
    }
    const leave = async () => {
      await click('.period-return')
      await home(page)
    }
    const screenshot = async name => {
      await page.locator('.period-page .p-message').waitFor({ state: 'hidden' })
      await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity)
        .map(a=>a.finished.catch(()=>{}))))
      await page.screenshot({ path: path.join(output, name + '-' + viewport.width + 'x' + viewport.height + '.png') })
    }

    await page.goto(url)
    await home(page)
    await expectData(page, null)
    await enter('idle')
    await click('.period-history')
    await page.locator('.p-tag[data-kind="start"]').waitFor()
    await click('.period-close')
    await click('.p-recent-day[data-day="2026-12-10"]')
    await page.locator(dayCell('2026-12-10')+'.chosen').waitFor()
    await click('.period-close')
    await expectData(page,null)
    await page.locator('.period-primary').dblclick({ delay: 25 })
    await expectState(page, 'active')
    await expectData(page, [{ ...active, flow: {} }])
    await verifyThemes(page)
    await expectData(page, [{ ...active, flow: {} }])
    await swipe(page,'.p-friend',0,50)
    const colored={...active,color:{[today]:3}}
    const logged={...colored,pain:{[today]:3}}
    await expectData(page, [active])
    await verifyLayout(page)
    await swipe(page,'.p-friend',136,0)
    await expectData(page,[colored])
    await page.locator('.p-stat[data-field="pain"][data-value="1"]').waitFor()
    for(const pain of [2,3,1,2,3]){
      await click('.p-friend')
      await expectData(page,[{...colored,pain:{[today]:pain}}])
    }
    await expectData(page,[logged])
    await swipe(page,'.p-friend',1,61)
    await expectData(page,[{...logged,flow:{[today]:3}}])
    await swipe(page,'.p-friend',0,-61)
    await expectData(page,[logged])
    if (viewport.width === 320) { await page.waitForTimeout(900);await screenshot('active') }
    await leave()
    await expectData(page, [logged])
    await enter('active')
    await expectData(page, [logged])
    await page.locator('.p-summary [data-field="level"][data-value="2"]').waitFor()
    // A deliberate end belongs outside the 600 ms rapid-tap guard.
    await page.waitForTimeout(650)
    await click('.period-primary')
    await expectState(page, 'ended')
    await expectData(page, [{ ...logged, end: today }])
    await click('.period-undo')
    await expectState(page, 'active')
    await expectData(page, [logged])

    await click('.period-history')
    await click(dayCell(backfill.start))
    await click('.p-tag[data-kind="start"]')
    await click(dayCell(backfill.end))
    assert.equal(await page.locator('.period-day.candidate').count(),5)
    await expectData(page,[logged])
    await click('.p-tag[data-kind="end"]')
    await expectData(page,[backfill,logged])
    await page.locator('.period-close').waitFor()
    assert.deepEqual(await page.locator('.period-day.marked').evaluateAll(cells => cells.map(cell => cell.dataset.day)),
      ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', today])
    await swipe(page,'.p-sample',0,-40)
    await swipe(page,'.p-sample',-24,0)
    await click('.p-sample')
    const saved={...backfill,flow:{[backfill.end]:1},pain:{[backfill.end]:1},color:{[backfill.end]:1}}
    await expectData(page,[saved,logged])
    for(const [date,icon,count] of [[today,'d2p3',3],[backfill.end,'d1p1',1]]){
      assert.equal(await page.locator(dayCell(date)+' .p-bolt').count(),count)
      const src=await page.locator(dayCell(date)+' .p-day-symbol').getAttribute('src')
      assert.ok(src.startsWith('data:image/png'))
      assert.equal(src,await page.evaluate(key=>IMAGES['/assets/period/'+key+'.png'],icon))
    }
    await verifyLayout(page)
    await screenshot('calendar')
    await swipe(page,'.calendar-swipe',100,3)
    await page.locator(dayCell('2026-11-30')).waitFor()
    assert.equal(await page.locator('.period-day').count(),42)
    await click(dayCell('2026-11-30'))
    await click('.p-tag[data-kind="end"]')
    await click(dayCell('2026-11-26'))
    await click('.p-tag[data-kind="start"]')
    await verifyLayout(page)
    await expectData(page,[{start:'2026-11-26',end:'2026-11-30',flow:{}},saved,logged])
    await click('.p-calendar .period-undo')
    await expectData(page,[saved,logged])
    await click('.period-close')
    await expectState(page, 'active')
    await leave()

    for (let i = 0; i < 3; i++) {
      await enter('active')
      await expectData(page, [saved, logged])
      await leave()
      await expectData(page, [saved, logged])
    }
    await page.reload()
    await home(page)
    await enter('active')
    await expectData(page, [saved, logged])
    await leave()
    // Isolate the forecast example from the irregular backfill journal.
    const regular=[{start:'2026-11-15',end:'2026-11-19',flow:{}},logged]
    await page.evaluate(rows=>wx.setStorageSync('dundun.period.v1',rows),regular)
    await enter('active')
    await click('.period-history')
    await page.locator('.p-keyline').waitFor()
    await page.locator('.p-calendar').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
    assert.match(await page.locator('.p-forecast').textContent(),/不可用于避孕/)
    await page.locator(dayCell('2026-12-27')+'.phase-ovulation').waitFor()
    await verifyLayout(page)
    await screenshot('forecast')
    const grid=page.locator('.calendar-swipe')
    const top=(await grid.boundingBox()).y
    await swipe(page,'.calendar-swipe',-110,3)
    await page.locator(dayCell('2027-01-10')+'.phase-period').waitFor()
    await page.locator('.p-ranges').waitFor()
    assert.equal(await page.locator('.p-actions').count(),0)
    const moved=(await grid.boundingBox()).y-top
    assert.ok(Math.abs(moved)<=2,'The grid shifted vertically by '+moved+'px')
    await verifyLayout(page)
    await screenshot('future')
    assert.equal(await page.locator('.phase-period.marked').count(),0)
    await swipe(page,'.calendar-swipe',110,0)
    await page.locator(dayCell(today)+'.chosen').waitFor()
    await expectData(page,regular)
    await click('.period-close')
    await leave()
    assert.deepEqual(errors, [])
    console.log('Period journal passed at ' + viewport.width + 'x' + viewport.height)
  } catch (error) {
    if (errors.length) console.error(errors)
    throw error
  } finally {
    await context.close()
  }
}

async function check() {
  const executablePath = [process.env.BROWSER_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(file => file && fs.existsSync(file))
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'dundun-period-'))
  console.log('Screenshots in ' + output)
  const browser = await chromium.launch({ headless: true, executablePath })
  try {
    await checkScreen(browser, { width: 320, height: 568 }, output)
    await checkScreen(browser, { width: 430, height: 932 }, output)
  } finally {
    await browser.close()
  }
}

check().catch(error => { console.error(error); process.exitCode = 1 })
