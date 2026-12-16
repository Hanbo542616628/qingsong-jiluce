// Survey the real outlines and bone positions used by the painter, including
// the part of the approach before the person has reached the toilet.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const os=require('node:os')
const {shot,projection}=require('../miniprogram/scene/camera')
const {pose,lerp,THIGH,SHIN}=require('../miniprogram/scene/anatomy')
const {prepareCharacter,slipperOutline,shoeShadows}=require('../miniprogram/scene/actor')
const {ENTER_MS,REWIND_MS,EXIT_MS}=require('../miniprogram/flow')
const {entryPoseAtTime}=require('../miniprogram/entry-timing')
const {beats}=require('../miniprogram/exit-beats')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))

const sizes=[[320,568],[390,844],[430,932],[844,390]]
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))

// Separating-axis distance of both floor silhouettes, including the toes.
function floorGap(polygons) {
  let gap=-Infinity
  for(const polygon of polygons) for(let i=0;i<polygon.length;i++) {
    const a=polygon[i],b=polygon[(i+1)%polygon.length]
    const x=b[2]-a[2],z=a[0]-b[0],length=Math.hypot(x,z)
    const axes=polygons.map(poly=>poly.map(p=>(p[0]*x+p[2]*z)/length))
    gap=Math.max(gap,Math.min(...axes[1])-Math.max(...axes[0]),Math.min(...axes[0])-Math.max(...axes[1]))
  }
  return gap
}

function checkSteps() {
  let contactPairs=0,frames=0,maxSlide=0,maxBoneError=0,minGap=Infinity
  for(const [phase,ms] of [['enter',ENTER_MS],['rewind',REWIND_MS],['exit',EXIT_MS]]) {
    const n=Math.ceil(ms*60/1000)
    let previous
    for(let i=0;i<=n;i++) {
      const elapsed=ms*i/n
      const progress=phase==='enter' ? entryPoseAtTime(elapsed) : phase==='rewind'
        ? 1-entryPoseAtTime(ENTER_MS*(1-i/n)) : i/n
      const f={phase,width:390,height:844,progress,time:elapsed/1000,interactiveStool:true}
      const s=shot(f)
      if(!s.actor)continue
      const rig=pose(s.actor,f),soles=rig.localLegs.map(leg=>slipperOutline(leg).map(rig.world))
      frames++
      for(const leg of rig.localLegs)maxBoneError=Math.max(maxBoneError,
        Math.abs(distance(leg.hip,leg.knee)-THIGH),Math.abs(distance(leg.knee,leg.ankle)-SHIN))
      if(phase==='exit')continue
      minGap=Math.min(minGap,floorGap(soles))
      const down=soles.map(points=>points[0][1]<.000001)
      assert.ok(down.some(Boolean),'both slippers airborne at '+phase+' '+i)
      for(let side=0;side<2;side++) {
        if(down[side] && previous && previous.down[side]) {
          contactPairs++
          soles[side].forEach((p,j)=>{maxSlide=Math.max(maxSlide,distance(p,previous.soles[side][j]))})
        }
      }
      previous={down,soles}
    }
  }
  assert.ok(minGap>2,'the left and right slippers cross')
  assert.ok(maxSlide<.001,'a planted sole moves across the floor')
  assert.ok(maxBoneError<.0001,'a leg changes length')
  console.log(frames+' poses, '+contactPairs+' successive planted-sole pairs, min separation '+minGap.toFixed(2)+
    ', max planted slip '+maxSlide.toFixed(6)+', max leg-length error '+maxBoneError.toExponential(2)+' scene units')
}

