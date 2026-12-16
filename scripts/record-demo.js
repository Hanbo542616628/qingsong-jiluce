// Capture the composed page, including the calendar's typeset date cells,
// alongside the actual sound events produced by the page's gesture handlers.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {pathToFileURL} = require('node:url')
const {tapSculpt,dragSculpt}=require('./sculpt-gesture')
const clock=require('../miniprogram/summit-clock')
const {wrap}=require('../miniprogram/scene/rooms')
const bundled = path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {chromium} = require(require.resolve('playwright',{paths:[process.cwd(),bundled]}))
const folder = path.resolve(__dirname,'../previews/v2')

async function drag(page,from,to,steps=12) {
  await page.mouse.move(...from);await page.mouse.down()
  for(let i=1;i<=steps;i++) {
    await page.mouse.move(from[0]+(to[0]-from[0])*i/steps,from[1]+(to[1]-from[1])*i/steps)
    await page.waitForTimeout(18)
  }
  await page.mouse.up()
}

async function startCapture(page) {
  await page.evaluate(async()=>{
    const audio=new AudioContext(), bus=audio.createMediaStreamDestination()
    const master=audio.createGain()
    // Leave space for AAC intersample peaks where the lid and water overlap.
    master.gain.value=.68
    master.connect(bus)
    const silence=audio.createConstantSource()
    silence.offset.value=0
    silence.connect(bus)
    silence.start()
    await audio.resume()
    const play=HTMLMediaElement.prototype.play, wired=new WeakSet(), heard=[]
    window.captureHasCue=name=>heard.includes('/assets/'+name+'.wav')
    HTMLMediaElement.prototype.play=function() {
      if(!wired.has(this)) {
        audio.createMediaElementSource(this).connect(master)
        wired.add(this)
      }
      heard.push(Object.keys(SOUNDS).find(file=>SOUNDS[file]===this.src))
      return play.call(this)
    }

    const canvas=document.createElement('canvas')
    canvas.width=innerWidth
    canvas.height=innerHeight
    const ctx=canvas.getContext('2d'), stream=canvas.captureStream(30)
    stream.addTrack(bus.stream.getAudioTracks()[0])
    let latest=null,frameCount=0
    window.captureFrame=async jpeg=>{
      const frame=new Image()
      frame.src='data:image/jpeg;base64,'+jpeg
      await frame.decode()
      latest=frame
      frameCount++
      ctx.drawImage(frame,0,0,canvas.width,canvas.height)
    }
    // A held calendar page still needs video samples for the tail of the clip.
    setInterval(()=>{if(latest)ctx.drawImage(latest,0,0,canvas.width,canvas.height)},100)
    const active=new Map()
    window.beginCapture=name=>{
      const recorder=new MediaRecorder(stream,{mimeType:'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        videoBitsPerSecond:2600000,audioBitsPerSecond:96000})
      const parts=[],firstCue=heard.length
      const stopped=new Promise((resolve,reject)=>{
        recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
        recorder.onerror=e=>reject(e.error)
        recorder.onstop=()=>resolve(new Blob(parts,{type:'video/mp4'}))
      })
      active.set(name,{recorder,firstCue,stopped,firstFrame:frameCount})
      recorder.start(200)
    }
    window.endCapture=async name=>{
      const {recorder,firstCue,stopped,firstFrame}=active.get(name)
      recorder.stop()
      const blob=await stopped
      const pcm=await audio.decodeAudioData(await blob.arrayBuffer())
      let peak=0
      for(const v of pcm.getChannelData(0))peak=Math.max(peak,Math.abs(v))
      const url=await new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onerror=()=>reject(reader.error)
        reader.onload=()=>resolve(reader.result)
        reader.readAsDataURL(blob)
      })
      return {url,seconds:pcm.duration,peak,cues:heard.slice(firstCue),frames:frameCount-firstFrame}
    }
  })
  const source=await page.context().newCDPSession(page)
  let lastFrame=Promise.resolve()
  source.on('Page.screencastFrame',({data,sessionId})=>{
    lastFrame=lastFrame.then(async()=>{
      await page.evaluate(jpeg=>window.captureFrame(jpeg),data)
      await source.send('Page.screencastFrameAck',{sessionId})
    }).catch(()=>{})
  })
  await source.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:390,maxHeight:844,everyNthFrame:1})
  const still=await page.screenshot({type:'jpeg',quality:88})
  await page.evaluate(jpeg=>window.captureFrame(jpeg),still.toString('base64'))
  return source
}

