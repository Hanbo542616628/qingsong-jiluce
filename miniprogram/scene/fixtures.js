const { TAU, path, oval, poly, line, rounded, plane, ground } = require('./ink')
const { waterY, waterZ } = require('./camera')
const { styles, rim, lidArtwork } = require('./toilet-styles')
const { clipNear } = require('./plane')
const { capMaterials, tankFinish, innerFinish } = require('./fixture-finishes')

const INK = '#211f38'
const GLAZE = ['#8e8c82','#aaa89a','#d4d0c0','#eee9d9','#faf6ea']
const METAL = ['#4b587b', '#7998ab', '#b9d8cb', '#faffdf']
const N = 40
const next = i => (i + 1) % N

function corners(xRange,yRange,zRange) {
  const result=[]
  for(const x of xRange) for(const y of yRange) for(const z of zRange) result.push([x,y,z])
  return result
}

// Clip a convex object's bounds to the eye plane before testing screen edges.
// This is important when the camera moves in front of the open lid and tank.
function visible(cam,world) {
  // Before the first-person handoff the camera is orthographic. Bounds
  // entirely beyond the crop can skip their rivets, pipes and paint too.
  if(!cam.lens) {
    const margin=4*cam.k
    let left=true,right=true,above=true,below=true
    for(const vertex of world) {
      const [x,y]=cam.p(...vertex)
      left=left && x< -margin
      right=right && x>cam.w+margin
      above=above && y< -margin
      below=below && y>cam.h+margin
      if(!(left||right||above||below))return true
    }
    return false
  }
  const front=world.map(v=>cam.inFront(...v))
  if(!front.some(Boolean)) return false
  const projected=[]
  for(let i=0;i<world.length;i++) {
    if(!front[i])continue
    const a=world[i]
    projected.push(cam.p(...a))
    for(const axis of [1,2,4]) {
      const j=i^axis
      if(front[j])continue
      const b=world[j], da=cam.depth(...a), db=cam.depth(...b)
      const t=(.96/cam.lens-da)/(db-da)
      projected.push(cam.p(...a.map((v,k)=>v+t*(b[k]-v))))
    }
  }
  const margin=4*cam.k
  return !projected.every(v=>v[0]<-margin) && !projected.every(v=>v[0]>cam.w+margin) &&
    !projected.every(v=>v[1]<-margin) && !projected.every(v=>v[1]>cam.h+margin)
}

function ring(rx, rz, center, shape = 1, pear = 0) {
  return Array.from({ length: N }, (_, i) => {
    const a = i * TAU / N
    const cs = Math.cos(a), sn = Math.sin(a)
    return [rx * Math.sign(cs) * Math.pow(Math.abs(cs), shape) * (1 + pear * sn),
      center + rz * Math.sign(sn) * Math.pow(Math.abs(sn), shape)]
  })
}

// Cross-sections and normals are fixed in the room. Only their projection changes.
function shell(layers, colors = GLAZE) {
  const normals = []
  for (let row = 1; row < layers.length; row++) {
    const [y0, lower] = layers[row - 1], [y1, upper] = layers[row]
    normals.push(upper.map((v, i) => {
      const j = next(i), dx = upper[j][0] - v[0], dz = upper[j][1] - v[1]
      const nx = (y1 - y0) * dz, nz = -(y1 - y0) * dx
      const ny = (v[1] - lower[i][1]) * dx - (v[0] - lower[i][0]) * dz
      const length = Math.hypot(nx, ny, nz) || 1
      const lit = (-.68 * nx + .56 * ny + .47 * nz) / length
      return { x:nx, y:ny, z:nz, color:colors[Math.max(0, Math.min(colors.length - 1, Math.floor((lit + 1) * colors.length / 2)))] }
    }))
  }
  return { layers, normals, reflections:[] }
}

// Reflections are thin strips on the actual shell. Sampling at every change of
// section lets a window highlight curve down the belly and into its shadow.
function glaze(model,low,high,angle,lean,width,fill) {
  const rows=model.layers
  function pointAt(row,y,u) {
    const n=u*N,i=Math.floor(n)%N,t=n-Math.floor(n),j=next(i)
    const a=rows[row],b=rows[row+1],p=(y-a[0])/(b[0]-a[0])
    const v=a[1][i].map((x,k)=>{
      const start=x+(a[1][j][k]-x)*t,end=b[1][i][k]+(b[1][j][k]-b[1][i][k])*t
      return start+(end-start)*p
    })
    return [v[0],y,v[1]]
  }
  const pair=(r,y)=>{
    const q=(y-low)/(high-low),u=angle+lean*q
    const half=width*Math.sin(q*Math.PI)**.66
    return [pointAt(r,y,u-half),pointAt(r,y,u+half)]
  }
  for(let r=0;r<rows.length-1;r++) {
    const a=Math.max(low,rows[r][0]),b=Math.min(high,rows[r+1][0])
    if(b<=a)continue
    const left=[],right=[]
    for(const y of [a,(a+b)/2,b]){
      const [l,h]=pair(r,y);left.push(l);right.push(h)
    }
    const n=Math.floor((angle+lean*((a+b)*.5-low)/(high-low))*N)%N
    if(!model.reflections[r])model.reflections[r]=[]
    model.reflections[r].push({points:left.concat(right.reverse()),i:n,fill})
  }
}