function checkEntryEdge() {
  let samples=0
  for(const [width,height] of sizes) {
    const ctx=createCanvas(width,height).getContext('2d')
    for(let orbitTime=0;orbitTime<52;orbitTime++) {
      const frame={width,height,orbitTime,phase:'enter',time:0}
      let lo=0,hi=.3
      for(let i=0;i<22;i++) {
        const mid=(lo+hi)/2
        if(shot({...frame,progress:mid}).actor) hi=mid
        else lo=mid
      }
      frame.progress=hi
      const state=shot(frame),cam=projection(state.cam,width,height),rig=pose(state.actor,frame)
      ctx.reset()
      shoeShadows(ctx,cam,rig)
      prepareCharacter(ctx,cam,state.actor,frame,rig)()
      const data=ctx.getImageData(0,0,width,height).data
      for(let i=3;i<data.length;i+=4) {
        if(data[i]) throw Error(`walker appears inside the frame at ${width}x${height}, orbit ${orbitTime}s`)
      }
      samples++
    }
  }
  console.log(samples+' full-size actor and shoe-shadow layers were entirely offscreen at entry')
}

function wardrobeCut() {
  // Freeze all geometry on the exact cut where the eye has cleared the shirt.
  // Any difference here would pop in a single frame in either direction.
  let lo=.5,hi=1,comparisons=0,worst=0
  const frame={phase:'enter',width:390,height:844,time:3}
  for(let i=0;i<30;i++) {
    const mid=(lo+hi)*.5
    if(shot({...frame,progress:mid}).actor.first<.995)lo=mid
    else hi=mid
  }
  for(const [width,height] of [...sizes,[390,866],[390,910]])for(const orbitTime of [0,13,26,39]) {
    const f={...frame,width,height,progress:(lo+hi)*.5,orbitTime},s=shot(f),rig=pose(s.actor,f)
    const cam=projection(s.cam,width,height)
    const images=[.995-1e-8,.995+1e-8].map(first=>{
      const ctx=createCanvas(width,height).getContext('2d')
      ctx.lineCap='round';ctx.lineJoin='round'
      prepareCharacter(ctx,cam,s.actor,f,{...rig,first})()
      return ctx.getImageData(0,0,width,height).data
    })
    let different=0
    for(let i=0;i<images[0].length;i+=4)
      for(let k=0;k<4;k++)if(Math.abs(images[0][i+k]-images[1][i+k])>24){different++;break}
    worst=Math.max(worst,different)
    comparisons++
  }
  assert.equal(worst,0,'visible cloth disappears at the first-person handoff')
  console.log(comparisons+' full-resolution outside/inside clothing comparisons, '+worst+' changed pixels')
}

function checkWristClipping() {
  // When leaning down, the wrist can pass the eye while the fingers still
  // fill a corner of the screen. Isolate that instant from ordinary motion.
  const {renderScene}=require('../miniprogram/scene')
  let checked=0,worst=0
  for(const [width,height] of sizes) {
    const ctx=createCanvas(width,height).getContext('2d')
    const frame=ms=>({phase:'exit',roomId:2,fixtureId:2,progress:ms/EXIT_MS,
      phaseTime:ms/1000,time:6.04+ms/1000,width,height,interactiveStool:true})
    function wristDepth(ms) {
      const f=frame(ms),s=shot(f),rig=pose(s.actor,f),cam=projection(s.cam,width,height)
      return 1-cam.lens*cam.depth(...rig.world(rig.arms[0].wrist))
    }
    function snapshot(ms) {
      ctx.reset();renderScene(ctx,frame(ms))
      return ctx.getImageData(0,0,width,height).data
    }
    // The raised wrist can cross .26 twice before the pivot ends. Bracket
    // every crossing on the current shot instead of testing one long span
    // whose endpoints may happen to be on the same side of the plane.
    const samples=[]
    for(let ms=0;ms<EXIT_MS*beats.turnEnd;ms+=8)samples.push([ms,wristDepth(ms)])
    for(const depth of [.15,.26]){
      const crossings=[]
      for(let i=1;i<samples.length;i++){
        const [a,da]=samples[i-1],[b,db]=samples[i]
        if((da>depth)!==(db>depth))crossings.push([a,b])
      }
      assert.ok(crossings.some(([a])=>a<beats.swingStart*EXIT_MS),'missing wrist approach')
      assert.ok(crossings.some(([a])=>a>beats.swingEnd*EXIT_MS),'missing wrist retreat')
      for(const [start,end] of crossings)checkCrossing(depth,start,end)
    }
    function checkCrossing(depth,lo,hi) {
      const above=wristDepth(lo)>depth
      assert.notEqual(above,wristDepth(hi)>depth,'wrist did not cross the depth under test')
      for(let i=0;i<25;i++) {
        const mid=(lo+hi)/2
        if((wristDepth(mid)>depth)===above)lo=mid;else hi=mid
      }
      const t=(lo+hi)/2,a=snapshot(t-.02),b=snapshot(t+.02)
      let delta=0
      for(let i=0;i<a.length;i+=4)
        delta+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
      const change=delta/(width*height*765)
      assert.ok(change<.002,'abrupt wrist clipping at '+width+'x'+height+' / '+t.toFixed(2)+'ms')
      worst=Math.max(worst,change);checked++
    }
  }
  console.log(checked+' wrist depth crossings; maximum mean RGB change '+(100*worst).toFixed(3)+'%')
}

