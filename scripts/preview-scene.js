// Render the shipping scene and flow without a browser or a WeChat account.
// Requires @napi-rs/canvas with GifEncoder support. Set NODE_PATH to its parent.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const path = require('node:path')
const os = require('node:os')
const { createFlow, ENTER_MS, EXIT_MS, SCULPT_AT_MS, RETURN_MS } = require('../miniprogram/flow')
const CONFIRM_MS = require('../miniprogram/summit-clock').forHeight(1).duration
const { entryTimeAtPose } = require('../miniprogram/entry-timing')
const { beats } = require('../miniprogram/exit-beats')
const { renderScene, shot, projection } = require('../miniprogram/scene/index')
const { entryFrame } = require('../miniprogram/scene/camera')
const room = require('../miniprogram/scene/room')
const { pose } = require('../miniprogram/scene/anatomy')
const { sceneGraph } = require('../miniprogram/scene/figure')
const { character, drawHead } = require('../miniprogram/scene/actor')
const { jeanWaist } = require('../miniprogram/scene/garment')
const bundledModules = path.join(os.homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node', 'node_modules')
const canvasPath = require.resolve('@napi-rs/canvas', { paths: [process.cwd(), path.dirname(bundledModules), bundledModules] })
const { createCanvas, GifEncoder } = require(canvasPath)

const previews = path.resolve(__dirname, '../previews/v2')
const epoch = Date.UTC(2026, 11, 2, 4)
const start = 640
const entryAt=q=>start+entryTimeAtPose(q)
const seated = start + ENTER_MS
const grip = seated + 500
const lift = grip + 1990
const exit = lift + 850
const airborne = exit + SCULPT_AT_MS
const touch = airborne + 7700
const confirm = touch + 1960
const summary = confirm + CONFIRM_MS
const dismiss = summary + RETURN_MS + 250
const actions = [
  [start,'start'], [grip,'press'], [lift,'lift'], [exit,'finish'],
  [touch+580,'setStool',{height:1,consistency:-1}], [touch+1280,'setStool',{height:1,consistency:1}],
  [confirm,'confirm'], [dismiss,'dismiss']
]

function snapshot(ms, numb = false, orbitLead = 0) {
  const flow = createFlow()
  flow.frame(epoch - orbitLead)
  for (const [at, action, value] of actions) {
    if (at > ms || (numb && action !== 'start')) break
    if (value) flow[action](value,epoch+at)
    else flow[action](epoch+at)
  }
  return flow.frame(epoch + ms)
}

function render(ms, width, height, numb = false, orbitLead = 0) {
  const canvas = createCanvas(width, height)
  renderScene(canvas.getContext('2d'), { ...snapshot(ms, numb, orbitLead), width, height })
  return canvas
}

function pixels(canvas) {
  return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
}

function compare(left, right) {
  let sum = 0
  let changed = 0
  for (let i = 0; i < left.length; i += 4) {
    const dr = Math.abs(left[i] - right[i])
    const dg = Math.abs(left[i + 1] - right[i + 1])
    const db = Math.abs(left[i + 2] - right[i + 2])
    sum += dr + dg + db
    if (Math.max(dr, dg, db) > 32) changed++
  }
  const count = left.length / 4
  return { averageRGB: sum / count / 3 / 255, changed: changed / count }
}

function checkSeams() {
  const seams = [
    ['idle / enter', start], ['enter / seated', seated], ['seated / exit', exit],
    ['rise / hover', airborne], ['tap / glow', confirm], ['glow / summary', summary], ['summary / idle', dismiss]
  ]
  for (const [name, ms] of seams) {
    let worst = { averageRGB: 0, changed: 0 }
    for (const orbitLead of [0, 13000, 26000, 39000]) {
      const before = pixels(render(ms - 1, 300, 650, false, orbitLead))
      const after = pixels(render(ms + 1, 300, 650, false, orbitLead))
      const d = compare(before, after)
      if (d.averageRGB > worst.averageRGB) worst = d
    }
    console.log(name.padEnd(18), 'worst mean RGB', (worst.averageRGB * 100).toFixed(3) + '%', 'changed pixels', (worst.changed * 100).toFixed(2) + '%')
    if (worst.averageRGB > 0.03) throw new Error('Visible jump at ' + name)
  }
}

function checkApproach() {
  // Both renders use the same lens. The difference measures how much of the
  // picture the wearer blocks while the eye passes over the shoulder.
  const w = 160, h = 346
  for (const [label, at, length, from, to] of [
    ['entering eye line', start, ENTER_MS, .52, .99],
    ['turning to lid', exit, EXIT_MS, beats.swingEnd, beats.turnEnd]
  ]) {
    let largest = 0, atProgress = 0
    for (let p = from; p <= to + .0001; p += .01) {
      const ms = at===start ? entryAt(p) : at+length*p
      const f = { ...snapshot(ms), width: w, height: h }
      const state = shot(f), cam = projection(state.cam,w,h)
      const empty = createCanvas(w,h), ctx = empty.getContext('2d')
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      room.floor(ctx,cam,0,f.time); room.wall(ctx,cam,0,f.time,f); room.shadow(ctx,cam,0); room.toilet(ctx,cam,state.open)
      const coverage = compare(pixels(empty),pixels(render(ms,w,h))).changed
      if (coverage > largest) { largest = coverage; atProgress = p }
    }
    console.log(label.padEnd(18), 'largest occluded area', (largest*100).toFixed(1) + '% at', atProgress.toFixed(2))
    if (largest > .90) throw new Error('Actor fills almost the entire picture during ' + label)
  }
}

// Render the actual head mesh in isolation. A garment colour can neither
// identify the face reliably nor catch a chin just grazing the image edge.
function drawHeadProbe(canvas,cam,rig) {
  const g=sceneGraph(canvas.getContext('2d'),cam,rig)
  drawHead(g,rig,cam)
  g.flush()
}

function hasInk(canvas) {
  const rgba=pixels(canvas)
  for(let i=3;i<rgba.length;i+=4)if(rgba[i])return true
  return false
}

function checkFigureRaster() {
  // Positive control stays in memory. The survey must detect this deliberately
  // distant lab camera before it can judge the production framing.
  const control = createCanvas(170,300)
  const frame = { phase:'enter', time:1, progress:.4, elapsed:1 }
  const actor = { yaw:.15, bodyX:0, bodyZ:0, sit:0, first:0, lower:0, walk:1 }
  const cam = projection({a:.2,tilt:.39,roll:0,x:0,y:96,z:8,k:.98,center:.51,lens:0},170,300)
  drawHeadProbe(control,cam,pose(actor,frame))
  if (!hasInk(control)) throw new Error('Cannot detect the fully visible control figure')
  let checked = 0
  const sizes = [[320,568],[390,844],[430,932],[844,390]]
  for (const [phoneW,phoneH] of sizes) {
    // Use the same aspect ratio, including the outside edge of the ink stroke.
    const scale = 310 / Math.max(phoneW,phoneH)
    const w = Math.round(phoneW*scale), h = Math.round(phoneH*scale)
    for (const lead of [0,13000,26000,39000]) {
      const moments = [
        ...[.26,.33,.42,.46,.50,.55,.565,.575,.60,.65,.70,.735,.75,.77,.78,.79,.80,.805,.81,.815,.83,.85,.87,.89,.95].map(entryAt),
        seated + 90,
        ...[.18,.42,.55,.63,.68,.73,.79,.86].map(q=>exit + q*EXIT_MS)
      ]
      for (const ms of moments) {
        const f = { ...snapshot(ms,false,lead), width:w, height:h }, s = shot(f)
        if (!s.actor) continue
        const cam = projection(s.cam,w,h), rig = pose(s.actor,f)
        checked++
        if (rig.first>=.995) continue
        const probe=createCanvas(w,h)
        drawHeadProbe(probe,cam,rig)
        if (hasInk(probe)) {
          throw new Error(`Head entered the frame at ${phoneW}x${phoneH} ${f.phase} ${f.progress.toFixed(3)} (orbit ${lead}ms)`)
        }
      }
    }
  }
  console.log('figure crop'.padEnd(18), checked, 'rendered close-ups across four sizes and four waiting positions')

  // Rewind has a separate outward walk. Accumulate every pose onto a
  // transparent buffer so that a one-frame intrusion anywhere fails the pass.
  let poses=0
  for (const [width,height] of [...sizes,[440,956],[360,910],[768,1024],[720,720]]) {
    for (const phase of ['enter','rewind']) {
      const probe=createCanvas(width,height)
      for (let i=166;i<=860;i++) {
        const q=i/1000
        const f=entryFrame({phase,width,height,plateApproach:true,timingVersion:12,
          progress:phase==='enter'?q:1-q,orbitTime:0,time:1})
        const s=shot(f)
        if (!s.actor) continue
        const rig=pose(s.actor,f)
        if (rig.first>=.995) continue
        drawHeadProbe(probe,projection(s.cam,width,height),rig)
        poses++
      }
      if (hasInk(probe)) throw new Error(`Head visible in ${phase} at ${width}x${height}`)
    }
  }
  console.log('figure sweep'.padEnd(18),poses,'entry and outward-walk poses at native viewport sizes')
}

function checkClothingCoverage() {
  let covered=0, lined=0, folded=0
  const regular={enter:Array.from({length:43},(_,i)=>.492+i*.012),seated:[0],exit:[0,.13,.27,.41,.53]}
  // Tall phones can see a sliver of the lap at the bottom between sampled
  // poses. Check every thousandth of the descent as the hem takes the load.
  const tall={enter:Array.from({length:231},(_,i)=>(740+i)/1000)}
  const views=[[192,340,regular],[195,422,regular],[320,180,regular],[196,436,tall],[192,448,tall]]
  // A transparent canvas exposes even a solid-coloured tile that would be
  // difficult to distinguish from a fold in a normal themed room.
  for(const [width,height,phases] of views) {
    const canvas=createCanvas(width,height), ctx=canvas.getContext('2d')
    for(const [phase,samples] of Object.entries(phases)) {
      for(const progress of samples) {
        const f={phase,progress,width,height,time:3,orbitTime:1},s=shot(f)
        const cam=projection(s.cam,width,height),rig=pose(s.actor,f)
        ctx.reset()
        character(ctx,cam,s.actor,f)
        const rgba=pixels(canvas)
        const sample=(point)=>{
          const w=rig.world(point)
          if(!cam.inFront(...w))return null
          const [x,y]=cam.p(...w).map(Math.floor)
          if(x<1||x>=width-1||y<1||y>=height-1)return null
          return rgba[(y*width+x)*4+3]
        }
        if(phase==='enter') {
          // Probe the central pelvic volume while the waistband is pulled.
          // It must remain behind cloth or outside the frame as the eye passes.
          for(const x of [-7,0,7])for(const y of [-12,-6,0])for(const z of [-5,3,9]) {
            const alpha=sample([rig.hip[0]+x,rig.hip[1]+y,rig.hip[2]+z])
            if(alpha===null)continue
            if(alpha<248)throw Error('Uncovered central pelvic sample at '+width+'x'+height+' '+progress+' / '+[x,y,z,alpha])
            covered++
          }
        } else {
          const waist=jeanWaist(rig)
          for(let i=-18;i<=18;i++)for(let j=1;j<17;j++) {
            const alpha=sample(waist.inside(i/20,j/18))
            if(alpha===null)continue
            if(alpha<248)throw Error('Floor visible through folded denim at '+phase+' / '+[i,j,alpha])
            lined++
          }
          if(phase==='exit' && progress<=beats.swingEnd) {
            // The fabric caught between the heels stays on the floor as
            // the eye moves. Probe in ankle coordinates independently of
            // the garment mesh, including the crease beyond the waistband.
            const [left,right]=rig.localLegs.map(leg=>leg.ankle)
            for(let i=0;i<=12;i++)for(const depth of [18,20,22]) {
              const t=.28+i*.44/12
              const point=[left[0]+(right[0]-left[0])*t,1.25,
                left[2]+(right[2]-left[2])*t-depth]
              const alpha=sample(point)
              if(alpha===null)continue
              if(alpha<248)throw Error('Floor visible between cuffs and back rise at '+[progress,i,depth,alpha])
              folded++
            }
          }
        }
      }
    }
  }
  if(covered<500||lined<5000||folded<300)throw Error('Insufficient visible clothing samples')
  console.log('clothing coverage ',covered,'pelvic,',lined,'lining and',folded,'pooled back-rise samples covered')
}

function sheet(panels, out, columns, w) {
  const h = Math.round(w * 844 / 390), gap = 12, caption = 32
  const rows = Math.ceil(panels.length / columns)
  const board = createCanvas(w * columns + gap * (columns + 1), (h + caption) * rows + gap * (rows + 1))
  const ctx = board.getContext('2d')
  ctx.fillStyle = '#faf7ed'
  ctx.fillRect(0, 0, board.width, board.height)
  ctx.font = 'bold 17px "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
  ctx.textBaseline = 'middle'
  panels.forEach(([ms, label, numb, lead], i) => {
    const x = gap + i % columns * (w + gap)
    const y = gap + Math.floor(i / columns) * (h + caption + gap)
    ctx.drawImage(render(ms, w, h, numb, lead), x, y)
    ctx.fillStyle = '#24323b'
    ctx.fillText(label, x + 2, y + h + caption / 2 + 1)
  })
  fs.writeFileSync(out, board.toBuffer('image/png'))
}

function longSitMoments() {
  let rub, shake, still
  for (let offset = 300000; offset < 420000; offset += 50) {
    const ms = seated + offset
    const f = { ...snapshot(ms,true), width:390, height:844 }
    const body = pose(shot(f).actor,f)
    if (!rub && body.rub > .8) rub = ms
    if (!shake && body.legTremor > .8) shake = ms
    if (shake && !still && !body.legTremor && !body.rub) still = ms
    if (rub && shake && still) return { rub, shake, still }
  }
  throw new Error('Could not find a knee tremor, a rest and a thigh rub after five minutes')
}

function storyboard() {
  const idle = start - 100
  const { rub, shake, still } = longSitMoments()
  const panels = [
    [idle, '待机缓移'], [entryAt(.082), '上滑掀盖'], [entryAt(.45), '转身站定'],
    [entryAt(.55), '手拉裤腰'], [entryAt(.66), '镜头转向座位'], [entryAt(.85), '屈膝坐下'],
    [seated + 200, '坐稳斜俯视'], [grip + 1380, '长按攥拳'], [lift + 160, '松手回落'],
    [shake, '五分钟后短时抖腿', true], [still, '腿部静止间歇', true], [rub, '伸手揉腿', true],
    [exit + EXIT_MS * beats.leanEnd, '俯身看向脚面'], [exit + EXIT_MS * .259, '低机位擦拭'], [exit + EXIT_MS * .53, '转身回望'],
    [exit + EXIT_MS * .686, '从桶中升起'], [touch+900, '半空中调整高度'], [confirm + CONFIRM_MS*.82, '手掌跟随盖板']
  ]
  sheet(panels, path.join(previews, 'storyboard.png'), 3, 225)
}

function endingStudy() {
  const panels=[
    [exit+EXIT_MS*beats.leanEnd,'俯身看向拖鞋'],[exit+EXIT_MS*.164,'低机位侧摆擦拭'],[exit+EXIT_MS*.686,'马赛克升出水面'],
    [airborne+120,'浮空即可拖动'],[touch+1600,'拖动调整形态'],[confirm+CONFIRM_MS*.17,'点击确认后增亮'],
    [confirm+CONFIRM_MS*.53,'跟随光束回到坐便'],[confirm+CONFIRM_MS*.82,'扶住盖缘合盖'],[summary+120,'盖稳后松手']
  ]
  sheet(panels,path.join(previews,'ending-sequence.png'),3,220)
}

function motionStudy(out) {
  const moments = [.09, .18, .27, .36, .45, .54, .63, .72, .81, .92]
  const panels = []
  for (const [at, duration, name] of [[start, ENTER_MS, '入场'], [exit, EXIT_MS, '离座']]) {
    for (const fraction of moments) {
      const offset = Math.round(at===start ? entryTimeAtPose(fraction) : duration*fraction)
      panels.push([at + offset, name + ' ' + (offset / 1000).toFixed(2) + ' s'])
    }
  }
  sheet(panels, out, 5, 160)
}

function animation() {
  const w = 300, h = 650, step = 80
  const encoder = new GifEncoder(w, h, { repeat: 0, quality: 8 })
  // The small idle lead and tail show that the camera keeps moving on either side.
  for (let ms = 0; ms <= dismiss + 480; ms += step) {
    const rgba = pixels(render(ms, w, h))
    encoder.addFrame(new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength), w, h, { delay: step })
  }
  fs.writeFileSync(path.join(previews, 'scene.gif'), encoder.finish())
}

