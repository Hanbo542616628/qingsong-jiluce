const { clamp, ease, mix, path, poly } = require('./ink')
const { pose, add, sub, scale, dot, unit, lerp } = require('./anatomy')
const { lidContact } = require('./fixtures')
const { backHemDrop, drapedHem } = require('./shirt-hem')
const { legPoint, denimLeg, waistFraction, waistbandGrip, jeanWaist } = require('./garment')
const { INK, skin, denim, mint, cream, rubber, footbed, sceneGraph, circle, ringsY, blob, limbRows } = require('./figure')

// Profiles run from the distal end toward the torso. Variable cross-sections
// describe the heel cord, calf belly, patella, quads, wrist and elbow separately.
function smoothLegProfile(points) {
  const rows=[]
  const slope=(index,component)=>{
    const before=Math.max(0,index-1),after=Math.min(points.length-1,index+1)
    const a=((points[index][component]||0)-(points[before][component]||0))/(points[index][0]-points[before][0]||1)
    const b=((points[after][component]||0)-(points[index][component]||0))/(points[after][0]-points[index][0]||1)
    if(index===0)return b
    if(index===points.length-1)return a
    return a*b>0 ? Math.sign(a)*Math.min(Math.abs(a),Math.abs(b)) : 0
  }
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],span=b[0]-a[0]
    for(let sample=0;sample<3;sample++){
      const t=sample/3,t2=t*t,t3=t2*t,row=[mix(a[0],b[0],t)]
      for(let component=1;component<4;component++)
        row.push((2*t3-3*t2+1)*(a[component]||0)+(t3-2*t2+t)*span*slope(i,component)
          +(-2*t3+3*t2)*(b[component]||0)+(t3-t2)*span*slope(i+1,component))
      rows.push(row)
    }
  }
  rows.push(points[points.length-1])
  return rows
}
const calfProfile = smoothLegProfile([[0,4.7,4.4],[.055,5.9,4.8],[.12,5.55,4.6],[.2,5.45,4.5],[.32,6.5,5.8,-.6],
  [.46,8.45,7.6,-1.1],[.60,9.85,8.7,-1.35],[.72,10.05,9.1,-1.0],
  [.84,9.45,8.55,-.2],[.92,8.95,8.35,.55],[.98,9.1,8.6,1.05],[1.01,7,7]])
const thighProfile = smoothLegProfile([[-.06,7.5,7.5],[0,10,9.8],[.1,11.5,11],[.27,13.9,13.4],
  [.58,15.4,15],[.78,16.5,15.6],[.96,15.8,14],[1.07,10.6,10]])
// A single broad bounced-light shadow follows the side of the leg. Small
// changes in the bent mesh's normal should not print spots over the patella.
const legTones=[skin[1],skin[1],skin[1],'#f5cdb6','#f5cdb6']
const legSegments=26
const legLight=Array.from({length:legSegments},(_,i)=>.57-.88*Math.sin(i*2*Math.PI/legSegments+.20))
const legLightSteps=[.65,.24,-.12,-.52]
const cotton=['#fffef9','#f6f5ee','#e4e7e3','#d1d8d7','#b8c3c5']

// The sole, foot, toes and upper share one mirror-symmetric foot coordinate
// system. x runs from the great toe toward the little toe, z points forward.
const sole=[[-6.3,-11.8],[-9,-8.6],[-9.8,-1],[-9.3,8],[-10.5,18],[-11,25],
      [-10.4,32.3],[-8.5,35.4],[-4.5,36.4],[.4,36.1],[5.6,34.9],[9.5,32.3],
      [11.6,28.6],[11.8,22.8],[10.6,13.8],[8.4,4.4],[7.8,-3.8],[6.9,-9.3],[4.1,-12],[-1,-13]]
const soleYawCos=Math.cos(.115),soleYawSin=Math.sin(.115)
const soleEdge=smoothRim(sole)
const footEdge=smoothRim([[-4.9,-7.3],[-6.5,-4.8],[-7.3,2.2],[-6.4,11.3],[-7.5,17.3],
  [-8.7,22.3],[-9.0,27.5],[-8.65,30.9],[-7.45,32.7],[-5.45,33.2],[-3.72,32.45],[-3.06,30.0],
  [-2.49,31.95],[-1.33,32.79],[.14,32.56],[1.08,31.52],[1.26,29.7],
  [1.77,30.76],[3.07,31.48],[4.28,31.16],[5.01,29.90],[4.95,28.25],
  [5.65,29.07],[6.85,29.55],[7.92,28.89],[8.41,27.52],[7.88,25.96],
  [8.72,26.45],[9.65,26.37],[10.15,25.39],[10.12,23.86],[9.41,22.60],
  [9.1,18.20],[7.8,12.80],[5.6,4.50],[5.9,-2.65],[4.8,-6.45],[1.95,-8.35],[-2.33,-8.70]])
const toeFlank=smoothRim([[.55,.6],[.98,.05],[1.04,-1.4],[.91,-2.7],
  [.64,-4.1],[.22,-5.1],[-.42,-5.45],[-.78,-4.97],[-.46,-4.88],
  [.06,-4.53],[.47,-3.61],[.62,-2.42],[.61,-1.35]])
const nailEdge=smoothRim([[-.91,-.42],[-.78,.62],[-.05,.90],[.77,.58],[.93,-.36],[.08,-.74]])
const strapSamples=Array.from({length:21},(_,i)=>Math.sin(-Math.PI/2+Math.PI*i/20))
function shoePoint({ankle,side,footYaw},x,y,z) {
  const dx=side*(x*soleYawCos+z*soleYawSin),dz=z*soleYawCos-x*soleYawSin
  if(!footYaw)return [ankle[0]+dx,ankle[1]-9+y,ankle[2]+dz]
  const co=Math.cos(footYaw),si=Math.sin(footYaw)
  return [ankle[0]+dx*co+dz*si,ankle[1]-9+y,ankle[2]+dz*co-dx*si]
}
function slipperOutline(leg,size=1) {
  return sole.map(([x,z])=>shoePoint(leg,x*size,0,10+(z-10)*size))
}

function toePoint(leg,x,y,z) {
  // Extend the ball continuously into two bending phalanges. The raised
  // knuckle shortens the footprint while the tip presses into the footbed.
  const bend=leg.toeCurl || 0, ball=21.3-Math.max(0,x)*.36
  if (!bend || z<=ball) return shoePoint(leg,x,y,z)
  const reach=z-ball,proximal=Math.min(reach,4.6-Math.max(0,x)*.085),distal=reach-proximal
  const first=1.19*bend,last=.59*bend
  const depth=ball+proximal*Math.cos(first)+distal*Math.cos(last)
  const lift=proximal*Math.sin(first)*1.16-distal*Math.sin(last)*.30
  const tuckedX=x*(1-.22*bend*ease(0,5,reach))
  return shoePoint(leg,tuckedX,Math.max(6.10,y+lift),depth)
}

function shoeShadows(c,cam,rig) {
  // Project the slipper outline onto the floor itself. The shadow stays at
  // ground level when a heel lifts, and the fixture can occlude it normally.
  c.save()
  c.globalAlpha *= 1-rig.first
  for(const leg of rig.localLegs) {
    for(const [size,offset,shade] of [[1.18,2.3,'rgba(49,39,45,.13)'],[1.03,.55,'rgba(44,37,42,.19)']]) {
      const outline=slipperOutline(leg,size).map(local=>{
        const p=rig.world(local)
        return [p[0]+offset,.08,p[2]+offset*.6]
      })
      if(outline.every(p=>cam.inFront(...p))) poly(c,outline.map(p=>cam.p(...p)),shade,null)
    }
  }
  c.restore()
}

// Both relaxed and fully clenched toes have fixed local shapes. Index their
// actual contours once; partial curls are still constructed continuously.
function makeFootModel(toeCurl) {
  const points=[],marks=[],ids=new Map()
  function vertex(p){
    if(!ids.has(p)){ids.set(p,points.length);points.push(p)}
    return ids.get(p)
  }
  drawFoot({
    atJoint:(_,paint)=>paint(),
    mark:(local,fill,stroke,width,bias)=>marks.push({ids:local.map(vertex),fill,stroke,width,bias})
  },{side:1,ankle:[0,9,0],toeCurl})
  return {points,marks}
}

const footModels=[]
function footAndSlide(g,leg) {
  const ankle=leg.ankle
  // The toe and heel lie within 40 units of the ankle at every shoe yaw.
  if(g.outsideBox && g.outsideBox(ankle[0]-40,ankle[1]-10,ankle[2]-40,
    ankle[0]+40,ankle[1]+10,ankle[2]+40))return
  const curl=leg.toeCurl || 0
  if((curl!==0 && curl!==1) || !g.markProjected || !g.cam)return drawFoot(g,leg)
  const {points,marks}=footModels[curl] || (footModels[curl]=makeFootModel(curl))
  const {side}=leg,yaw=leg.footYaw||0,co=Math.cos(yaw),si=Math.sin(yaw)
  const projected=new Array(points.length)
  const margin=2*g.cam.k+2
  let outside=15
  for(let i=0;i<points.length;i++){
    const p=points[i],x=side*p[0],z=p[2]
    const q=projected[i]=g.projected([ankle[0]+x*co+z*si,ankle[1]-9+p[1],ankle[2]+z*co-x*si])
    // Use the usual near-plane intersections, including the open strap.
    if(q[3]<.15)return drawFoot(g,leg)
    if(outside)outside&=(q[0]<-margin?1:q[0]>g.cam.w+margin?2:0) | (q[1]<-margin?4:q[1]>g.cam.h+margin?8:0)
  }
  if(outside)return
  g.atJoint(ankle,()=>{
    for(let i=0;i<marks.length;i++){
      const m=marks[i],ids=m.ids,path=new Array(ids.length)
      for(let j=0;j<ids.length;j++)path[j]=projected[ids[j]]
      g.markProjected(path,m.fill,m.stroke,m.width,m.bias)
    }
  })
}

function drawFoot(g,leg) {
  const {ankle}=leg
  const at=(x,y,z)=>shoePoint(leg,x,y,z)
  g.atJoint(ankle,()=>{
    const soleRow=(y,size)=>soleEdge.map(([x,z])=>at(x*size,y+(z>26?.035*(z-26):0),10+(z-10)*size))
    const sidewall=[soleRow(.35,.91),soleRow(1.55,.99),soleRow(4.55,1),soleRow(5.65,.97)]
    for(let j=0;j<sidewall.length-1;j++) {
      const a=sidewall[j],b=sidewall[j+1],color=j===1?footbed[0]:rubber[2]
      for(let i=0;i<a.length;i++){
        const next=(i+1)%a.length
        g.mark([a[i],a[next],b[next],b[i]],color,color,.18,j*.12)
      }
    }
    g.mark(sidewall[sidewall.length-1],footbed[1],INK,.62,.42)
    g.mark(soleRow(5.72,.89),footbed[2],null,0,.47)
    // The forefoot is a continuous skin volume. Five unequal toes share its
    // ball; their separations end in the toe pad rather than at the strap.
    const edge=footEdge
    const curl=leg.toeCurl || 0
    // As the proximal joint rises the distal pad stays rounded and presses
    // forward. Skin, creases and nail all follow this same bearing surface.
    const height=(x,z)=>7.55+2.65*mix(Math.exp(-Math.pow((z-26)/7,2)),1,curl*ease(18,27,z))
      +4.3*Math.exp(-Math.pow((z-5)/9,2))-.18*Math.abs(x)/9
    const toe=(x,y,z)=>toePoint(leg,x,y,z)
    const lower=edge.map(([x,z])=>toe(x,6.05,z)), upper=edge.map(([x,z])=>toe(x,height(x,z),z))
    for(let i=0;i<edge.length;i++){
      const n=(i+1)%edge.length
      g.mark([lower[i],lower[n],upper[n],upper[i]],skin[2],skin[2],.16,.65)
    }
    g.mark(upper,skin[1],INK,.53,.81)
    const skinLine=points=>points.map(([x,z])=>toe(x,height(x,z)+.12,z))
    const toes=[[-6.35,30.55,2.04,1.38],[-.95,30.62,1.25,1.05],[3.10,29.43,1.08,.94],
      [6.84,27.68,.87,.82],[9.18,24.91,.57,.64]]
    const contour=smoothRim([[.77,.45],[1.02,.12],[1.17,-.95],[1.07,-1.96-curl],
      [.69,-2.80-1.6*curl],[.66,-1.45-.5*curl],[.48,-.64]])
    for(const [x,z,rx,rz] of toes){
      if(curl>0){
        // The bent digit casts a soft crescent behind its outer flank.
        // It tapers at the web, leaving the crown the same flesh as the foot.
        const half=rx*.9+.55
        g.mark(skinLine(toeFlank.map(([u,v])=>[x+u*half,z+v*(.64+.28*rz)])),
          'rgba(207,157,137,'+.52*curl+')',null,0,.83)
      }
      g.mark(skinLine(contour.map(([u,v])=>[x+u*rx*1.24,z+v*rz])), skin[2],null,0,.84)
      g.mark(skinLine(nailEdge.map(([u,v])=>[x+u*rx,z+v*rz])),'#ffead8','#c6a08e',Math.min(.29,rx*.37),.95)
      const fold=[[-.65,-1.78],[0,-1.63],[.63,-1.81]].map(([u,v])=>[x+u*rx,z+v*rz])
      g.mark(skinLine(fold),null,'#ddaf98',.37,.96)
    }
    for(const [x,z] of [[-3.06,30],[1.26,29.7],[4.95,28.25],[7.88,25.96]])
      g.mark(skinLine([[x,z],[x-.14,z-1.25],[x-.44,z-2.45]]),null,'#c39988',.36,.94)
    // A single moulded cross-strap sits over the instep. It opens behind the
    // toe joints, leaving a clear rim of footbed beyond the tips.
    const arc=(u,front)=>{
      const dome=Math.sqrt(Math.max(0,1-u*u))
      return at(10.8*u,6.0+8.3*dome+(front?-.45:2.6)*dome,
        (front?18.4:5.45)+1.12*u+1.4*dome)
    }
    const us=strapSamples
    for(let i=0;i<us.length-1;i++){
      const a=us[i],b=us[i+1],color=mint[Math.abs(a)>.92?3:Math.abs(a)>.74?2:Math.abs(a)>.34?1:0]
      g.mark([arc(a,0),arc(b,0),arc(b,1),arc(a,1)],color,color,.24,1.3)
    }
    // The moulded front edge curls under the strap, with a rounded lip
    // visible from the side as well as from the seated eye.
    const lip=u=>{
      const dome=Math.sqrt(Math.max(0,1-u*u))
      return at(10.8*u,6+7.85*dome-.65,
        18.4+1.12*u+1.4*dome+.32)
    }
    for(let i=0;i<us.length-1;i++){
      const a=us[i],b=us[i+1]
      g.mark([arc(a,1),arc(b,1),lip(b),lip(a)],'#449b90',null,0,1.38)
    }
    g.mark(us.map(x=>arc(x,0)),null,INK,.71,1.42)
    g.mark(us.map(lip),null,INK,.55,1.43)
    g.mark(us.slice(1,-1).map(x=>arc(x,1)),null,'#b2efdb',.36,1.44)
    const welt=us.slice(2,-2).map(u=>lerp(arc(u,0),arc(u,1),.82))
    g.mark(welt,null,'#5ba497',.56,1.47)
    const top=us.slice(5,14).map(u=>lerp(arc(u,0),arc(u,1),.12))
    g.mark(top,null,'#e0fff0',.55,1.48)
  })
}