function compare(previousRoot) {
  const previous=require(path.join(path.resolve(previousRoot),'miniprogram/scene'))
  const current=require('../miniprogram/scene')
  const width=192,height=374,label=54,gap=8
  const panels=[[.245,'走近'],[.325,'转身换脚'],[.803,'镜头过肩'],[.819,'屈膝坐下'],[.847,'衣摆退出']]
  const canvas=createCanvas(label+panels.length*(width+gap),44+2*(height+gap))
  const c=canvas.getContext('2d')
  c.fillStyle='#faf4e6';c.fillRect(0,0,canvas.width,canvas.height)
  c.fillStyle='#33263a';c.textAlign='center';c.textBaseline='middle'
  c.font='bold 18px "Microsoft YaHei",sans-serif'
  for(const [j,[progress,title]] of panels.entries()) {
    const x=label+j*(width+gap)
    c.fillText(title,x+width/2,21)
    for(const [i,renderer] of [previous,current].entries()) {
      const surface=createCanvas(width,height)
      renderer.renderScene(surface.getContext('2d'),{phase:'enter',progress,width,height,time:3.3,
        roomId:0,fixtureId:0,orbitTime:8})
      c.drawImage(surface,x,44+(height+gap)*i)
    }
  }
  c.fillText('原版',label/2,44+height/2)
  c.fillText('本版',label/2,44+height+gap+height/2)
  fs.writeFileSync(path.resolve(__dirname,'../previews/v2/body-contact.png'),canvas.toBuffer('image/png'))
}

// Compare the actual first-person frames at a common scale. Centre the
// detail crops on the joints so a changed sitting position stays in view.
function seatedComparison(previousRoot) {
  const previous=path.join(path.resolve(previousRoot),'miniprogram/scene')
  const current=path.resolve(__dirname,'../miniprogram/scene')
  const board=createCanvas(890,747),c=board.getContext('2d')
  c.fillStyle='#faf5eb';c.fillRect(0,0,board.width,board.height)
  c.fillStyle='#372b3f';c.font='bold 20px "Microsoft YaHei",sans-serif'
  c.fillText('坐稳时的视野',24,32)
  c.fillText('左手与卷纸',233,32)
  c.fillText('膝盖、小腿与落脚点',518,32)
  const width=390,height=844,f={phase:'seated',width,height,time:2,roomId:0,progress:0}
  for(const [i,folder] of [previous,current].entries()) {
    const {shot,projection,renderScene}=require(folder),{pose}=require(path.join(folder,'anatomy'))
    const frame=createCanvas(width*2,height*2)
    renderScene(frame.getContext('2d'),{...f,width:frame.width,height:frame.height})
    const s=shot(f),r=pose(s.actor,f),cam=projection(s.cam,width,height)
    const wrist=cam.p(...r.world(r.arms.find(a=>a.side===1).wrist))
    const leg=r.legs.find(l=>l.side===1),ankle=cam.p(...leg.ankle),knee=cam.p(...leg.knee)
    const y=48+i*349
    c.drawImage(frame,24,y,140,303)
    c.fillText(i?'本次修改后':'本次修改前',24,y+327)
    const handX=Math.max(0,Math.min(width-194,wrist[0]-63))
    c.drawImage(frame,handX*2,(wrist[1]-180)*2,194*2,242*2,221,y,242,302)
    const upper=Math.min(ankle[1],knee[1])-91
    c.drawImage(frame,0,upper*2,width*2,290*2,489,y,386,287)
  }
  const output=path.resolve(__dirname,'../previews/v2/seated-comparison.png')
  fs.writeFileSync(output,board.toBuffer('image/png'))
  console.log(output)
}

