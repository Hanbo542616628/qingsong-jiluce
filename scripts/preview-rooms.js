// Render both phases of the horizontal gesture with the production renderer.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const { createCanvas, GifEncoder } = require(require.resolve('@napi-rs/canvas', { paths: [process.cwd(),bundled] }))
const { names } = require('../miniprogram/scene/rooms')
const { renderScene,createSwipeCache,shot,projection } = require('../miniprogram/scene')
const { prepareCharacter } = require('../miniprogram/scene/actor')
const room = require('../miniprogram/scene/room')
const assert = require('node:assert/strict')
const folder = path.resolve(__dirname,'../previews/v2')
fs.mkdirSync(folder,{ recursive:true })

function render(frame,width,height,cache,draw=renderScene) {
  const canvas=createCanvas(width,height)
  draw(canvas.getContext('2d'),{phase:'idle',progress:0,time:0,phaseTime:0,orbitTime:0,roomId:0,roomDrag:0,
    width,height,...frame},cache)
  return canvas
}

function contactSheet(file,panels,columns,width,height) {
  const gap=10, caption=34, rows=Math.ceil(panels.length/columns)
  const board=createCanvas(columns*(width+gap)+gap,rows*(height+caption+gap)+gap)
  const c=board.getContext('2d')
  c.fillStyle='#faf5e5'; c.fillRect(0,0,board.width,board.height)
  c.font='bold 17px "Microsoft YaHei", sans-serif';c.textBaseline='middle'
  panels.forEach(([label,canvas,cropY=0],i)=>{
    const x=gap+i%columns*(width+gap), y=gap+Math.floor(i/columns)*(height+caption+gap)
    c.drawImage(canvas,0,cropY,canvas.width,height,x,y,width,height)
    c.fillStyle='#30243f';c.fillText(label,x+3,y+height+caption*.53)
  })
  fs.writeFileSync(path.join(folder,file),board.toBuffer('image/png'))
  console.log(path.join(folder,file))
}

const hands=[
  ['右手拉住裤腰',{phase:'enter',progress:.566},32],
  ['左手握纸，右手搭腿',{phase:'seated'},447],
  ['长按攥拳',{phase:'seated',pressed:true,hold:1.65,time:5},447],
  ['腿麻时揉腿',{phase:'seated',numb:true,numbTime:6,time:306},447]
]
contactSheet('hands.png',hands.map(([label,frame,y])=>[label,render(frame,390,844),y]),2,390,310)
const galleryW=210,galleryH=370
contactSheet('rooms.png',names.map((label,roomId)=>[label,render({roomId},galleryW,galleryH)]),5,galleryW,galleryH)
// Preview one visit across all backdrops, keeping the original fixture.
contactSheet('seated-rooms.png',names.map((label,roomId)=>[
  label,render({phase:'seated',fixtureId:0,roomId},galleryW,galleryH)
]),5,galleryW,galleryH)
const compareAt=process.argv.indexOf('--compare')
if(compareAt!==-1) {
  const previousRoot=path.resolve(process.argv[compareAt+1],'miniprogram')
  const previous=require(path.join(previousRoot,'scene')).renderScene
  const {entryTimeAtPose}=require('../miniprogram/entry-timing')
  const sides=[],footing=[]
  for(const [label,draw,engine] of [['上一版',previous,require(path.join(previousRoot,'flow'))],['本版',renderScene,require('../miniprogram/flow')]]) {
    for(const roomId of [0,2,4]) {
      const frame={phase:'seated',roomId,fixtureId:roomId}
      sides.push([label+' · '+names[roomId],render(frame,224,400,null,draw)])
    }
    const flow=engine.createFlow()
    flow.start(0)
    for(const pose of [.55,.62,.68]) {
      const ms=entryTimeAtPose(pose),seconds=ms/1000
      const frame={...flow.frame(ms),roomId:0}
      footing.push([label+' · '+seconds.toFixed(2)+' 秒',render(frame,224,400,null,draw)])
    }
  }
  contactSheet('stall-comparison.png',sides,3,224,400)
  contactSheet('footing-comparison.png',footing,3,224,400)
}
const wallsAt=process.argv.indexOf('--compare-stalls')
if(wallsAt!==-1) {
  const previous=require(path.resolve(process.argv[wallsAt+1],'miniprogram/scene')).renderScene
  const panels=[]
  for(const [label,draw] of [['上版',previous],['本版',renderScene]]) {
    for(const roomId of [0,2,6]) {
      const frame={phase:'seated',roomId,fixtureId:roomId}
      panels.push([label+' · '+names[roomId],render(frame,224,400,null,draw)])
    }
  }
  contactSheet('enclosure-comparison.png',panels,3,224,400)
}
const swipeW=260,swipeH=460
const travel=[[0,'起点'],[.5,'横移半屏'],[1,'松手到达']]
const panels=[]
for(const phase of ['idle','seated'])for(const [roomDrag,label] of travel)
  panels.push([(phase==='idle'?'待机 · ':'坐稳 · ')+label,
    render({phase,roomId:4,fixtureId:4,roomDrag,fixtureHop:phase==='idle'?roomDrag:null},swipeW,swipeH)])
