const { add, sub, scale, unit, lerp } = require('./anatomy')

const INK = '#30243f'
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const skin = ['#ffe8d4','#ffdcc3','#f1c7b0','#dcab99']
const shirt = ['#fffef0','#eaeedc','#b7d0c6','#829b9c']
const denim = ['#7399af','#51768f','#375870','#273e55']
const mint = ['#c4ffee','#73dec1','#41a89d','#337f83']
const cream = ['#fffef4','#fff9e9','#e0e4d7','#c3ccc4']
const rubber = ['#667286','#4f536b','#393549','#30283c']
const footbed = ['#c7d8cf','#9ebdb3','#bed0c2']
const worldLight = unit([-.48,.77,.31])
const byDepth = (a,b)=>a.z-b.z

// A shaded tube contains hundreds of faces but only a few distinct paint
// depths. Bucket by their exact depth, preserving the original stable order
// within each band, including at the near-plane seam.
function sortSurface(tasks) {
  if(tasks.length<80){tasks.sort(byDepth);return}
  const depths=[],bands=new Map()
  for(let i=0;i<tasks.length;i++){
    const task=tasks[i]
    let band=bands.get(task.z)
    if(!band){band=[];bands.set(task.z,band);depths.push(task.z)}
    band.push(task)
  }
  depths.sort((a,b)=>a-b)
  let index=0
  for(const depth of depths){
    const band=bands.get(depth)
    for(let i=0;i<band.length;i++)tasks[index++]=band[i]
  }
}

// A combined nonzero fill must never cancel a folded face or a reversed
// neighbour. Check all four turns, not just the signed area of the quad.
function winding(points) {
  const a=points[0],b=points[1],c=points[2],d=points[3]
  const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-b[0],vy=c[1]-b[1]
  const wx=d[0]-c[0],wy=d[1]-c[1],xx=a[0]-d[0],xy=a[1]-d[1]
  const p=ux*vy-uy*vx,q=vx*wy-vy*wx,r=wx*xy-wy*xx,s=xx*uy-xy*ux
  return p>0&&q>0&&r>0&&s>0?1:p<0&&q<0&&r<0&&s<0?-1:0
}

function faceWinding(points) {
  const len=points.length
  if(len===4)return winding(points)
  if(len<3||len>5)return 0
  let dir=0,a=points[len-2],b=points[len-1]
  for(let i=0;i<len;i++){
    const c=points[i],z=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])
    if(!dir)dir=z>0?1:-1
    if(z*dir<=0)return 0
    a=b;b=c
  }
  return dir
}

function sameXY(p,q) { return p[0]===q[0] && p[1]===q[1] }