function entryReplay() {
  const w = 300, h = 650, step = 40
  const encoder = new GifEncoder(w, h, { repeat:0,quality:8 })
  // Double each frame's exposure for a half-speed view of the actual gesture.
  for (let ms = Math.round(entryAt(.23)); ms <= seated + 200; ms += step) {
    const rgba = pixels(render(ms,w,h))
    encoder.addFrame(new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength),w,h,{ delay:step*2 })
  }
  fs.writeFileSync(path.join(previews,'entry-slow.gif'),encoder.finish())
}

function compareSitting(previousRoot,compareCamera=false) {
  const w=228,h=494,gap=10,header=35,board=createCanvas(w*2+gap*3,h+header+gap)
  const ctx=board.getContext('2d'),step=30
  const tracks=[path.resolve(previousRoot),path.resolve(__dirname,'..')].map(root=>{
    const scene=require(path.join(root,'miniprogram/scene'))
    const {createFlow,ENTER_MS}=require(path.join(root,'miniprogram/flow'))
    const frame=ms=>{
      const flow=createFlow()
      flow.start(0)
      return {...flow.frame(ms),width:w,height:h,roomId:0,fixtureId:0}
    }
    // Align the same physical event in both builds. A fresh flow for each
    // probe also permits bisection across the enter-to-seated boundary.
    let lo=0,hi=ENTER_MS
    for(let i=0;i<30;i++){
      const mid=(lo+hi)/2,actor=scene.shot(frame(mid)).actor
      if(actor && actor.lower>=1)hi=mid
      else lo=mid
    }
    return {scene,frame,down:hi,canvas:createCanvas(w,h)}
  })
  const encoder=new GifEncoder(board.width,board.height,{repeat:0,quality:8})
  const first=compareCamera?-780:-300,last=compareCamera?720:900
  for(let elapsed=first;elapsed<=last;elapsed+=step){
    ctx.fillStyle='#faf5e9';ctx.fillRect(0,0,board.width,board.height)
    tracks.forEach(({scene,frame,down,canvas},i)=>{
      // Compare camera changes at identical times since the same up-swipe.
      // A timing comparison instead aligns the instant the trousers settle.
      const f=frame((compareCamera?tracks[0].down:down)+elapsed),s=scene.shot(f),c=canvas.getContext('2d')
      c.reset();scene.renderScene(c,f)
      const x=gap+i*(w+gap),action=s.actor.sit>=1?'坐稳':s.actor.sit>0?'坐下':s.actor.lower>=1?'裤脚落稳':'脱裤'
      ctx.fillStyle='#392b40';ctx.font='bold 16px "Microsoft YaHei",sans-serif'
      ctx.fillText((i?'新版':'上一版')+' · '+action,x,23)
      ctx.drawImage(canvas,x,header)
    })
    const rgba=pixels(board)
    encoder.addFrame(new Uint8Array(rgba.buffer,rgba.byteOffset,rgba.byteLength),board.width,board.height,
      {delay:elapsed===last?500:step})
  }
  const target=path.join(previews,compareCamera?'entry-camera.gif':'sit-timing.gif')
  fs.writeFileSync(target,encoder.finish())
  console.log(target)
}