// Skin, cloth and seams share a perspective-clipped surface. A bend can
// change which faces are visible without closing an open sleeve or trouser cuff.
function inkedTube(g,rows,rig,materials,hems=false,lightCache,ink=true) {
  if(g.collectTube) {
    g.collectTube(rows,materials,hems,ink)
    return
  }
  const count=rows.length
  if(count<2)return
  const n=rows[0].length,projected=new Array(count),visible=new Array(count-1),hemEdges=[]
  // Keep the original whole-surface depth, even for a partly cropped limb.
  // A cropped vertex may still determine its order relative to the sleeve.
  const margin=2+1.05*g.cam.k/.62
  const loEdge=-margin,maxX=g.cam.w+margin,maxY=g.cam.h+margin
  let sum=0,front=-Infinity,outside=15
  for(let j=0;j<count;j++) {
    const row=rows[j],points=projected[j]=new Array(n)
    for(let i=0;i<n;i++) {
      const p=points[i]=g.projected(row[i])
      sum+=p[2]
      if(p[3]>=.15)front=Math.max(front,p[2])
      // Never reject an entire surface crossing the near plane: its cut
      // edges can enter the frame even when all original vertices miss it.
      if(outside)outside &= p[3]<.15?0:
        (p[0]<loEdge?1:p[0]>maxX?2:0)|(p[1]<loEdge?4:p[1]>maxY?8:0)
    }
  }
  if(outside || front===-Infinity)return
  const finishSurface=g.beginSurfaceAtDepth(sum/(n*count))
  // The upper thigh overlaps the shin in first person. Both surfaces must
  // meet at the same painted edge in that view. Follow two cross-sections
  // of the thigh rather than projecting a separate shadow onto each ring.
  let sideShadow=null
  const seatedLight=!materials && ease(.78,.98,rig.sit)*ease(.74,.94,rig.first)
  if(seatedLight){
    const edgeAt=fraction=>{
      const row=projected[Math.round((count-1)*fraction)]
      let left=Infinity,right=-Infinity,y=0
      for(const p of row){
        if(p[3]<=.2)return null
        left=Math.min(left,p[0]);right=Math.max(right,p[0]);y+=p[1]
      }
      return {x:mix(left,right,.23),y:y/n}
    }
    const a=edgeAt(.77),b=edgeAt(.89)
    if(a && b && Math.abs(b.y-a.y)>g.cam.k)
      sideShadow={x:a.x,y:a.y,slope:(b.x-a.x)/(b.y-a.y)}
  }
  const co=Math.cos(rig.yaw),si=Math.sin(rig.yaw)
  const light=[-.48*co-.31*si,.77,-.48*si+.31*co]
  let lightAt=lightCache && lightCache.values
  if(materials && (!lightAt || lightCache.yaw!==rig.yaw)) {
    lightAt=new Float64Array(n*count)
    lightAt.fill(NaN)
    if(lightCache) {lightCache.values=lightAt;lightCache.yaw=rig.yaw}
  }
  function brightness(j,i){
    if(!materials){
      if(!sideShadow)return legLight[i]
      const point=projected[j][i]
      const edge=sideShadow.x+(point[1]-sideShadow.y)*sideShadow.slope
      return mix(legLight[i],(point[0]-edge)/(12*g.cam.k)-.12,seatedLight)
    }
    const slot=n*j+i,value=lightAt[slot]
    if(!Number.isNaN(value))return value
    const row=rows[j],p=row[i+1===n?0:i+1],q=row[i?i-1:n-1]
    const u=rows[Math.min(count-1,j+1)][i],v=rows[j?j-1:0][i]
    const ax=p[0]-q[0],ay=p[1]-q[1],az=p[2]-q[2]
    const bx=u[0]-v[0],by=u[1]-v[1],bz=u[2]-v[2]
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx
    const inv=1/(Math.sqrt(x*x+y*y+z*z)||1)
    return lightAt[slot]=x*inv*light[0]+y*inv*light[1]+z*inv*light[2]
  }
  for(let j=0;j<count-1;j++) {
    const here=projected[j],next=projected[j+1],faces=visible[j]=new Uint8Array(n)
    for(let i=0;i<n;i++){
      const k=i+1===n?0:i+1
      const a=here[i],b=here[k],c=next[k],d=next[i]
      let points=null,area
      const clear=a[3]>.15&&b[3]>.15&&c[3]>.15&&d[3]>.15
      if(clear){
        area=(a[0]*b[1]-b[0]*a[1])+(b[0]*c[1]-c[0]*b[1])+
          (c[0]*d[1]-d[0]*c[1])+(d[0]*a[1]-a[0]*d[1])
      }else{
        points=g.clipPolygon([rows[j][i],rows[j][k],rows[j+1][k],rows[j+1][i]],[a,b,c,d])
        area=0
        for(let s=0;s<points.length;s++){
          const p=points[s],q=points[(s+1)%points.length]
          area+=p[0]*q[1]-q[0]*p[1]
        }
      }
      if(area>=0)continue
      faces[i]=1
      if(hems && (j===0||j===count-2)) {
        const end=j===0?j:j+1
        const pair=g.clipSegment(rows[end][i],rows[end][k],projected[end][i],projected[end][k])
        if(pair.length)hemEdges.push({a:pair[0],b:pair[1]})
      }
      // Out-of-frame faces still participate in continuous ink contours.
      if(clear && ((a[0]<loEdge && b[0]<loEdge && c[0]<loEdge && d[0]<loEdge) ||
        (a[0]>maxX && b[0]>maxX && c[0]>maxX && d[0]>maxX) ||
        (a[1]<loEdge && b[1]<loEdge && c[1]<loEdge && d[1]<loEdge) ||
        (a[1]>maxY && b[1]>maxY && c[1]>maxY && d[1]>maxY)))continue
      const colors=materials?materials(j,i):legTones
      if(clear || (points.length===4 && points.every(p=>p[3]>.15))) {
        if(clear)points=[a,b,c,d]
        const av=brightness(j,i),bv=brightness(j,k),cv=brightness(j+1,k),dv=brightness(j+1,i)
        const lo=Math.min(av,bv,cv,dv),hi=Math.max(av,bv,cv,dv)
        // Shade continuous bands across the surface. Paint every base first,
        // then each light band, so a neighbouring quad cannot cut a mesh seam.
        let tone=0
        while(tone<4&&lo<legLightSteps[tone])tone++
        const depth=(points[0][2]+points[1][2]+points[2][2]+points[3][2])/4
        g.markProjected(points,colors[tone],colors[tone],.55,front-depth)
        if(!tone||hi<=legLightSteps[tone-1])continue
        const values=[av,bv,cv,dv]
        for(;tone>0;tone--){
          const stop=legLightSteps[tone-1]
          if(hi<=stop)break
          if(colors[tone]===colors[tone-1])continue
          const patch=[]
          for(let a=0;a<4;a++){
            const b=(a+1)%4,on=values[a]>=stop
            if(on)patch.push(points[a])
            if(on!==(values[b]>=stop)){
              const p=points[a],q=points[b],t=(stop-values[a])/(values[b]-values[a])
              patch.push([mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t),mix(p[3],q[3],t)])
            }
          }
          if(patch.length>=3){
            const patchDepth=patch.reduce((sum,p)=>sum+p[2],0)/patch.length
            // An opaque skin patch covers the base face's antialiased lip.
            // A narrower patch leaves a hairline of shadow down the thigh.
            g.markProjected(patch,colors[tone-1],colors[tone-1],materials?.3:.8,front-patchDepth+(5-tone)*.01)
          }
        }
      }else {
        const v=sub(rows[j][k],rows[j][i]),w=sub(rows[j+1][i],rows[j][i])
        const lum=materials ? dot(unit([v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]]),light) :
          (legLight[i]+legLight[k])*.5
        const color=colors[lum>.65?0:lum>.24?1:lum>-.12?2:lum>-.52?3:4]
        const depth=points.reduce((sum,p)=>sum+p[2],0)/points.length
        g.markProjected(points,color,color,colors===cotton?.89:.27,front-depth)
      }
    }
  }
  const borders=[]
  function edge(j,i,k,m) {
    const pts=g.clipSegment(rows[j][i],rows[k][m],projected[j][i],projected[k][m])
    if(pts.length)borders.push({a:pts[0],b:pts[1]})
  }
  for(let j=0;j<visible.length;j++)for(let i=0;i<n;i++) {
    if(visible[j][i]!==visible[j][(i+n-1)%n])edge(j,i,j+1,i)
    if(j&&visible[j][i]!==visible[j-1][i])edge(j,i,j,(i+1)%n)
  }
  const outline=[]
  // Only silhouette segments crossing this scanline can enclose an edge.
  // Bucket by height to keep deep folds from producing a quadratic scan.
  let bottom=-Infinity,top=Infinity
  for(const {a,b} of borders){
    top=Math.min(top,a[1],b[1])
    bottom=Math.max(bottom,a[1],b[1])
  }
  const bins=Math.max(1,Math.min(40,Math.ceil(borders.length/8)))
  const binsPerPixel=bottom>top ? (bins-1)/(bottom-top) : 0
  const bin=y=>Math.max(0,Math.min(bins-1,Math.floor((y-top)*binsPerPixel)))
  const spans=Array.from({length:bins},()=>[])
  for(const line of borders){
    const lo=bin(Math.min(line.a[1],line.b[1])),hi=bin(Math.max(line.a[1],line.b[1]))
    for(let i=lo;i<=hi;i++)spans[i].push(line)
  }
  for(const {a,b} of borders) {
    const y=(a[1]+b[1])*.5,x=(a[0]+b[0])*.5
    let leftOuter=true,rightOuter=true
    for(const line of spans[bin(y)]){
      const p=line.a,q=line.b
      if((y<p[1])===(y<q[1]))continue
      const cut=mix(p[0],q[0],(y-p[1])/(q[1]-p[1]))
      if(x-cut>=1.1)leftOuter=false
      if(cut-x>=1.1)rightOuter=false
      if(!leftOuter && !rightOuter)break
    }
    // A folded surface can contain internal edges. Only the outside contour
    // gets the dark ink; shading describes the folds within that contour.
    if(leftOuter || rightOuter)outline.push({a,b})
  }
  // Draw connected silhouettes after this surface's own shading. Separate
  // depth-sorted edge fragments used to make a solid cuff look torn or dotted.
  function strokeEdges(edges,width){
    if(!edges.length)return
    // Use a numeric key for the common on-screen coordinates. Preserve
    // separate signs around zero, as the four-decimal contour keys do.
    // The fallback handles far-offscreen perspective projections.
    const component=value=>value<0 ? -1-Math.round(-value*10000) : 1+Math.round(value*10000)
    const key=p=>{
      const x=component(p[0]),y=component(p[1])
      return Math.abs(x)<33554432 && Math.abs(y)<33554432
        ? x*67108864+y : p[0].toFixed(4)+','+p[1].toFixed(4)
    }
    const joints=new Map()
    const join=(p,edge)=>{
      const id=key(p)
      let joint=joints.get(id)
      if(!joint)joints.set(id,joint=[])
      joint.push(edge)
      return joint
    }
    for(const edge of edges){
      edge.from=join(edge.a,edge)
      edge.to=join(edge.b,edge)
    }
    for(const edge of edges){
      if(edge.used)continue
      const lone=edge.from.length===1,start=lone?edge.a:edge.b
      const path=[start]
      let at=lone?edge.from:edge.to
      while(true){
        const next=at.find(e=>!e.used)
        if(!next)break
        next.used=true
        const forward=next.from===at
        path.push(forward?next.b:next.a)
        at=forward?next.to:next.from
      }
      const depth=path.reduce((sum,p)=>sum+p[2],0)/path.length
      g.markProjected(path,null,INK,width,front-depth+3,true)
    }
  }
  if(ink){
    strokeEdges(outline,materials?1.05:.87)
    strokeEdges(hemEdges,.64)
  }
  finishSurface()
}

const shinProfile=calfProfile.filter(row=>row[0]<=.84)
const shinEndProfile=shinProfile.filter(row=>row[0]>=.79)
const femurProfile=thighProfile.filter(row=>row[0]>=.1)

// Ten simultaneous relaxation passes. Update only the rings touching the
// bend. Double buffering keeps each neighbour at the previous pass's pose.
function smoothKnee(rings,bendStart,bendLength,side) {
  const start=Math.max(1,bendStart-5)
  const end=Math.min(rings.length-1,bendStart+bendLength+6)
  const n=rings[0].length
  const bell=new Array(end)
  let other=rings.slice()
  for(let j=start;j<end;j++){
    bell[j]=Math.sin(Math.PI*((j-bendStart+6)/(bendLength+12)))**2
    other[j]=Array.from({length:n},()=>[0,0,0])
  }
  for(let pass=0;pass<10;pass++){
    for(let j=start;j<end;j++){
      const row=rings[j],prev=rings[j-1],next=rings[j+1],out=other[j]
      let center=0
      for(let k=0;k<n;k++)center+=row[k][0]/n
      for(let k=0;k<n;k++){
        const p=row[k],a=prev[k],b=next[k],q=out[k]
        const w=.78*ease(-.1,.45,-(p[0]-center)*side/12)*bell[j]
        q[0]=mix(p[0],mix(a[0],b[0],.5),w)
        q[1]=mix(p[1],mix(a[1],b[1],.5),w)
        q[2]=mix(p[2],mix(a[2],b[2],.5),w)
      }
    }
    const swap=rings;rings=other;other=swap
  }
  return rings
}