function sceneGraph(ctx,cam,rig,allocatePoint) {
  const tasks = []
  let layer=0, pinnedDepth=null, sorted=false
  let projectLocal=cam.forActor(rig.world([0,0,0]),rig.yaw,allocatePoint)
  const projected=p=>projectLocal(p)
  function translated(by,paint) {
    const previous=projectLocal
    projectLocal=cam.forActor(rig.world(by),rig.yaw,allocatePoint)
    try {paint()} finally {projectLocal=previous}
  }
  // Projection clamps the perspective denominator at .15. Intersect edges in
  // character space before that division, including the edge of a screen-sized thigh.
  const near=.15
  // A perspective projection of a box wholly in front of the near plane
  // reaches its screen extrema at its corners. Keep boxes crossing the eye:
  // a new silhouette edge can appear at the intersection.
  function outsideBox(x0,y0,z0,x1,y1,z1) {
    const margin=2+2*cam.k/.44
    let outside=15
    for(let i=0;i<8;i++){
      const p=projected([i&1?x1:x0,i&2?y1:y0,i&4?z1:z0])
      if(p[3]<=near)return false
      outside&=(p[0]<-margin?1:p[0]>cam.w+margin?2:0)|(p[1]<-margin?4:p[1]>cam.h+margin?8:0)
      if(!outside)return false
    }
    return true
  }
  function intersection(a,b,p,q) {
    return projected(lerp(a,b,(near-p[3])/(q[3]-p[3])))
  }
  function clipPolygon(local,points) {
    for(let i=0;i<points.length;i++)if(points[i][3]<near)return cutPolygon(local,points)
    return points
  }
  function cutPolygon(local,points) {
    const result=[]
    for(let i=0;i<points.length;i++){
      const j=(i+points.length-1)%points.length,p=points[j],q=points[i]
      if((p[3]>=near)!==(q[3]>=near))result.push(intersection(local[j],local[i],p,q))
      if(q[3]>=near)result.push(q)
    }
    return result
  }
  function clipSegment(a,b,p,q) {
    if(p[3]>=near&&q[3]>=near)return [p,q]
    if(p[3]<near&&q[3]<near)return []
    const at=intersection(a,b,p,q)
    return p[3]>=near?[p,at]:[at,q]
  }
  const L = [worldLight[0]*Math.cos(rig.yaw)-worldLight[2]*Math.sin(rig.yaw),worldLight[1],
    worldLight[0]*Math.sin(rig.yaw)+worldLight[2]*Math.cos(rig.yaw)]
  function enqueue(points, paint, bias=0, margin=null, fill, stroke, lineWidth, smooth) {
    let sum=0,left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
    for(let i=0;i<points.length;i++) {
      const p=points[i]
      sum+=p[2]
      if(margin!==null){
        left=Math.min(left,p[0]);right=Math.max(right,p[0])
        top=Math.min(top,p[1]);bottom=Math.max(bottom,p[1])
      }
    }
    if(margin===null){left=-Infinity;right=Infinity}
    else {
      left-=margin;right+=margin
      if(right<0||left>cam.w||bottom< -margin||top>cam.h+margin)return
    }
    const z=(pinnedDepth===null?sum/points.length:pinnedDepth)+bias+layer
    sorted=false
    // A mesh generates thousands of coloured marks. Store their arguments
    // directly instead of allocating a closure and its scope per polygon.
    tasks.push(paint ? {z,left,right,paint} :
      {z,left,right,paint:null,points,fill,stroke,lineWidth,smooth})
  }
  function contour(points) {
    ctx.moveTo(points[0][0],points[0][1])
    for(let i=1;i<points.length;i++) ctx.lineTo(points[i][0],points[i][1])
    ctx.closePath()
  }
  // Convex hull supplies a clean ink silhouette. The individual mesh faces
  // above it supply discrete shadow planes without black outlines between faces.
  function hull(points) {
    const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    function half(arr) {
      const acc=[]
      for(let i=0;i<arr.length;i++) {
        const p=arr[i]
        while(acc.length>=2 && turn(acc[acc.length-2],acc[acc.length-1],p)<=0) acc.pop()
        acc.push(p)
      }
      acc.pop()
      return acc
    }
    return half(sorted).concat(half(sorted.reverse()))
  }
  function mesh(rings,colors,weight=1.35,bias=0,continuous=false) {
    if(!rings.length)return
    const n=rings[0].length, points=new Array(rings.length*n)
    let far=0, left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity, scaleSum=0
    for(let j=0;j<rings.length;j++) for(let i=0;i<n;i++){
      const p=points[j*n+i]=projected(rings[j][i])
      far=Math.max(far,p[3]);scaleSum+=p[3]
      left=Math.min(left,p[0]);right=Math.max(right,p[0])
      top=Math.min(top,p[1]);bottom=Math.max(bottom,p[1])
    }
    // Drop a part only when its entire silhouette has passed the eye / frame.
    if(far<.26||right< -5||left>cam.w+5||bottom< -5||top>cam.h+5)return
    const lanes=[[],[],[],[]]
    for(let j=0;j<rings.length-1;j++) for(let i=0;i<n;i++) {
      const ni=(i+1)%n, ai=j*n+i, bi=j*n+ni, ci=(j+1)*n+ni, di=(j+1)*n+i
      const a=points[ai],b=points[bi],c=points[ci],d=points[di]
      if((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])>=0)continue
      const origin=rings[j][i],first=rings[j][ni],last=rings[j+1][i]
      const ux=first[0]-origin[0],uy=first[1]-origin[1],uz=first[2]-origin[2]
      const vx=last[0]-origin[0],vy=last[1]-origin[1],vz=last[2]-origin[2]
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
      const length=Math.sqrt(nx*nx+ny*ny+nz*nz)||1
      const bright=(nx*L[0]+ny*L[1]+nz*L[2])/length
      const tone=bright>.72?0:bright>.02?1:bright>-.53?2:3
      if(tone!==1) lanes[tone].push([a,b,c,d])
    }
    let outline
    if(continuous){
      const loops=rings.map((row,j)=>points.slice(j*n,(j+1)*n))
      const centers=loops.map(loop=>[0,1].map(k=>loop.reduce((v,p)=>v+p[k],0)/n))
      const nearEnd=centers[0][1],nearStart=centers[centers.length-1][1]
      const turningUp=rig.first>.98 && Math.min(nearEnd,nearStart)-Math.min(...centers.map(p=>p[1]))>cam.k*9
      const left=[],right=[]
      let previousNormal
      for(let j=0;j<loops.length;j++){
        const a=centers[Math.max(0,j-1)],b=centers[Math.min(centers.length-1,j+1)]
        let nx=b[1]-a[1],ny=a[0]-b[0]
        if(previousNormal&&nx*previousNormal[0]+ny*previousNormal[1]<0){nx=-nx;ny=-ny}
        previousNormal=[nx,ny]
        let lo=loops[j][0],hi=lo
        for(const p of loops[j]){
          if(p[0]*nx+p[1]*ny<lo[0]*nx+lo[1]*ny)lo=p
          if(p[0]*nx+p[1]*ny>hi[0]*nx+hi[1]*ny)hi=p
        }
        left.push(lo);right.push(hi)
      }
      // At eye height two segments can project back over one another. In
      // that case the foremost patellar edge is the contour of both rings.
      outline=turningUp?hull(points):left.concat(right.reverse())
    }else outline=hull(points)
    if(outline.length<3)return
    const width=weight*cam.k/Math.max(.65,scaleSum/points.length)
    enqueue(points,()=>{
      ctx.beginPath();contour(outline)
      ctx.fillStyle=colors[1];ctx.fill()
      if(continuous){ctx.save();ctx.clip()}
      for(let i=0;i<4;i++) {
        if(i===1||!lanes[i].length)continue
        ctx.beginPath();lanes[i].forEach(contour);ctx.fillStyle=colors[i];ctx.fill()
      }
      if(continuous)ctx.restore()
      if(weight){ctx.beginPath();contour(outline);ctx.strokeStyle=INK;ctx.lineWidth=width;ctx.stroke()}
    },bias,width+2)
  }
  function markProjected(pts,fill,stroke,width=1,bias=0,smooth=false) {
    if(pts.length<(fill?3:2))return
    const lineWidth=stroke?width*cam.k/Math.max(.62,pts[0][3]):0
    enqueue(pts,null,bias,lineWidth+2,fill,stroke,lineWidth,smooth)
  }
  function mark(local,fill,stroke,width=1,bias=0) {
    const pts=new Array(local.length)
    let clipped=false
    for(let i=0;i<local.length;i++) {
      const p=pts[i]=projected(local[i])
      if(p[3]<near)clipped=true
    }
    if(!clipped) markProjected(pts,fill,stroke,width,bias)
    else if(fill)markProjected(cutPolygon(local,pts),fill,stroke,width,bias)
    else for(let i=1;i<pts.length;i++)
      markProjected(clipSegment(local[i-1],local[i],pts[i-1],pts[i]),fill,stroke,width,bias)
  }
  // The many solid faces in a sleeve or leg have matching round strokes
  // to hide cracks in the mesh. Offset the perimeter by the stroke radius
  // and fill it once. Avoid stroking shared interior edges altogether.
  function expandedFace(points,dir,r) {
    const n=points.length
    let dx=points[0][0]-points[n-1][0],dy=points[0][1]-points[n-1][1]
    let factor=dir/Math.sqrt(dx*dx+dy*dy),nx=dy*factor,ny=-dx*factor
    for(let i=0;i<n;i++){
      const p=points[i],next=points[(i+1)%n],x=p[0],y=p[1]
      dx=next[0]-x;dy=next[1]-y
      factor=dir/Math.sqrt(dx*dx+dy*dy)
      const mx=dy*factor,my=-dx*factor,cosine=nx*mx+ny*my
      // For nearly straight edges the intersection differs from the
      // round join by less than .005 logical pixels.
      if(cosine>.99 && (1-cosine)*r<.018){
        const k=r/(cosine+1),u=x+(nx+mx)*k,v=y+(ny+my)*k
        if(i===0)ctx.moveTo(u,v);else ctx.lineTo(u,v)
      }else{
        if(i===0)ctx.moveTo(x+nx*r,y+ny*r);else ctx.lineTo(x+nx*r,y+ny*r)
        if(dir*(nx*my-ny*mx)<0){
          // The ribbons in an inside corner overlap with the same
          // winding. Go through the vertex instead of making a spike.
          ctx.lineTo(x,y);ctx.lineTo(x+mx*r,y+my*r)
        }else{
          // Round joins use cubic circular arcs with tangent length
          // 4r/3 * tan(angle/4). Split sharp turns into two arcs.
          const halfCos=Math.sqrt(Math.max(0,(1+cosine)/2))
          if(cosine>=0){
            const k=r*dir*4/3*Math.sqrt((1-halfCos)/(1+halfCos))
            ctx.bezierCurveTo(x+nx*r-ny*k,y+ny*r+nx*k,x+mx*r+my*k,y+my*r-mx*k,x+mx*r,y+my*r)
          }else{
            const halfSin=dir*Math.sqrt((1-cosine)/2)
            const ux=nx*halfCos-ny*halfSin,uy=ny*halfCos+nx*halfSin
            const quarterCos=Math.sqrt((1+halfCos)/2)
            const k=r*dir*4/3*Math.sqrt((1-quarterCos)/(1+quarterCos))
            ctx.bezierCurveTo(x+nx*r-ny*k,y+ny*r+nx*k,x+ux*r+uy*k,y+uy*r-ux*k,x+ux*r,y+uy*r)
            ctx.bezierCurveTo(x+ux*r-uy*k,y+uy*r+ux*k,x+mx*r+my*k,y+my*r-mx*k,x+mx*r,y+my*r)
          }
        }
      }
      nx=mx;ny=my
    }
    ctx.closePath()
  }

  // Only batch consecutive marks of the same winding and opaque colour.
  // Trace adjoining quads as one strip if their widths differ by <.02px.
  // Perspective changes beyond this limit start a separate subpath.
  const strip=[]
  function paintRun(list,start,end,dir) {
    let i=start
    while(i<=end) {
      const first=i,base=list[i].points
      let q=base,lo=list[i].lineWidth,hi=lo
      if(q.length===4){
        while(i<end){
          const next=list[i+1].points,width=list[i+1].lineWidth
          if(width-lo>=.02||hi-width>=.02||next.length!==4||
              !sameXY(q[1],next[0])||!sameXY(q[2],next[3]))break
          lo=Math.min(lo,width);hi=Math.max(hi,width)
          q=next;i++
        }
      }
      if(i===first)expandedFace(base,dir,lo/2)
      else{
        strip.length=0
        strip.push(base[0])
        for(let j=first;j<=i;j++)strip.push(list[j].points[1])
        strip.push(q[2])
        for(let j=i;j>=first;j--)strip.push(list[j].points[3])
        expandedFace(strip,dir,(lo+hi)/4)
      }
      i++
    }
  }
  function paintTasks(list,inset=0) {
    let lastFill,lastStroke,lastWidth
    const allowBatch = !inset && !(ctx.globalAlpha<1) && ctx.lineJoin==='round'
    for(let j=0;j<list.length;j++) {
      const task=list[j]
      if(inset && (task.right<inset || task.left>cam.w-inset))continue
      if(task.paint) {
        task.paint()
        lastFill=lastStroke=lastWidth=undefined
        continue
      }
      if(ctx.actorGPU===true){
        ctx.gpuMark(task)
        continue
      }
      const pts=task.points,fill=task.fill,stroke=task.stroke
      const lineWidth=task.lineWidth
      ctx.beginPath()
      const dir=allowBatch && fill && fill===stroke && fill.length===7 && fill[0]==='#' &&
        !task.smooth && lineWidth>0 ? faceWinding(pts) : 0
      if(dir){
        const start=j,stop=Math.min(j+48,list.length)
        while(j+1<stop) {
          const t=list[j+1]
          if(t.fill!==fill||t.stroke!==fill||t.smooth||!(t.lineWidth>0)||faceWinding(t.points)!==dir)break
          j++
        }
        paintRun(list,start,j,dir)
      }else{
        ctx.moveTo(pts[0][0],pts[0][1])
        if(task.smooth && pts.length>2) {
          for(let i=1;i<pts.length-1;i++)
            ctx.quadraticCurveTo(pts[i][0],pts[i][1],(pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2)
          ctx.lineTo(pts[pts.length-1][0],pts[pts.length-1][1])
        }else for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1])
        if(fill)ctx.closePath()
      }
      if(fill){
        if(fill!==lastFill)ctx.fillStyle=lastFill=fill
        ctx.fill()
      }
      if(stroke && !dir){
        if(stroke!==lastStroke)ctx.strokeStyle=lastStroke=stroke
        if(lineWidth!==lastWidth)ctx.lineWidth=lastWidth=lineWidth
        ctx.stroke()
      }
    }
  }
  function flush() {
    if(!sorted){tasks.sort(byDepth);sorted=true}
    paintTasks(tasks,cam.clipLeft||0)
  }
  function group(offset,paint) {
    layer+=offset
    try {paint()} finally {layer-=offset}
  }
  function beginSurface(points) {
    let total=0
    for(let i=0;i<points.length;i++)total+=points[i][2]
    return beginSurfaceAtDepth(total/points.length)
  }
  function beginSurfaceAtDepth(meanDepth) {
    const start=tasks.length
    const z=(pinnedDepth===null?meanDepth:pinnedDepth)+layer
    return ()=>{
      const part=tasks.splice(start)
      if(!part.length)return
      sortSurface(part)
      let left=Infinity, right=-Infinity
      for(let i=0;i<part.length;i++){
        left=Math.min(left,part[i].left);right=Math.max(right,part[i].right)
      }
      tasks.push({z,left,right,paint:()=>paintTasks(part)})
    }
  }
  // A single inked limb has one silhouette; highlights drawn along its length
  // must stay above its skin even when the knuckles turn away from the lens.
  function atJoint(joint,draw) {
    const previous=pinnedDepth
    pinnedDepth=projected(joint)[2]
    try {draw()} finally {pinnedDepth=previous}
  }
  // Dorsal creases and fingernails are ink on the hand, including at grazing
  // angles. Paint the detail batch through its projected skin silhouette.
  function onSkin(local,draw) {
    const clip=clipPolygon(local,local.map(projected))
    if(clip.length<3)return
    const start=tasks.length
    draw()
    const detail=tasks.splice(start).sort(byDepth)
    if(!detail.length)return
    enqueue(clip,()=>{
      ctx.save();ctx.beginPath();contour(clip);ctx.clip()
      paintTasks(detail)
      ctx.restore()
    },4.4,2)
  }
  function surface(center,draw,bias,axis,makeCover) {
    // The farthest fingertip is within 30 units of its wrist. When all
    // three arm joints have that clearance, the ordinary silhouette is safe.
    if(axis.every(p=>p[3]>near+Math.abs(cam.lens)*30)){
      enqueue([projected(center)],()=>draw(ctx,cam),bias)
      return
    }
    const covers=[]
    for(const [front,back] of makeCover()){
      const a=front.map(projected),b=back.map(projected)
      const points=a.concat(b).filter(p=>p[3]>=near)
      if(!points.length)continue
      function intersectEdge(p,q,x,y){
        if((x[3]>=near)!==(y[3]>=near))points.push(intersection(p,q,x,y))
      }
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length
        intersectEdge(front[i],front[j],a[i],a[j])
        intersectEdge(back[i],back[j],b[i],b[j])
        intersectEdge(front[i],back[i],a[i],b[i])
      }
      const edge=hull(points)
      if(edge.length<3)continue
      // Include the outside half of the ink stroke. An unwidened mask
      // shaves the black line from the knuckles nearest the lens.
      const padding=cam.k*1.15/Math.max(.44,Math.min(...points.map(p=>p[3])))
      const expanded=[]
      for(const [x,y] of edge)expanded.push([x-padding,y],[x+padding,y],[x,y-padding],[x,y+padding])
      covers.push(hull(expanded))
    }
    if(!covers.length)return
    enqueue([projected(center)],()=>{
      ctx.save();ctx.beginPath()
      for(const loop of covers)contour(loop)
      ctx.clip();draw(ctx,cam);ctx.restore()
    },bias)
  }
  return {cam,mesh,mark,markProjected,flush,projected,translated,outsideBox,clipPolygon,clipSegment,group,atJoint,onSkin,surface,beginSurface,beginSurfaceAtDepth}
}

