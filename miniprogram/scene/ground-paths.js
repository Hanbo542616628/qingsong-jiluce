const {ProjectedPlane}=require('./plane')

// Projecting the controls of a beach or dune as a single cubic lets the
// distant end pull the near edge off the floor. Split long spans once in
// world space (de Casteljau). A short, native Bézier keeps its smooth edge.
const span=42
function quadratic(p,x,z,a,b,u,v){
  if(Math.max(x,a,u)-Math.min(x,a,u)<=span && Math.max(z,b,v)-Math.min(z,b,v)<=span){
    p.ops.push(3);p.points.push(a,b,u,v)
    return
  }
  p.split=true
  const l=(x+a)/2,m=(z+b)/2,r=(a+u)/2,s=(b+v)/2
  const h=(l+r)/2,k=(m+s)/2
  quadratic(p,x,z,l,m,h,k)
  quadratic(p,h,k,r,s,u,v)
}
function cubic(p,x,z,a,b,c,d,u,v){
  if(Math.max(x,a,c,u)-Math.min(x,a,c,u)<=span && Math.max(z,b,d,v)-Math.min(z,b,d,v)<=span){
    p.ops.push(4);p.points.push(a,b,c,d,u,v)
    return
  }
  p.split=true
  const l=(x+a)/2,m=(z+b)/2,r=(c+u)/2,s=(d+v)/2
  const la=(l+(a+c)/2)/2,lb=(m+(b+d)/2)/2,rc=(r+(a+c)/2)/2,rd=(s+(b+d)/2)/2
  const h=(la+rc)/2,k=(lb+rd)/2
  cubic(p,x,z,l,m,la,lb,h,k)
  cubic(p,h,k,rc,rd,r,s,u,v)
}

// Walk a filled contour starting at its closing edge. Keep every on-screen
// curve intact. Only a short span passing through the near plane, well below
// the phone frame, needs its crossing replaced by a clipped chord.
function drawCut(ctx,cam,p,screen,point){
  const near=.84/cam.lens,v=p.points
  let a=v.length-2,da=cam.depth(v[a],0,v[a+1]),started=false
  for(let j=0;j<p.ops.length;j++){
    const op=p.ops[j]
    if(!op)break
    const b=j===0 ? 0 : a+2*(op-1)
    const db=cam.depth(v[b],0,v[b+1])
    const crossing=(da<=near)!==(db<=near)
    if(crossing){
      const t=(near-da)/(db-da)
      cam.projectWithScale(point,v[a]+(v[b]-v[a])*t,0,v[a+1]+(v[b+1]-v[a+1])*t)
      if(!started){ctx.beginPath();ctx.moveTo(point[0],point[1]);started=true}
      else ctx.lineTo(point[0],point[1])
    }
    if(db<=near){
      if(!started){ctx.beginPath();ctx.moveTo(screen[b],screen[b+1]);started=true}
      else if(crossing || op<=2)ctx.lineTo(screen[b],screen[b+1])
      else if(op===3)ctx.quadraticCurveTo(screen[b-2],screen[b-1],screen[b],screen[b+1])
      else ctx.bezierCurveTo(screen[b-4],screen[b-3],screen[b-2],screen[b-1],screen[b],screen[b+1])
    }
    a=b;da=db
  }
  if(started){ctx.closePath();ctx.fillStyle=p.fill;ctx.fill()}
}

// Bake local translations, rotations and ellipse arcs into world-space
// paths once. Keep the original curves, paint order and stroke widths. The
// eye still projects every visible control point at the display cadence.
function recordFloor(paint) {
  const paths=[]
  let path
  const sink={
    save(){},restore(){},
    beginPath(){path={ops:[],points:[]};paths.push(path)},
    closePath(){path.ops.push(0)},
    moveTo(x,y){path.ops.push(1);path.points.push(x,y)},
    lineTo(x,y){path.ops.push(2);path.points.push(x,y)},
    quadraticCurveTo(a,b,x,y){
      const v=path.points
      quadratic(path,v[v.length-2],v[v.length-1],a,b,x,y)
    },
    bezierCurveTo(a,b,c,d,x,y){
      const v=path.points
      cubic(path,v[v.length-2],v[v.length-1],a,b,c,d,x,y)
    },
    fill(){path.fill=this.fillStyle},
    stroke(){path.stroke=this.strokeStyle;path.width=this.lineWidth}
  }
  const flat={k:1,projectWithScale(out,x,y,z){out[0]=x;out[1]=z;return 1}}
  paint(new ProjectedPlane(sink,flat,[0,0,0],[1,0,0],[0,0,1]))
  // Both planks and large curved fills can pass behind the eye. An implicit
  // closing edge (fill without closePath) needs exactly the same treatment.
  for(const p of paths){
    if(!p.fill || p.stroke || p.ops[0]!==1 || p.ops.includes(1,1))continue
    p.clip=p.split || p.ops.slice(1).every(op=>op===2 || op===0)
  }
  const screen=new Float64Array(Math.max(...paths.map(p=>p.points.length)))
  const point=[0,0]
  return function draw(ctx,cam) {
    const right=cam.w,bottom=cam.h,limit=cam.lens ? cam.k/.16 : Infinity
    for(let i=0;i<paths.length;i++){
      const p=paths[i],v=p.points
      let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,scale,cut=false
      for(let j=0;j<v.length;j+=2){
        scale=cam.projectWithScale(point,v[j],0,v[j+1])
        if(scale>limit && p.clip)cut=true
        const x=screen[j]=point[0],y=screen[j+1]=point[1]
        if(x<minX)minX=x
        if(x>maxX)maxX=x
        if(y<minY)minY=y
        if(y>maxY)maxY=y
      }
      // A Bezier cannot leave its control hull. Reject the entire mark
      // before crossing the native canvas bridge, including its round caps.
      const width=p.stroke ? p.width*scale : 0,pad=width*.5+2
      if(cut){
        drawCut(ctx,cam,p,screen,point)
        continue
      }
      if(maxX< -pad || minX>right+pad || maxY< -pad || minY>bottom+pad)continue
      ctx.beginPath()
      let k=0
      for(let j=0;j<p.ops.length;j++)switch(p.ops[j]){
        case 0:ctx.closePath();break
        case 1:ctx.moveTo(screen[k++],screen[k++]);break
        case 2:ctx.lineTo(screen[k++],screen[k++]);break
        case 3:ctx.quadraticCurveTo(screen[k++],screen[k++],screen[k++],screen[k++]);break
        case 4:ctx.bezierCurveTo(screen[k++],screen[k++],screen[k++],screen[k++],screen[k++],screen[k++]);break
      }
      if(p.fill){ctx.fillStyle=p.fill;ctx.fill()}
      if(p.stroke){ctx.strokeStyle=p.stroke;ctx.lineWidth=width;ctx.stroke()}
    }
  }
}

// A swipe shows two adjacent floors. Bound the cache to those two even
// when a user cycles through all locations without leaving the page.
let active,previous
function paintFloor(ctx,cam,paint) {
  if(!active || active.paint!==paint){
    const next=previous && previous.paint===paint ? previous : {paint,draw:recordFloor(paint)}
    previous=active
    active=next
  }
  ctx.save()
  active.draw(ctx,cam)
  ctx.restore()
}
module.exports={paintFloor,recordFloor}