function seatedActions() {
  const {createFlow}=require('../miniprogram/flow')
  const {renderScene}=require('../miniprogram/scene')
  function seat(seconds,press=false) {
    const flow=createFlow()
    flow.frame(0);flow.start(350)
    const down=350+ENTER_MS
    if(press)flow.press(down+1800)
    const frame=flow.frame(down+seconds*1000)
    const image=createCanvas(780,1688)
    renderScene(image.getContext('2d'),{...frame,width:780,height:1688,roomId:0})
    return image
  }
  const rest=seat(2),effort=seat(2.14,true),scratch=seat(10.96)
  const board=createCanvas(952,598),c=board.getContext('2d')
  c.fillStyle='#fbf4e6';c.fillRect(0,0,board.width,board.height)
  function label(title,x,y,size) {
    c.fillStyle='#35283d';c.font='bold '+size+'px "Microsoft YaHei",sans-serif';c.fillText(title,x,y)
  }
  function picture(source,x,y,w,h,dx,dy,width) {
    c.drawImage(source,x*2,y*2,w*2,h*2,dx,dy,width,width*h/w)
  }
  label('左手握纸',18,38,23);label('脚趾发力',335,38,23);label('右手挠腿',650,38,23)
  picture(rest,0,428,194,298,18,76,282)
  label('拇指托住近侧，四指绕向背面',18,548,18)
  for(const [row,frame] of [rest,effort].entries()){
    const y=74+row*258
    label(row?'持续按住':'放松',335,y,17)
    picture(frame,84,269,73,53,335,y+9,276)
  }
  for(const [row,frame] of [rest,scratch].entries()){
    const y=74+row*258
    label(row?'空闲 10.96 秒':'空闲 2 秒',650,y,17)
    picture(frame,218,383,172,146,650,y+9,276)
  }
  const output=path.join(__dirname,'../previews/v2/seated-actions.png')
  fs.writeFileSync(output,board.toBuffer('image/png'))
  console.log(output)
  const detail=createCanvas(1096,910),d=detail.getContext('2d')
  d.fillStyle='#fbf4e6';d.fillRect(0,0,detail.width,detail.height)
  function title(x,y,caption) {
    d.fillStyle='#35283d';d.font='bold 19px "Microsoft YaHei",sans-serif';d.fillText(caption,x,y)
  }
  title(16,32,'坐稳 · 原画幅');d.drawImage(rest,16,49,390,844)
  title(428,32,'左手 · 握纸');title(763,32,'右手 · 放松')
  d.drawImage(rest,0,883,388,537,428,49,320,443)
  d.drawImage(rest,392,883,388,537,763,49,320,443)
  title(428,544,'左手 · 用力');title(763,544,'右手 · 握拳')
  d.drawImage(effort,0,848,412,404,428,564,320,314)
  d.drawImage(effort,368,848,412,404,763,564,320,314)
  const gripSheet=path.join(__dirname,'../previews/v2/paper-grip.png')
  fs.writeFileSync(gripSheet,detail.toBuffer('image/png'))
  console.log(gripSheet)
}