// A draw consumes one complete shell synchronously. Reuse the same screen
// vertices and masks for the carrier, the bowl and the next phone frame.
const pts=[], outside=[], facing=[], rowOutside=[]
function strokeEdge(c,a,b){
  c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()
}
function drawShell(c, cam, model, top, weight=1.5) {
  const rows=model.layers.length
  while(pts.length<rows){
    pts.push(Array.from({length:N},()=>[0,0]))
    outside.push(new Uint8Array(N))
    facing.push(new Uint8Array(N))
  }
  // A close camera can see one edge of the bowl while nearly every facet
  // and silhouette stroke lies outside the canvas. A shared bit identifies
  // edges on the same side of the viewport without clipping visible curves.
  const margin=2*cam.k+2, left=-margin, right=cam.w+margin, bottom=cam.h+margin
  let hiddenShell=15
  for(let r=0;r<rows;r++){
    const [y,ring]=model.layers[r]
    let hiddenRow=15
    for(let i=0;i<N;i++){
      const [x,z]=ring[i]
      const p=cam.projectInto ? cam.projectInto(pts[r][i],x,y,z) : (pts[r][i]=cam.p(x,y,z))
      outside[r][i]=(p[0]<left?1:0)|(p[0]>right?2:0)|(p[1]< -margin?4:0)|(p[1]>bottom?8:0)
      hiddenRow&=outside[r][i]
      if(r){
        const normal=model.normals[r-1][i]
        facing[r-1][i]=cam.facing(x,y,z,normal.x,normal.y,normal.z)>0
      }
    }
    rowOutside[r]=hiddenRow
    hiddenShell&=hiddenRow
  }
  if(hiddenShell)return
  // Ink the whole silhouette behind the opaque ceramic. Expanding near
  // sections will cover edges on the far foot without nibbling the outside
  // line into separated dashes at successive antialiased ring joints.
  c.beginPath()
  function edge(a,b) {c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1])}
  for(let r=0;r<rows-1;r++)for(let i=0;i<N;i++)if(facing[r][i]) {
    const j=next(i),lower=pts[r],upper=pts[r+1],prev=(i+N-1)%N
    if((!r||!facing[r-1][i])&&!(outside[r][i]&outside[r][j]))edge(lower[i],lower[j])
    if(!facing[r][prev]&&!(outside[r][i]&outside[r+1][i]))edge(lower[i],upper[i])
    if(!facing[r][j]&&!(outside[r][j]&outside[r+1][j]))edge(lower[j],upper[j])
  }
  c.strokeStyle=INK;c.lineWidth=1.68*weight*cam.k+1;c.stroke()
  if(top) {
    // Fill the actual projected shell once before lighting its facets. An
    // independently antialiased joint between two opaque coloured faces can
    // otherwise let tile show through, especially along the seat and tank.
    // Screen-space sections preserve the narrow waist of each fixture.
    c.beginPath()
    for(const r of [0,rows-1]){
      if(rowOutside[r])continue
      const ring=pts[r]
      c.moveTo(ring[0][0],ring[0][1])
      let area=0
      for(let i=0;i<N;i++){
        const a=ring[i],b=ring[next(i)]
        area+=a[0]*b[1]-a[1]*b[0]
      }
      for(let i=1;i<N;i++){const p=ring[area>=0?i:N-i];c.lineTo(p[0],p[1])}
      c.closePath()
    }
    for(let r=0;r<rows-1;r++){
      // One strip per visible arc, with both end caps above. Adjacent
      // facets share edges in the same path instead of issuing 40 fills.
      if(rowOutside[r]&rowOutside[r+1])continue
      const ring=pts[r],upper=pts[r+1]
      for(let i=0;i<N;){
        if(!facing[r][i]){i++;continue}
        const start=i
        while(i<N && facing[r][i])i++
        c.moveTo(ring[start][0],ring[start][1])
        for(let v=start+1;v<=i;v++){const p=ring[v%N];c.lineTo(p[0],p[1])}
        for(let v=i;v>=start;v--){const p=upper[v%N];c.lineTo(p[0],p[1])}
        c.closePath()
      }
    }
    c.fillStyle=top;c.fill()
  }
  // A silhouette stroke only on boundary edges preserves a continuous ceramic curve.
  for (let r = 0; r < rows-1; r++) {
    const lower = pts[r], upper = pts[r + 1]
    for (let i = 0; i < N;) {
      if (!facing[r][i]) { i++; continue }
      const first = i, color = model.normals[r][i].color
      while (i < N && facing[r][i] && model.normals[r][i].color === color) i++
      let hidden=15
      for(let v=first;hidden && v<=i;v++)hidden&=outside[r][v%N]&outside[r+1][v%N]
      if(hidden)continue
      c.beginPath();c.moveTo(lower[first][0],lower[first][1])
      for(let v=first+1;v<=i;v++){const p=lower[v%N];c.lineTo(p[0],p[1])}
      for(let v=i;v>=first;v--){const p=upper[v%N];c.lineTo(p[0],p[1])}
      c.closePath();c.fillStyle=color;c.fill()
      c.strokeStyle=color;c.lineWidth=1.25;c.stroke()
    }
    // The overhanging bowl must occlude the contours on the pedestal
    // beneath it, including the far edge of the flared mounting foot.
    for(const shine of model.reflections[r]||[])if(facing[r][shine.i]){
      const points=shine.points.map(p=>cam.p(...p))
      let hidden=15
      for(const p of points)hidden&=(p[0]<left?1:0)|(p[0]>right?2:0)|(p[1]< -margin?4:0)|(p[1]>bottom?8:0)
      if(!hidden)poly(c,points,shine.fill,null)
    }
    c.strokeStyle=INK;c.lineWidth=weight*cam.k
    c.beginPath()
    for (let i = 0; i < N; i++) {
      if (!facing[r][i]) continue
      const j = next(i)
      if ((!r || !facing[r-1][i]) && !(outside[r][i]&outside[r][j])) edge(lower[i],lower[j])
      if (!facing[r][(i+N-1)%N] && !(outside[r][i]&outside[r+1][i])) edge(lower[i],upper[i])
      if (!facing[r][j] && !(outside[r][j]&outside[r+1][j])) edge(lower[j],upper[j])
    }
    c.stroke()
    if(r===0 && model.bolts)ground(c,cam,3.6,g=>{
      for(const x of [-28,28]) {
        oval(g,x,44,3.2,4.5,model.bolts.edge,INK,.75)
        oval(g,x-.25,44,2.2,3.1,model.bolts.pan[3],null)
      }
    })
  }
  if (top && !rowOutside[rows-1] && cam.facing(0,model.layers[model.layers.length-1][0],0,0,1,0)>0)
    poly(c, pts[rows-1], top, INK, weight*cam.k)
}