const ringAngles=new Map()
function circle(center,u,v,n=20) {
  let angles=ringAngles.get(n)
  if(!angles) {
    angles=Array.from({length:n},(_,i)=>{
      const a=2*Math.PI*i/n
      return [Math.sin(a),Math.cos(a)]
    })
    ringAngles.set(n,angles)
  }
  const points=new Array(n)
  for(let i=0;i<n;i++){
    const s=angles[i][0],c=angles[i][1]
    points[i]=[center[0]+(u[0]*s+v[0]*c),center[1]+(u[1]*s+v[1]*c),center[2]+(u[2]*s+v[2]*c)]
  }
  return points
}
function ringsY(origin,levels,n=20) {
  return levels.map(([y,rx,rz,dz=0,dx=0])=>circle(add(origin,[dx,y,dz]),[rx,0,0],[0,0,rz],n))
}
function blob(graph,p,r,colors,w=1.15,bias=0) {
  const levels=[[-1,.02],[-.87,.49],[-.58,.815],[-.2,.98],[.2,.98],[.58,.815],[.87,.49],[1,.02]]
  graph.mesh(ringsY(p,levels.map(([y,k])=>[r[1]*y,r[0]*k,r[2]*k]),18),colors,w,bias)
}
// Cross sections travel along the real bone. An offset allows the calf belly,
// wrist and kneecap to have independent silhouettes.
function limbRows(a,b,sections,segments=18) {
  const axis=unit(sub(b,a))
  const x=unit(sub([1,0,0],scale(axis,axis[0])))
  const z=unit(cross(x,axis))
  return sections.map(([t,rx,rz,offset=0])=>circle(add(lerp(a,b,t),scale(z,offset)),scale(x,rx),scale(z,rz),segments))
}
function limb(graph,a,b,sections,colors,w=1.3,bias=0) {
  graph.mesh(limbRows(a,b,sections),colors,w,bias)
}
module.exports={INK,skin,shirt,denim,mint,cream,rubber,footbed,sceneGraph,circle,ringsY,blob,limb,limbRows}
