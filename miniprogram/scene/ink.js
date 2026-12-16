const { ProjectedPlane } = require('./plane')
// All measurements are in scene units. A plane keeps its markings attached as the camera moves.
const C = {
  ink: '#23313c', deep: '#173e49', tile: '#88c8bd', grout: '#5d9e9b', tileLight: '#b2ded0',
  ivory: '#fff5d6', white: '#fffcdf', porcelain: '#e9edd0', celadon: '#b1d4c2', darkCeladon: '#7caeaa',
  coral: '#fa7852', rust: '#c65542', gold: '#ffcb57', blue: '#4585ad', pants: '#4f77a5', denim: '#314f77',
  skin: '#f6aa79', skinLight: '#ffc598', skinShadow: '#d98162'
}
const TAU = Math.PI * 2
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n))
const mix = (a, b, t) => a + (b - a) * t
function ease(a, b, t) {
  const p = clamp((t - a) / (b - a))
  return p * p * (3 - 2 * p)
}
function finish(c, fill, stroke, width) {
  if (fill) { c.fillStyle = fill; c.fill() }
  if (stroke && width > 0) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke() }
}
// Split long artwork at exact cubic points. Clipping a whole cubic at the
// swipe boundary otherwise changes the rasterizer's curve approximation on
// the visible half. End tangents preserve the original curve, even zoomed in.
function cubicPieces(n,x,y,a,b,c,d,u,v){
  const out=[]
  let firstX=x+(a-x)/n,firstY=y+(b-y)/n
  for(let i=1;i<=n;i++){
    const t=i/n,s=1-t
    const px=s*s*s*x+3*s*s*t*a+3*s*t*t*c+t*t*t*u
    const py=s*s*s*y+3*s*s*t*b+3*s*t*t*d+t*t*t*v
    const dx=(s*s*(a-x)+2*s*t*(c-a)+t*t*(u-c))/n
    const dy=(s*s*(b-y)+2*s*t*(d-b)+t*t*(v-d))/n
    out.push('C',firstX,firstY,px-dx,py-dy,px,py)
    firstX=px+dx;firstY=py+dy
  }
  return out
}
function path(c, d, fill, stroke = C.ink, width = 2) {
  c.beginPath()
  let i = 0
  while (i < d.length) {
    const op = d[i++]
    if (op === 'M') c.moveTo(d[i++], d[i++])
    else if (op === 'L') c.lineTo(d[i++], d[i++])
    else if (op === 'Q') c.quadraticCurveTo(d[i++], d[i++], d[i++], d[i++])
    else if (op === 'C') c.bezierCurveTo(d[i++], d[i++], d[i++], d[i++], d[i++], d[i++])
    else c.closePath()
  }
  finish(c, fill, stroke, width)
}
function oval(c, x, y, rx, ry, fill, stroke, w = 2) {
  if (rx <= 0 || ry <= 0) return
  c.save(); c.translate(x, y); c.scale(rx, ry)
  c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.restore()
  finish(c, fill, stroke, w)
}
function poly(c, p, fill, stroke = C.ink, width = 2) {
  if (p.length < 2) return
  c.beginPath(); c.moveTo(p[0][0], p[0][1])
  for (let i=1; i<p.length; i++) c.lineTo(p[i][0], p[i][1])
  c.closePath(); finish(c, fill, stroke, width)
}
function line(c, xy, color = C.ink, w = 2) {
  c.beginPath(); c.moveTo(xy[0],xy[1])
  for (let i=2; i<xy.length; i+=2) c.lineTo(xy[i],xy[i+1])
  finish(c, null, color, w)
}
function rounded(c, x, y, w, h, r, fill, stroke = C.ink, weight = 2) {
  path(c,['M',x+r,y,'L',x+w-r,y,'Q',x+w,y,x+w,y+r,'L',x+w,y+h-r,'Q',x+w,y+h,x+w-r,y+h,
    'L',x+r,y+h,'Q',x,y+h,x,y+h-r,'L',x,y+r,'Q',x,y,x+r,y,'Z'],fill,stroke,weight)
}
function sparkle(c, x, y, size, fill = C.white, outline = C.ink) {
  poly(c,[[x,y-size],[x+size*.25,y-size*.24],[x+size*.73,y],[x+size*.23,y+size*.22],[x,y+size],
    [x-size*.23,y+size*.23],[x-size*.73,y],[x-size*.24,y-size*.23]],fill,outline,size*.12)
}
function plane(c, cam, at, u, v, paint) {
  if (cam.lens > 0.00001) {
    c.save()
    paint(new ProjectedPlane(c,cam,at,u,v))
    c.restore()
    return
  }
  const a = cam.p(...at), b = cam.p(at[0]+u[0],at[1]+u[1],at[2]+u[2]), d = cam.p(at[0]+v[0],at[1]+v[1],at[2]+v[2])
  const ux=b[0]-a[0], uy=b[1]-a[1], vx=d[0]-a[0], vy=d[1]-a[1]
  if (Math.abs(ux*vy-uy*vx)<.0001) return
  c.save(); c.transform(ux, uy, vx, vy, a[0], a[1]); paint(c); c.restore()
}
const ground = (c,cam,h,paint) => plane(c,cam,[0,h,0],[1,0,0],[0,0,1],paint)
// Scan only ground cells inside the actual pane, including a cell of bleed
// for offset tile seams. This avoids painting the other room behind its clip.
function floorRows(cam, cell) {
  const left=cam.clipLeft || 0, right=cam.clipRight == null ? cam.w : cam.clipRight
  const p=[[left,0],[right,0],[right,cam.h],[left,cam.h]].map(v=>cam.floorAt(...v))
  const first=Math.floor(Math.min(...p.map(v=>v[1]))/cell)-1
  const last=Math.ceil(Math.max(...p.map(v=>v[1]))/cell)+1, rows=[]
  for(let z=first;z<last;z++) {
    const lo=(z-1)*cell, hi=(z+2)*cell, xs=[]
    for(let i=0;i<4;i++) {
      const a=p[i],b=p[(i+1)%4]
      if(a[1]>=lo && a[1]<=hi)xs.push(a[0])
      for(const bound of [lo,hi]) if((a[1]<bound)!==(b[1]<bound))
        xs.push(mix(a[0],b[0],(bound-a[1])/(b[1]-a[1])))
    }
    if(xs.length) rows.push([z,Math.floor(Math.min(...xs)/cell)-1,Math.ceil(Math.max(...xs)/cell)+1])
  }
  return rows
}
module.exports = { C, TAU, clamp, mix, ease, path, oval, poly, line, rounded, sparkle, plane, ground, floorRows, cubicPieces }