const hingeBounds=corners([-46,46],[63,74],[-74,-53])
const lidBounds=corners([-66,66],[-3,156],[-1,7])

function cuboid(c,cam,x0,x1,y0,y1,z0,z1,colors,weight=1.4) {
  const face=(points,col,facing)=>{
    if(facing<=0)return
    points=clipNear(cam,points)
    if(points.length>2)poly(c,points.map(p=>cam.p(...p)),col,INK,weight*cam.k)
  }
  for(const [z,n] of [[z0,-1],[z1,1]])face([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],
    colors[0],cam.facing(0,0,z,0,0,n))
  for(const [x,n] of [[x0,-1],[x1,1]])face([[x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0]],
    colors[1],cam.facing(x,0,0,n,0,0))
  for(const [y,n] of [[y0,-1],[y1,1]])face([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],
    n>0?colors[2]:colors[1],cam.facing(0,y,0,0,n,0))
}

function waterWell(c,cam,model) {
  const hole=model.opening.map(([x,z])=>cam.p(x,67,z))
  const pad=3+cam.k
  let hidden=15
  for(const p of hole)hidden&=(p[0]< -pad?1:0)|(p[0]>cam.w+pad?2:0)|(p[1]< -pad?4:0)|(p[1]>cam.h+pad?8:0)
  if(hidden)return
  c.save()
  c.beginPath();c.moveTo(...hole[0]);hole.slice(1).forEach(p=>c.lineTo(...p));c.closePath();c.clip()
  poly(c,hole,'#717b95',null)
  // Match the throat to the seat, including the square and tapered models.
  // The water itself stays level at the splash plane.
  ground(c,cam,63,g=>poly(g,model.opening,'#a6b6bf',null))
  ground(c,cam,58,g=>poly(g,model.lining,'#dee3d9',null))
  ground(c,cam,52,g=>oval(g,0,18,40,52,'#afcfcc',null))
  ground(c,cam,waterY,g=>{
    oval(g,0,waterZ,33,44,'#278baf','#3e7592',1)
    oval(g,1,waterZ+4,31,39,'#58cbda',null)
    path(g,['M',-28,6,'C',-26,-11,-7,-21,12,-13,'Q',-11,-13,-28,6,'Z'],'#98ede8',null)
    path(g,['M',-24,19,'Q',-17,12,-10,14,'Q',-3,16,4,9,'Q',0,18,-9,17,'Q',-18,16,-24,19,'Z'],'#e0faf0',null)
    path(g,['M',12,28,'Q',23,23,24,11,'Q',25,26,12,28,'Z'],'#beeee3',null)
    oval(g,-15,6,2.8,1.8,'#f1ffff',null)
    oval(g,-8,2,1.3,1.1,'#dffff2',null)
  })
  c.restore();poly(c,hole,null,INK,1.6*cam.k)
}