function legAnatomy(g,l,rig) {
  const {hip,knee,ankle,side}=l
  // Cut exposed skin at the actual denim edge. The upper end tucks under
  // the long cotton hem during the outside view.
  const highWaist=.115*(1-ease(.37,.72,rig.lower))
  // A short overlap tucks inside the cuff; skin buried farther down the
  // gathered trousers must not remain as a second intersecting surface.
  const exposed=waistFraction(side,rig.lower)-highWaist+.02*ease(.55,1,rig.lower)
  if(exposed<=.002)return
  const roundedLeg=(a,b,sections)=>limbRows(a,b,sections,legSegments)
  function upperRows(a,b,sections) {
    // No pelvic skin surface is authored. Above this line the outside view
    // contains only the opaque tee and its plain underlayer. Release the crop
    // once the eye has crossed the shoulder and is looking along the thighs.
    const top=.95+.12*ease(.50,1,rig.first)
    const visible=sections.filter(([t])=>t<=top)
    if(visible.length<sections.length && visible.length) {
      const low=visible[visible.length-1],high=sections[visible.length]
      if(low[0]<top) {
        const f=(top-low[0])/(high[0]-low[0])
        visible.push([top,mix(low[1],high[1],f),mix(low[2],high[2],f)])
      }
    }
    sections=visible
    const rings=roundedLeg(a,b,sections)
    for(let j=0;j<rings.length;j++){
      const ring=rings[j]
      const t=sections[j][0],blend=ease(.51,.92,t)*(1-rig.sit)
      // The upper femur enters the shared pelvis below the shirt. Its skin
      // tapers into that volume rather than extending two tubes past the hips.
      const c=lerp(a,b,t)
      const medial=1-ease(.10,.34,t)
      for(let i=0;i<ring.length;i++) {
        const p=ring[i]
        const dx=(p[0]-c[0])*side,condyle=medial*Math.max(0,Math.min(1,-dx/9))
        p[0]=mix(p[0],c[0],.57*blend)-side*(8.1*blend+1.55*condyle)
        p[1]=p[1]-5.5*blend-.75*condyle
        p[2]=mix(p[2],c[2],.3*blend)-1.3*blend+.55*condyle
      }
    }
    return rings
  }
  function uncovered(a,b,profile,portion,rows=roundedLeg) {
    const threshold=1-clamp(portion)
    const kept=profile.filter(s=>s[0]>threshold)
    const cut=profile.findIndex(s=>s[0]>threshold)
    if(cut>0) {
      const low=profile[cut-1],high=profile[cut],t=(threshold-low[0])/(high[0]-low[0])
      kept.unshift([threshold,mix(low[1],high[1],t),mix(low[2],high[2],t),mix(low[3]||0,high[3]||0,t)])
    }
    return rows(a,b,kept)
  }
  if(exposed>.54){
    // Turn the skin around the joint along a tangent-continuous arc. The
    // patella rises out of the front of this surface at the bend's apex.
    const shin=unit(sub(knee,ankle)),femurAxis=unit(sub(hip,knee))
    const shins=uncovered(ankle,knee,shinProfile,(exposed-.54)/.46)
    const femur=upperRows(knee,hip,femurProfile)
    const start=lerp(ankle,knee,.84),end=lerp(knee,hip,.10)
    const bendNormal=sub(shin,femurAxis),corner=[]
    const shinEnd=roundedLeg(ankle,knee,shinEndProfile)
    const first=shinEnd[shinEnd.length-1],last=femur[0]
    const prior=shinEnd[shinEnd.length-2],next=femur[1]
    const span=Math.hypot(...sub(start,knee))+Math.hypot(...sub(end,knee))
    const startStep=span/(.04*Math.hypot(...sub(knee,ankle)))
    const endStep=span/((.17/3)*Math.hypot(...sub(hip,knee)))
    for(let i=1;i<8;i++){
      const t=i/8,t2=t*t,t3=t2*t,bell=Math.sin(Math.PI*t)**2
      const a=lerp(start,knee,t),b=lerp(knee,end,t),center=lerp(a,b,t)
      const axis=unit(sub(b,a))
      const anterior=unit(sub(bendNormal,scale(axis,dot(bendNormal,axis))))
      const h0=2*t3-3*t2+1,h1=t3-2*t2+t,h2=-2*t3+3*t2,h3=t3-t2
      const row=new Array(first.length)
      for(let j=0;j<first.length;j++) {
        const p=row[j]=[0,0,0]
        for(let k=0;k<3;k++) {
          const value=first[j][k],v=last[j][k]
          p[k]=h0*value+h1*(value-prior[j][k])*startStep+h2*v+h3*(next[j][k]-v)*endStep
        }
        const x=p[0]-center[0],y=p[1]-center[1],z=p[2]-center[2]
        const inv=1/(Math.hypot(x,y,z)||1)
        const front=Math.max(0,x*inv*anterior[0]+y*inv*anterior[1]+z*inv*anterior[2])
        const rise=bell*front*front*2.5
        for(let k=0;k<3;k++)p[k]+=anterior[k]*rise
      }
      corner.push(row)
    }
    // The inside of a bent knee has a soft fold, not the pointed junction of
    // two rigid tubes. Round only that medial skin patch; keep both bones and
    // the patella unchanged so the sitting bend stays visible.
    const rounded=smoothKnee(shins.concat(corner,femur),shins.length,corner.length,side)
    inkedTube(g,rounded,rig)
  }else{
    const thigh=uncovered(knee,hip,thighProfile,exposed/.54,upperRows)
    if(thigh.length>1)inkedTube(g,thigh,rig)
  }
}

// The cut of the trousers stays the same when the joints and camera move.
// Sample the cloth pattern once; each pose still bends it around the bones.
const trouserPattern=(()=>{
  // material fraction, width, depth and fore/aft offset of each settled fold
  const pattern=[[0,11.7,10.3,-4.8],[.12,14.8,11.6,-6.6],[.24,12.8,11.8,-3.9],
    [.36,15.4,13.9,-2.8],[.49,12.1,10.3,-1.1],[.64,14.4,12.5,-.6],
    [.80,11.1,10.8,-.4],[.91,10.1,9.7,0],[1,9.4,8.9,0]]
  const profileAt=t=>{
    let i=0
    while(i<pattern.length-2 && pattern[i+1][0]<t)i++
    const blend=ease(pattern[i][0],pattern[i+1][0],t)
    return [t,...pattern[i].slice(1).map((v,j)=>mix(v,pattern[i+1][j+1],blend))]
  }
  const curvedPattern=pattern.flatMap((row,i)=>i===pattern.length-1 ? [row] :
    [row,profileAt(mix(row[0],pattern[i+1][0],.33)),profileAt(mix(row[0],pattern[i+1][0],.67))])
  const sections=32
  const angles=Array.from({length:sections},(_,i)=>{
    const a=i*Math.PI*2/sections
    return [Math.sin(a),Math.cos(a)]
  })
  const angularTuck=angles.map(([s,c])=>.055*(2*s*c)+.045*(2*c*c-1)+.035*(3*s-4*s*s*s))
  const ridges=[-1,1].map(side=>curvedPattern.map(([t])=>angles.map(([,c])=>Math.sin(t*10+c*1.7+side*.6))))
  const sample=points=>smoothRim(points).map(([t,a])=>[profileAt(t),Math.sin(a),Math.cos(a)])
  const backPatch=sample([[.08,2.74],[.18,2.47],[.42,2.52],[.65,2.69],[.87,2.84],
    [.84,3.03],[.60,3.10],[.33,3.05],[.15,2.96]])
  const backFold=sample([[.23,3.32],[.39,3.29],[.53,3.39],[.58,3.43],[.51,3.43],[.38,3.35]])
  return {pattern,curvedPattern,angles,angularTuck,ridges,backPatch,backFold}
})()
const clothTones=['#7995a5','#66869b','#4f718b','#3a586f','#2d435a']
const foldedTones=['#7590a1','#69869a','#58788f','#49677f','#3c586f']

// Trouser legs retain their cuffs at the ankles. Each row represents the same
// strip of cloth throughout the action; excess fabric opens into stacked folds.
function trouserLeg(g,leg,rig) {
  const lower=clamp(rig.lower)
  leg=denimLeg(leg,lower)
  const side=leg.side, folded=ease(.37,.98,lower)
  const head=mix(.115,.954,waistFraction(side,lower)/.9)
  const {pattern,curvedPattern,angles,angularTuck,ridges,backPatch,backFold}=trouserPattern
  // Share one bone sample across all 32 vertices of a ring.
  let activeRow,p,radius,depth
  function point(row,sin,cos,ridgeWave,tuckWave) {
    const t=row[0],dz=row[3]
    if(row!==activeRow){
      activeRow=row
      const fraction=head+(1-head)*Math.pow(t,1+1.65*lower)
      p=legPoint(leg,fraction)
      const w=mix(15.9,9.4,fraction)
      radius=mix(w,row[1],folded)
      depth=mix(w*.91,row[2],folded)
    }
    const ridge=folded*(1-t)*(ridgeWave ?? Math.sin(t*10+cos*1.7+side*.6))*.65
    const tuck=1+folded*(1-t)*(tuckWave ?? (.055*(2*sin*cos)+.045*(2*cos*cos-1)+.035*(3*sin-4*sin*sin*sin)))
    return [p[0]+radius*sin*tuck+folded*side*1.6*(1-t),
      p[1]+mix(1,10.2*(1-t),folded)+ridge*1.2,
      p[2]+depth*cos*tuck+dz*folded+ridge]
  }
  const waves=ridges[side<0?0:1]
  const rows=curvedPattern.map((row,j)=>angles.map((a,i)=>point(row,a[0],a[1],waves[j][i],angularTuck[i])))
  const settled=folded>.85
  if(settled)g.mesh(rows,foldedTones,1.05,-.65)
  inkedTube(g,rows.slice().reverse(),rig,()=>settled ? foldedTones : clothTones,false,undefined,!settled)
  // The faded centre of each back leg bends around the calf. These small
  // changes in the denim wash keep the straight-cut legs from reading as
  // flat polygon panels, and gather along with the same strips of cloth.
  const clothPoint=q=>point(q[0],q[1]*side,q[2])
  if(folded<.85){
    g.mark(backPatch.map(clothPoint),'#5a7d94',null,0,.36)
    g.mark(backFold.map(clothPoint),'#47687f',null,0,.44)
  }
  if(folded>.06) {
    // An ankle opening has a turned-in face, a compressed gusset and a
    // separate outer lip. The gathered fabric never becomes a solid torus.
    const top=rows[0],n=top.length
    const lining=top.map((outer,i)=>{
      const a=i*Math.PI*2/n
      const y=outer[1]-3.9*folded
      const t=clamp((y-leg.ankle[1])/(leg.knee[1]-leg.ankle[1]))
      const mid=lerp(leg.ankle,leg.knee,t)
      const inner=[mid[0]+6.05*Math.sin(a),y,mid[2]+5.85*Math.cos(a)]
      return lerp(outer,inner,folded*.94)
    })
    const ridge=top.map((outer,i)=>lerp(outer,lining[i],.33+.13*Math.sin(i*.94+side)))
    // The unseen bottom of the cuff is fabric. Keep it below the shin so
    // neither the leg opening nor the antialiasing between folds exposes tile.
    // Back the entire gathered opening as well as the inner ring. A camera
    // looking down the rolled edge can see between the lip and the lining.
    g.mark(top,'#3c586e',null,0,-502)
    g.mark(lining,'#334d60',null,0,-500)
    const outerTones=['#668498','#638296','#607e94','#638296','#68869a']
    const innerTones=['#486579','#446174','#425d70','#405b6d','#466174']
    for(let i=0;i<n;i++){
      const next=(i+1)%n,tone=Math.floor(((i+(side<0?1:4))%n)*5/n)
      const lip=[top[i],top[next],ridge[next],ridge[i]]
      g.mark(lip,outerTones[tone],outerTones[tone],.27,3.1)
      const facing=[ridge[i],ridge[next],lining[next],lining[i]]
      g.mark(facing,innerTones[tone],innerTones[tone],.27,3.3)
    }
    const rimline=ridge.map((pt,i)=>lerp(pt,top[i],.43))
    g.mark(rimline.concat([rimline[0]]),null,'#557388',.42*folded,3.6)
  }
  // The topmost fold curls in toward the heel. Its asymmetric lapels show
  // actual cloth thickness on either side of the exposed ankle.
  if(folded>.02 && folded<.85)for(const s of [-1,1]){
    const crease=(angle,row)=>point(pattern[row],Math.sin(angle),Math.cos(angle))
    const a=(s<0?-.82:.74)*side*Math.PI
    const face=[crease(a,1),crease(a+side*.30,1),crease(a+side*.55,2),
      crease(a+side*.68,3),crease(a+side*.35,2),crease(a+side*.09,2)]
    g.mark(smoothRim(face),'#7393a7',null,0,2)
    g.mark(face.slice(1,4),null,'#324c61',.8*folded,2.1)
  }
  // The felled side seam and its narrow tobacco topstitch follow the folds.
  if(folded<.85)for(const [a,b] of [[1.14,1.27],[1.20,1.222]]) {
    const edge=k=>curvedPattern.map(row=>{
      const twist=k+folded*(.82+.41*Math.sin(5*row[0]+side*.55))
      return point(row,side*Math.sin(twist),Math.cos(twist))
    })
    const top=edge(a),bottom=edge(b)
    for(let i=0;i<curvedPattern.length-1;i++)
      g.mark([top[i],bottom[i],bottom[i+1],top[i+1]],a===1.14?'#34546c':'#c6a17a',null,0,a===1.14?2.15:2.27)
  }
  const cuff=[pattern[8],pattern[7]].map(row=>angles.map(a=>point(row,a[0]*1.025,a[1]*1.025)))
  if(!settled)g.mesh(cuff,['#7692a4','#54768e','#38556d','#2b4054'],.6,1)
  if(folded>.85){
    // The crease sweeps around a rolled cuff in a single piece. Isolated
    // quads from a flattened back pocket used to look like cuts in the cloth.
    for(const [j,a,b] of [[1,-1.88,1.08],[3,.26,2.65],[4,-2.78,-1.08]]){
      const line=Array.from({length:20},(_,i)=>{
        const t=i/19,angle=mix(a,b,t)*side
        return point(profileAtFold(j,t),Math.sin(angle),Math.cos(angle))
      })
      g.mark(line,null,j===1?'#859da8':'#45657b',j===1?.48:.39,2.15)
    }
    function profileAtFold(j,t){
      const a=pattern[j],b=pattern[j+1],v=.20+.34*Math.sin(Math.PI*t)
      return a.map((c,i)=>mix(c,b[i],v))
    }
  }else for(const i of [1,3,5]){
    const row=pattern[i],next=pattern[i+1]
    const edge=[point(row,side*.69,-.74),point(row,side*.29,-.96),
      point(next,-side*.06,-1),point(next,-side*.42,-.9)]
    g.mark(edge,null,i===3?'#324b60':'#6c8fa1',mix(.3,.8,folded),1.7)
  }
}

const waistX=Array.from({length:25},(_,i)=>(i-12)/12)
const waistRows=[0,.25,.5,.75,1],liningRows=[0,.28,.58,.83,1]
const waistColors=['#5e8097','#52778e','#65869c']
const liningColors=['#2e495b','#38596d','#426479','#597c8d']
const seatColors=waistX.slice(0,-1).map((u,i)=>{
  const middle=(u+waistX[i+1])*.5
  return waistRows.slice(0,-1).map(t=>{
    const lift=Math.round(9*Math.sin(Math.PI*Math.abs(middle))**2*Math.sin(Math.PI*(t+.125)))
    return 'rgb('+(67+lift)+','+(99+lift)+','+(121+lift)+')'
  })
})