async function saveCapture(page,name,minimumSeconds) {
  const {url,peak,seconds,cues,frames}=await page.evaluate(key=>window.endCapture(key),name)
  assert.ok(peak>.1 && peak<1 && seconds>minimumSeconds,
    'recording '+name+' has peak '+peak.toFixed(3)+' over '+seconds.toFixed(2)+' seconds')
  assert.ok(frames>minimumSeconds*8,'insufficient distinct screen captures in '+name)
  const occurrences=name=>cues.filter(file=>file==='/assets/'+name+'.wav').length
  const files=names=>names.map(cue=>'/assets/'+cue+'.wav')
  const finale=files(['bloom','impact','result','fall','splash','lid','flush'])
  const calendar=files(['hinge','paper-flight','paper-unfold','lid',
    'paper-unfold','hinge','paper-flight','lid'])
  if(name==='audio-visit') {
    assert.deepEqual(cues,[
      ...files(['hinge','steps','steps','steps','pivot','pivot','fabric','sit','strain','plop',
        'wipe','wipe','wipe','pivot','quest','stamp']),...finale,...calendar
    ])
  }
  if (name==='empty-options') {
    for (const cue of ['plop','quest','bloom','impact','result','stamp','fall','splash','flush']) {
      assert.equal(occurrences(cue),0,'unexpected '+cue+' in an untouched visit')
    }
    assert.equal(occurrences('hinge'),2)
    assert.equal(occurrences('lid'),2)
  }
  if(name==='mountain-finale') {
    assert.deepEqual(cues,finale)
  }
  if(name==='paper-calendar') {
    assert.deepEqual(cues,calendar)
  }
  if(name==='ending' || name==='scene-sound' || name==='wipe-to-summit') {
    assert.equal(occurrences('quest'),1,'the reveal must sound once')
    assert.equal(occurrences('wipe'),3,'each swing should have its own rub')
    assert.ok(occurrences('stamp')>0,'a selected shape should click')
    assert.ok(cues.indexOf('/assets/quest.wav')<cues.indexOf('/assets/stamp.wav'))
    assert.deepEqual(cues.slice(cues.indexOf('/assets/bloom.wav')),finale)
  }
  fs.writeFileSync(path.join(folder,name+'.mp4'),Buffer.from(url.split(',')[1],'base64'))
  console.log(name,seconds.toFixed(2)+'s audio,',cues.length,'sounds, peak',peak.toFixed(3))
}

async function recordEmptyOptions(page) {
  // Record both gestures through the public page, with a fresh local account.
  await page.evaluate(()=>{
    const room=stack.at(-1)
    window.seenRoomPhases=new Set()
    const collect=()=>{
      window.seenRoomPhases.add(room.data.phase)
      requestAnimationFrame(collect)
    }
    collect()
    window.beginCapture('empty-options')
  })
  const up=()=>drag(page,[165,583],[165,387],8)
  const seat=page.locator('.room-page[data-phase="seated"]')
  await page.waitForTimeout(420)
  await up()
  await seat.waitFor()
  await page.waitForTimeout(370)
  await up()
  await page.waitForFunction(()=>stack.at(-1).data.phase==='rewind')
  await page.locator('.room-page[data-phase="idle"]').waitFor()
  assert.ok(await page.locator('.sound-switch').isVisible() && await page.locator('.history-link').isVisible())
  assert.equal(await page.evaluate(()=>wx.getStorageSync('dundun.room.draft.v1')),null)
  await page.waitForTimeout(520)
  await up()
  await seat.waitFor()
  await page.waitForTimeout(370)
  await drag(page,[165,387],[165,583],8)
  await page.locator('.room-page[data-phase="rewind"]').waitFor()
  await page.locator('.room-page[data-phase="idle"]').waitFor()
  const phases=await page.evaluate(()=>Array.from(window.seenRoomPhases))
  for(const phase of phases)assert.ok(['idle','enter','seated','rewind'].includes(phase),'unexpected '+phase)
  assert.equal(await page.locator('.history-page').count(),0)
  assert.equal(await page.evaluate(()=>load('services/history').getDashboard().weekCount),0)
  assert.equal(await page.evaluate(()=>wx.getStorageSync('dundun.room.draft.v1')),null)
  await page.waitForTimeout(500)
  await saveCapture(page,'empty-options',9)
}