// Machined hinges use a shared axle seated immediately behind the lid.
const barrelAngles=Array.from({length:24},(_,i)=>{
  const a=i*TAU/24
  const ny=Math.cos(a+TAU/48),nz=Math.sin(a+TAU/48)
  return {cos:Math.cos(a),sin:Math.sin(a),ny,nz,light:(.73*ny+.25*nz+1)*.5}
})
const pinLeft=barrelAngles.map(()=>[0,0]),pinRight=barrelAngles.map(()=>[0,0])
function barrel(c,cam,visible,x1,x2,y,z,r,colors) {
  for(let i=0;i<24;i++){
    const a=barrelAngles[i],yy=y+r*a.cos,zz=z+r*a.sin
    if(cam.projectInto){
      cam.projectInto(pinLeft[i],x1,yy,zz);cam.projectInto(pinRight[i],x2,yy,zz)
    }else{pinLeft[i]=cam.p(x1,yy,zz);pinRight[i]=cam.p(x2,yy,zz)}
  }
  for(let i=0;i<24;i++) {
    if(!visible[i])continue
    const j=(i+1)%24,a=pinLeft[i],b=pinLeft[j],d=pinRight[i],e=pinRight[j]
    const color=colors[Math.min(colors.length-1,Math.max(0,Math.floor(barrelAngles[i].light*colors.length)))]
    c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(e[0],e[1]);c.lineTo(d[0],d[1]);c.closePath()
    c.fillStyle=color;c.fill();c.strokeStyle=color;c.lineWidth=.65;c.stroke()
    if(!visible[(i+23)%24]){c.strokeStyle=INK;c.lineWidth=1.2*cam.k;strokeEdge(c,a,d)}
    if(!visible[j]){c.strokeStyle=INK;c.lineWidth=1.2*cam.k;strokeEdge(c,b,e)}
  }
  poly(c,cam.sa>=0?pinRight:pinLeft,colors[1],INK,1.15*cam.k)
}

function hinges(c,cam,style) {
  if(!visible(cam,hingeBounds))return
  const pins=style.handle==='brass'||style.shape==='bamboo'
    ? ['#70523d','#b68b52','#e4bb72','#ffe2a9'] : METAL
  const facing=barrelAngles.map(v=>v.ny*cam.st+v.nz*cam.ca*cam.ct>0)
  for(const x of [-28,28]) {
    ground(c,cam,66.65,g=>rounded(g,x-8,-75,16,17,3,style.pan[2],INK,.9))
    barrel(c,cam,facing,x-6.5,x+6.5,68.7,-69,3.6,style.pan)
    barrel(c,cam,facing,x-6.5,x+6.5,68,-65,3.5,pins)
    barrel(c,cam,facing,x-4.3,x+4.3,68,-65,3.8,style.pan)
  }
}
const hingeY=68, hingeZ=-65
const bevelMask=new Uint8Array(N)
function lidSurface(x,v,d,si,co) {
  return [x,hingeY+v*si+d*co,hingeZ+v*co-d*si]
}
function lidContact(index,openness) {
  const model=modelFor(index)
  const [x,v]=model.contact, a=openness*1.67
  return lidSurface(x*.992,76+(v-76)*.992,model.thickness*.5,Math.sin(a),Math.cos(a))
}
function lid(c,cam,openness,variant) {
  const outline=variant.lidProfile
  const style=variant.style
  const thickness=variant.thickness
  const angle=openness*1.67,si=Math.sin(angle),co=Math.cos(angle)
  if(!visible(cam,lidBounds.map(([x,v,d])=>lidSurface(x,v,d,si,co))))return
  const local=(x,v,d)=>cam.p(...lidSurface(x,v,d,si,co))
  const paint=(d,fn)=>plane(c,cam,lidSurface(0,0,d,si,co),[1,0,0],[0,si,co],fn)
  const under=outline.map(([x,v])=>local(x,v,0))
  const upper=outline.map(([x,v])=>local(x*.984,76+(v-76)*.984,thickness))
  function bottom() {
    poly(c,under,style.pan[2],INK,2*cam.k)
    paint(0,g=>{
      poly(g,variant.underRim,style.pan[1],style.pan[0],1.6)
      poly(g,variant.underInset,style.pan[3],null)
      innerFinish(g,style)
    })
    paint(-1,g=>{for(const x of [-39,39])rounded(g,x-4,100,8,18,3,'#eae9de','#8b90a0',1.1)})
  }
  function top() {
    c.save()
    c.beginPath();c.moveTo(...upper[0]);for(let i=1;i<N;i++)c.lineTo(...upper[i]);c.closePath();c.clip()
    paint(thickness,g=>lidArtwork(g,style,variant.lidBevel))
    c.restore()
    // The rim is always in front of the print, even when a bright stripe
    // or the underside of the rolled edge extends to the silhouette.
    poly(c,upper,null,INK,1.85*cam.k)
  }
  for(let i=0;i<N;i++){
    const j=next(i),a=under[i],b=under[j],d=upper[i]
    const facing=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])
    bevelMask[i]=facing<0?0:outline[i][0]>18?2:1
  }
  // Fill each continuous strip, then close its two silhouette ends. This
  // keeps a solid edge even while the lid turns almost parallel to the eye.
  for(let i=0;i<N;){
    const start=i,face=bevelMask[i++]
    if(!face)continue
    while(i<N&&bevelMask[i]===face)i++
    const color=face===2?style.edge:(style.edgeLight||style.pan[3])
    c.beginPath();c.moveTo(...under[start])
    for(let v=start+1;v<=i;v++)c.lineTo(...under[v%N])
    for(let v=i;v>=start;v--)c.lineTo(...upper[v%N])
    c.closePath();c.fillStyle=color;c.fill()
    c.strokeStyle=color;c.lineWidth=.7;c.stroke()
  }
  c.beginPath()
  for(let i=0;i<N;i++)if(bevelMask[i]){
    const j=next(i)
    c.moveTo(...under[i]);c.lineTo(...under[j])
    if(!bevelMask[j])c.lineTo(...upper[j])
    else c.moveTo(...upper[j])
    c.lineTo(...upper[i])
    if(!bevelMask[(i+N-1)%N])c.lineTo(...under[i])
  }
  c.strokeStyle=INK;c.lineWidth=1.55*cam.k;c.stroke()
  // An edge-on face occupies a fraction of a pixel; its cartoon outlines
  // must not jump from one edge of the solid bevel to the other.
  for(const [d,n,draw] of [[thickness,1,top],[0,-1,bottom]]) {
    const p=lidSurface(0,76,d,si,co),facing=n*cam.facing(...p,0,co,-si)
    if(facing<=0)continue
    // Only the decorative linework softens at grazing angles. The lid
    // remains ceramic through the frame where the eye crosses its plane.
    poly(c,n>0?upper:under,n>0?(style.lid):(style.pan[2]),null)
    const alpha=c.globalAlpha
    c.globalAlpha=alpha*Math.min(1,50*facing*cam.k)
    draw()
    c.globalAlpha=alpha
  }
}

