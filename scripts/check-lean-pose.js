// Read-only pose audit. Usage: node scripts/check-lean-pose.js <previous-root>
// Optional: --current <candidate-root>, --out <json-path>, --details. Without
// --out this only prints a summary and leaves no machine-specific report.
// The actual preview
// remains scripts/preview-scene.js --compare-lean <previous-root> [--lean-motion].
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')

const args=process.argv.slice(2)
if(!args[0])throw Error('Supply the previous project directory')
const option=(name,fallback)=>{
  const i=args.indexOf(name)
  if(i<0)return fallback
  if(!args[i+1])throw Error('Supply a value after '+name)
  return args[i+1]
}
const current=path.resolve(option('--current',path.join(__dirname,'..')))
const previous=path.resolve(args[0])
const requestedOut=option('--out',null)
const out=requestedOut?path.resolve(requestedOut):null
const moments=[.49,.59,.625,.65,.68,.70,.72,.74,.76,.78,.80,.82,.84,.85,.90,.97]
const dot=(a,b)=>a.reduce((sum,value,i)=>sum+value*b[i],0)
const sub=(a,b)=>a.map((value,i)=>value-b[i])
const mean=points=>points[0].map((_,i)=>points.reduce((sum,p)=>sum+p[i],0)/points.length)
const rounded=value=>Array.isArray(value)?value.map(rounded):typeof value==='number'?+value.toFixed(5):value

