const test=require('node:test')
const assert=require('node:assert/strict')
const {stitch,guide}=require('../miniprogram/scene/period-stitch')

// Intentionally no native dash, ellipse, clip, gradient, roundRect or Path2D.
function trace(){
  const stack=[],fills=[],strokes=[],positions=[]
  let points=[]
  const c={
    globalAlpha:.8,matrix:[1,0,0,1,0,0],
    save(){stack.push({matrix:this.matrix,globalAlpha:this.globalAlpha})},
    restore(){assert.ok(stack.length);Object.assign(this,stack.pop())},
    translate(x,y){
      const [a,b,d,e,u,v]=this.matrix
      this.matrix=[a,b,d,e,u+a*x+d*y,v+b*x+e*y]
      positions.push([x,y])
    },
    scale(x,y){
      const [a,b,d,e,u,v]=this.matrix
      this.matrix=[a*x,b*x,d*y,e*y,u,v]
    },
    rotate(t){
      const [a,b,d,e,u,v]=this.matrix,s=Math.sin(t),k=Math.cos(t)
      this.matrix=[a*k+d*s,b*k+e*s,d*k-a*s,e*k-b*s,u,v]
    },
    beginPath(){points=[]},
    closePath(){},
    arc(x,y,r){plot(x-r,y-r,x+r,y+r)},
    moveTo:plot,lineTo:plot,bezierCurveTo:plot,quadraticCurveTo:plot,
    fill(){fills.push(snapshot(this.fillStyle))},
    stroke(){strokes.push({...snapshot(this.strokeStyle),width:this.lineWidth})}
  }
  function plot(...args){
    const [a,b,d,e,u,v]=c.matrix
    for(let i=0;i<args.length;i+=2){
      const x=args[i],y=args[i+1]
      points.push([a*x+d*y+u,b*x+e*y+v])
    }
  }
  function snapshot(style){
    assert.ok(c.globalAlpha>0 && c.globalAlpha<=.8)
    assert.ok(points.length && points.every(p=>p.every(Number.isFinite)))
    return {style,alpha:c.globalAlpha,points,matrix:c.matrix}
  }
  function check(){
    assert.equal(stack.length,0)
    assert.deepEqual(c.matrix,[1,0,0,1,0,0])
    assert.equal(c.globalAlpha,.8)
  }
  return {c,fills,strokes,positions,check}
}
const reds=['#ffa1ad','#ff4258','#a7223c']
const materials=['felt','ink','ceramic','pixel','gold']
function sample(n,h,material,lift=0,dx=0,dy=0){
  const t=trace()
  stitch(t.c,130,140,100,0,n,h,lift,dx,dy,material)
  t.check()
  return t
}

test('unfilled patch, amount only and colour only remain distinct from a complete entry',()=>{
  for(const material of materials){
    const emptyAlpha=n=>sample(n,0,material).strokes.find(s=>s.style==='#be8379').alpha
    assert.ok(emptyAlpha(0)<emptyAlpha(1))
  }
  for(const material of materials)for(let n=0;n<=3;n++)for(let h=0;h<=3;h++){
    const {fills,strokes}=sample(n,h,material)
    assert.equal(fills.some(s=>s.style==='#ffedd1'),material==='felt')
    const count=strokes.filter(s=>s.style===(h?reds[h-1]:'#be8379')).length
    assert.equal(count,Math.max(n,1))
    const beads=fills.filter(s=>reds.includes(s.style))
    assert.equal(beads.length,h?n:0)
    if(h && n)assert.equal(beads[0].style,reds[h-1])
    if(h && n===2){
      assert.ok(beads[0].matrix[4]<130 && beads[1].matrix[4]>130)
      assert.equal(beads[0].matrix[0],beads[1].matrix[0])
    }
    if(h && n===3){
      const [left,right,front]=beads.map(s=>s.matrix)
      assert.ok(left[4]<front[4] && front[4]<right[4])
      assert.ok(front[0]>left[0] && front[0]>right[0])
    }
    assert.ok(fills.length+strokes.length<30)
  }
})

test('fractional drags preview the next drop and thread colour continuously',()=>{
  let lastX=130
  for(let i=0;i<=120;i++){
    const n=i/40
    const {fills}=sample(n,2)
    const right=fills.filter(f=>f.style===reds[1]).map(f=>f.matrix[4])
    const x=right.length ? Math.max(...right) : 130
    assert.ok(x>=lastX && x-lastX<1)
    lastX=x
  }
  for(const color of [1.5,2.5]){
    const {fills}=sample(1,color)
    assert.ok(fills.some(s=>s.style.startsWith('rgb(') && !s.style.includes('NaN')))
  }
})