// A full-speed audio review, with the real gesture clock and no jump cuts.
async function recordAudioVisit(page) {
  await page.evaluate(()=>window.beginCapture('audio-visit'))
  await page.waitForTimeout(400)
  await drag(page,[185,590],[185,385],8)
  await page.locator('.room-page[data-phase="seated"]').waitFor()
  await page.waitForTimeout(720)
  await page.mouse.move(178,433)
  await page.mouse.down()
  await page.waitForTimeout(1300)
  await page.mouse.up()
  await page.waitForTimeout(710)
  await drag(page,[180,400],[180,595],8)
  await page.locator('.room-page[data-phase="sculpt"]').waitFor()
  await page.waitForTimeout(380)
  await dragSculpt(page,-140,0)
  await page.waitForTimeout(510)
  await tapSculpt(page)
  await page.waitForFunction(()=>window.captureHasCue('flush'))
  await page.locator('.room-page[data-phase="idle"]').waitFor()
  await page.waitForTimeout(1400)
  await page.locator('.history-link').click()
  await page.locator('.history-page').waitFor()
  await page.waitForTimeout(970)
  await page.locator('.back').click()
  await page.locator('.history-link').waitFor()
  await page.waitForTimeout(480)
  await saveCapture(page,'audio-visit',28)
}

async function recordFinale(page,includeWipe=false) {
  await drag(page,[185,590],[185,385],8)
  await page.locator('.room-page[data-phase="seated"]').waitFor()
  for(const seconds of (includeWipe ? [.3,.54,.73] : [.35])) {
    await page.mouse.move(180,435);await page.mouse.down()
    await page.waitForFunction(s=>stack.at(-1).flow.frame(Date.now()).hold>=s,seconds)
    await page.mouse.up()
    await page.waitForTimeout(200)
  }
  if(includeWipe)await page.evaluate(()=>window.beginCapture('wipe-to-summit'))
  await drag(page,[180,400],[180,595],8)
  await page.locator('.room-page[data-phase="sculpt"]').waitFor()
  await dragSculpt(page,-140,0)
  await page.waitForTimeout(280)
  const cueTimes=[clock.fallStart+.78*(clock.contact-clock.fallStart),
    clock.contact+155,clock.press+145]
  await page.evaluate(times=>{
    const stills=window.landingStills=[]
    const sample=()=>{
      const f=stack.at(-1).flow.frame(Date.now())
      if(f.phase==='confirm' && f.phaseTime*1000>=times[stills.length]) {
        stills.push(document.getElementById('room').toDataURL('image/png'))
      }
      if(stills.length<times.length)requestAnimationFrame(sample)
    }
    window.beginCapture('mountain-finale')
    requestAnimationFrame(sample)
  },cueTimes)
  await page.waitForTimeout(275);await tapSculpt(page)
  await page.locator('.summit-report').waitFor()
  await page.waitForFunction(()=>window.captureHasCue('flush'))
  await page.locator('.room-page[data-phase="idle"]').waitFor()
  await page.waitForTimeout(1320)
  await saveCapture(page,'mountain-finale',8)
  if(includeWipe)await saveCapture(page,'wipe-to-summit',18)
  const stills=await page.evaluate(()=>window.landingStills)
  assert.equal(stills.length,cueTimes.length)
  const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
  const width=244,height=528,gap=10
  const sheet=createCanvas((width+gap)*3+gap,height+50),ctx=sheet.getContext('2d')
  ctx.fillStyle='#f5efe1';ctx.fillRect(0,0,sheet.width,sheet.height)
  ctx.fillStyle='#3d3440';ctx.font='bold 16px "Microsoft YaHei",sans-serif'
  for(const [i,url] of stills.entries()) {
    const image=await loadImage(Buffer.from(url.split(',')[1],'base64'))
    const x=gap+(width+gap)*i
    ctx.fillText(['自由落体','落水','手压盖板'][i],x,25)
    ctx.drawImage(image,x,39,width,height)
  }
  fs.writeFileSync(path.join(folder,'summit-water-and-lid.png'),sheet.toBuffer('image/png'))
}