// At the ankles the seat, facing and fly lie against one another. Their
// stitched silhouette is a single piece under the two rolled legs. Keeping
// these markings on that piece prevents the old independently sorted quads
// from cutting triangular windows across a fold at a low camera angle.
function settledYoke(g,waist){
  const {rim,inside,panel}=waist
  const point=(u,t)=>{
    if(t<.04)return lerp(rim(u,1),inside(u,.94),t/.04)
    if(t<.66)return inside(u,.94*(1-(t-.04)/.62))
    const v=(t-.66)/.34
    const p=panel(u,-1,1)
    // The lower rise lies on the floor but overlaps the inside of each cuff.
    p[2]-=.8+2.1*u*u
    // The flattened welt and the stitching on it must be on the same face.
    // The bunched vertical pattern can otherwise bow outside its silhouette.
    return lerp(inside(u,0),p,v)
  }
  function curve(lo,hi,fn){
    return Array.from({length:59},(_,i)=>{
      const t=i/58,u=mix(lo,hi,t)
      return point(u,fn(t,u))
    })
  }
  function ribbon(lo,hi,at,width,color,z){
    const edge=curve(lo,hi,at),other=curve(lo,hi,(t,u)=>at(t,u)+width(t,u))
    g.mark(edge.concat(other.reverse()),color,null,0,z)
  }
  g.atJoint(rim(0,1),()=>{
    const far=curve(-1,1,()=>0),near=curve(-1,1,()=>1)
    g.mark(far.concat(near.slice().reverse()),'#58758a','#354d61',.64,0.00)
    // The fabric turns away from the light below the fly and turns back
    // toward it over the near hem. Both washes end inside the silhouette.
    ribbon(-1,1,(t,u)=>.29+.098*Math.sin(t*4.6+.6)-.045*u,
      t=>.14+.10*Math.sin(Math.PI*t)**2,'#4e6c80',0.01)
    ribbon(-.98,.96,(t,u)=>.44+.072*Math.sin(t*5.3-.2)+.036*u,
      t=>.115*Math.sin(Math.PI*t)**1.4,'#466477',0.02)
    ribbon(-1,1,(t,u)=>.70+.034*Math.sin(t*4.6+.4),
      t=>.27-.034*Math.sin(t*4.6+.4),'#526f83',0.03)
    for(const s of [-1,1]){
      const edge=(t,u)=>.51+.10*Math.sin(t*2.6+.2)+.035*u
      ribbon(s*.91,s*.26,edge,t=>.042*Math.sin(t*Math.PI),'#668395',0.04)
      ribbon(s*.90,s*.47,(t,u)=>.83+.055*t+.044*Math.sin(Math.PI*t),
        t=>.034*Math.sin(Math.PI*t),'#476679',0.05)
    }
    const welt=(t,u)=>.033+.007*Math.sin(t*6.8)
    ribbon(-1,1,()=>0,welt,'#849aa6',0.06)
    g.mark(curve(-1,1,welt),null,'#405d72',.65,0.07)
    g.mark(curve(-.94,.94,(t,u)=>.019+.006*Math.sin(t*6.8)),null,'#a1aaa8',.29,0.08)
    // The curved J-shaped fly is sewn to the facing, with its parallel seam
    // cut short of the fold. A recessed brass tack stays inside the waistband.
    const shape=smoothRim([[-.051,.031],[.092,.04],[.109,.16],[.089,.24],[.025,.32],
      [-.046,.34],[-.046,.20]])
    g.mark(shape.map(([u,t])=>point(u,t)),'#607d90',null,0,0.09)
    // Use an open curve here: the end of the fly disappears into the facing.
    const fly=Array.from({length:25},(_,i)=>{
      const t=i/24,u=.061+.046*Math.sin(Math.PI*t)-.104*t*t
      return [u,.05+.252*t]
    })
    g.mark(fly.map(([u,t])=>point(u,t)),null,'#3c596e',.60,0.10)
    g.mark(fly.map(([u,t])=>point(u-.016,t)),null,'#9a9e98',.30,0.11)
    const button=point(.026,.027)
    g.mark(circle(button,[1.30,0,0],[0,.5,-.86],18),'#bd9e75','#45545d',.36,0.12)
    g.mark(near,null,'#3c5669',.68,0.13)
    g.mark(curve(-.92,.90,(t,u)=>.929+.014*Math.sin(t*6.2)),null,'#81949d',.43,0.14)
  })
}

function jeans(g,rig) {
  const lower=clamp(rig.lower),pool=ease(.38,.98,lower)
  const gripping=ease(.82,1,rig.arms[0].hook)
  const {rim,panel,inside}=jeanWaist(rig)
  for(const leg of rig.localLegs)trouserLeg(g,leg,rig)
  if(pool>.90){settledYoke(g,{rim,panel,inside});return}
  const xs=waistX
  const floors=[]
  for(const face of [-1,1]){
    // Adjacent panels use identical corners. Share their vertices without
    // changing the depth sorting or order of the stitched details.
    const grid=xs.map(u=>waistRows.map(t=>panel(u,face,t)))
    floors.push(grid.map(column=>column[column.length-1]))
    // A continuous pattern piece under the separately lit quads eliminates
    // transparent seams when the atlas is filtered against the room.
    const outline=grid.map(column=>column[0])
      .concat(grid[grid.length-1].slice(1),floors[floors.length-1].slice(0,-1).reverse(),grid[0].slice(1,-1).reverse())
    g.mark(outline,face>0?'#52738b':'#49667b',null,0,-490)
    for(let i=0;i<xs.length-1;i++){
      const a=grid[i],b=grid[i+1],middle=(xs[i]+xs[i+1])*.5
      for(let j=0;j<waistRows.length-1;j++){
        const base=face>0?waistColors[middle<-.34?2:middle<.17?1:0]:seatColors[i][j]
        g.mark([a[j],b[j],b[j+1],a[j+1]],base,base,.22)
      }
    }
    if(pool>.04)g.mark(grid.map(column=>column[4]),null,'#273c50',.74*pool,.45)
    // Small tension creases follow the cloth into each leg opening.
    for(const s of [-1,1]){
      if(face>0){
        const wedge=[[.85,.29],[.71,.50],[.46,.72],[.27,.82],[.52,.67],[.69,.40]]
        g.mark(smoothRim(wedge).map(([u,t])=>panel(s*u,face,t)),'#7694a5',null,0,.85)
        const fold=[[.83,.73],[.66,.81],[.36,.86],[.19,1],[.46,.90]]
        g.mark(smoothRim(fold).map(([u,t])=>panel(s*u,face,t)),'#47667b',null,0,.85)
        const pocket=[[.59,.19],[.66,.28],[.78,.41],[.90,.52]].map(([u,t])=>panel(s*u,face,t))
        g.mark(pocket,null,'#314b61',1.25,1.7)
        g.mark(pocket.map(p=>add(p,[s*.6,.5,.2])),null,'#c3a17c',.55,1.8)
      }else{
        const light=[[.22,.38],[.47,.30],[.74,.34],[.81,.55],[.66,.76],[.47,.83],[.31,.72]]
        g.mark(smoothRim(light).map(([u,t])=>panel(s*u,-1,t)),'#607f93',null,0,.55)
        const crease=[[.12,.78],[.29,.88],[.52,.91],[.78,.81],[.63,.90],[.39,.96],[.20,.91]]
        g.mark(smoothRim(crease).map(([u,t])=>panel(s*u,-1,t)),'#405e74',null,0,.9)
      }
    }
    if(gripping>.015) {
      // Radial pleats meet the exact notch held between the thumb and index.
      const crease=[[-.98,.06],[-.91,.14],[-.76,.59],[-.66,.74],[-.78,.53]]
      const apex=panel(-.98,face,.06)
      g.mark(crease.map(([u,t])=>lerp(apex,panel(u,face,t),gripping)),
        face>0?'#7697a8':'#628094',null,0,1.5)
      g.mark([[-.97,.06],[-.89,.21],[-.84,.47]].map(([u,t])=>lerp(apex,panel(u,face,t),gripping)),
        null,'#385469',.77*gripping,1.6)
    }
    if(face>0){
      // The coin pocket sits inside the wearer's right scoop pocket. Both
      // the turned lip and its ochre stitching travel with the denim yoke.
      const coinPocket=[[-.84,.27],[-.61,.24],[-.60,.38],[-.70,.45],[-.80,.42]]
      g.mark(smoothRim(coinPocket).map(([u,t])=>panel(u,1,t)),'#486b83','#3b596e',.38,1.8)
      g.mark([[-.827,.295],[-.72,.28],[-.624,.266]].map(([u,t])=>panel(u,1,t)),null,'#cdad83',.45,2)
      const seam=[[0,.08],[-.024,.35],[-.011,.64],[.042,1]].map(([u,t])=>panel(u,face,t))
      g.mark(seam,null,'#30485e',.87,1.35)
      g.mark(seam.map(p=>add(p,[.95,0,0])),null,'#c09c73',.45,1.45)
    }else{
      const yoke=Array.from({length:27},(_,i)=>{
        const u=(i-13)/13
        return [u,.18+.13*(1-u*u)]
      })
      g.mark(yoke.map(([u,t])=>panel(u,-1,t)),null,'#38566e',.62,1.3)
      g.mark(yoke.map(([u,t])=>panel(u,-1,t-.025)),null,'#b89f81',.28,1.4)
      // The curved rear rise finishes in the crotch fold below the pockets.
      // Its top stitching uses the same surface as the round seat and yoke.
      const rise=Array.from({length:16},(_,i)=>{
        const t=.31+i*.043
        return [.022*Math.sin((t-.31)*5),t]
      })
      g.mark(rise.map(([u,t])=>panel(u,-1,t)),null,'#3f5c72',.45,1.3)
      g.mark(rise.map(([u,t])=>panel(u+.025,-1,t)),null,'#9a917f',.22,1.4)
    }
  }
  if(pool>.01) {
    // As the waist pools the front and back acquire different depths. Sew
    // their bottom edges together. Closing only the waist opening leaves
    // an open hem visible obliquely between the two ankles.
    // One continuous piece sits behind the stitched strips. The individual
    // strip edges can share a fractional texel when the camera swings low.
    g.mark(floors[0].concat(floors[1].slice().reverse()),'#3e5d71',null,0,-502)
    for(let i=1;i<xs.length;i++) {
      const underside=[floors[0][i-1],floors[0][i],floors[1][i],floors[1][i-1]]
      g.mark(underside,'#3e5d71','#3e5d71',.45,-495)
    }
    for(const s of [-1,1]) {
      const edge=waistRows.map(t=>panel(s,-1,t)).concat(waistRows.slice().reverse().map(t=>panel(s,1,t)))
      g.mark(edge,'#46667c','#46667c',.36,-490)
    }
    // Close the loose waist with a sewn-in opaque pocket of denim. Connecting
    // both walls all the way from one end to the other keeps the tile below
    // fully occluded, including the narrow space where the ankle folds meet.
    const lining=xs.map(u=>liningRows.map(t=>inside(u,t)))
    const back=lining.map(column=>column[0]),front=lining.map(column=>column[4]).reverse()
    // This is the opaque bottom of the pocket. Paint it behind all of the
    // turned-back surfaces, even where they project across one another.
    g.mark(back.concat(front),'#38576b',null,0,-500)
    for(let i=0;i<xs.length-1;i++){
      const a=lining[i],b=lining[i+1]
      for(let j=0;j<liningRows.length-1;j++){
        const tone=liningColors[j]
        g.mark([a[j],b[j],b[j+1],a[j+1]],tone,tone,.45,-.8)
      }
    }
    g.mark(xs.slice(1,-1).map(u=>inside(u,.43+.048*Math.cos(5*u))),null,'#263e51',.7,.25)
    for(const side of [-1,1]) {
      g.mark([[.64,.75],[.49,.6],[.34,.55],[.18,.52]].map(([u,t])=>inside(side*u,t)),null,'#7695a3',.5,.32)
    }
  }
  // The shaped waistband wraps around that dark inner well.
  const n=48
  const thickness=mix(4.7,3.5,pool)
  const bandAt=i=>{
    const a=Math.PI*2*i/n,u=Math.sin(a),c=Math.cos(a)
    const p=rim(u,c>=0?1:-1)
    return (sidewall,drop)=>[p[0]-u*sidewall,p[1]-drop,p[2]-c*sidewall]
  }
  let band=bandAt(0)
  for(let i=0;i<n;i++) {
    const nextBand=bandAt(i+1)
    const outside=band(0,0),next=nextBand(0,0)
    const low=band(0,thickness),nextLow=nextBand(0,thickness)
    const inside=band(2,-.35),nextIn=nextBand(2,-.35)
    g.mark([inside,nextIn,nextBand(2,thickness),band(2,thickness)],'#2a4153',null,0,.6)
    g.mark([outside,next,nextLow,low],i<n/2?'#56748b':'#45657d',null,0,.8)
    g.mark([outside,next,nextIn,inside],i%5<2?'#8da7b2':'#7999a9',null,0,1.1)
    g.mark([low,nextLow],null,'#2b4357',.65,1.2)
    g.mark([inside,nextIn],null,'#344f62',.56,1.4)
    // Double topstitching runs along the waistband, rather than across it.
    for(const drop of [.68,thickness-.75]){
      const end=bandAt(i+.74)
      g.mark([band(-.08,drop),end(-.08,drop)],null,'#ba9a78',.29,1.45)
    }
    band=nextBand
  }
  // Belt loops, a brass tack button and a J-shaped fly distinguish jeans even
  // when the front panel lies folded flat on the floor.
  for(const s of [-1,1]) for(const face of [-1,1]) {
    const loop=[[-.046,0],[.041,0],[.056,.27],[-.039,.28]]
    const points=loop.map(([u,t])=>panel(s*(.68+u),face,t))
    g.mark(points,'#7291a1','#344f62',.56,2)
    g.mark([points[2],points[3]],null,'#c9a476',.58,2.2)
    if(face>0) {
      const coin=panel(s*.87,1,.39),riv=circle(coin,[.61,0,0],[0,.66,.20],8)
      g.mark(riv,'#d5a16a','#594b48',.27,2.65)
    } else {
      const pocket=[[.23,.40],[.51,.38],[.79,.35],[.77,.60],[.70,.75],[.48,.86],[.27,.74]]
      const edge=smoothRim(pocket).map(([u,t])=>panel(s*u,-1,t))
      g.mark(edge,'#52738a','#36566e',.62,1.85)
      const stitched=pocket.map(([u,t])=>[.50+(u-.50)*.84,.61+(t-.61)*.85])
      g.mark(smoothRim(stitched).map(([u,t])=>panel(s*u,-1,t)),null,'#bea280',.31,2)
      const mouth=Array.from({length:10},(_,i)=>{
        const u=.25+i*.057
        return panel(s*u,-1,.405-.09*(u-.25))
      })
      g.mark(mouth,null,'#8fa5ad',.65,2.1)
      for(const u of [.25,.75]){
        const t=.405-.09*(u-.25)
        g.mark([panel(s*u,-1,t),panel(s*(u-.035),-1,t+.035)],null,'#d2b48b',.48,2.2)
      }
      const thread=Array.from({length:15},(_,i)=>{
        const u=.30+i*.029
        return panel(s*u,-1,.58+.055*Math.sin((u-.30)*Math.PI/.406))
      })
      g.mark(thread,null,'#b79b79',.30,2.15)
    }
  }
  const button=add(rim(.047,1),[0,-1.78,.56])
  const face=circle(button,[1.62,0,0],[0,1.35*(1-pool*.60),-.9*pool],14)
  g.mark(face,'#c9a472','#594942',.43,2.8)
  g.mark([[.01,.20],[.11,.23],[.121,.41],[.095,.53],[.038,.58]].map(([u,t])=>panel(u,1,t)),null,'#c7a47d',.64,2)
}