function compareClosure(previousRoot) {
  const width=390,height=844,panelWidth=220,panelHeight=Math.round(height*panelWidth/width)
  const gap=8,header=52
  const board=createCanvas(panelWidth*2+gap*3,header+panelHeight+gap),ctx=board.getContext('2d')
  const encoder=new GifEncoder(board.width,board.height,{repeat:0,quality:8})
  const tracks=[path.resolve(previousRoot),path.resolve(__dirname,'..')].map(root=>{
    const runtime=require(path.join(root,'miniprogram/flow'))
    const renderer=require(path.join(root,'miniprogram/scene'))
    const flow=runtime.createFlow(),seat=runtime.ENTER_MS,leave=seat+880
    assert.ok(flow.start(0) && flow.press(seat+50))
    flow.lift(seat+480)
    assert.ok(flow.finish(leave))
    const tap=leave+runtime.SCULPT_AT_MS+360
    assert.ok(flow.confirm(tap))
    const canvas=createCanvas(width,height)
    return {flow,renderer,tap,canvas,duration:runtime.CONFIRM_MS}
  })
  const end=Math.ceil(Math.max(...tracks.map(track=>track.duration))/40)*40
  for(let ms=0;ms<=end;ms+=40){
    ctx.fillStyle='#f4efe3';ctx.fillRect(0,0,board.width,board.height)
    ctx.fillStyle='#272a32';ctx.font='bold 16px "Microsoft YaHei",sans-serif'
    ctx.fillText('点击确认后 '+(ms/1000).toFixed(2)+' 秒',gap,21)
    for(const [column,track] of tracks.entries()){
      // Hold the exact contact frame while the slower version finishes.
      const frame={...track.flow.frame(track.tap+Math.min(ms,track.duration)),width,height,roomId:5,fixtureId:5}
      const scene=track.canvas.getContext('2d')
      scene.reset()
      track.renderer.renderScene(scene,frame)
      const x=gap+column*(panelWidth+gap)
      ctx.fillStyle='#514e54';ctx.font='14px "Microsoft YaHei",sans-serif'
      ctx.fillText((column?'调整后':'调整前')+(frame.showResult?' · 盖稳':''),x,43)
      ctx.drawImage(track.canvas,x,header,panelWidth,panelHeight)
    }
    const rgba=pixels(board)
    encoder.addFrame(new Uint8Array(rgba.buffer,rgba.byteOffset,rgba.byteLength),board.width,board.height,
      {delay:ms===end?550:40})
  }
  const file=path.join(previews,'lid-speed.gif')
  fs.writeFileSync(file,encoder.finish())
  console.log(file)
}

