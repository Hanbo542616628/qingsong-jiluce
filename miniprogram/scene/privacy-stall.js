const { plane, ease, rounded, line } = require('./ink')
const { entryFrame } = require('./camera')
const { clipNear } = require('./plane')

// The front of the room turns back into its original side walls. Distances
// are measured along that continuous surface, so wainscoting, tile and the
// skirting meet at the same height all the way around each curved corner.
// Keep the side walls close, with a deeper footwell ahead of the knees.
// The bent wearer's eye can reach z=205 while reaching for the waistband.
// The over-shoulder camera passes the side wall at y≈246. Keep the
// physical wall below that path and above the rail and sliding door.
const FRONT=280, HALF_WIDTH=137, HEIGHT=236, RETURN_START=-133, OPEN_EDGE=83, POCKET=211
const CURVE_X=81, CURVE_Z=15, SIDE_END=FRONT-CURVE_Z, FRONT_END=HALF_WIDTH-CURVE_X
const fill=(g,x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}


// The front wall is near the lens during the over-the-shoulder move.
// Clip its actual four world-space corners against the eye before painting
// any decoration. A projected rectangle then enters or leaves at the screen
// edge without flipping or expanding when one corner passes the viewer.
// Clip only for visibility decisions. The material still sends every visible
// brick and vein with its original vertices. Each crossing interpolates u/w
// and y/w in screen space so a close perspective wall keeps the right rows.
function materialWindow(cam,world,screen,origin,axis) {
  const pad=6+5*cam.k
  let vertices=world.map((p,i)=>{
    const w=1-cam.lens*cam.depth(...p)
    const u=(p[0]-origin[0])*axis[0]+(p[2]-origin[2])*axis[2]
    return [screen[i][0],screen[i][1],1/w,u/w,-p[1]/w]
  })
  for(const [coordinate,sign,edge] of [[0,1,-pad],[0,-1,cam.w+pad],[1,1,-pad],[1,-1,cam.h+pad]]){
    const clipped=[]
    if(!vertices.length)return null
    let a=vertices[vertices.length-1],da=sign*(a[coordinate]-edge)
    for(const b of vertices){
      const db=sign*(b[coordinate]-edge)
      if((da<0)!==(db<0)){
        const t=da/(da-db)
        clipped.push(a.map((v,i)=>v+(b[i]-v)*t))
      }
      if(db>=0)clipped.push(b)
      a=b;da=db
    }
    vertices=clipped
  }
  if(!vertices.length)return null
  const bound={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity}
  for(const p of vertices){
    const x=p[3]/p[2],y=p[4]/p[2]
    bound.left=Math.min(bound.left,x-3);bound.right=Math.max(bound.right,x+3)
    bound.top=Math.min(bound.top,y-3);bound.bottom=Math.max(bound.bottom,y+3)
  }
  return bound
}
function innerFace(c,cam,origin,axis,start,end,paint,height=HEIGHT,base=null,crop=false,plaster=null) {
  const at=(x,y)=>[origin[0]+axis[0]*x,y,origin[2]+axis[2]*x]
  const corners=clipNear(cam,[at(start,height),at(end,height),at(end,0),at(start,0)])
  if(corners.length<3)return
  const p=corners.map(v=>cam.p(...v))
  const area=p.reduce((sum,a,i)=>{const b=p[(i+1)%p.length];return sum+a[0]*b[1]-a[1]*b[0]},0)
  if(area<.2 || p.every(v=>v[0]<-2) || p.every(v=>v[0]>cam.w+2) ||
      p.every(v=>v[1]<-2) || p.every(v=>v[1]>cam.h+2))return
  c.save()
  c.beginPath();c.moveTo(...p[0]);for(const v of p.slice(1))c.lineTo(...v);c.closePath()
  if(base){
    c.fillStyle=base;c.fill()
    // Shared polygon edges otherwise leave two fractional edge pixels over
    // one another. Opaque backing under that coverage keeps the seam solid.
    c.strokeStyle=base;c.lineWidth=1.4;c.stroke()
    if(plaster){
      // Only the bottom half of a corner is glazed. Seal the upper edges
      // with their own colour so green slivers don't fan out over the plaster.
      const upper=clipNear(cam,[at(start,height),at(end,height),at(end,109),at(start,109)])
      if(upper.length>=3){
        c.beginPath()
        for(let i=0;i<upper.length;i++){
          const point=cam.p(...upper[i])
          if(i)c.lineTo(...point);else c.moveTo(...point)
        }
        c.closePath();c.fillStyle=c.strokeStyle=plaster;c.fill();c.stroke()
        c.beginPath();c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);c.closePath()
      }
    }
  }
  c.clip()
  if(crop){
    const window=materialWindow(cam,corners,p,origin,axis)
    plane(c,cam,origin,axis,[0,-1,0],g=>paint(g,window))
  }else plane(c,cam,origin,axis,[0,-1,0],paint)
  c.restore()
}