// A straight-cut oversized crewneck hangs clear of the waist and has a
// longer opaque front and back hem. Its silhouette carries no chest detail.
const shirtRows=[[-31,26,18.5],[-29.6,26.3,18.65],[-25,26.6,18.5],[-10,25.8,18.1],
  [5,24.1,17.2],[21,23.8,16.7],[34,24,16.3],[42,25.1,15.9],[47,20.8,12.9],[50,11.6,9.4]]
const shirtSections=[0,1,2,3,3.5,4,4.2,4.4,4.6,4.8,5,6,7,8,9]
const shirtAngles=Array.from({length:40},(_,i)=>i*Math.PI/20)
const shirtDirections=new Map()
const jerseyFold=[.56,.69,.81,.92,1.04,1.14,1.25,1.36]
for(const angle of shirtAngles.concat(.91,.79,.55,.37,-.91,-.79,-.55,-.37,
  jerseyFold,jerseyFold.map(a=>-a),jerseyFold.map(a=>Math.PI-a),jerseyFold.map(a=>a-Math.PI))) {
  const s=Math.sin(angle),c=Math.cos(angle)
  shirtDirections.set(angle,{s,c,wave:Math.sin(4*angle+.28),vent:Math.abs(s)**6,
    gather:ease(-.45,.55,c),sideVent:Math.max(0,-s)**4})
}

function clothing(g,r) {
  const h=r.hip,chest=r.shoulder
  const loose=ease(.006,.30,r.lower)
  const access=ease(.5,1,r.arms[0].hook)*(1-ease(.46,.66,r.lower))
  // The fingers take the belt outside the shirt at the right hip. Bunch
  // just the side vent above that grip, keeping the front and back tails down.
  const sideHem=-31+(1-loose)*29+2.5-7*loose
  const holdHeight=waistbandGrip(r.localLegs[0],r.lower)[1]-h[1]
  const ventLift=clamp(holdHeight+6-sideHem,0,22)*access
  // All 40 samples around a ring share a spine transform, untuck amount
  // and cloth depth. Calculate these once as the wearer leans forward.
  const ringPoses=[]
  for(const j of shirtSections) {
    const index=Math.floor(j),next=Math.min(index+1,shirtRows.length-1)
    const [level,width,depth]=lerp(shirtRows[index],shirtRows[next],j-index)
    const drape=1-ease(-25,10,level)
    // Shirt hangs above the pocket when tucked at rest and is released
    // continuously as the side hand draws the denim out from underneath.
    const untuck=drape*(1-loose)*29
    const tucked=drape*(1-loose)
    const tail=loose*(1-ease(-25,7,level))
    const axis=r.rotateTorso([0,Math.max(0,level),0])
    const sectionAngle=r.spineAngle*ease(-16,12,level)
    ringPoses[Math.round(j*10)]={level,width,depth,drape,untuck,tucked,tail,axis,
      sin:Math.sin(sectionAngle),cos:Math.cos(sectionAngle),vent:1-ease(-25,12,level)}
  }
  const lap=ease(.08,.39,r.sit)
  const fabric=(angle,j)=>{
    const {s,c,wave,vent,gather,sideVent:sideFactor}=shirtDirections.get(angle)
    const {level,width,depth,drape,untuck,tucked,tail,axis,sin,cos,vent:ringVent}=ringPoses[Math.round(j*10)]
    const fold=drape*(.55+r.tug*.75)*wave
    const hemVent=drape*vent*2.5
    // The rear shirttail unfolds over both thighs as the waistband releases
    // it. A flatter back and rounded corners close the side view at the hip.
    const across=Math.sign(s)*Math.pow(Math.abs(s),1-.27*tail)
    // The lap catches and gathers the front hem as the knees bend. This
    // brings the hem back beneath the wearer's eye before the inside view.
    const gathered = lap*drape*gather
    const front=c*(depth+fold+tail*3-6*tucked)
    const sideVent=sideFactor*ringVent
    return [across*(width+fold*.65+tail*8-3.1*tucked)+3.5*sideVent*access,
      h[1]+axis[1]+Math.min(0,level)-sin*front+untuck+hemVent+fold-tail*(7-3*c)
        +31*gathered+ventLift*sideVent-backHemDrop(level,c,loose,r.sit),
      h[2]+axis[2]+cos*front+drape*(r.balance*2.0+r.tug*1.25)+tail*3-12*gathered]
  }
  // Short bands at waist height let the tucked fabric disappear continuously
  // behind the belt instead of whole rectangular faces crossing its top.
  const rings=shirtSections.map(j=>shirtAngles.map(a=>fabric(a,j)))
  // The inner facing closes the hem in every pose, even if a low camera
  // looks inside it. There is no bare pelvis or explicit anatomy underneath.
  g.mark(rings[0],cotton[3],null,0,-.7)
  inkedTube(g,rings,r,()=>cotton,true)
  const seam=rings[1];g.mark(seam.concat([seam[0]]),null,'#c2c9c8',.48,.28)
  for(const side of [-1,1]) {
    const crease=[[.91,3],[.79,3],[.55,4],[.37,4]]
    g.mark(crease.map(([a,j])=>fabric(side*a,j)),null,'#d1d7d4',.58,.38)
    // Two broad tapered folds start at the side seam and roll toward the
    // tucked hem. The same panel bends over the hips as the shirt comes free.
    for(const face of [1,-1]) {
      const at=(i,j)=>fabric(side*(face>0?jerseyFold[i]:Math.PI-jerseyFold[i]),j)
      const strip=[[7,5],[6,4],[3,3],[1,2],[0,1],[2,2],[5,3]]
      const shade=strip.map(([i,j])=>at(i,j))
      const edge=[at(7,5),at(6,4),at(3,3),at(1,2)]
      g.mark(shade,face>0?'#e3e7e3':'#dde2df',null,0,.47)
      g.mark(edge,null,'#f5f6ee',.46,.53)
    }
  }
  const rotateUpper=p=>add(chest,r.rotateTorso(sub(p,chest)))
  const upperGraph={...g,mesh:(rows,...args)=>g.mesh(rows.map(row=>row.map(rotateUpper)),...args)}
  upperGraph.mesh(ringsY(chest,[[-2,8.2,7.5],[0,8.3,7.7],[5,8,7.5],[10,7.8,7.3],[16,7,6.6]],24),skin,.85)
  const collar=ringsY(add(chest,[0,0,.5]),[
    [-1,11,8.9],[.8,11.45,9.25],[2.1,11.2,9],[2.75,10.5,8.4],
    [2.85,9.4,7.65],[2.1,8.95,7.3],[.5,9.05,7.4]
  ],32)
  const neckBand=collar.map(row=>row.map(rotateUpper))
  for(let j=0;j<neckBand.length-1;j++)for(let i=0;i<32;i++){
    const k=(i+1)%32,quad=[neckBand[j][i],neckBand[j][k],neckBand[j+1][k],neckBand[j+1][i]]
    const projected=g.clipPolygon(quad,quad.map(g.projected));let area=0
    for(let n=0;n<projected.length;n++){
      const p=projected[n],next=projected[(n+1)%projected.length];area+=p[0]*next[1]-next[0]*p[1]
    }
    if(area<0){const shade=cotton[j>=4?3:j===3?0:1];g.mark(quad,shade,shade,.2,.15)}
  }
  for(const edge of [1,5])for(let i=0;i<32;i++)
    g.mark([neckBand[edge][i],neckBand[edge][(i+1)%32]],null,INK,.62,.3)
}

// The front of the white tee drapes between the thighs as they take the
// wearer's weight. This part of the hem can still be seen below the hands
// after the camera has passed the shoulder and the torso is out of view.
function lapHem(g,r) {
  if(!r.sit)return
  const spread=ease(.2,.85,r.sit)
  // Leaning into the seat lets the loose front hem fall over the lap.
  const drape=4*r.balance
  const point=(u,t)=>{
    const side=u*u,wave=Math.cos(4*u+.65)
    const front=14.9+1.2*wave-3.4*side+drape
    return add(r.hip,[u*(13+8*spread),mix(4,1.4,t)+side*2.9+t*.55*wave,
      mix(-8,front,t)*spread-4*(1-spread)])
  }
  const xs=Array.from({length:21},(_,i)=>(i-10)/10)
  const row=t=>xs.map(x=>point(x,t))
  const front=row(1)
  // The thighs hide the two sides, leaving the turned edge visible in the
  // gap. The same strip stays on the lap through sitting, wiping and rising.
  // A loose inner facing hangs inside the hem during the descent. Its
  // rounded sides stay behind the thighs, including a grazing shoulder view.
  // It gathers into the existing flat lap fold as the wearer settles.
  const tuck=1-ease(.93,1,r.sit)
  if(tuck){
    const inner=circle(add(r.hip,[0,4*tuck,0]),[13,0,0],[0,0,14],32)
    const lower=circle(add(r.hip,[0,-16*tuck,0]),[13,0,0],[0,0,14],32)
    for(let i=0;i<32;i++){
      const next=(i+1)%32
      g.mark([inner[i],inner[next],lower[next],lower[i]],cotton[2],cotton[2],.24*tuck)
    }
  }
  if(r.balance>.0001){
    const lining=front.map(p=>add(p,[0,-14*r.balance,0]))
    g.mark(front.concat(lining.slice().reverse()),cotton[2],cotton[2],.36*Math.min(1,8*r.balance))
  }
  g.mark(row(0).concat(front.slice().reverse()),cotton[1],null,0)
  g.mark(row(.95).concat(front.slice().reverse()),cotton[2],null,0,.1)
  g.mark(row(.91),null,'#d5d8d3',.17,.18)
  g.mark(front,null,'#8e9898',.46,.2)
}

// The jaw, nape and crown are one continuous surface on the upper spine.
// The outside camera follows the hands, keeping this whole volume above
// the frame until the viewpoint passes the shoulder.
const headRows=ringsY([0,0,0],[
  [-20,3.2,5,2],[-17,11,9,3.5],[-11,16.5,14.3,2.4],[-4,19.1,16,1],
  [3,19.5,17.1],[9,18.5,16.4],[16,14.6,13.8],[21,8.1,7.8],[23,.3,.3]
],28)
function drawHead(g,r,cam){
  const o=r.head
  if(g.outsideBox(o[0]-30,o[1]-30,o[2]-30,o[0]+30,o[1]+30,o[2]+30))return
  const place=p=>add(o,r.rotateTorso(p))
  g.mesh(headRows.map(row=>row.map(place)),skin,1.18)
  const forward=Math.cos(r.yaw)*cam.ca+Math.sin(r.yaw)*cam.sa
  if(forward>.18){
    for(const side of [-1,1]){
      const eye=[side*7,-2.4,16.25]
      const dots=circle(eye,[1.12,0,-side*.45],[0,1.7,.1],12)
      g.mark(dots.map(place),INK,null,0,.5)
    }
  }
}

function smoothRim(points) {
  const n=points.length,result=new Array(n*3)
  for(let i=0;i<n;i++){
    const a=points[(i+n-1)%n],b=points[i],c=points[(i+1)%n],d=points[(i+2)%n]
    result[i*3]=b
    const first=result[i*3+1]=new Array(b.length),last=result[i*3+2]=new Array(b.length)
    for(let j=0;j<b.length;j++){
      const base=2*b[j],u=-a[j]+c[j],v=2*a[j]-5*b[j]+4*c[j]-d[j],w=-a[j]+3*b[j]-3*c[j]+d[j]
      first[j]=.5*(base+u*.33+v*.33*.33+w*.33*.33*.33)
      last[j]=.5*(base+u*.67+v*.67*.67+w*.67*.67*.67)
    }
  }
  return result
}

function jerseySleeve(g,r,arm){
  // A single jersey tube follows both bones. The elbow gathers into a
  // rounded bend while the hem stays at a fixed distance from the wrist.
  const {wrist,elbow,shoulder}=arm
  const fore=unit(sub(elbow,wrist)),upper=unit(sub(shoulder,elbow))
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const bendAxis=cross(fore,upper)
  const lateral=Math.hypot(...bendAxis)>.001 ? unit(bendAxis) : unit(cross(fore,[0,1,0]))
  const rings=[]
  function section(center,tangent,radius,depth=radius) {
    const second=unit(cross(lateral,tangent))
    rings.push(circle(center,scale(lateral,radius),scale(second,depth),20))
  }
  for(const [t,radius,depth] of [[.158,5.25,4.95],[.157,6.35,6.0],[.17,6.95,6.6],
      [.20,7.15,6.8],[.244,7.15,6.8],[.275,7.35,7.0]])
    section(lerp(wrist,elbow,t),fore,radius,depth)
  // A constant-radius bend leaves enough space for the inside layer of
  // jersey when the wrist comes up to the waist. Rotating thick sections
  // around the joint itself makes the inner faces cross at a folded elbow.
  const angle=Math.acos(clamp(dot(fore,upper),-1,1))
  const setback=Math.min(24,10.5*Math.tan(angle/2))
  const radius=angle>.0001 ? setback/Math.tan(angle/2) : 10.5
  const intoBend=unit(cross(lateral,fore))
  const begin=add(elbow,scale(fore,-setback)),pivot=add(begin,scale(intoBend,radius))
  section(lerp(lerp(wrist,elbow,.275),begin,.54),fore,8.25,7.7)
  for(let i=0;i<=8;i++){
    const theta=angle*i/8
    const tangent=add(scale(fore,Math.cos(theta)),scale(intoBend,Math.sin(theta)))
    const inward=cross(lateral,tangent)
    section(add(pivot,scale(inward,-radius)),tangent,9.15,Math.min(8.65,radius*.94))
  }
  const upperStart=setback/Math.hypot(...sub(shoulder,elbow))
  for(const [t,radius,depth] of [[mix(upperStart,.94,.34),10.1,9.5],[mix(upperStart,.94,.70),10.7,10.1],
      [.94,10.25,9.65],[1.035,8.15,7.85],[1.11,5.0,5.0]]){
    const inset=ease(.86,1.11,t)
    section(add(lerp(elbow,shoulder,t),r.rotateTorso([-arm.side*7.5*inset,-4.5*inset,-inset])),
      upper,radius,depth)
  }
  inkedTube(g,rings,r,()=>cotton)
  // A pair of short cotton folds gathers on the inside of the elbow.
  // Use the existing rings so the crease winds around the bent sleeve.
  for(const [base,length] of [[7,4],[9,3]]) {
    for(let i=0;i<20;i++){
      const k=(i+1)%20,points=[rings[base][i],rings[base][k],rings[base+length][k]]
      const p=points.map(g.projected)
      if(p.some(v=>v[3]<.15) || (p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0])>=0)continue
      // Limit the fold to the compressed inner quarter of the bend.
      if(i<12 || i>16)continue
      const strength=Math.sin(Math.PI*(i-11)/7)*Math.min(1,angle)
      const a=lerp(points[0],rings[base+1][i],strength*.62)
      const b=lerp(points[1],rings[base+1][k],strength*.62)
      g.mark([a,b,points[1],points[0]],'#d3d9d6',null,0,.45)
    }
  }
  // Only the front arc of the topstitch is visible around the turned hem.
  for(let i=0;i<20;i++){
    const k=(i+1)%20,quad=[rings[2][i],rings[2][k],rings[4][k],rings[4][i]]
    const face=g.clipPolygon(quad,quad.map(g.projected))
    let area=0
    for(let j=0;j<face.length;j++){
      const a=face[j],b=face[(j+1)%face.length]
      area+=a[0]*b[1]-b[0]*a[1]
    }
    if(area>=0)continue
    g.mark([rings[2][i],rings[2][k]],null,'#574e5c',.50,2.7)
    g.mark([rings[4][i],rings[4][k]],null,'#bcc5c2',.30,2.8)
  }
}