// Repeated material changes are baked into the same 3D cross sections as the
// body. Their silhouettes, lighting and occlusion then follow the moving camera.
function finishShell(model,style,tank=false) {
  const name=style.shape
  if(name==='apartment')return
  for(let r=0;r<model.normals.length;r++){
    const y=model.layers[r][0],upper=model.layers[r+1][0]
    const band=!tank && style.bands && style.bands.find(([lo,hi])=>y>=lo && upper<=hi)
    const row=model.normals[r]
    for(let i=0;i<N;i++){
      const facet=row[i]
      if(band){facet.color=band[2];continue}
      if(name==='cedar'){
        if(i%5===0)facet.color=style.pan[1]
        else if(i%4===1)facet.color=style.pan[3]
      }else if(name==='bamboo' && tank){
        facet.color=capMaterials.cane[i%2?3:2]
      }else if(name==='pearl' && tank){
        facet.color=style.pan[i%4===2?2:i%2?3:4]
      }else if(name==='glacier' || name==='basalt'){
        const slice=Math.floor((i+(r%2)*2)/4)
        const brightness=(slice+3*r)%5
        facet.color=style.pan[brightness]
      }
    }
  }
  const top=model.layers[model.layers.length-1][0],base=model.layers[0][0]
  if(name==='cedar')for(let i=0;i<11;i++){
    const start=.022+i*.044,lean=.005*Math.sin(7*i)
    glaze(model,base+2,top-2-i%3*6,start,lean,.004,'#6f3728')
    glaze(model,base+9+i%4*4,top-5,start+.009,lean,.002,'#f6ad60')
  }
  if(name==='basalt')for(let i=0;i<6;i++){
    const start=.045+i*.081,joint=start+(i%2?.024:-.022),height=base+(top-base)*(.39+.16*Math.sin(i))
    glaze(model,base+.5,height+1,start,joint-start,.005,'#ff7631')
    glaze(model,height-1,top,joint,-.014,.006,'#ff5a1b')
  }
}
const models=[]
const bowlBounds=corners([-75,75],[0,70],[-134,95])
function lidBevel(profile) {
  // Work in hinge coordinates so the reveal is the same width at every
  // opening angle. The taper lets the light die away without an end seam.
  function band(start,end,width) {
    const outer=[],inner=[]
    for(let i=start;i<=end;i++){
      const [x,v]=profile[i%N]
      const scale=.984-width*Math.sin(Math.PI*(i-start)/(end-start))
      outer.push([x*.984,76+(v-76)*.984])
      inner.push([x*scale,76+(v-76)*scale])
    }
    return outer.concat(inner.reverse())
  }
  const inner=profile.map(([x,v])=>[x*.89,76+(v-76)*.89])
  return {shade:band(35,54,.075),glow:band(13,34,.09),
    light:inner.slice(6,13).flat(),glint:inner.slice(3,5).flat()}
}