async function run() {
  const executablePath=[process.env.BROWSER_PATH,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(file=>file && fs.existsSync(file))
  const browser=await chromium.launch({executablePath,headless:true,args:['--autoplay-policy=no-user-gesture-required']})
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1})
    page.setDefaultTimeout(Math.max(16000,clock.duration+clock.homeMs+3500))
    page.on('pageerror',error=>console.error('Page error during recording:',error.message))
    await page.goto(pathToFileURL(path.join(folder,'interactive.html')).href)
    await page.locator('.room-page[data-phase="idle"]').waitFor()
    const source=await startCapture(page)
    if(process.argv.includes('--audio')) {
      await recordAudioVisit(page)
      await source.send('Page.stopScreencast')
      return
    }
    if(process.argv.includes('--paper')) {
      await page.evaluate(()=>window.beginCapture('paper-calendar'))
      await page.locator('.history-link').click()
      await page.locator('.history-page').waitFor()
      await page.waitForTimeout(9600)
      await page.locator('.back').click({force:true})
      await page.locator('.history-link').waitFor()
      await page.waitForTimeout(300)
      await saveCapture(page,'paper-calendar',10)
      await source.send('Page.stopScreencast')
      return
    }
    if(process.argv.includes('--finale') || process.argv.includes('--wipe-to-summit')) {
      await recordFinale(page,process.argv.includes('--wipe-to-summit'))
      await source.send('Page.stopScreencast')
      return
    }
    if (process.argv.includes('--empty')) {
      await recordEmptyOptions(page)
      await source.send('Page.stopScreencast')
      return
    }
    const firstRoom=Number(await page.locator('.room-page').getAttribute('data-room'))
    await page.evaluate(()=>window.beginCapture('scene-sound'))
    await page.waitForTimeout(850)
    await drag(page,[330,490],[54,490])
    await page.locator(`.room-page[data-phase="idle"][data-room="${wrap(firstRoom+1)}"]`).waitFor()
    await page.waitForTimeout(350)
    await drag(page,[190,598],[190,392],7)
    await page.locator('.room-page[data-phase="seated"]').waitFor()
    // Show the first idle scratch before the next real gesture.
    await page.waitForFunction(()=>{
      const f=stack.at(-1).flow.frame(Date.now())
      return f.phase==='seated' && load('scene/anatomy').seatedMotion(f).scratch>.8
    })
    await page.waitForTimeout(1700)
    await drag(page,[330,405],[30,405],27)
    await page.locator(`.room-page[data-phase="seated"][data-room="${wrap(firstRoom+2)}"]`).waitFor()
    await page.waitForTimeout(220)
    await page.mouse.move(180,425);await page.mouse.down()
    await page.waitForTimeout(1760);await page.mouse.up()
    await page.waitForFunction(()=>document.querySelector('.tally')?.textContent.trim()==='1')
    await page.waitForTimeout(540)
    await page.evaluate(()=>window.beginCapture('ending'))
    await drag(page,[180,407],[180,603],8)
    await page.locator('.room-page[data-phase="sculpt"][data-consistency="-1"]').waitFor()
    // Let both axes demonstrate themselves before making the first real drag.
    await page.waitForTimeout(8200)
    await dragSculpt(page,0,-140)
    await page.waitForTimeout(320)
    await dragSculpt(page,0,240,24)
    await page.waitForTimeout(320)
    await dragSculpt(page,-145,0)
    await page.waitForTimeout(320)
    await dragSculpt(page,-145,0)
    await page.waitForTimeout(420)
    await page.evaluate(()=>window.beginCapture('mountain-finale'))
    await tapSculpt(page)
    await page.locator('.summit-report').waitFor()
    await page.waitForFunction(()=>window.captureHasCue('flush'))
    await page.locator('.room-page[data-phase="idle"]').waitFor()
    await page.waitForTimeout(1320)
    await saveCapture(page,'mountain-finale',7)
    await saveCapture(page,'ending',16)
    await saveCapture(page,'scene-sound',12)
    await source.send('Page.stopScreencast')
  } finally {await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