// The wrist is an interior cross-section of a single skin outline. It has
// neither an end cap on the forearm nor a second ink stroke across the hand.
function wristSection(arm) {
  const {across,forward,back}=arm.wristBasis
  return [[-4.7,-1.8],[4.5,-2]].map(([u,v])=>
    add(arm.wrist,add(scale(across,u),add(scale(forward,v),scale(back,1.55)))))
}

function inkForearmAndHand(g,arm,pt,hand,holdingRoll=false) {
  const skinRim=holdingRoll ? hand : hand.map(p=>pt(...p))
  const rim=skinRim.map(p=>g.projected(p).slice(0,2))
  // Under the rolled hem, the hidden end of the wrist overlaps the cloth.
  // Never project bare forearm from behind the elbow into a bent sleeve.
  const buried=lerp(arm.wrist,arm.elbow,.32)
  const joint=g.projected(arm.wrist),end=g.projected(buried)
  const radial=rim[0],ulnar=rim[rim.length-1]
  const wrist=radial.map((v,i)=>(v+ulnar[i])*.5)
  const half=ulnar.map((v,i)=>v-wrist[i])
  const dx=end[0]-wrist[0],dy=end[1]-wrist[1],length=Math.hypot(dx,dy)||1
  const normal=[-dy/length,dx/length]
  if(normal[0]*half[0]+normal[1]*half[1]<0){normal[0]*=-1;normal[1]*=-1}
  g.surface(arm.wrist,(c,cam)=>{
    const size=cam.k/Math.max(.44,joint[3])
    function edge(t,side) {
      const radius=mix(4.6,5.6,t)*cam.k/Math.max(.44,mix(joint[3],end[3],t))
      const start=side<0?radial:ulnar,neighbor=side<0?rim[1]:rim[rim.length-2]
      const inner=end.map((p,i)=>p+side*normal[i]*radius)
      const distance=Math.hypot(inner[0]-start[0],inner[1]-start[1])
      const ray=start.map((v,i)=>v-neighbor[i]),magnitude=Math.hypot(...ray)||1
      // Match the palm's tangent at the ulnar/radial edges, then match the
      // forearm inside the sleeve. A linear elbow-to-palm strip kinks here
      // when the hand is foreshortened, especially at the outside wrist.
      const reach=Math.min(distance*.29,3.0*size)
      const s=1-t
      return start.map((v,i)=>s*s*s*v+3*s*s*t*(v+ray[i]*reach/magnitude)
        +3*s*t*t*(inner[i]-(i===0?dx:dy)*.32)+t*t*t*inner[i])
    }
    const side=sign=>[0,.12,.28,.46,.67,.84,1].map(t=>edge(t,sign))
    function contour(points) {
      c.beginPath();c.moveTo(...points[0])
      for(let i=1;i<points.length;i++)c.lineTo(...points[i])
      c.closePath()
    }
    c.save()
    contour(smoothRim(side(-1).slice(1).reverse().concat(rim,side(1).slice(1))))
    c.strokeStyle=INK;c.lineWidth=size*.925;c.stroke()
    c.fillStyle=skin[1];c.fill();c.clip()
    const screen=(x,z,y=1.6)=>g.projected(pt(x,z,y)).slice(0,2)
    const outer=side(1).reverse()
    const flank=rim.slice(-9).reverse()
    const inset=flank.map((p,i)=>p.map((v,j)=>v-half[j]*.23*(1-i/(flank.length-1))))
    contour(smoothRim(outer.concat(flank.slice(1),inset.reverse().slice(1),[edge(.06,.70),edge(.62,.69),edge(1,.71)])))
    c.fillStyle=skin[2];c.fill()
    contour(smoothRim([edge(1,-.9),edge(.55,-.94),screen(-4.4,-1),screen(-4.0,1.25),
      edge(.33,-.64),edge(.78,-.67),edge(1,-.7)]))
    c.fillStyle=skin[0];c.fill()
    c.restore()
  },1,[joint,end],()=>{
    const under=skinRim.map(p=>add(p,scale(arm.wristBasis.back,-4.8)))
    const fore=limbRows(arm.wrist,buried,[[-.12,7.6,7.6],[1.1,7.2,7.2]],12)
    return [[skinRim,under],fore]
  })
}

// Transform each contour sample without creating five intermediate vectors.
function inBasis(base,u,v,w,x,y,z) {
  return [base[0]+(u[0]*x+(v[0]*y+w[0]*z)),base[1]+(u[1]*x+(v[1]*y+w[1]*z)),
    base[2]+(u[2]*x+(v[2]*y+w[2]*z))]
}

function dorsalHand(g,rig,arm){
  const grip=Math.max(rig.tension,arm.rub*.74,arm.hook*.90)
  const fold=Math.max(grip,arm.scratch*.32+arm.stroke*.10)
  const {back,forward,across}=arm
  const pt=(x,z,y=1)=>inBasis(arm.wrist,across,forward,back,x,z,y)
  // One continuous dorsal silhouette from the wrist around the thumb, four
  // fingertips, and the ulnar edge. Its knuckles replace the fingertips in a fist.
  const open=[[-4.7,-1.8],[-5.31,1.15],[-7.14,4.56],[-9.1,8.59],[-9.12,10.85],[-8.09,11.85],[-6.85,11.41],[-5.65,9.62],
    [-5.94,14.14],[-6.36,17.89],[-5.68,19.27],[-4.24,19.6],[-3.24,18.54],[-2.44,13.68],
    [-2.08,19.24],[-1.03,20.53],[.51,20.3],[1.24,18.74],[1.17,13.31],
    [1.93,17.42],[3.03,18.59],[4.48,18.28],[4.93,16.91],[4.84,12.49],
    [5.47,14.54],[7.12,15.55],[8.31,14.48],[8.33,13.27],[7.91,8.98],[6.62,4.81],[5.13,.72],[4.5,-2]]
  const fist=[[-4.7,-1.8],[-5.79,1.61],[-7.37,4.96],[-7.99,7.66],[-7.92,9.05],[-7.45,10.2],[-6.91,10.71],[-6.48,10.82],
    [-6.58,11.87],[-6.22,13.51],[-5.27,14.6],[-3.86,14.84],[-2.93,14.25],[-2.64,13.65],
    [-2.26,14.69],[-1.03,15.39],[.39,15.18],[1.27,14.38],[1.42,13.74],
    [1.99,14.28],[3.15,14.59],[4.47,13.97],[5.05,12.69],[5.0,12.21],
    [5.8,12.72],[7.06,12.37],[7.95,11.25],[8.06,9.74],[7.4,7.14],[6.53,4.41],[5.3,.83],[4.5,-2]]
  // On the waistband each finger curls around a narrow fabric edge. The
  // webs sit behind the four knuckles, even from the shallow side angle.
  const onBelt=[11.7,14.4,15.8,15.95,14.7,12.05,14.6,16.65,16.95,15.55,
    12.35,14.55,16.05,16.1,14.35,11.85,13.05,14.75,14.25,12.8]
  const fingerHeight = z=>1.55+1.1*ease(3,12,z)-(2.20+fold*2.5+arm.scratch*2.3)*ease(13,19,z)
  const outline=open.map(([x,z],i)=>{
    const curled=mix(z,fist[i][1],fold)
    const tip=i>=8 && i<28 ? mix(curled,onBelt[i-8],arm.hook) : curled
    // As it closes, the thumb tucks under the radial side of the index.
    // Its thenar pad stays in the outer silhouette. Its tip drops away
    // from the dorsum, while the four knuckles keep facing the viewer.
    const tuck=i>=2&&i<=7 ? ease(3,10,z)*2.4*fold*(1-arm.hook) : 0
    return [mix(x,fist[i][0],fold),tip,fingerHeight(tip)-tuck]
  })
  // Seen edge-on during the turn, the palm pad and phalanges have depth below
  // the dorsal contour. Their silhouettes disappear under it as the wrist rolls flat.
  if(rig.sit<.98){
    const base=g.projected(pt(0,0,0)),dirs=[[1,0,0],[0,1,0],[0,0,1]].map(p=>{
      const q=g.projected(pt(...p))
      return [q[0]-base[0],q[1]-base[1]]
    })
    const screenScale=dirs.reduce((sum,d)=>sum+d[0]*d[0]+d[1]*d[1],0)*.5
    const facing=Math.abs(dirs[0][0]*dirs[1][1]-dirs[0][1]*dirs[1][0])/(screenScale||1)
    const pad=(1-ease(.30,.88,facing))*(1-ease(.82,.98,rig.sit))
    if(pad>.015){
      const palm=[[-4.1,-2.7],[-5.5,.5],[-7.1,4.5],[-7.0,7.6],[-5.3,10.3],[-3.9,13],
        [-.4,14.1],[3.3,13.5],[6.8,11.7],[7.8,8.2],[7.1,4],[4.3,-2.6]]
      const rings=[[-3.9,.60],[-2.7,.90],[-.8,1],[1.55,.96]].map(([y,t])=>
        palm.map(([x,z])=>pt(x*t,5+(z-5)*t,mix(1.55,y,pad))))
      g.mesh(rings,skin,.55*pad,.2)
      const tips=[[-4.79,19.4,14.7],[-.25,20.5,15.3],[3.33,18.5,14.4],[7.15,15.52,12.6]]
      for(const [x,openTip,curledTip] of tips){
        const start=11.7-Math.abs(x)*.14,end=mix(openTip,curledTip,fold)
        const digit=[[0,1.35],[.36,1.4],[.79,1.25],[.94,1.07],[1.02,.4]].map(([u,radius])=>{
          const height=fingerHeight(mix(start,openTip,u))-.85*pad-.75*fold*u
          return circle(pt(x,mix(start,end,u),height),scale(across,radius),scale(back,radius*(.72+.23*pad)),10)
        })
        g.mesh(digit,skin,.44*pad,.35)
      }
    }
  }
  inkForearmAndHand(g,arm,pt,outline)
  const nailTones=['#ffeadc','#c69d8f']
  g.onSkin(smoothRim(outline.map(([x,z,h])=>pt(x,z,h))),()=>{
    const nailView=1-ease(.16,.61,fold)
    for(let i=0;i<4;i++){
      const x=mix([-4.72,-.44,3.33,7.03][i],[-4.54,-.66,3.04,6.32][i],fold)
      const z=[17.98,18.94,17.08,14.23][i]
      if(nailView>.22) {
        const ny=mix(z,[15.13,16.5,15.24,13.12][i],fold)
        const nail=[[-.89,-.6],[-.77,.65],[.1,.99],[.87,.65],[.91,-.55],[.2,-.87]]
        g.mark(smoothRim(nail).map(([nx,nz])=>pt(x+nx*nailView,ny+nz*nailView*nailView,fingerHeight(z)+.2)),
          nailTones[0],nailTones[1],.34*nailView,4)
      }
      const kn=mix([10.94,11.75,10.68,9.17][i],[12.79,13.67,12.57,10.69][i],fold)
      const ridge=[[-1.12,.27],[-.8,.86],[-.15,1.21],[.65,1.10],[1.02,.57],[.33,.61],[-.34,.42]]
      if(fold>.15){
        const s=ease(.15,.75,fold)
        const pad=[[-1.19,-.28],[-1.07,-.69],[-.53,-1.01],[.29,-.95],[1.06,-.46],
          [1.26,.05],[1.27,-.46],[.85,-1.12],[.12,-1.37],[-.79,-1.04]]
        g.mark(smoothRim(pad).map(([a,b])=>pt(x+a*s,kn+b*s,2.33)),skin[2],null,0,3)
      }
      g.mark(smoothRim(ridge).map(([a,b])=>pt(x+a,kn+b,2.4)),skin[0],null,0,3)
      g.mark([pt(x-1.03,kn-.55,2.44),pt(x-.28,kn+.02,2.44),pt(x+.42,kn-.03,2.44)],null,'#ddaf99',.19,4)
      if(fold>.01){
        // With the fingers curled under, their first joints appear as short
        // separate planes below the four metacarpal heads.
        g.mark([pt(x+1.28,kn+1.4,1.7),pt(x+1.24,kn+.34,1.8),pt(x+.78,kn-.08,2.0)],
          null,'#cf9f8e',.26*fold,4)
        if(i===1 || i===2){
          // As the phalanges roll underneath, the extensor tendons remain
          // visible between the knuckle ridge and the centre of the wrist.
          const root=x*.43,span=.33*fold
          g.mark(smoothRim([[x-.1,kn-1.3],[x-.20,kn-3.20],[root+.08,5.1],[root,2.65],
            [root+span,4.86],[x-.09+span,kn-3.22],[x+span,kn-1.72]]).map(([a,b])=>pt(a,b,2.25)),
            '#ffe1ca',null,0,3)
        }
      }
    }
    const litPlane=[[-3.4,.7],[-2.4,3.7],[-3.1,7.2],[-4.3,9.3],[-3.8,10.2],[-2.4,8.9],[-1.48,5.1],[-1.66,1.8]]
    g.mark(smoothRim(litPlane).map(([x,z])=>pt(x,z,2.0)), skin[0],null,0,3)
    g.mark(smoothRim([[1.1,.68],[1.42,4.26],[1.95,7.56],[1.08,4.48]]).map(([x,z])=>pt(x,z,2)),skin[2],null,0,3)
    if(fold<.88){
      const web=[[-5.75,9.7],[-5.30,8.69],[-4.94,7.24],[-4.86,4.91],[-5.33,6.75],
        [-5.8,8.24],[-6.9,10.42],[-6.15,9.62]]
      g.mark(smoothRim(web).map(([u,v])=>pt(mix(u,-6.21,fold),v,2.1)),skin[2],null,0,3)
    }
    if(nailView>.22){
      const nail=smoothRim([[-8.87,10.03],[-8.8,10.94],[-8.1,11.43],[-7.45,11.10],[-7.48,10.3],[-8.1,9.83]])
      g.mark(nail.map(([x,z])=>pt(mix(x,-7.4,1-nailView),mix(z,10.5,1-nailView),
        1.95-1.7*fold)),nailTones[0],nailTones[1],.27*nailView,4)
    }
    if(fold>0 && !arm.hook){
      // Only the side of the tucked thumb is visible. The web meets the
      // flank of the index, never crossing the surface of the metacarpals.
      const tuck=ease(.05,.85,fold)
      const radial=(points)=>points.map(([x,z])=>pt(mix(-6.1,x,tuck),mix(8.5,z,tuck),.5))
      const side=[[-6.7,4.18],[-7.89,6.91],[-7.91,8.74],[-7.37,10.17],[-6.85,10.61],
        [-6.38,10.41],[-6.39,9.66],[-6.83,8.72],[-6.65,6.29]]
      g.mark(smoothRim(radial(side)),skin[2],null,0,4)
      g.mark(radial([[-7.1,10.33],[-6.73,10.49],[-6.44,10.11],[-6.55,9.45],[-6.59,8.76]]),
        null,'#b58b7e',.34*tuck,4.15)
    }
  })
  if(arm.hook>.05){
    // The thumb pad crosses the bound edge at the same fingertip landmark
    // used to drive the wrist. A little of the actual denim shows between
    // the pad and the curled index, even in profile.
    const thumbCross=[[-6.4,3.7,1.7],[-7.8,6.8,2.8],[-7.6,9.9,3.2],[-6.5,12.7,2.5],
      [-4.7,14.4,1.1],[-3.65,14.55,.25],[-3.24,13.8,-.15],[-3.55,12.85,.3],
      [-4.65,11.55,1.12],[-5.21,8.66,1.8],[-4.82,5.55,1.6]]
    const curl=([x,z,y])=>pt(mix(-5.4,x,arm.hook),mix(6.7,z,arm.hook),mix(2.4,y,arm.hook))
    const pinch=ease(.91,1,arm.hook)
    if(pinch>0) {
      const edge=waistbandGrip(rig.localLegs[0],rig.lower)
      const lip=[add(edge,[0,-.3,-1.45]),add(edge,[0,-.3,1.45]),
        pt(-4.85,13.15,.95),pt(-5.53,13.72,.85)].map(p=>lerp(edge,p,pinch))
      g.mark(lip,'#54768d',null,0,4.6)
      g.mark(lip.slice(1,3),null,'#a0b1b5',.32*pinch,4.8)
    }
    g.mark(smoothRim(thumbCross).map(curl),skin[1],null,0,5)
    g.mark(thumbCross.slice(1,10).map(curl),null,'#ad8178',.67*arm.hook,6)
    g.mark([[-5.50,12.52,2.02],[-4.93,13.46,1.45],[-4.24,13.76,1.15],
      [-4.08,13.18,1.35],[-4.64,12.41,1.92]].map(curl),
      nailTones[0],null,0,7)
  }
}