function modelFor(index) {
  if(models[index])return models[index]
  const style=styles[index]||styles[0]
  const section=(x,z,center)=>rim(style.shape,x,z,center)
  const layers=style.base.map(([y,x,z,center])=>{
    const contour=section(x,z,center)
    if(style.fluted && y>=14 && y<=53) {
      const strength=.06*Math.sin((y-13)/41*Math.PI)
      contour.forEach((v,i)=>{
        const k=1-strength*(1+Math.cos(i*TAU/N*10))*.5
        v[0]*=k;v[1]=center+(v[1]-center)*k
      })
    }
    return [y,contour]
  })
  const pan=shell(layers,style.pan)
  finishShell(pan,style)
  if(style.footBolts)pan.bolts=style
  glaze(pan,15,58,.335,.04,style.matte?.011:.024,style.matte?'rgba(255,238,207,.11)':'rgba(255,252,225,.40)')
  if(!style.matte)glaze(pan,33,54,.17,-.031,.015,'rgba(255,255,242,.53)')
  const seat=shell([[62,section(61,77,10)],[63.5,section(64,79,11)],
    [65.8,section(64.5,79.3,11)],[67,section(63.5,78.8,11)]],style.pan)
  const lidProfile=section(63,78,76.3).map(([x,v])=>[x,Math.max(0,v)])
  const contact=lidProfile.reduce((p,q)=>.62*q[0]+.78*q[1]>.62*p[0]+.78*p[1]?q:p)
  const thickness=style.matte?4.9:5.8
  const bevel=section(59,73,11)
  const model={style,pan,seat,lidProfile,contact,thickness,opening:section(45,59,14),
    lidBevel:lidBevel(lidProfile),seatLight:bevel.slice(14,24).flat(),seatShade:bevel.slice(1,9).flat(),
    lining:section(44,57,15),
    underRim:section(49,60,76),underInset:section(46.6,56,76)}
  buildTank(model)
  model.deck=buildDeck(model)
  model.tankBounds=corners([-69,69],[37,model.top+26],[-145,-74])
  // Two footprints preserve the waist between the bowl and the cistern.
  // Both wind in the same direction and are filled as a single shadow.
  const rear=[...model.deck.layers,...model.tank.layers,...model.cap.layers]
  model.shadow=[castShadow(layers,index),castShadow(rear,index)]
  model.softShadow=model.shadow.map(contour=>contour.map(([x,z])=>[x*1.06,(z+7)*1.04-7]))
  // Tight contact shadows stay centred on the actual mounting surfaces.
  const feet=[pan.layers[0][1]]
  if(style.skirt)feet.push(model.deck.layers[0][1])
  model.contacts=feet.map(foot=>{
    const center=(foot[N/4][1]+foot[3*N/4][1])*.5
    return foot.map(([x,z])=>[x*1.13,center+(z-center)*1.095])
  })
  models[index]=model
  return model
}
// The rear carrier is part of the pan. Its crown has to contain the entire
// reservoir footprint, even on the wider square and skirted fixtures.
function buildDeck(model) {
  const {style,tank}=model
  const [height,foot]=tank.layers[0]
  const width=Math.max(38,foot[0][0]+2.5)
  const back=foot[3*N/4][1]-2.5,front=hingeZ+28
  const depth=(front-back)/2,center=(front+back)/2
  // The long carrier needs tighter rear corners than the much shorter tank.
  const curve=Math.min(.34,style.reservoir[3]*.8)
  const rear=(y,w,d)=>[y,ring(w,d,center,curve)]
  const top=rear(height,width,depth)
  const layers=style.skirt
    ? [rear(0,width-8,depth-10),rear(5,width-7,depth-9),rear(38,width-3,depth-6)]
    : [[21,ring(width*.46,depth*.78,center+24,.63)],
       [37,ring(width*.57,depth*.9,center+14,.47)],rear(49,width*.76,depth-4)]
  layers.push(rear(56,width-.6,depth-.6),top)
  const deck=shell(layers,style.pan)
  if(style.shape==='cedar')finishShell(deck,style)
  return deck
}
function buildTank(model) {
  // Register every tank by its *front* relative to the lid pivot, allowing
  // for the lid's full backswing and the small overshoot as it opens.
  const s=model.style,[rx,rz,top,e]=s.reservoir,z=hingeZ-21-rz
  const section=(w,d)=>ring(w,d,z,e)
  const profiles={
    surf:[[62,.73,.8],[71,.88,.9],[top-27,1,1],[top-12,.97,.99],[top-7,.88,.93]],
    clay:[[62,.6,.81],[70,.78,.94],[88,1,1],[top-25,.97,.98],[top-15,.8,.88],[top-7,.83,.93]],
    velvet:[[62,.76,.8],[69,.9,.93],[top-21,.9,.95],[top-14,1,1],[top-7,1,1]],
    cedar:[[62,.92,.92],[70,.98,.99],[88,.91,.93],[top-17,.99,.97],[top-7,1,1]],
    river:[[62,.62,.7],[74,1,1],[86,.94,.95],[92,.72,.82],[104,.98,.98],[top-7,.89,.89]],
    glacier:[[62,.86,.83],[77,1,1],[98,.84,.96],[top-15,1,1],[top-7,.97,.99]],
    lunar:[[62,.84,.86],[72,1,1],[top-15,1,1],[top-7,.94,.96]],
    pearl:[[62,.46,.71],[74,.62,.88],[top-29,1,1],[top-18,.99,.99],[top-7,.82,.93]],
    bamboo:[[62,.77,.82],[70,.86,.94],[top-12,.99,1],[top-7,1,1]],
    basalt:[[62,.99,.92],[85,.92,.97],[top-30,1,.96],[top-14,.85,.92],[top-7,.94,.98]],
    noel:[[62,.85,.85],[72,.96,.96],[81,1,1],[top-7,1,1]],
    spring:[[62,.83,.86],[68,.85,.9],[77,.96,.99],[top-19,.96,.99],[top-12,1,1],[top-7,1,1]],
    valentine:[[62,.55,.76],[72,.71,.87],[top-40,.97,.99],[top-27,1,1],[top-14,.96,.98],[top-7,.78,.91]]
  }
  const levels=profiles[s.shape] || [[62,.76,.81],[65,.85,.88],[69,.90,.94],[top-11,1,.98],[top-7,.993,1]]
  const sections=levels.map(([y,w,d])=>[y,section(rx*w,rz*d)])
  model.tank=shell(sections,s.pan)
  finishShell(model.tank,s,true)
  glaze(model.tank,69,top-7,.417,-.032,.014,s.matte?'rgba(255,239,199,.12)':'rgba(255,253,229,.51)')
  if(!s.matte)glaze(model.tank,78,top-10,.14,-.028,.008,'rgba(255,245,210,.37)')
  const cap=[[top-7.2,.995,1],[top-6.1,1.023,1.035],[top-3,1.021,1.04],
    [top-.9,.995,1.01],[top,.962,.96]]
  const [,w,d]=s.shape==='apartment' ? [top,1,1] : levels[levels.length-1]
  if(s.shape==='river' || s.shape==='pearl')cap.splice(2,3,[top,.92,.97],[top+3,.77,.83],[top+5,.62,.60])
  if(s.shape==='glacier')cap.splice(2,3,[top-2,1.05,1.06],[top+2,.98,1],[top+4,.85,.87])
  if(s.shape==='noel')cap.splice(2,3,[top-1,1.04,1.08],[top+2,.91,.92])
  if(s.shape==='spring')cap.splice(2,3,[top-3,1.066,1.11],[top+1,1.02,1],[top+4,.84,.86])
  if(s.shape==='valentine')cap.splice(2,3,[top-1,.984,.99],[top+4,.74,.86],[top+5,.55,.71])
  model.capColors=capMaterials[s.trim] || s.pan
  model.cap=shell(cap.map(([y,u,v])=>[y,section(rx*u*w,rz*v*d)]),model.capColors)
  const capRing=model.cap.layers[cap.length-1][1]
  const ledge=capRing.map(([x,depth])=>[x*.945,z+(depth-z)*.82])
  model.capLight=ledge.slice(11,29).flat()
  model.capShade=ledge.slice(0,10).flat()
  model.top=cap[cap.length-1][0];model.front=z+rz;model.centerZ=z
}