function waistbandReplay() {
  const width=224,height=485,gap=8,header=30
  const entering=createFlow(),returning=createFlow()
  entering.start(0)
  returning.start(0)
  returning.finish(ENTER_MS)
  const tracks=[
    {flow:entering,from:entryTimeAtPose(.425),label:'上滑 · 脱下牛仔裤'},
    {flow:returning,from:ENTER_MS,label:'空蹲下滑 · 提起牛仔裤'}
  ]
  const board=createCanvas(2*width+3*gap,header+height+gap),ctx=board.getContext('2d')
  const scene=createCanvas(width,height),draw=scene.getContext('2d')
  const encoder=new GifEncoder(board.width,board.height,{repeat:0,quality:8})
  const duration=Math.ceil((ENTER_MS-tracks[0].from+100)/40)*40
  for(let elapsed=0;elapsed<=duration;elapsed+=40){
    ctx.fillStyle='#faf4e7'
    ctx.fillRect(0,0,board.width,board.height)
    for(const [column,track] of tracks.entries()){
      draw.reset()
      renderScene(draw,{...track.flow.frame(track.from+elapsed),width,height,roomId:0,fixtureId:0})
      const x=gap+column*(width+gap)
      ctx.fillStyle='#382d44'
      ctx.font='bold 15px "Microsoft YaHei",sans-serif'
      ctx.fillText(track.label,x,21)
      ctx.drawImage(scene,x,header)
    }
    const rgba=pixels(board)
    encoder.addFrame(new Uint8Array(rgba.buffer,rgba.byteOffset,rgba.byteLength),board.width,board.height,
      {delay:elapsed===duration?550:40})
  }
  const file=path.join(previews,'waistband-sync.gif')
  fs.writeFileSync(file,encoder.finish())
  console.log(file)
}

