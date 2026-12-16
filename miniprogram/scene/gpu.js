'use strict'

const { createActorTarget } = require('./actor-target')

// GPU target for the existing, painter-ordered projected character contours.
// Coordinates are in the logical canvas; the physical framebuffer handles AA.
const cacheColor=new Map()
function color(style,alpha) {
  let rgba=cacheColor.get(style)
  if(rgba===undefined) {
    if(style[0]==='#'){
      let hex=style.slice(1)
      if(hex.length===3)hex=hex.split('').map(ch=>ch+ch).join('')
      rgba=[parseInt(hex.slice(0,2),16),parseInt(hex.slice(2,4),16),parseInt(hex.slice(4,6),16),255]
    }else{
      const n=style.match(/[\d.]+/g).map(Number)
      rgba=[n[0],n[1],n[2],n.length>3?Math.round(255*n[3]):255]
    }
    if(cacheColor.size<256)cacheColor.set(style,rgba)
  }
  const a=Math.round(alpha*rgba[3])
  return (rgba[0]|(rgba[1]<<8)|(rgba[2]<<16)|(a<<24))>>>0
}

function createResources(gl) {
  const program=gl.createProgram()
  let buffer=null,indexBuffer=null
  const shaders=[]
  try {
    for(const [type,source] of [
      [gl.VERTEX_SHADER,'attribute vec2 xy; attribute vec4 rgba; uniform vec2 scale; varying lowp vec4 c; void main(){gl_Position=vec4(xy*scale+vec2(-1.,1.),0.,1.);c=rgba;}'],
      [gl.FRAGMENT_SHADER,'precision mediump float; varying lowp vec4 c; void main(){gl_FragColor=vec4(c.rgb*c.a,c.a);}']
    ]) {
      const shader=gl.createShader(type)
      shaders.push(shader)
      gl.shaderSource(shader,source)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
    }
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    buffer=gl.createBuffer()
    indexBuffer=gl.createBuffer()
    if(!buffer || !indexBuffer)throw Error('Could not allocate actor vertex buffer')
    return {program,buffer,indexBuffer}
  } catch (_) {
    if(indexBuffer)gl.deleteBuffer(indexBuffer)
    if(buffer)gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
    return null
  } finally {
    for(const shader of shaders)gl.deleteShader(shader)
  }
}
function makePainter(canvas) {
  if(!canvas || typeof canvas.getContext!=='function')return null
  let gl,target
  try {
    gl=canvas.getContext('webgl',{alpha:true,antialias:true,stencil:true,depth:false,premultipliedAlpha:true,preserveDrawingBuffer:true})
    if(!gl || typeof gl.createShader!=='function')return null
    const attrs=gl.getContextAttributes()
    if(!attrs || !attrs.alpha)return null
    if(!attrs.stencil || !attrs.antialias)target=createActorTarget(gl)
  } catch (_) {return null}
  const resources=createResources(gl)
  if(!resources) {
    if(target)target.dispose()
    return null
  }
  const {program:pr,buffer,indexBuffer}=resources
  const xy=gl.getAttribLocation(pr,'xy'),rgba=gl.getAttribLocation(pr,'rgba'),scale=gl.getUniformLocation(pr,'scale')
  let memory=new ArrayBuffer(12*65536),floats=new Float32Array(memory),ints=new Uint32Array(memory)
  let indices=new Uint16Array(196608)
  let count=0,indexCount=0,base=0,rangeStart=0,mode=0,level=0
  let col=0,width=0,height=0,depth=0,disposed=false
  const ranges=[],masks=[]
  let framebufferWidth=-1,framebufferHeight=-1,clipActive=false
  function layout(firstVertex){
    const offset=firstVertex*12
    gl.vertexAttribPointer(xy,2,gl.FLOAT,false,12,offset)
    gl.vertexAttribPointer(rgba,4,gl.UNSIGNED_BYTE,true,12,offset+8)
  }
  function setup(w,h,pixelWidth,pixelHeight){
    gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer)
    gl.enableVertexAttribArray(xy);gl.enableVertexAttribArray(rgba)
    gl.viewport(0,0,pixelWidth,pixelHeight);gl.uniform2f(scale,2/w,-2/h)
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST)
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    gl.colorMask(true,true,true,true);gl.stencilMask(255);gl.clearColor(0,0,0,0);gl.clearStencil(0)
    width=w;height=h;framebufferWidth=pixelWidth;framebufferHeight=pixelHeight;clipActive=false
  }
  function begin(w,h){
    if(disposed || (gl.isContextLost && gl.isContextLost()))throw Error('WebGL context lost')
    if(target)target.bind(canvas.width,canvas.height)
    const pixelWidth=target?target.width:canvas.width,pixelHeight=target?target.height:canvas.height
    if(target || width!==w || height!==h || framebufferWidth!==pixelWidth || framebufferHeight!==pixelHeight){
      setup(w,h,pixelWidth,pixelHeight)
    }else if(clipActive){
      // A draw may have stopped inside a mask before restore() ran.
      gl.disable(gl.STENCIL_TEST)
      gl.colorMask(true,true,true,true)
      clipActive=false
    }
    resetStream();depth=0;stack.length=0
    gl.clear(gl.COLOR_BUFFER_BIT|gl.STENCIL_BUFFER_BIT)
    ctx.fillStyle='#000000';ctx.strokeStyle='#000000';ctx.lineWidth=1;ctx.globalAlpha=1
  }
  function finishRange(){
    if(indexCount>rangeStart)ranges.push({base,start:rangeStart,end:indexCount,mode,level})
    rangeStart=indexCount
  }
  function resetStream(){
    count=indexCount=base=rangeStart=mode=level=0
    ranges.length=masks.length=0
  }
  function flush(){
    finishRange()
    if(!ranges.length)return
    // A whole pose shares two uploads, even when a sleeve clips several layers
    // of skin. Local 16-bit indices also work on WebGL 1 without extensions.
    gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(memory,0,count*12),gl.STREAM_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices.subarray(0,indexCount),gl.STREAM_DRAW)
    let lastBase=-1,lastMode=-1,lastLevel=-1
    for(const draw of ranges){
      if(draw.base!==lastBase){layout(draw.base);lastBase=draw.base}
      if(draw.mode!==lastMode || draw.level!==lastLevel){
        const clipped=draw.level!==0 || draw.mode!==0
        if(clipped!==clipActive){
          if(clipped)gl.enable(gl.STENCIL_TEST)
          else gl.disable(gl.STENCIL_TEST)
          clipActive=clipped
        }
        const paint=draw.mode===0
        if(lastMode===-1 || paint!==(lastMode===0))gl.colorMask(paint,paint,paint,paint)
        if(clipped){
          gl.stencilFunc(gl.EQUAL,draw.level,255)
          gl.stencilOp(gl.KEEP,gl.KEEP,paint?gl.KEEP:draw.mode===1?gl.INCR:gl.DECR)
        }
        lastMode=draw.mode;lastLevel=draw.level
      }
      gl.drawElements(gl.TRIANGLES,draw.end-draw.start,gl.UNSIGNED_SHORT,draw.start*2)
    }
    if(lastMode!==0)gl.colorMask(true,true,true,true)
    if(clipActive){gl.disable(gl.STENCIL_TEST);clipActive=false}
    resetStream()
  }
  function dispose(){
    if(disposed)return
    disposed=true
    if(target)target.dispose()
    gl.deleteBuffer(indexBuffer);gl.deleteBuffer(buffer);gl.deleteProgram(pr)
    memory=floats=ints=indices=null
  }
  function reserve(vertices,elements){
    if(count-base+vertices>65536){finishRange();base=count}
    if((count+vertices)*3>floats.length){
      const old=ints
      memory=new ArrayBuffer(Math.max(memory.byteLength*2,(count+vertices)*12))
      floats=new Float32Array(memory);ints=new Uint32Array(memory);ints.set(old)
    }
    if(indexCount+elements>indices.length){
      const old=indices;indices=new Uint16Array(Math.max(old.length*2,indexCount+elements));indices.set(old)
    }
    return count-base
  }
  function vertex(x,y){
    const i=count++*3
    floats[i]=x;floats[i+1]=y;ints[i+2]=col
  }
  function triangleIndices(a,b,c){
    indices[indexCount++]=a;indices[indexCount++]=b;indices[indexCount++]=c
  }
  function tri(ax,ay,bx,by,cx,cy){
    const i=reserve(3,3)
    vertex(ax,ay);vertex(bx,by);vertex(cx,cy);triangleIndices(i,i+1,i+2)
  }
  function rect(ax,ay,bx,by,cx,cy,dx,dy){
    const i=reserve(4,6)
    vertex(ax,ay);vertex(bx,by);vertex(cx,cy);vertex(dx,dy)
    triangleIndices(i,i+1,i+2);triangleIndices(i,i+2,i+3)
  }
  const sweep=[];let contours=[],active,stack=[]
  function moveTo(x,y){active=[x,y];contours.push(active)}
  function lineTo(x,y){if(!active)return moveTo(x,y);active.push(x,y)}
  function beginPath(){active=null;contours=[]}
  function closePath(){if(active)active.closed=true}
  function bezier(ax,ay,bx,by,cx,cy,dx,dy,level){
    const x=3*bx-2*ax-dx,y=3*by-2*ay-dy,u=3*cx-2*dx-ax,v=3*cy-2*dy-ay
    if(level>8||Math.max(x*x,u*u)+Math.max(y*y,v*v)<.10){lineTo(dx,dy);return}
    const abx=(ax+bx)/2,aby=(ay+by)/2,bcx=(bx+cx)/2,bcy=(by+cy)/2,cdx=(cx+dx)/2,cdy=(cy+dy)/2
    const ex=(abx+bcx)/2,ey=(aby+bcy)/2,fx=(bcx+cdx)/2,fy=(bcy+cdy)/2,mx=(ex+fx)/2,my=(ey+fy)/2
    bezier(ax,ay,abx,aby,ex,ey,mx,my,level+1);bezier(mx,my,fx,fy,cdx,cdy,dx,dy,level+1)
  }
  function bezierCurveTo(a,b,c,d,e,f){
    if(!active)moveTo(a,b)
    const n=active.length
    bezier(active[n-2],active[n-1],a,b,c,d,e,f,0)
  }
  function quadraticCurveTo(a,b,c,d){
    if(!active)moveTo(a,b)
    const n=active.length,x=active[n-2],y=active[n-1]
    bezier(x,y,x+(a-x)*2/3,y+(b-y)*2/3,c+(a-c)*2/3,d+(b-d)*2/3,c,d,0)
  }
  function sign(p){
    const n=p.length
    let a=n-4,b=n-2,dir=0
    for(let i=0;i<n;i+=2){
      const cross=(p[b]-p[a])*(p[i+1]-p[b+1])-(p[b+1]-p[a+1])*(p[i]-p[b])
      if(cross>1e-11){if(dir<0)return 0;dir=1}
      else if(cross< -1e-11){if(dir>0)return 0;dir=-1}
      a=b;b=i
    }
    return dir
  }
  function fan(p){
    const n=p.length/2
    if(n<3)return
    const i=reserve(n,(n-2)*3)
    for(let j=0;j<p.length;j+=2)vertex(p[j],p[j+1])
    for(let j=1;j<n-1;j++)triangleIndices(i,i+j,i+j+1)
  }
  function interior(p){
    if(p.length<6)return
    if(p.length<=6||sign(p))return fan(p)
    // Horizontal trapezoids implement the nonzero fill used for the subtly
    // concave hand, sole and garment silhouettes. Split a band at every
    // edge crossing so a folded, self-intersecting contour keeps its holes.
    const rows=[],edges=[]
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const x=p[j],y=p[j+1],nx=p[i],ny=p[i+1]
      if(y===ny)continue
      const low=Math.min(y,ny),high=Math.max(y,ny),slope=(nx-x)/(ny-y)
      edges.push({low,high,slope,offset:x-y*slope,dir:ny>y?1:-1})
      rows.push(low,high)
    }
    rows.sort((a,b)=>a-b)
    function band(low,high,active,remaining){
      if(high-low<1e-8)return
      const sample=(low+high)/2
      for(const edge of active)edge.x=edge.offset+sample*edge.slope
      active.sort((a,b)=>a.x-b.x)
      for(let j=1;j<active.length && remaining;j++){
        const a=active[j-1],b=active[j],cross=(b.offset-a.offset)/(a.slope-b.slope)
        if(cross>low+1e-7&&cross<high-1e-7){band(low,cross,active,remaining-1);band(cross,high,active,remaining-1);return}
      }
      let winding=0,left
      for(const edge of active){
        if(!winding)left=edge
        winding+=edge.dir
        if(!winding)rect(left.offset+low*left.slope,low,edge.offset+low*edge.slope,low,edge.offset+high*edge.slope,high,left.offset+high*left.slope,high)
      }
    }
    for(let i=1;i<rows.length;i++){
      const low=rows[i-1],high=rows[i];if(low===high)continue
      sweep.length=0
      for(const edge of edges)if(edge.low<=low && edge.high>=high)sweep.push(edge)
      band(low,high,sweep,12)
    }
  }
  const circleCache=new Map()
  function disk(x,y,r){
    const n=Math.min(128,Math.max(6,Math.ceil(Math.PI/Math.acos(1-Math.min(1,.10/r)))))
    let points=circleCache.get(n)
    if(!points){
      points=[]
      for(let i=0;i<=n;i++){const a=i*Math.PI*2/n;points.push(Math.cos(a),Math.sin(a))}
      circleCache.set(n,points)
    }
    const start=reserve(n+2,n*3)
    vertex(x,y)
    for(let i=0;i<=n*2;i+=2)vertex(x+r*points[i],y+r*points[i+1])
    for(let i=0;i<n;i++)triangleIndices(start,start+i+1,start+i+2)
  }
  // Tessellate only the outer arc between consecutive segments. A circle
  // at every vertex would redraw nearly the entire join inside the stroke.
  function roundJoin(x,y,ax,ay,bx,by,r,level=0){
    const mx=ax+bx,my=ay+by,length=Math.sqrt(mx*mx+my*my)
    if(length<1e-8){disk(x,y,r);return}
    if(level<6 && r*(1-.5*length)>.06) {
      roundJoin(x,y,ax,ay,mx/length,my/length,r,level+1)
      roundJoin(x,y,mx/length,my/length,bx,by,r,level+1)
    }else tri(x,y,x+r*ax,y+r*ay,x+r*bx,y+r*by)
  }
  function strokePath(p,r){
    const n=p.length,closed=p.closed,last=closed?n:n-2
    if(r<=0||n<4)return
    let firstX,firstY,prevX,prevY
    const join=(x,y,nx,ny)=>{
      const cross=prevX*ny-prevY*nx
      if(Math.abs(cross)<1e-7){if(prevX*nx+prevY*ny<0)disk(x,y,r);return}
      const side=cross>0?1:-1
      roundJoin(x,y,side*prevX,side*prevY,side*nx,side*ny,r)
    }
    for(let i=0;i<last;i+=2){
      const j=(i+2)%n,x=p[i],y=p[i+1],xx=p[j],yy=p[j+1],dx=xx-x,dy=yy-y
      const length=Math.sqrt(dx*dx+dy*dy)
      if(!length)continue
      const nx=dy/length,ny=-dx/length,ox=nx*r,oy=ny*r
      rect(x+ox,y+oy,xx+ox,yy+oy,xx-ox,yy-oy,x-ox,y-oy)
      if(firstX===undefined){firstX=nx;firstY=ny}
      else join(x,y,nx,ny)
      prevX=nx;prevY=ny
    }
    if(firstX===undefined)return
    if(closed)join(p[0],p[1],firstX,firstY)
    else {disk(p[0],p[1],r);disk(p[n-2],p[n-1],r)}
  }
  function fill(){
    col=color(ctx.fillStyle,ctx.globalAlpha)
    for(const p of contours)interior(p)
  }
  function stroke(){
    col=color(ctx.strokeStyle,ctx.globalAlpha)
    for(const p of contours)strokePath(p,ctx.lineWidth/2)
  }
  // A pop reuses precisely the triangles of its matching push. This avoids
  // shading the entire phone screen to clear a mask the size of a fingertip.
  function clip(){
    finishRange()
    const first=ranges.length
    mode=1;level=depth
    for(const p of contours)interior(p)
    finishRange();masks.push([first,ranges.length])
    mode=0;level=++depth
  }
  function popClip(){
    finishRange()
    const [first,end]=masks.pop()
    for(let i=first;i<end;i++){
      const mask=ranges[i]
      ranges.push({base:mask.base,start:mask.start,end:mask.end,mode:2,level:depth})
    }
    mode=0;level=--depth
  }
  function save(){stack.push([ctx.fillStyle,ctx.strokeStyle,ctx.lineWidth,ctx.globalAlpha,depth])}
  function restore(){
    const s=stack.pop()
    while(depth>s[4])popClip()
    ctx.fillStyle=s[0];ctx.strokeStyle=s[1];ctx.lineWidth=s[2];ctx.globalAlpha=s[3]
  }
  const flat=[],expanded=[]
  function mark(t) {
    const points=t.points,n=points.length
    if(t.smooth){
      beginPath();moveTo(points[0][0],points[0][1])
      for(let i=1;i<n-1;i++)quadraticCurveTo(points[i][0],points[i][1],(points[i][0]+points[i+1][0])/2,(points[i][1]+points[i+1][1])/2)
      lineTo(points[n-1][0],points[n-1][1]);if(t.fill)closePath()
      if(t.fill){ctx.fillStyle=t.fill;fill()}
      if(t.stroke){ctx.strokeStyle=t.stroke;ctx.lineWidth=t.lineWidth;stroke()}
      return
    }
    flat.length=0
    for(let i=0;i<n;i++)flat.push(points[i][0],points[i][1])
    flat.closed=!!t.fill
    if(t.fill){
      col=color(t.fill,ctx.globalAlpha)
      const direction=t.fill===t.stroke && t.lineWidth>0?sign(flat):0
      if(direction) {
        // Convex ink facets have a shared fill and edge colour. Tessellate the
        // round outer boundary in one fan instead of drawing every inside edge.
        const r=t.lineWidth/2
        expanded.length=0
        for(let i=0;i<n;i++){
          const prev=points[(i+n-1)%n],cur=points[i],next=points[(i+1)%n],cx=cur[0],cy=cur[1],
          ax=cx-prev[0],ay=cy-prev[1],bx=next[0]-cx,by=next[1]-cy,
          la=Math.sqrt(ax*ax+ay*ay),lb=Math.sqrt(bx*bx+by*by)
          if(!la||!lb)continue
          const nx=direction*ay/la,ny=-direction*ax/la,mx=direction*by/lb,my=-direction*bx/lb
          expanded.push(cx+nx*r,cy+ny*r)
          const dot=nx*mx+ny*my
          if((1-dot)*r>.11) {
            const l=Math.sqrt((nx+mx)*(nx+mx)+(ny+my)*(ny+my));if(l>.0001)expanded.push(cx+(nx+mx)/l*r,cy+(ny+my)/l*r)
          }
          expanded.push(cx+mx*r,cy+my*r)
        }
        fan(expanded);return
      }
      interior(flat)
    }
    if(t.stroke){col=color(t.stroke,ctx.globalAlpha);strokePath(flat,t.lineWidth/2)}
  }
  const ctx={beginPath,moveTo,lineTo,closePath,quadraticCurveTo,bezierCurveTo,fill,stroke,clip,save,restore,gpuMark:mark,begin,
    flush:target ? ()=>{flush();target.present(xy,rgba)} : flush,
    actorGPU:true,supersampled:!!target,lineCap:'round',lineJoin:'round',globalAlpha:1,dispose}
  return ctx
}
module.exports={makePainter}