// The cup reference shows the dorsal side of the left hand. The thumb
// opposes the index across the cylinder, with the other fingertips on the far side.
const paperAxis=unit([.728,.48,.489])
const paperRadial=unit([paperAxis[1],-paperAxis[0],0])
const paperTangent=unit([paperAxis[1]*paperRadial[2]-paperAxis[2]*paperRadial[1],
  paperAxis[2]*paperRadial[0]-paperAxis[0]*paperRadial[2],
  paperAxis[0]*paperRadial[1]-paperAxis[1]*paperRadial[0]])
// Local u points towards the thumb. The open curve comes from the
// radius, around the opposing thumb, through the web, then over the four
// curled proximal fingers. They successively disappear around the roll.
const graspBack=[
  [4.7,-1.8,1.55],[5.45,-.15,1.68],[6.85,1.36,1.9],[8.84,2.9,2.55],
  [10.79,4.65,3.41],[11.95,6.66,4.17],[12.84,8.61,4.77],[13.04,10.04,5.12],
  [12.75,10.89,5.17],[12.03,11.11,5.23],[11.16,10.74,5.42],[10.26,9.78,5.6],
  [9.18,8.66,5.7],[7.92,7.88,5.48],[6.8,7.33,5.14],[5.92,7.29,4.92],
  [5.12,7.81,4.71],[4.74,8.92,4.54],[4.78,10.68,4.65],[5.2,12.2,4.52],
  [5.53,14.42,4.28],[5.66,16.65,3.74],[5.35,18.99,2.67],[4.49,20.14,1.92],
  [3.05,19.76,1.74],[2.39,17.84,2.25],[1.82,15.21,2.92],[1.41,14.31,2.93],
  [.95,16.12,2.2],[-.15,17.20,1.32],[-1.48,16.68,1.28],[-1.92,15.84,1.51],
  [-1.82,13.84,2.24],[-2.22,12.14,2.28],[-2.98,13.84,1.53],[-4.05,14.06,1.02],
  [-4.79,13.31,1.39],[-4.91,11.78,1.85],[-4.73,9.88,2.04],[-5.44,11.04,1.68],
  [-6.28,10.33,1.53],[-6.55,8.8,1.84],[-6,6.15,2.12],[-5.05,2.51,1.67],[-4.57,.65,1.56],[-4.5,-2,1.55]
]
function paperHand(g,rig,arm,cam) {
  const {forward,across,back}=arm.wristBasis, {wrist}=arm
  const local=(u,v,h)=>inBasis(wrist,across,forward,back,-u,v,h)
  const plane=p=>local(p[0],p[1],p[2])
  // Scale the paper about its core midpoint in wrist space. The grip and
  // all arm anchors stay fixed, including through the squeeze and release.
  const radius=5.86,length=21.4,paperScale=.92
  const base=add([-4.15,5.18,-.37],scale(paperAxis,length*(1-paperScale)*.5))
  const onRoll=(along,angle,r=radius)=>inBasis(base,paperAxis,paperRadial,paperTangent,along*paperScale,
    r*paperScale*Math.cos(angle),r*paperScale*Math.sin(angle))
  const shell=(along,angle,r)=>plane(onRoll(along,angle,r))
  const circleAt=(along,r)=>Array.from({length:32},(_,i)=>shell(along,i*Math.PI/16,r))
  // A short outer sheet falls over the outside wall next to the thumb.
  const page=(along,t)=>plane(add(onRoll(along,.72-t*.48,radius+.02),
    scale([t*.38,-t*t*3.25,-t*.55],paperScale)))
  const sheet=[[1.4,0],[21.12,0],[21.12,.42],[21.03,.87],[20.24,.91],[19.71,.86],
    [18.99,.93],[18.38,.89],[17.57,.93],[10.4,.86],[5.3,.89],[1.4,.85]]
  g.mark(sheet.map(([u,t])=>page(u,t)),'#fff9e8','#a69a85',.35,-.75)
  g.mesh([circleAt(0,radius-.25),circleAt(.33,radius),circleAt(length-.33,radius),circleAt(length,radius-.25)], cream,.74,-.35)
  const origin=rig.world(wrist)
  const facing=(p,n)=>cam.facing(...rig.world(p),...sub(rig.world(plane(n)),origin))
  // The rolled paper picks up the shadow of the flexed index on its near
  // wall. A turn of the outer sheet is visible on the lit wall beside it.
  for(const [a,b,tone] of [[3.4,4.09,'#dad8c9'],[4.09,4.48,'#e8e4d7'],[4.48,4.74,'#f2edde']]){
    const angle=(a+b)/2,n=add(scale(paperRadial,Math.cos(angle)),scale(paperTangent,Math.sin(angle)))
    if(facing(shell(length*.6,angle),n)<=0)continue
    g.mark([shell(.35,a),shell(length-.3,a),shell(length-.3,b),shell(.35,b)],tone,null,0,-.09)
  }
  for(const [along,angle] of [[15.2,5.24],[17.64,4.96],[17.27,5.37]]){
    const n=add(scale(paperRadial,Math.cos(angle)),scale(paperTangent,Math.sin(angle)))
    if(facing(shell(along,angle),n)<=0)continue
    const emboss=[[-.65,-.07],[-.2,-.105],[.34,-.06],[.68,.02],[.27,.068],[-.24,.031],[-.65,-.07]]
    g.mark(emboss.map(([u,t])=>shell(along+u,angle+t,radius+.02)),null,'#e2dcca',.19,-.06)
  }
  // One cap is visible from the seated eye. During entry the other cap can
  // turn toward the viewer, so both carry the rolled edge and cardboard core.
  for(const side of [-1,1]){
    const along=side<0?0:length
    const center=plane(onRoll(along,0,0))
    if(facing(center,scale(paperAxis,side))<=0)continue
    const face=along+side*.03
    g.mark(circleAt(face,radius-.25),'#fff8e6','#a89a81',.39,.04)
    for(const [r,start,end] of [[radius-.89,.1,4.08],[radius-1.44,3.52,6.2],[3.12,1.1,2.9]]){
      const arc=Array.from({length:19},(_,i)=>shell(face,start+(end-start)*i/18,r))
      g.mark(arc,null,'#d7c9ae',.26,.08)
    }
    g.mark(circleAt(face,2.05),'#c09a70','#776954',.37,.12)
    g.mark(circleAt(face,1.43),'#695451',null,0,.15)
    const inner=Array.from({length:14},(_,i)=>shell(face,2.82+i*.19,1.51))
    g.mark(inner,null,'#815e4c',.28,.18)
  }
  const bent=(u,v,h=1.9)=>{
    // Tighten the pads against the cylinder, never translate the wrist.
    const thumb=ease(6.5,11,u)*ease(3,8,v)
    const curl=ease(5,14,v)*(1-ease(6,10,u))
    return local(u+rig.tension*(curl*.42-thumb*.39),
      v+rig.tension*(thumb*.28-curl*.56),h+rig.tension*(thumb*.32+curl*.46))
  }
  const palm=graspBack.map(p=>bent(...p))
  const [radial,ulnar]=wristSection(arm)
  palm[0]=radial;palm[palm.length-1]=ulnar
  // Cast the narrow edge of the opposing pads onto the paper only.
  const edge=palm.slice(12,21)
  const shade=graspBack.slice(12,21).map(([u,v,h],i)=>
    bent(u+.44*Math.sin(i*Math.PI/8),v+.25*Math.cos(i*Math.PI/8),h))
  g.mark(edge.concat(shade.reverse()),'#e1d8c4',null,0,.24)
  inkForearmAndHand(g,arm,(u,v,h)=>local(-u,v,h),palm,true)
  g.onSkin(smoothRim(palm),()=>{
    const fill=(points,color)=>g.mark(smoothRim(points.map(p=>bent(...p))),color,null,0,4)
    const line=(points,color,weight)=>g.mark(points.map(p=>bent(...p)),null,color,weight,4)
    // S-shaped contact shadow under the paper, thenar light and nail.
    fill([[4.1,7.1,3.8],[4.88,8.84,4.54],[6.8,7.17,5.2],[8.75,8.51,5.71],
      [10.22,9.9,5.65],[8.66,7.82,5.25],[6.3,6.46,4.53],[4.95,6.17,3.8]],skin[2])
    fill([[7.32,5.05,3.2],[9.12,6.57,3.9],[10.83,8.53,5],[11.1,8.98,5.1],
      [10.39,8.59,5.2],[9.08,7.53,4.6],[8.14,6.55,3.91]],skin[0])
    fill([[11.14,10.34,5.3],[11.97,10.79,5.32],[12.48,10.57,5.33],
      [12.48,9.84,5.4],[11.76,9.35,5.35],[11.28,9.8,5.32]],'#ffeedf')
    line([[11.16,10.09,5.3],[11.83,9.37,5.35],[12.47,9.77,5.4]],'#d3a091',.24)
    line([[9.61,7.22,4.62],[10.2,7.33,4.8],[10.66,7.78,4.9]],'#d3a08c',.28)
    fill([[-4.5,.76],[-4.45,3.24],[-4.09,5.62],[-2.85,7.6],
      [-2.97,6.38],[-3.67,4.25]],skin[0])
    fill([[.2,1.86],[.75,4.09],[1.06,7.18],[1.03,9.35],[.61,7.59],[.47,5.66]],'#ffe5cf')
    // Separate the four bends. Each crease fades into the dorsal plane.
    for(const [x,v,h,s] of [[1.41,14.35,2.85,1],[-2.19,12.31,2.06,.91],[-4.71,9.76,1.99,.7]]){
      const finger=(a,b)=>[x+a*s,v+b*s,h]
      fill([finger(-.32,.48),finger(.1,.18),finger(.13,-1.1),finger(-.71,-3.3),
        finger(-.37,-3.04),finger(.58,-1.53),finger(.62,.24),finger(.94,1.98),
        finger(.03,.97)],skin[2])
      line([finger(0,.55),finger(.22,-.33),finger(.19,-1.02),finger(-.1,-1.79)],'#c49284',.32)
    }
    for(const [x,v,h,s] of [[4.05,18.7,2.34,1],[-.65,16.01,1.77,.95],
      [-3.87,13.23,1.72,.69],[-5.89,9.65,1.78,.55]]){
      const p=(a,b)=>[x+a*s,v+b*s,h]
      fill([p(-1.21,-.7),p(-.59,.54),p(.2,.79),p(.85,.55),p(.41,.36),p(-.62,-.23)],skin[0])
      line([p(-.66,-1.13),p(-.13,-.85),p(.28,-.88)],'#d39e8a',.27)
    }
    fill([[3.38,13.44,3.3],[3.95,12.61,3.8],[4.37,10.6,4.44],[4.72,11.32,4.5],
      [4.38,13.18,4.3],[3.96,14.07,3.66]],skin[2])
  })
}