function compareLean(previousRoot,motion=false) {
  const sources=[path.resolve(previousRoot),path.resolve(__dirname,'..')]
  if(motion){
    const w=228,h=494,gap=12,header=30
    const board=createCanvas(w*2+gap*3,h+header+gap),ctx=board.getContext('2d')
    const tracks=sources.map(root=>{
      const {renderScene}=require(path.join(root,'miniprogram/scene'))
      const {createFlow,ENTER_MS}=require(path.join(root,'miniprogram/flow'))
      const {entryTimeAtPose}=require(path.join(root,'miniprogram/entry-timing'))
      const flow=createFlow();flow.start(0)
      return {renderScene,flow,ENTER_MS,entryTimeAtPose,canvas:createCanvas(w,h)}
    })
    const first=tracks[0].entryTimeAtPose(.49),last=Math.max(...tracks.map(t=>t.ENTER_MS))+100,step=40
    const encoder=new GifEncoder(board.width,board.height,{repeat:0,quality:8})
    // Both builds receive the same clock, including their real entry timing.
    // Frame delays are real milliseconds, with no slow-motion multiplier.
    for(let at=first;;at=Math.min(at+step,last)){
      ctx.fillStyle='#faf4e7';ctx.fillRect(0,0,board.width,board.height)
      for(const [column,track] of tracks.entries()){
        const c=track.canvas.getContext('2d');c.reset()
        track.renderScene(c,{...track.flow.frame(at),width:w,height:h,roomId:0,fixtureId:0})
        const x=gap+column*(w+gap)
        ctx.fillStyle='#382d44';ctx.font='bold 16px "Microsoft YaHei",sans-serif'
        ctx.fillText(column?'当前版本':'v16',x,22);ctx.drawImage(track.canvas,x,header)
      }
      const rgba=pixels(board)
      encoder.addFrame(new Uint8Array(rgba.buffer,rgba.byteOffset,rgba.byteLength),board.width,board.height,
        {delay:at===last?700:Math.max(10,Math.round(Math.min(step,last-at)/10)*10)})
      if(at===last)break
    }
    const target=path.join(previews,'forward-bend.gif')
    fs.writeFileSync(target,encoder.finish());console.log(target)
    return
  }
  const moments=[[.49,'站稳'],[.59,'拉下裤腰'],[.65,'松开裤腰'],[.72,'准备坐下'],[.78,'屈膝承重'],[.84,'接入坐姿']]
  const w=240,h=519,gap=12,caption=31
  const board=createCanvas(moments.length*(w+gap)+gap,2*(h+caption+gap)+gap),ctx=board.getContext('2d')
  ctx.fillStyle='#faf4e7';ctx.fillRect(0,0,board.width,board.height)
  ctx.fillStyle='#382d44';ctx.font='bold 17px "Microsoft YaHei",sans-serif'
  for(const [row,root] of sources.entries()){
    const {renderScene}=require(path.join(root,'miniprogram/scene'))
    for(const [column,[progress,label]] of moments.entries()){
      const shot=createCanvas(w*2,h*2)
      renderScene(shot.getContext('2d'),{phase:'enter',progress,time:3,orbitTime:0,width:w*2,height:h*2,roomId:0,fixtureId:0})
      const x=gap+column*(w+gap),y=gap+row*(h+caption+gap)
      ctx.fillText((row?'当前版本':'v16')+' · '+label,x,y+22)
      ctx.drawImage(shot,x,y+caption,w,h)
    }
  }
  fs.writeFileSync(path.join(previews,'sit-lean.png'),board.toBuffer('image/png'))
}