function castShadow(layers,index) {
  const dx=[.30,.33,.28,.28,.38,.28,.42,.36,.23,.32,.28][index]||.3
  const points=layers.flatMap(([y,points])=>points.map(([x,z])=>[x+y*dx,z+y*.19]))
  points.sort((a,b)=>a[0]-b[0] || a[1]-b[1])
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  const half=items=>{
    const h=[]
    for(const p of items) {
      while(h.length>=2 && turn(h[h.length-2],h[h.length-1],p)<=0)h.pop()
      h.push(p)
    }
    h.pop()
    return h
  }
  return half(points).concat(half(points.reverse()))
}
function shadow(c,cam,index=0) {
  const m=modelFor(index)
  ground(c,cam,.02,g=>{
    function footprint(outlines,color) {
      g.beginPath()
      for(const contour of outlines){
        g.moveTo(contour[0][0],contour[0][1])
        for(let i=1;i<contour.length;i++)g.lineTo(contour[i][0],contour[i][1])
        g.closePath()
      }
      g.fillStyle=color
      g.fill()
    }
    footprint(m.softShadow,'rgba(54,41,65,.058)')
    footprint(m.shadow,'rgba(51,39,61,.165)')
    footprint(m.contacts,'rgba(44,33,52,.255)')
  })
}
function bowl(c,cam,m) {
  const s=m.style
  drawShell(c,cam,m.pan,s.pan[3])
  drawShell(c,cam,m.seat,s.pan[4],1.05)
  ground(c,cam,67,g=>{
    // Draw the reflected arc first so no glint can cross into the water.
    line(g,m.seatLight,'rgba(255,255,244,.85)',1.8)
    line(g,m.seatShade,'rgba(100,59,59,.19)',1.25)
  })
  waterWell(c,cam,m)
}
function tankHardware(c,cam,m) {
  const s=m.style,top=m.top,front=m.front
  if(s.handle==='button' && cam.facing(0,top,m.centerZ,0,1,0)>0) {
    ground(c,cam,top+.12,g=>{
      const z=m.centerZ
      const metal=s.trim==='brass'||s.trim==='roseGold' ? m.capColors : null
      oval(g,.65,z+.65,7.25,6.7,'rgba(60,42,42,.35)',null)
      oval(g,0,z,6.8,6.2,metal?metal[2]:'#9dadb4',INK,.8)
      oval(g,-.5,z-.7,5.6,4.9,metal?metal[3]:'#eef1e9',metal?metal[0]:'#697588',.65)
      path(g,['M',-2.2,z-5,'Q',.3,z-.4,-1,z+4],null,metal?metal[0]:'#687689',.85)
      line(g,[.5,z-3.2,2.7,z-2.3],'#fff',1.1)
    })
  }
  const lever=s.handle==='chrome'||s.handle==='brass'
  if(lever && cam.facing(0,top-21,front,0,0,1)>0) {
    const brass=s.handle==='brass',sign=brass?-1:1
    plane(c,cam,[sign*29,top-23,front],[1,0,0],[0,-1,0],g=>{
      g.scale(sign,1)
      const mid=brass?'#c2964f':'#99a6ad',light=brass?'#f1cf85':'#f4ffff'
      oval(g,.8,1.1,5.1,5.2,'rgba(57,32,46,.19)',null)
      line(g,[2.5,1.9,12.4,3.4],'rgba(57,32,46,.19)',3.6)
      oval(g,0,0,4.6,4.8,mid,INK,.9);oval(g,0,0,3.2,3.4,light,null)
      path(g,['M',.7,-1.5,'L',11.4,-.7,'Q',14,-.3,13.3,1.9,'Q',13,3,11.4,2.7,
        'L',.1,1.3,'Q',-1,.6,.7,-1.5,'Z'],mid,INK,.75)
      line(g,[2,-1,11.5,.2],light,.7)
    })
  }
  if(s.handle==='side' && cam.facing(s.reservoir[0],top-18,m.centerZ,1,0,0)>0)
    plane(c,cam,[s.reservoir[0]-.4,top-18,m.centerZ],[0,0,1],[0,-1,0],g=>{
      rounded(g,-3,-3,9,4,1.6,s.pan[2],s.pan[0],.65)
    })
}
function tank(c,cam,index=0) {
  const m=modelFor(index),s=m.style
  if(!visible(cam,m.tankBounds))return
  drawShell(c,cam,m.tank,s.pan[3])
  drawShell(c,cam,m.cap,m.capColors[s.matte?3:4])
  if(cam.facing(0,m.top,m.centerZ,0,1,0)>0)ground(c,cam,m.top,g=>{
    line(g,m.capLight,'rgba(255,255,245,.8)',1.25)
    line(g,m.capShade,'rgba(56,31,59,.16)',1.15)
  })
  tankFinish(c,cam,m)
  tankHardware(c,cam,m)
}
function cover(c,cam,openness,index=0) {
  lid(c,cam,openness,modelFor(index))
}
function toilet(c,cam,openness,index=0) {
  const tankBehind=cam.facing(0,68,-65,0,0,1)>=0
  const m=modelFor(index),bodyVisible=visible(cam,bowlBounds)
  // The deck lies below the tank and the pan hides its forward end.
  // Painting it over the tank made the joint slide up the front on orbit.
  if(bodyVisible)drawShell(c,cam,m.deck,m.style.pan[3],1)
  if(tankBehind)tank(c,cam,index)
  if(bodyVisible)bowl(c,cam,m)
  hinges(c,cam,m.style);cover(c,cam,openness,index)
  if(!tankBehind)tank(c,cam,index)
}
module.exports={toilet,tank,cover,shadow,lidContact,INK,corners,visible,cuboid}