test('the backing, shadow and stitches stay fixed while the drops follow a swipe or cue',()=>{
  function backing(...gesture){
    const t=trace()
    stitch(t.c,120,130,74,.36,2.5,1.5,...gesture)
    t.check()
    return [t.fills.slice(0,2),t.strokes.slice(0,7)]
  }
  const idle=backing()
  const [a,b,,,x,y]=idle[0][1].matrix
  assert.deepEqual([x,y],[120,130])
  assert.ok(Math.abs(a-.74*Math.cos(.36))<1e-6 && Math.abs(b-.74*Math.sin(.36))<1e-6)
  assert.deepEqual(backing(1,12,-10),idle)
  assert.deepEqual(backing(.73,-10,8),idle)
  for(const material of materials){
    function front(lift,dx,dy){
      return sample(3,2,material,lift,dx,dy).fills.filter(f=>f.style===reds[1]).at(-1).matrix
    }
    const rest=front(0,0,0)
    for(const d of [-1,1]){
      const held=front(1,d*12,d*10)
      const release=front(.5,d*6,d*5)
      for(const i of [4,5]){
        assert.ok((held[i]-release[i])*d>0 && (release[i]-rest[i])*d>0)
        assert.ok(Math.abs(held[i]-rest[i])<3)
      }
      assert.deepEqual(front(1,d*120,d*100),held)
      assert.deepEqual(front(0,0,0),rest)
    }
  }
})

test('each surface uses the same drop dimensions and leaves the rest of the object clear',()=>{
  for(const n of [1,2,3]){
    const expected=sample(n,2).fills.filter(f=>f.style===reds[1]).map(f=>f.matrix)
    for(const material of materials){
      const {fills,strokes}=sample(n,2,material)
      const drops=fills.filter(f=>f.style===reds[1])
      assert.deepEqual(drops.map(f=>f.matrix),expected)
      const xs=drops.flatMap(f=>f.points.map(p=>p[0]))
      const span=Math.max(...xs)-Math.min(...xs)
      assert.ok(Math.abs(span-[0,30,62,81][n])<1)
      if(material!=='felt')for(const mark of [...fills,...strokes]){
        // Includes the curved shadow's control point at 31 + 21 * .64.
        assert.ok(mark.points.every(([x,y])=>Math.abs(x-130)<45 && Math.abs(y-140)<32))
      }
    }
  }
})

test('ink stays flat, ceramic has a contrasting rim, and gold thread follows the droplet',()=>{
  const ink=sample(1,1,'ink'),ceramic=sample(1,1,'ceramic'),gold=sample(1,1,'gold')
  for(const surface of [ceramic,gold]){
    const rim=surface.strokes[0]
    assert.ok(rim.width>ink.strokes[0].width && rim.style!==reds[0])
    assert.deepEqual(rim.points,ink.strokes[0].points)
    assert.ok(surface.fills.length>ink.fills.length)
  }
  assert.ok(gold.strokes.some(s=>s.style==='#fff8bb' && s.points.length>16))
  const pixel=sample(3,1,'pixel',1,12,0)
  for(const {points} of [...pixel.fills,...pixel.strokes]){
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1]
      assert.ok(x===points[i][0] || y===points[i][1],'pixel edges stay square during a drag')
    }
  }
})

test('gesture cue follows both axes and stays below the droplets within a compact screen',()=>{
  for(const width of [44,56,70,94])for(const vertical of [false,true]){
    const starts=[]
    for(const step of [-1,-.5,0,.5,1]){
      const t=trace()
      guide(t.c,0,0,width,{vertical,x:14*step,y:11*step,pulse:Math.abs(step),alpha:.82})
      t.check()
      starts.push(t.positions[0])
      for(const event of [...t.fills,...t.strokes])for(const [,y] of event.points){
        assert.ok(y>=.24*width && y<=1.65*width,'cue y '+y+' for width '+width)
      }
    }
    const axis=vertical?1:0
    for(let i=1;i<starts.length;i++){
      assert.ok(starts[i][axis]>starts[i-1][axis])
      assert.equal(starts[i][1-axis],starts[i-1][1-axis])
    }
  }
  const t=trace()
  guide(t.c,0,0,70,null)
  guide(t.c,0,0,70,{vertical:false,pulse:1,alpha:0})
  stitch(t.c,0,0,0)
  assert.equal(t.fills.length+t.strokes.length,0)
  t.check()
})