function footingStudy() {
  // Four uncropped frames at one aspect ratio. The pencil line around the
  // pan, the actual floor, the contact shadow and the shoe are all visible.
  const panels=[[.498,'后侧抓住裤腰'],[.571,'双脚踩实地面'],
    [.62,'拉下裤腰'],[.655,'裤脚开始收拢']]
  sheet(panels.map(([q,label])=>[entryAt(q),label]),path.join(previews,'footing.png'),4,222)
}

function wardrobeStudy() {
  const board=createCanvas(996,708),c=board.getContext('2d')
  c.fillStyle='#f7f3e8';c.fillRect(0,0,board.width,board.height)
  c.fillStyle='#263746';c.font='bold 22px "Microsoft YaHei", sans-serif'
  c.fillText('转身入座',15,31)
  const steps=[[.36,'白色 T 恤和牛仔裤'],[.494,'镜头已转至背侧'],[.62,'背侧拉下裤腰'],[.76,'绕肩向座位看'],[1,'坐稳']]
  const w=186,h=344
  steps.forEach(([q,label],i)=>{
    const x=15+196*i,canvas=render(entryAt(q),w,h)
    c.drawImage(canvas,x,44)
    c.fillStyle='#263746';c.font='bold 15px "Microsoft YaHei", sans-serif'
    c.fillText(label,x,411)
  })
  const seat=render(seated+200,780,1688)
  // Crops magnify the production first-person shot, preserving the real
  // seated lens, left/right orientation and the assembled garment geometry.
  for(const [i,[sx,sy,sw,sh,label]] of [
    [144,534,497,171,'拖鞋前缘、脚趾与鞋面'],
    [126,638,532,228,'牛仔裤的裤脚、裤腰和内衬']
  ].entries()) {
    const x=15+i*488
    c.fillStyle='#e8e7dd';c.fillRect(x,432,478,220)
    const scale=Math.min(478/sw,220/sh),dw=sw*scale,dh=sh*scale
    c.drawImage(seat,sx,sy,sw,sh,x+(478-dw)/2,432+(220-dh)/2,dw,dh)
    c.fillStyle='#263746';c.font='bold 16px "Microsoft YaHei", sans-serif'
    c.fillText(label,x,682)
  }
  fs.writeFileSync(path.join(previews,'wardrobe-privacy.png'),board.toBuffer('image/png'))
}

