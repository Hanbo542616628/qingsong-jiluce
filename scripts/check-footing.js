// Compare the actual slipper pixels with the complete fixture, including
// the opening. A world-space ankle outside the pan can still look inside it.
const assert = require('node:assert/strict')
const os = require('node:os')
const path = require('node:path')
const {shot,projection} = require('../miniprogram/scene/camera')
const {pose} = require('../miniprogram/scene/anatomy')
const {footAndSlide} = require('../miniprogram/scene/actor')
const {sceneGraph} = require('../miniprogram/scene/figure')
const {toilet} = require('../miniprogram/scene/fixtures')
const {styles} = require('../miniprogram/scene/toilet-styles')
const {entryTimeAtPose,entryPoseAtTime} = require('../miniprogram/entry-timing')
const bundled = path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas} = require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))

function occupiedEdges(data,w,h) {
  const edges=[]
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=(y*w+x)*4+3
    if(data[i]>=128 && (data[i-4]<128 || data[i+4]<128 || data[i-w*4]<128 || data[i+w*4]<128))
      edges.push([x,y])
  }
  return edges
}

// Clip the raster job to the two foot boxes. Projection and line widths are
// still evaluated at full device size, including the 844-pixel landscape view.
function shoeBox(cam,rig) {
  const points=[]
  for(const leg of rig.localLegs)for(const dx of [-18,18])for(const y of [-10,9])for(const z of [-17,42]){
    const p=rig.world([leg.ankle[0]+dx,leg.ankle[1]+y,leg.ankle[2]+z])
    points.push(cam.p(...p))
  }
  const left=Math.max(0,Math.floor(Math.min(...points.map(p=>p[0])))-6)
  const top=Math.max(0,Math.floor(Math.min(...points.map(p=>p[1])))-6)
  const right=Math.min(cam.w,Math.ceil(Math.max(...points.map(p=>p[0])))+6)
  const bottom=Math.min(cam.h,Math.ceil(Math.max(...points.map(p=>p[1])))+6)
  return {left,top,w:right-left,h:bottom-top}
}

let samples=0,visible=0
for(const [width,height] of [[320,568],[390,844],[430,932],[844,390]]){
  const shoe=createCanvas(width,height).getContext('2d'),pan=createCanvas(width,height).getContext('2d')
  const start=entryTimeAtPose(.445),end=entryTimeAtPose(.97)
  const steps=Math.ceil((end-start)*90/1000)
  for(let i=0;i<=steps;i++){
    const ms=start+(end-start)*i/steps,progress=entryPoseAtTime(ms)
    const frame={width,height,phase:'enter',progress,time:ms/1000}
    const state=shot(frame),cam=projection(state.cam,width,height),rig=pose(state.actor,frame)
    const {left,top,w,h}=shoeBox(cam,rig)
    if(w<1 || h<1)continue
    shoe.clearRect(left,top,w,h)
    const graph=sceneGraph(shoe,cam,rig)
    for(const leg of rig.localLegs)footAndSlide(graph,leg)
    graph.flush()
    const ink=shoe.getImageData(left,top,w,h).data
    const edges=occupiedEdges(ink,w,h)
    if(edges.length<4)continue
    visible++
    for(let id=0;id<styles.length;id++){
      pan.save()
      pan.clearRect(left,top,w,h)
      pan.beginPath();pan.rect(left,top,w,h);pan.clip()
      toilet(pan,cam,state.open,id)
      pan.restore()
      const fixture=pan.getImageData(left,top,w,h).data
      const label=styles[id].shape+' '+width+'×'+height+' at '+progress.toFixed(3)
      for(let j=3;j<ink.length;j+=4) {
        if(ink[j]>=128 && fixture[j]>=128)throw Error('Slipper intersects fixture on screen: '+label)
      }
      // At least two device pixels of true floor separate even the heel welt
      // from the gold trim, including during the first few degrees of the turn.
      for(const [x,y] of edges){
        for(const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2]]){
          const px=x+dx,py=y+dy
          if(px<0 || py<0 || px>=w || py>=h)continue
          if(fixture[(py*w+px)*4+3]>=128)throw Error('No floor gap at the slipper edge: '+label)
        }
      }
      samples++
    }
  }
}
assert.ok(visible>350,'insufficient on-screen footing samples')
console.log(samples,'full-resolution fixture/slipper masks separated, four aspect ratios at 90 Hz.')