const { finishes:materials, wallFinish } = require('./wall-materials')

const shell=[]
function addSegment(a,b) {
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
  shell.push({a,b,axis:[dx/length,0,dz/length],length})
}
function corner(sign) {
  const rim=[]
  for(let i=0;i<=4;i++){
    const t=i*Math.PI/8
    rim.push([sign*(FRONT_END+CURVE_X*Math.cos(t)),SIDE_END+CURVE_Z*Math.sin(t)])
  }
  return sign>0?rim:rim.reverse()
}
const rightBend=corner(1),leftBend=corner(-1)
const perimeter=[[HALF_WIDTH,RETURN_START],...rightBend,...leftBend,[-HALF_WIDTH,RETURN_START]]
for(let i=0;i<perimeter.length-1;i++)addSegment(perimeter[i],perimeter[i+1])
const halfLength=shell.reduce((sum,s)=>sum+s.length,0)/2
let u=-halfLength
for(const s of shell){s.u=u;u+=s.length}

function accessClosure(frame) {
  if(frame && frame.phase==='rewind')frame=entryFrame(frame)
  if(!frame || frame.phase==='seated')return 1
  if(frame.visibleClosure && frame.phase==='confirm')return 1
  if(frame.visibleClosure && frame.phase==='summary')return 1-ease(0,1,frame.progress||0)
  if(frame.phase==='enter')return ease(.67,.91,frame.progress||0)
  if(frame.phase==='exit')return 1-ease(.89,1,frame.progress||0)
  return 0
}

function section(c,cam,id,s,from=0,to=s.length,slide=0,door=false) {
  if(to-from<.02)return
  // A subpixel underpaint seals the joins of adjacent curved facets.
  const color=materials[id][1],origin=[s.a[0],0,s.a[1]]
  // Only the parallel establishing shot needs a tall plaster backdrop
  // above the far wall. In perspective the eye travels over its real top.
  const height=id===0 && !cam.lens && Math.abs(s.axis[2])===1 && !door ? 570 : HEIGHT
  innerFace(c,cam,origin,s.axis,from-.18,to+.18,(g,window)=>{
    g.translate(-s.u+slide,0)
    const lo=s.u+from-slide-.3,hi=s.u+to-slide+.3
    if(window){window.left+=s.u-slide;window.right+=s.u-slide}
    wallFinish(g,id,lo,hi,height,window)
    if(door){
      const jamb=s.u+OPEN_EDGE-RETURN_START+1
      const edge=materials[id][2],face=materials[id][3]
      fill(g,jamb,-213,1.5,213,edge)
      fill(g,jamb+2,-212,1.2,212,face)
      rounded(g,jamb+10,-101,5,15,2,edge,face,.8)
      line(g,[jamb+12.5,-98,jamb+12.5,-90],face,1.05)
    }
    const shade=Math.abs(s.axis[2])*.12
    if(shade>.004)fill(g,lo,-height,hi-lo,height,'rgba(40,50,65,'+shade+')')
  },height,color,id===0 || id===2 || id===3 || id===5 || id===6,id===0 ? materials[0][0] : null)
}
function enclosure(c,cam,id,frame) {
  const access=shell[0],leading=POCKET-(POCKET-OPEN_EDGE)*accessClosure(frame)
  // In the corner suite the two rear walls reach the side walls at z=-6.
  const cornerInset=id===8 ? -6-RETURN_START : 0
  // One flush sliding door occupies the actual walk-in opening in the
  // right wall. Its lining registers with its neighbours when it settles;
  // the rest of the leaf stays hidden inside its pocket by the front corner.
  section(c,cam,id,access,cornerInset,OPEN_EDGE-RETURN_START)
  section(c,cam,id,access,leading-RETURN_START,POCKET-RETURN_START,leading-OPEN_EDGE,true)
  section(c,cam,id,access,POCKET-RETURN_START,access.length)
  for(let i=1;i<shell.length;i++){
    const s=shell[i]
    section(c,cam,id,s,0,s.length-(i===shell.length-1?cornerInset:0))
  }
}

module.exports={enclosure,innerFace,accessClosure,FRONT,HALF_WIDTH,HEIGHT,OPEN_EDGE,POCKET,RETURN_START,shell}