function outfitStudy() {
  const panels=[
    ['走近', {phase:'enter',progress:.28}],
    ['转身站稳', {phase:'enter',progress:.445}],
    ['拉下裤腰', {phase:'enter',progress:.59}],
    ['裤脚堆叠', {phase:'enter',progress:.74}],
    ['屈膝入座', {phase:'enter',progress:.87}],
    ['坐稳', {phase:'seated',progress:0}],
    ['长按用力', {phase:'seated',progress:0,pressed:true,hold:.8}],
    ['下滑擦拭', {phase:'exit',progress:.20}],
    ['提好裤子', {phase:'rewind',progress:.555}],
    ['转身离开', {phase:'rewind',progress:.73}]
  ]
  const width=220,height=476,gap=12,label=32
  const board=createCanvas(5*(width+gap)+gap,2*(height+label+gap)+gap)
  const ctx=board.getContext('2d')
  ctx.fillStyle='#faf4e7';ctx.fillRect(0,0,board.width,board.height)
  ctx.fillStyle='#382d44';ctx.font='bold 17px "Microsoft YaHei",sans-serif'
  for(const [i,[title,state]] of panels.entries()){
    const canvas=createCanvas(width*2,height*2)
    renderScene(canvas.getContext('2d'),{...state,width:width*2,height:height*2,time:3,roomId:0,orbitTime:0})
    const x=gap+(i%5)*(width+gap),y=gap+Math.floor(i/5)*(height+label+gap)
    ctx.fillText(title,x,y+23)
    ctx.drawImage(canvas,x,y+label,width,height)
  }
  fs.writeFileSync(path.join(previews,'outfit-motion.png'),board.toBuffer('image/png'))
}

