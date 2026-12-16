const { clamp, mix, ease } = require('./ink')

// Once pooled, the cuff keeps its sewn shape on the slipper while the knee
// and shoulder move to reach for it. This axis is the seated denim pattern.
const foldedShin=[2.2999,48.46095,-25.90843]
function denimLeg(leg,lower) {
  const settled=ease(.81,1,lower)
  if(!settled)return leg
  const knee=leg.knee.map((value,i)=>mix(value,leg.ankle[i]+foldedShin[i]*(i===0?leg.side:1),settled))
  return {...leg,knee}
}

function legPoint(leg, fraction) {
  // Denim eases onto the shin around the kneecap. The visible leg tubes,
  // the waistband and the fingers holding it all follow this same curve.
  const blend=ease(.34,.74,fraction)
  return leg.hip.map((hip,i)=>mix(mix(hip,leg.knee[i],fraction/.54),
    mix(leg.knee[i],leg.ankle[i],(fraction-.54)/.46),blend))
}

// The hand and the garment sample the same point on the elastic. Pulling
// the right edge first gives the waistband a slight tilt until it is released.
function waistFraction(side, lower) {
  const t = clamp(lower)
  return .90 * t + (side < 0 ? .034 : -.021) * Math.sin(Math.PI * t)
}

function waistbandGrip(leg, lower) {
  const point = legPoint(denimLeg(leg,lower), waistFraction(leg.side, lower))
  return [point[0] + leg.side * mix(12.5, 11, lower),
    point[1] + mix(9, 2, lower), point[2] + mix(5, 2.7, lower)]
}

// The tailoring pattern uses the same horizontal samples every frame. The
// panels, pocket stitching and belt each revisit many of these samples.
const patternSides=[new Map(),new Map()]
function patternColumn(u,face) {
  const samples=patternSides[face>0?1:0]
  let column=samples.get(u)
  if(column)return column
  const arch=Math.sqrt(Math.max(0,1-u*u)),edge=Math.abs(u)
  column={arch,edge,tail:1-edge,
    waves:(1-u*u)*(1.8*Math.sin(6*u+.55*face)+.85*Math.cos(10*u)),
    gripWeight:1-ease(-.98,-.48,u),archHeight:Math.sin(arch*Math.PI),
    floor:.65+.5*Math.sin(4*u+.7*face)**2,
    caught:ease(.34,.87,edge),seam:ease(.65,1,edge),
    lay:face>0?1-8*Math.cos(2.6*u+.35):-(13.4+3.1*Math.cos(u*3.2)+1.6*Math.sin(u*5.5)),
    seat:Math.sin(Math.PI*edge)**2}
  if(samples.size<512)samples.set(u,column)
  return column
}

// A common pattern supplies the animated yoke, its stitched waistband and
// its inside floor. Points use the wearer's bone-local coordinate system.
function jeanWaist(rig) {
  const lower=clamp(rig.lower),pool=ease(.38,.98,lower),gripping=ease(.82,1,rig.arms[0].hook)
  const settled=ease(.79,.98,lower)
  const lerp=(a,b,t)=>a.map((value,i)=>mix(value,b[i],t))
  const [left,right]=rig.localLegs
  const grips=[waistbandGrip(left,lower),waistbandGrip(right,lower)]
  const supports=[left,right].map(leg=>legPoint(leg,Math.min(1,waistFraction(leg.side,lower)+.23)))
  const center=lerp(grips[0],grips[1],.5), half=(grips[1][0]-grips[0][0])*.5
  const depth=mix(13.6,11.5,pool),ankleZ=(left.ankle[2]+right.ankle[2])*.5
  // A single yoke joins both leg tubes. Its fly and its waistband stay attached
  // as it folds over the heels; the fabric between the feet has a broad face.
  const poseSides=[new Map(),new Map()]
  const columnAt=(u,face)=>{
    const map=poseSides[face>0?1:0]
    let column=map.get(u)
    if(column)return column
    const pattern=patternColumn(u,face)
    const wrap=(u+1)*.5
    const sideY=mix(grips[0][1],grips[1][1],wrap),sideZ=mix(grips[0][2],grips[1][2],wrap)
    const gathered=gripping*pattern.gripWeight*pattern.archHeight
    const start=[center[0]+half*u+1.35*gathered,sideY-pool*(4.1*pattern.arch+pattern.waves)+3.2*gathered,
      sideZ+face*pattern.arch*(depth+pool*pattern.waves-gripping*(1-u)*.8)]
    // Until the waistband reaches the ankles, the rise belongs to the
    // upper legs. Its lower edge follows the same two leg axes as the tubes.
    // Only then can the loose panel reach the floor between the slippers.
    const supportY=mix(supports[0][1],supports[1][1],wrap),supportZ=mix(supports[0][2],supports[1][2],wrap)
    const hangingY=Math.max(pattern.floor,Math.min(start[1]-12,supportY-3+4*pattern.edge))
    const bottomY=mix(hangingY,mix(pattern.floor,11.2,pattern.caught),settled)
    const supportedZ=supportZ+face*pattern.arch*(13.6+pattern.tail*2)
    // The back rise is longer than the fly. When it lands, that extra denim
    // spreads toward the heels between the cuffs and tucks under both legs.
    // A floor-facing eye sees this fold beyond the narrow waistband.
    const spread=face<0 ? (9.7+1.6*Math.cos(4*u+.45))*(1-pattern.edge**4) : 0
    const bottomZ=mix(supportedZ,ankleZ+pattern.lay-spread,settled)
    column={start,bottomY,bottomZ,bottomX:center[0]+u*half*mix(1.04,.91,pool),seat:pattern.seat,
      fullness:1-pattern.edge*.5-.5*pattern.seam*(1-settled)}
    map.set(u,column)
    return column
  }
  const rim=(u,face)=>columnAt(u,face).start
  const panel=(u,face,t)=>{
    const {start,bottomX,bottomY,bottomZ,seat,fullness}=columnAt(u,face)
    const bend=Math.sin(t*Math.PI)
    // The back is cut over two rounded seat panels. As the trousers fall,
    // that extra cloth settles into the same continuous panel between cuffs.
    const bow=face<0 ? 3.8*(1-pool)*bend*seat : 0
    // Front and back ease out over the leg but meet at the stitched outseam.
    // At the ankles the two panels open back into the existing pooled fold.
    return [mix(start[0],bottomX,t),mix(start[1],bottomY,t)+bend*mix(0,3.1,pool),
      mix(start[2],bottomZ,t)+face*fullness*bend*3.2-bow]
  }
  const inside=(u,t)=>{
    const back=rim(u,-1),front=rim(u,1),belly=1-u*u
    const p=lerp(back,front,t)
    p[1]-=1+Math.sin(t*Math.PI)*(3.2+3.7*belly)
    return p
  }
  return {rim,panel,inside}
}
module.exports = { legPoint, denimLeg, waistFraction, waistbandGrip, jeanWaist }