function gripComparison(previousRoot) {
  const prior=path.resolve(previousRoot,'miniprogram'),current=path.resolve(__dirname,'../miniprogram')
  const board=createCanvas(816,644),c=board.getContext('2d')
  c.fillStyle='#faf4e7';c.fillRect(0,0,board.width,board.height)
  c.fillStyle='#382b42';c.font='bold 18px "Microsoft YaHei",sans-serif'
  for(const [col,title] of ['左手握住卷纸','右手开始握拳','右手握紧'].entries())c.fillText(title,72+248*col,28)
  for(const [row,dir] of [prior,current].entries()) {
    const {createFlow,ENTER_MS:enter}=require(path.join(dir,'flow'))
    const {renderScene}=require(path.join(dir,'scene'))
    const flow=createFlow(),seat=100+enter
    flow.start(100)
    const y=43+row*298
    c.fillText(row?'本版':'上版',10,y+119)
    for(const [col,hold] of [0,58,700].entries()) {
      if(col===1)flow.press(seat+1200)
      const frame=flow.frame(seat+1200+hold)
      const image=createCanvas(780,1688)
      renderScene(image.getContext('2d'),{...frame,width:780,height:1688,roomId:0})
      c.drawImage(image,col===0?0:390,850,390,466,66+col*248,y,238,284)
    }
  }
  fs.writeFileSync(path.resolve(__dirname,'../previews/v2/grip-comparison.png'),board.toBuffer('image/png'))
  const detail=createCanvas(636,337),d=detail.getContext('2d')
  d.fillStyle='#faf4e7';d.fillRect(0,0,detail.width,detail.height)
  d.fillStyle='#382b42';d.font='bold 19px "Microsoft YaHei",sans-serif'
  // Use the same pose and clock so the only moving contour is the index.
  for(const [i,dir] of [prior,current].entries()){
    const image=createCanvas(780,1688)
    const {renderScene}=require(path.join(dir,'scene'))
    renderScene(image.getContext('2d'),{phase:'seated',width:780,height:1688,time:2,roomId:0,progress:0})
    const x=14+312*i
    d.fillText(i?'食指微张后':'原握姿',x,30)
    d.drawImage(image,48,908,322,306,x,45,296,281)
  }
  fs.writeFileSync(path.resolve(__dirname,'../previews/v2/left-index.png'),detail.toBuffer('image/png'))
}
function checkSleeveCoverage(){
  const poses=[{phase:'seated'},{phase:'seated',pressed:true,hold:.5},
    {phase:'seated',idleSeatSeconds:10.93},{phase:'enter',progress:.78}]
  let cuffs=0,wrists=0
  for(const [width,height] of sizes)for(const motion of poses){
    const f={...motion,width,height,time:3},s=shot(f),rig=pose(s.actor,f)
    const cam=projection(s.cam,width,height),c=createCanvas(width,height).getContext('2d')
    prepareCharacter(c,cam,s.actor,f,rig)()
    const rgba=c.getImageData(0,0,width,height).data
    for(const arm of rig.arms)for(const t of [.04,.17,.20,.24,.30,.38]){
      const [x,y]=cam.p(...rig.world(lerp(arm.wrist,arm.elbow,t))).map(Math.round)
      if(x<0 || x>=width || y<0 || y>=height)continue
      const i=(y*width+x)*4,r=rgba[i],g=rgba[i+1],a=rgba[i+3]
      if(t<.1){
        if(f.phase!=='seated')continue
        assert.ok(a>240 && r-g>26,'fabric covers the wrist in the seated shot')
        wrists++
      }else{
        assert.ok(a>240 && r>164 && Math.abs(r-g)<15,'bare skin shows through the jersey cuff')
        cuffs++
      }
    }
  }
  assert.ok(cuffs>40 && wrists>15)
  console.log(cuffs,'cotton and',wrists,'exposed wrist samples across four screen sizes')
}
checkSteps()
checkEntryEdge()
wardrobeCut()
checkWristClipping()
checkSleeveCoverage()
if(process.argv[2]==='--compare')compare(process.argv[3])
if(process.argv[2]==='--seated-compare')seatedComparison(process.argv[3])
if(process.argv[2]==='--hands-compare')gripComparison(process.argv[3])
if(process.argv.includes('--actions'))seatedActions()