function audit(root){
  const {shot,projection}=require(path.join(root,'miniprogram/scene/camera'))
  const {pose}=require(path.join(root,'miniprogram/scene/anatomy'))
  function sample(q){
    const f={phase:'enter',progress:q,width:390,height:866,time:3,orbitTime:0}
    const s=shot(f),r=pose(s.actor,f),cam=projection(s.cam,f.width,f.height)
    const hip=r.world(r.hip),shoulder=r.world(r.shoulder)
    // Match hairstyle's first head/neck ring, including the new neck hinge.
    // rotateTorso rotates an offset, not an absolute character-space point.
    const rotate=typeof r.rotateTorso==='function'?r.rotateTorso:v=>v
    const neckOffset=rotate([0,-20,2]),neck=r.world(r.head.map((v,i)=>v+neckOffset[i]))
    const head=r.world(r.head),collarOffset=rotate([0,-2,0])
    const collarBase=typeof r.rotateTorso==='function'?r.world(r.shoulder.map((v,i)=>v+collarOffset[i])):null
    const knees=mean(r.legs.map(leg=>leg.knee)),feet=mean(r.legs.map(leg=>leg.ankle))
    const forward=[Math.sin(r.yaw),0,Math.cos(r.yaw)]
    const axis=sub(shoulder,hip),neckAxis=sub(neck,hip)
    const forwardReach=dot(axis,forward),rise=axis[1]
    const project=p=>cam.p(...p)
    const footScreen=project(feet),aheadScreen=project(feet.map((v,i)=>v+forward[i]*30))
    const screenForward=sub(aheadScreen,footScreen),screenLength=Math.hypot(...screenForward)
    const unit=screenForward.map(v=>v/(screenLength||1))
    const h=project(hip),p=project(shoulder),n=project(neck)
    // Compare the shoulder to a vertical torso at this exact hip, height and
    // camera. This removes the apparent lean caused by the high viewpoint.
    const verticalShoulderWorld=[hip[0],shoulder[1],hip[2]],verticalNeckWorld=[hip[0],neck[1],hip[2]]
    const verticalShoulder=project(verticalShoulderWorld),verticalNeck=project(verticalNeckWorld)
    const forwardAtHip=hip.map((v,i)=>v+forward[i]*forwardReach)
    const valid=point=>1-cam.lens*cam.depth(...point)>=.15
    const values={
      q,sit:r.sit,first:r.first,
      world:{hip,shoulder,neck,head,collarBase,knees,feet,forward,torsoLength:Math.hypot(...axis),
        shoulderForward:forwardReach,shoulderRise:rise,
        forwardLeanDegrees:Math.atan2(forwardReach,rise)*180/Math.PI,
        neckForward:dot(neckAxis,forward),shoulderAheadOfKnees:dot(sub(shoulder,knees),forward),
        neckAheadOfKnees:dot(sub(neck,knees),forward),headAheadOfKnees:dot(sub(head,knees),forward),
        shoulderAheadOfFeet:dot(sub(shoulder,feet),forward)},
      screen:{hip:h,shoulder:p,neck:n,knees:project(knees),feet:footScreen,forward:unit,
        torsoPixels:Math.hypot(...sub(p,h)),rawShoulderAlongForward:dot(sub(p,h),unit),
        leanOnlyAlongForward:valid(shoulder)&&valid(verticalShoulderWorld)?dot(sub(p,verticalShoulder),unit):null,
        neckLeanOnlyAlongForward:valid(neck)&&valid(verticalNeckWorld)?dot(sub(n,verticalNeck),unit):null,
        forwardReachAtHip:valid(hip)&&valid(forwardAtHip)?dot(sub(project(forwardAtHip),h),unit):null,
        shoulderDepth:1-cam.lens*cam.depth(...shoulder),verticalReferenceDepth:1-cam.lens*cam.depth(...verticalShoulderWorld)},
      camera:{a:s.cam.a,tilt:s.cam.tilt,lens:s.cam.lens,x:s.cam.x,y:s.cam.y,z:s.cam.z}
    }
    for(const v of [forwardReach,rise,values.world.torsoLength])
      assert.ok(Number.isFinite(v),'Non-finite pose or projection at '+q)
    assert.ok(rise>0,'Shoulder below hip at '+q)
    return values
  }
  const samples=moments.map(sample),dense=Array.from({length:131},(_,i)=>sample(.59+i*.002))
  const lengths=dense.map(v=>v.world.torsoLength),firstFeet=dense[0].world.feet
  let rebound=0
  for(let i=1;i<dense.length;i++)rebound+=Math.max(0,dense[i].world.shoulder[1]-dense[i-1].world.shoulder[1])
  return {root,summary:{shoulderUpwardRebound:rebound,torsoLengthMin:Math.min(...lengths),
    torsoLengthMax:Math.max(...lengths),torsoLengthRatio:Math.max(...lengths)/Math.min(...lengths),
    footCenterDrift:Math.max(...dense.map(v=>Math.hypot(...sub(v.world.feet,firstFeet))))},samples}
}
const result={notes:[
  'Positive world shoulderForward means a true lean toward the wearer’s toes; camera movement cannot change it.',
  'rawShoulderAlongForward includes height and perspective. leanOnlyAlongForward removes the vertical torso projection at the same camera.',
  'A null screen value crosses the near plane and is not a valid perspective comparison. forwardReachAtHip projects only the forward component at hip height.',
  'Torso length is shoulder-centre to hip-centre. A large range indicates body stretch, not a pure hinge.',
  'neck is the first authored head/neck ring, transformed as head + rotateTorso([0,-20,2]). The separate new neck column begins at collarBase; old builds have no column.',
  'These numbers do not prove perceptual clarity or clothing coverage. Inspect the normal-camera preview and run the existing clothing checks.'
],versions:[audit(previous),audit(current)]}
if(out){
  fs.mkdirSync(path.dirname(out),{recursive:true})
  fs.writeFileSync(out,JSON.stringify(result,(_,value)=>rounded(value),2)+'\n')
}
for(const [i,version] of result.versions.entries()){
  console.log((i?'current':'previous')+' '+JSON.stringify(version.summary,(_,value)=>rounded(value)))
  if(args.includes('--details'))for(const sample of version.samples.filter(s=>[.65,.70,.74,.78,.82].includes(s.q)))
    console.log(JSON.stringify({q:sample.q,leanDegrees:rounded(sample.world.forwardLeanDegrees),
      torsoLength:rounded(sample.world.torsoLength),forward:rounded(sample.world.shoulderForward),
      neckAheadOfKnees:rounded(sample.world.neckAheadOfKnees),
      leanPixels:rounded(sample.screen.leanOnlyAlongForward),forwardAtHipPixels:rounded(sample.screen.forwardReachAtHip)}))
}
if(out)console.log(out)
