// Clip world-space faces before projection. Stay just inside the projection's
// minimum denominator (.15) so the surviving boundary is still linear.
function clipNear(cam,points) {
  if(!cam.lens)return points
  const near=.84/cam.lens, clipped=[]
  let a=points[points.length-1],da=cam.depth(...a)
  for(const b of points) {
    const db=cam.depth(...b)
    if((da<=near)!==(db<=near)) {
      const t=(near-da)/(db-da)
      clipped.push(a.map((value,i)=>value+(b[i]-value)*t))
    }
    if(db<=near)clipped.push(b)
    a=b;da=db
  }
  return clipped
}

// Map vector decorations drawn in a world plane through the same perspective
// as the surrounding mesh. Canvas's affine transform alone cannot do this.
class ProjectedPlane {
  constructor(ctx, camera, origin, u, v) {
    this.ctx = ctx
    this.cam = camera
    this.origin = origin
    this.u = u
    this.v = v
    this.stack = []
    this.m = [1,0,0,1,0,0]
    this.lineWidth = 1
    this.strokeScale = camera.k
    this.controls = [[0,0],[0,0],[0,0]]
    this.projectWithScale=camera.projectWithScale || ((out,x,y,z)=>{
      const point=camera.p(x,y,z)
      out[0]=point[0];out[1]=point[1]
      return camera.scaleAt(x,y,z)
    })
  }
  save() {
    this.stack.push([this.m.slice(), this.lineWidth])
    this.ctx.save()
  }
  restore() {
    const previous = this.stack.pop()
    this.m = previous[0]
    this.lineWidth = previous[1]
    this.ctx.restore()
  }
  set fillStyle(value) { this.ctx.fillStyle = value }
  set strokeStyle(value) { this.ctx.strokeStyle = value }
  set globalAlpha(value) { this.ctx.globalAlpha = value }
  get globalAlpha() { return this.ctx.globalAlpha }
  translate(x,y) {
    const m = this.m
    m[4] += x*m[0]+y*m[2]; m[5] += x*m[1]+y*m[3]
  }
  rotate(angle) {
    const [a,b,c,d] = this.m
    const cs = Math.cos(angle), sn = Math.sin(angle)
    this.m[0]=a*cs+c*sn; this.m[1]=b*cs+d*sn
    this.m[2]=c*cs-a*sn; this.m[3]=d*cs-b*sn
  }
  scale(x,y) { this.m[0]*=x; this.m[1]*=x; this.m[2]*=y; this.m[3]*=y }
  worldPoint(x,y) {
    const m = this.m, u = this.u, v = this.v, o = this.origin
    const s = m[0]*x+m[2]*y+m[4], t = m[1]*x+m[3]*y+m[5]
    return [o[0]+s*u[0]+t*v[0],o[1]+s*u[1]+t*v[1],o[2]+s*u[2]+t*v[2]]
  }
  point(out,x,y) {
    const m=this.m,u=this.u,v=this.v,o=this.origin
    const s=m[0]*x+m[2]*y+m[4],t=m[1]*x+m[3]*y+m[5]
    const xx=o[0]+s*u[0]+t*v[0],yy=o[1]+s*u[1]+t*v[1],zz=o[2]+s*u[2]+t*v[2]
    this.strokeScale=this.projectWithScale(out,xx,yy,zz)
    return out
  }
  beginPath() { this.ctx.beginPath() }
  closePath() { this.ctx.closePath() }
  fill() { this.ctx.fill() }
  stroke() {
    const m = this.m
    this.ctx.lineWidth = this.lineWidth * this.strokeScale * Math.sqrt(Math.abs(m[0]*m[3]-m[1]*m[2]))
    this.ctx.stroke()
  }
  moveTo(x,y) {
    const p=this.point(this.controls[0],x,y)
    this.ctx.moveTo(p[0],p[1])
  }
  lineTo(x,y) {
    const p=this.point(this.controls[0],x,y)
    this.ctx.lineTo(p[0],p[1])
  }
  quadraticCurveTo(x1,y1,x,y) {
    const a=this.point(this.controls[0],x1,y1),b=this.point(this.controls[1],x,y)
    this.ctx.quadraticCurveTo(a[0],a[1],b[0],b[1])
  }
  bezierCurveTo(x1,y1,x2,y2,x,y) {
    const a=this.point(this.controls[0],x1,y1),b=this.point(this.controls[1],x2,y2)
    const end=this.point(this.controls[2],x,y)
    this.ctx.bezierCurveTo(a[0],a[1],b[0],b[1],end[0],end[1])
  }
  // The scene's painted circles all use full arcs. Four cubic segments keep
  // the curved outline smooth even when the paper roll is close to the lens.
  arc(x,y,r,start,end) {
    const segments = Math.ceil(Math.abs(end-start)/(Math.PI/2))
    const step = (end-start)/segments
    this.moveTo(x+r*Math.cos(start),y+r*Math.sin(start))
    for (let i=0;i<segments;i++) {
      const a=start+i*step, b=a+step, t=4/3*Math.tan(step/4)
      const ax=Math.cos(a), ay=Math.sin(a), bx=Math.cos(b), by=Math.sin(b)
      this.bezierCurveTo(x+r*(ax-t*ay),y+r*(ay+t*ax),x+r*(bx+t*by),y+r*(by-t*bx),x+r*bx,y+r*by)
    }
  }
  fillRect(x,y,w,h) {
    // A wall can extend above and behind the eye as it dips toward the
    // waistband. Clip the paint itself, just like the underlying wall face.
    const corners=[this.worldPoint(x,y),this.worldPoint(x+w,y),
      this.worldPoint(x+w,y+h),this.worldPoint(x,y+h)]
    const visible=clipNear(this.cam,corners)
    if(visible.length<3)return
    const c=this.ctx, right=this.cam.w+2, bottom=this.cam.h+2
    let hidden=15
    for(let i=0;i<visible.length;i++){
      const p=visible[i]=this.cam.p(...visible[i])
      hidden&=(p[0]<-2?1:0)|(p[0]>right?2:0)|(p[1]<-2?4:0)|(p[1]>bottom?8:0)
    }
    if(hidden)return
    c.beginPath()
    c.moveTo(...visible[0])
    for(let i=1;i<visible.length;i++)c.lineTo(...visible[i])
    c.closePath()
    c.fill()
  }
}

module.exports = { ProjectedPlane, clipNear }