contactSheet('room-swipe.png',panels,3,swipeW,swipeH)

const data=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data
function verifySlide(roomId,w,h) {
  // Include fractions of physical pixels: both opaque frames must meet
  // exactly at the join on the live canvas and offscreen bitmap paths.
  const base={roomId,fixtureId:roomId,orbitTime:6.9,time:7}
  const a=render(base,w,h), b=render({...base,roomId:(roomId+1)%names.length},w,h)
  const mask=createCanvas(w,h),c=mask.getContext('2d')
  const seated={...base,width:w,height:h,phase:'seated'},s=shot(seated),cam=projection(s.cam,w,h)
  c.lineJoin='round';c.lineCap='round'
  room.toilet(c,cam,s.open,roomId)
  prepareCharacter(c,cam,s.actor,seated)()
  const opaque=data(mask), rest=data(render(seated,w,h))
  for(const cached of [false,true]) {
    const make=()=>cached?createSwipeCache(createCanvas,1):null
    const idleCache=make(), seatedCache=make()
    for(const t of [.137,.25,.5,.6365,.75,1]) {
      const offset=w*t
      const expected=createCanvas(w,h),ctx=expected.getContext('2d')
      ctx.drawImage(a,-offset,0);ctx.drawImage(b,w-offset,0)
      const reference=data(expected),idle=data(render({...base,roomDrag:t},w,h,idleCache))
      const pose=data(render({...seated,roomDrag:t},w,h,seatedCache))
      let sceneErrors=0,sceneDelta=0,changedBody=0,outside=0,checked=0
      const join=w-Math.round(offset)
      if(join>0 && join<w)for(let y=0;y<h;y++)for(const x of [join-1,join]) {
        const alpha=4*(y*w+x)+3
        assert.equal(idle[alpha],255,'transparent seam while changing rooms')
        assert.equal(pose[alpha],255,'transparent seam behind the seated figure')
      }
      for(let i=0;i<rest.length;i+=4) {
        const diff=(l,r)=>Math.max(Math.abs(l[i]-r[i]),Math.abs(l[i+1]-r[i+1]),Math.abs(l[i+2]-r[i+2]))
        const delta=diff(reference,idle)
        sceneDelta+=delta
        if(delta>24)sceneErrors++
        if(opaque[i+3]===255){checked++;if(diff(rest,pose)>5)changedBody++}
        if(!opaque[i+3] && diff(rest,pose)>18)outside++
      }
      // Vector clipping rerasterizes diagonal ink edges. Compare both the
      // mean channel delta (on a 0–255 scale) and the strongly changed area.
      if(Number.isInteger(offset))assert.ok(sceneDelta/(w*h)<.25 && sceneErrors<w*h*.001,names[roomId]+' changed scale or framing during drag: '+sceneErrors)
      assert.ok(checked>w*h*.15 && changedBody<checked*.003,names[roomId]+' seated foreground moved: '+changedBody)
      assert.ok(outside>w*h*.06,names[roomId]+' background did not move')
    }
  }
}
for(let roomId=0;roomId<names.length;roomId++)verifySlide(roomId,200,340)
console.log(names.length,'rooms slid at six offsets with an opaque join and fixed seated foreground on both drawing paths.')
// A mid-gesture drawing error stops the native requestAnimationFrame loop.
// Exercise the hand's first contact, the shoulder pass, the footwell and the
// return to each themed fixture. Render every sample through the shipping path.
const transitionSamples={enter:[.10,.30,.445,.472,.492,.524,.56,.62,.68,.745,.82,.93],
  exit:[.125,.164,.260,.354,.425,.55,.635,.68,.775,.86,.902,.94]}
for(let roomId=0;roomId<names.length;roomId++){
  for(const [phase,fractions] of Object.entries(transitionSamples)){
    for(const progress of fractions)
      render({roomId,fixtureId:roomId,phase,progress,time:4,orbitTime:13},165,310)
  }
}
console.log(names.length,'rooms rendered the approach, waistband pull, seated turn and lid closure.')
const w=300,h=534, gif=new GifEncoder(w,h,{repeat:0,quality:8})
const cache=createSwipeCache(createCanvas,1)
for(let i=0;i<=58;i++) {
  const t=Math.max(0,Math.min(1,(i-7)/32)),roomDrag=t*t*(3-2*t)
  const pixels=data(render({phase:'seated',roomId:4,fixtureId:4,roomDrag,orbitTime:4},w,h,cache))
  gif.addFrame(new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength),w,h,{delay:50})
}
fs.writeFileSync(path.join(folder,'seated-swipe.gif'),gif.finish())
