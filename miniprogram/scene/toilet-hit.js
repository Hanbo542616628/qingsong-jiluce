const {shot,projection}=require('./camera')
const {toilet}=require('./fixtures')
const {styles}=require('./toilet-styles')
const {wrap}=require('./rooms')

function atHome(f) {
  return f && f.phase==='idle' && !f.roomDrag && !f.heldPose && f.fixtureHop==null &&
    Number.isFinite(f.width) && f.width>0 && Number.isFinite(f.height) && f.height>0
}

// The closed cover pivots at y=68. Stay on its upper face, slightly forward
// of the seat centre, as the camera swings from one side to the other.
function lidPoint(f) {
  if(!atHome(f))return null
  const style=styles[wrap(f.roomId || 0)]
  return projection(shot(f).cam,f.width,f.height).p(0,68+(style.matte?4.9:5.8),31)
}

// A tap only needs one sample of the actual fixture. Its shell, bevels and
// lid are emitted as screen-space polygons. Accumulate their nonzero winding
// and nearest edge without creating a canvas, allocating paths or reading GPU
// pixels. A stroke takes its final width just before stroke() is called.
class Sample {
  constructor(x,y) {
    this.x=x;this.y=y
    this.hit=false;this.depth=0;this.globalAlpha=1
  }
  beginPath() {
    this.winding=0
    this.nearest=Infinity
  }
  moveTo(x,y) {
    this.ax=this.startX=x-this.x
    this.ay=this.startY=y-this.y
  }
  lineTo(x,y) {
    if(!this.depth && !this.hit)this.edge(x-this.x,y-this.y)
  }
  closePath() {
    if(!this.depth && !this.hit)this.edge(this.startX,this.startY)
  }
  edge(bx,by) {
    const ax=this.ax,ay=this.ay
    this.ax=bx;this.ay=by
    const cross=ax*by-ay*bx
    if(ay<=0 && by>0 && cross>0)this.winding++
    if(ay>0 && by<=0 && cross<0)this.winding--
    const dx=bx-ax,dy=by-ay
    const d2=ax*dx+ay*dy>=0 ? ax*ax+ay*ay :
      bx*dx+by*dy<=0 ? bx*bx+by*by : cross*cross/(dx*dx+dy*dy)
    if(d2<this.nearest)this.nearest=d2
  }
  fill() {
    if(!this.depth && this.winding)this.hit=true
  }
  stroke() {
    if(!this.depth && this.nearest<=this.lineWidth*this.lineWidth*.25)this.hit=true
  }
  // Saved local planes contain printed decoration, water and highlights.
  // Their coordinates are local to the ceramic, never extra touch targets.
  save(){this.depth++}
  restore(){this.depth--}
  clip(){} transform(){} translate(){} rotate(){} scale(){}
  quadraticCurveTo(){} bezierCurveTo(){} arc(){} fillRect(){}
}

function hitToilet(f,x,y) {
  if(!atHome(f) || !Number.isFinite(x) || !Number.isFinite(y) ||
    x<0 || x>=f.width || y<0 || y>=f.height)return false
  const sample=new Sample(x,y)
  const view=shot(f)
  toilet(sample,projection(view.cam,f.width,f.height),view.open,wrap(f.roomId || 0))
  return sample.hit
}

module.exports={hitToilet,lidPoint}