const leanIndex = process.argv.indexOf('--compare-lean')
const motionIndex = process.argv.indexOf('--motion')
const compareCamera = process.argv.includes('--compare-camera')
const sittingIndex = process.argv.indexOf(compareCamera?'--compare-camera':'--compare-sit')
if(leanIndex!==-1) {
  if(!process.argv[leanIndex+1])throw Error('Supply the previous project directory after --compare-lean')
  compareLean(process.argv[leanIndex+1],process.argv.includes('--lean-motion'))
} else if(sittingIndex!==-1) {
  if(!process.argv[sittingIndex+1])throw Error('Supply the previous project directory after '+process.argv[sittingIndex])
  compareSitting(process.argv[sittingIndex+1],compareCamera)
} else if(process.argv.includes('--compare-closure')) {
  const previous=process.argv[process.argv.indexOf('--compare-closure')+1]
  if(!previous)throw Error('Supply the previous project directory after --compare-closure')
  compareClosure(previous)
} else if(process.argv.includes('--waistband')) {
  waistbandReplay()
} else if(process.argv.includes('--outfit')) {
  outfitStudy()
} else if(process.argv.includes('--ending')) {
  endingStudy()
} else if(process.argv.includes('--footing')) {
  footingStudy()
} else if(process.argv.includes('--wardrobe')) {
  wardrobeStudy()
} else if (motionIndex !== -1) {
  if (!process.argv[motionIndex + 1]) throw new Error('Supply the output PNG path after --motion')
  motionStudy(path.resolve(process.argv[motionIndex + 1]))
} else if (process.argv.includes('--check-head')) {
  checkFigureRaster()
} else if (process.argv.includes('--check-clothing')) {
  checkClothingCoverage()
} else if (process.argv.includes('--check')) {
  checkSeams()
  checkApproach()
  checkFigureRaster()
  checkClothingCoverage()
} else {
  fs.mkdirSync(previews, { recursive: true })
  checkSeams()
  checkApproach()
  checkFigureRaster()
  checkClothingCoverage()
  storyboard()
  endingStudy()
  footingStudy()
  wardrobeStudy()
  outfitStudy()
  animation()
  entryReplay()
}