// When the gaze swings over planted legs, retain their model-space cloth
// and skin. Projection, near clipping, silhouettes and depth order still
// run with the live camera. Keep only the most recent settled lower body.
let settledModel
let foldedJeans
function modelRecorder() {
  const commands=[]
  return {commands,
    atJoint:(joint,draw)=>{
      const start=commands.length
      draw()
      commands.push({type:'joint',joint,children:commands.splice(start)})
    },
    mark:(...args)=>commands.push({type:'mark',args}),
    mesh:(...args)=>commands.push({type:'mesh',args}),
    collectTube:(rows,materials,hems,ink)=>commands.push({type:'tube',rows,materials,hems,ink,light:{}})
  }
}
function sameJoint(a,b) {
  return a[0]===b[0] && a[1]===b[1] && a[2]===b[2]
}
function settledCommands(r) {
  const previous=settledModel
  if(previous && r.localLegs.every((leg,i)=>{
    const old=previous.legs[i]
    return sameJoint(leg.hip,old.hip) && sameJoint(leg.knee,old.knee) && sameJoint(leg.ankle,old.ankle)
  })) return previous
  const legs=r.localLegs.map(leg=>{
    const graph=modelRecorder()
    legAnatomy(graph,leg,r)
    return graph.commands
  })
  return settledModel={legs:r.localLegs,skin:legs}
}
function replayModel(graph,rig,commands) {
  for(const cmd of commands) {
    if(cmd.type==='joint')graph.atJoint(cmd.joint,()=>replayModel(graph,rig,cmd.children))
    else if(cmd.type==='tube')inkedTube(graph,cmd.rows,rig,cmd.materials,cmd.hems,cmd.light,cmd.ink)
    else graph[cmd.type](...cmd.args)
  }
}
function lowerBody(g,r,withFeet) {
  g.group(-180,()=>lapHem(g,r))
  if((r.sit===1 || r.sit===0) && r.first===1 && r.lower===1 && !r.arms[0].hook && !r.legTremor) {
    const model=settledCommands(r)
    for(let i=0;i<r.localLegs.length;i++){
      if(withFeet)footAndSlide(g,r.localLegs[i])
      replayModel(g,r,model.skin[i])
    }
  } else {
    for(const leg of r.localLegs) {
      if(withFeet)footAndSlide(g,leg)
      legAnatomy(g,leg,r)
    }
  }
  if(r.lower!==1 || r.arms[0].hook){jeans(g,r);return}
  if(foldedDenimOutside(g,r))return
  const a=r.localLegs[0].ankle,b=r.localLegs[1].ankle
  // Both cuffs use the fixed folded-shin pattern when the elastic is at
  // the ankles. Hip height and knee bend no longer deform the fabric.
  // A horizontal translation reuses the same seams throughout standing
  // up; elevation and the distance between feet still determine the yoke.
  const key=[a[1],b[1],b[0]-a[0],b[2]-a[2]]
  if(!foldedJeans || key.some((v,i)=>v!==foldedJeans.key[i])) {
    const recorder=modelRecorder()
    jeans(recorder,r)
    foldedJeans={key,anchor:a,commands:recorder.commands}
  }
  const draw=()=>replayModel(g,r,foldedJeans.commands)
  if(a[0]===foldedJeans.anchor[0] && a[2]===foldedJeans.anchor[2])draw()
  else g.translated([a[0]-foldedJeans.anchor[0],0,a[2]-foldedJeans.anchor[2]],draw)
}

function foldedDenimOutside(g,r) {
  const a=r.localLegs[0].ankle,b=r.localLegs[1].ankle
  // With the waist all the way down, both cuffs follow the fixed folded
  // shin and the yoke spans the ankles. The pocket floor sits at y=.65.
  return g.outsideBox(Math.min(a[0],b[0])-24,Math.min(0,a[1]-14,b[1]-14),Math.min(a[2],b[2])-30,
    Math.max(a[0],b[0])+24,Math.max(a[1],b[1])+28,Math.max(a[2],b[2])+26)
}

// Only for the fixed seated eye. The toes sit beyond the pooled jeans,
// while the hands travel in front of the legs. Keep the hanging shirt
// with the arms so their motion lines still pass behind its folds.
function seatedBase(c,cam,r,cache,allocatePoint) {
  const sx=cache.scale,sy=cache.scaleY||sx
  const a=r.localLegs[0],b=r.localLegs[1]
  const key=[cam.w,cam.h,sx,sy,...a.knee,...b.knee].join(',')
  let layers=cache.seatedBody
  const feet=g=>{footAndSlide(g,a);footAndSlide(g,b)}
  try {
    if(!layers || layers.key!==key) {
      // The neutral seat's slippers lie between y=0k and 43k relative
      // to the projection centre. Pad both ends for the curl and ink.
      // Integer offsets keep all contours on the original pixel grid.
      const center=cam.h*.325
      const make=(start,end)=>{
        const top=Math.max(0,Math.floor(start*sy))
        const bottom=Math.min(Math.round(cam.h*sy),Math.ceil(end*sy))
        const image=cache.makeCanvas(Math.round(cam.w*sx),bottom-top)
        const ctx=image.getContext('2d')
        ctx.translate(0,-top)
        ctx.scale(sx,sy)
        ctx.lineJoin='round';ctx.lineCap='round'
        return {image,ctx,top:top/sy,height:(bottom-top)/sy}
      }
      layers={key,lap:make(center-3,cam.h),feet:make(center-8*cam.k-3,center+48*cam.k+3)}
      const g=sceneGraph(layers.lap.ctx,cam,r,allocatePoint)
      lowerBody(g,r,false)
      g.flush()
      cache.seatedBody=layers
    }
    const curl=a.toeCurl
    // Reuse held poses exactly. Intermediate curl and release are painted
    // live rather than snapping to a table of prerecorded frames.
    if(curl===0 || curl===1) {
      const strip=layers.feet
      if(layers.curl!==curl) {
        strip.ctx.clearRect(0,0,cam.w,cam.h)
        const g=sceneGraph(strip.ctx,cam,r,allocatePoint)
        feet(g)
        g.flush()
        layers.curl=curl
      }
      c.drawImage(strip.image,0,strip.top,cam.w,strip.height)
    } else {
      const g=sceneGraph(c,cam,r,allocatePoint)
      feet(g)
      g.flush()
    }
    c.drawImage(layers.lap.image,0,layers.lap.top,cam.w,layers.lap.height)
    return true
  } catch (_) {
    cache.seatedBody=null
    cache.bodyUnavailable=true
    return false
  }
}

function armMotionLines(g,r,arm) {
  if(r.tension>.3 || arm.rub>.3){
    const m=arm.wrist,sign=arm.side,hop=Math.sin(r.time*31)*.8
    g.mark([add(m,[sign*11,2+hop,11]),add(m,[sign*14,3+hop,16])],null,INK,.95,8)
    g.mark([add(m,[sign*12.5,3+hop,8]),add(m,[sign*16.5,3.5+hop,10])],null,INK,.85,8)
    }
}

function upperBody(g,cam,r) {
  drapedHem(g,r)
  // The eye has crossed the shoulder at this position. A first-person
  // look back cannot put the viewer's own neck, scalp or shirt in front of it.
  // As the eye rounds the shoulder, the loose cotton is between the eye and
  // the upper thighs. Keep its panels together above the leg surface instead
  // of letting individually depth-sorted knee triangles cut stripes in it.
  const shoulderLayer=ease(.36,.76,r.first)*120
  if(r.first<.995){g.group(shoulderLayer,()=>clothing(g,r));drawHead(g,r,cam)}
  for(const arm of r.arms){
    // The outside-view silhouette includes the whole forearm. Sorting it at
    // the wrist alone lets the shirt jump across the bent elbow as we turn.
    const armDepth=lerp(arm.wrist,arm.elbow,.85*(1-r.first))
    g.group(shoulderLayer+r.first*94+arm.hook*5,()=>{
      // Keep skin, its details and its own sleeve in one occlusion unit.
      // The cuff must cover the upper arm's hidden endpoint; the body cannot
      // sort between the skin fill and its fingernails or shading.
      const anchor=[g.projected(armDepth)],finishArm=g.beginSurface(anchor)
      g.group(6,()=>{
        const finishSleeve=g.beginSurface(anchor)
        jerseySleeve(g,r,arm)
        finishSleeve()
      })
      g.atJoint(armDepth,()=>{
        if(arm.side>0)paperHand(g,r,arm,cam)
        else dorsalHand(g,r,arm)
      })
      finishArm()
    })
    armMotionLines(g,r,arm)
  }
}

// Source and destination use the same camera. Express the wrist, cuff and
// the radial edge on its cross-section in screen coordinates. The three
// points keep a moving sleeve attached to the hand even during release.
function armAnchors(cam,rig,arm,part) {
  const project=p=>cam.p(...rig.world(p))
  if(part==='sleeve'){
    const cuff=lerp(arm.wrist,arm.elbow,.165)
    const fore=sub(arm.elbow,arm.wrist),upper=sub(arm.shoulder,arm.elbow)
    const axis=unit([fore[1]*upper[2]-fore[2]*upper[1],fore[2]*upper[0]-fore[0]*upper[2],
      fore[0]*upper[1]-fore[1]*upper[0]])
    return [cuff,lerp(arm.wrist,arm.elbow,.45),add(cuff,scale(axis,7))].map(project)
  }
  const span=arm.side<0 ? 20-4.3*rig.tension : 16
  return [arm.wrist,add(arm.wrist,scale(arm.wristBasis.forward,span)),
    add(arm.wrist,scale(arm.wristBasis.across,6))].map(project)
}

// Draw the original seated art in independently movable layers for the
// offline atlas builder. The live rig still owns all positions and timing.
function seatedArtLayer(ctx,cam,rig,part,side) {
  const g=sceneGraph(ctx,cam,rig)
  if(part==='lap'){lowerBody(g,rig,false);drapedHem(g,rig)}
  else if(part==='knees')lowerBody(g,rig,false)
  else if(part==='hem')drapedHem(g,rig)
  else if(part==='foot')footAndSlide(g,rig.localLegs[side])
  else if(part==='lines')for(const arm of rig.arms)armMotionLines(g,rig,arm)
  else if(part==='sleeve')jerseySleeve(g,rig,rig.arms[side])
  else if(part==='hand'){
    const arm=rig.arms[side]
    g.atJoint(arm.wrist,()=>arm.side>0 ? paperHand(g,rig,arm,cam) : dorsalHand(g,rig,arm))
  }
  g.flush()
}

function prepareCharacter(c,cam,state,f,r=pose(state,f),cache,allocatePoint,backdrop=c) {
  if(cache && cache.makeCanvas && !cache.bodyUnavailable && f.phase==='seated' &&
     !r.legTremor && r.sit===1 && r.first===1 && r.lower===1) {
    return ()=>{
      const g=sceneGraph(c,cam,r,allocatePoint)
      if(!seatedBase(backdrop,cam,r,cache,allocatePoint))lowerBody(g,r,true)
      upperBody(g,cam,r)
      g.flush()
    }
  }
  const g=sceneGraph(c,cam,r,allocatePoint)
  lowerBody(g,r,true)
  upperBody(g,cam,r)
  return g.flush
}
// A shoulder pass projects up to 16,000 vertices on each frame. Reuse
// their numeric storage only for an immediate draw. A graph returned by
// prepareCharacter keeps independent vertices for as long as it is held.
const framePoints=[]
const maxFramePoints=16384
let nextPoint=0,drawing=false
function takePoint() {
  if(nextPoint<framePoints.length)return framePoints[nextPoint++]
  const point=[0,0,0,0]
  if(nextPoint<maxFramePoints){framePoints.push(point);nextPoint++}
  return point
}
function character(c,cam,state,f,rig,cache,backdrop=c) {
  if(drawing)return prepareCharacter(c,cam,state,f,rig,cache,undefined,backdrop)()
  drawing=true
  nextPoint=0
  try {prepareCharacter(c,cam,state,f,rig,cache,takePoint,backdrop)()}
  finally {drawing=false}
}

// A new hand reaches in from outside the frame when the camera looks back.
function closeHand(c,cam,open,show,fixture=0) {
  if(show<=0)return
  const contact=lidContact(fixture,open)
  const target=cam.p(...contact),k=cam.scaleAt(...contact)
  const anchor=[cam.w+46*k,cam.h*.84]
  const dx=target[0]-anchor[0],dy=target[1]-anchor[1]
  const span=Math.hypot(dx,dy)
  if(span<1)return
  // The middle fingertip is 19 units beyond the wrist. Keep this pad on
  // the moving bevel, with both the arm and fingers reaching along one ray.
  const travel=Math.max(0,span-19*k)*show
  const wrist=[anchor[0]+travel*dx/span,anchor[1]+travel*dy/span]
  const rot=Math.atan2(dy,dx)+Math.PI/2
  c.save();c.translate(...wrist);c.rotate(rot);c.scale(k,k)
  const len=Math.hypot(anchor[0]-wrist[0],anchor[1]-wrist[1])/k
  path(c,['M',-10,len+7,'C',-9,len*.7,-6,12,-5,4,'Q',-8,2,-8,-4,'L',-10,-8,'Q',-11,-11,-9,-11,'L',-6,-8,
    'L',-7,-15,'Q',-7,-18,-5,-17,'L',-3,-11,'L',-3.4,-18,'Q',-3.2,-21,0,-19,'L',1,-12,
    'L',1.2,-18,'Q',1.8,-20,3.3,-18,'L',5.1,-11,'L',5.3,-15,'Q',6.2,-17,7.5,-15,
    'L',9,-9,'Q',11,-2,6,4,'C',5,7,9,len*.68,11,len+7,'Z'],skin[1],INK,1.15)
  path(c,['M',8.3,-8,'Q',9.4,-2,4.7,4,'Q',5.5,len*.43,9.4,len+6,'L',6,len+6,
    'Q',2,len*.27,2.8,3,'Q',6.5,.3,8.3,-8,'Z'],skin[2],null,0)
  path(c,['M',-1,0,'Q',1,-1,2,-5,'M',3,1,'L',4,-3],null,'#dfb6a4',.49)
  // The same turned cotton cuff follows the wrist as the fingertip guides
  // the bevel. Its open end is a fixed distance from the wrist throughout.
  const end=Math.max(19,len+9)
  path(c,['M',-7.15,7.6,'Q',-2.1,5.8,6.8,7.3,'C',7.8,8.2,8.4,14,8.55,17,
    'L',12.8,end,'L',-12.5,end,'L',-8.45,16.7,'Q',-8.2,10.5,-7.15,7.6,'Z'],cotton[1],INK,.97)
  path(c,['M',5.35,7.6,'Q',7.15,7,7.5,9.3,'L',12.15,end-.35,'L',7.35,end-.35,
    'Q',6.75,17.8,5.35,7.6,'Z'],cotton[2],null,0)
  path(c,['M',-7.75,10.65,'Q',-1.4,9.12,7.45,10.65],null,'#bac1bd',.38)
  c.restore()
}
module.exports={character,prepareCharacter,drawHead,closeHand,shoeShadows,footAndSlide,slipperOutline,wristSection,seatedArtLayer,armAnchors}

