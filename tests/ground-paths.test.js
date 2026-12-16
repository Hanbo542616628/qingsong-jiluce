const test=require('node:test')
const assert=require('node:assert/strict')
const {recordFloor}=require('../miniprogram/scene/ground-paths')
const {ground,oval,poly,path}=require('../miniprogram/scene/ink')
const {shot,projection}=require('../miniprogram/scene/camera')
const {floor}=require('../miniprogram/scene/themed-ground')

function trace(){
  const marks=[]
  const ctx={marks,save(){},restore(){}}
  for(const key of ['beginPath','closePath','moveTo','lineTo','quadraticCurveTo','bezierCurveTo','fillRect'])
    ctx[key]=(...args)=>marks.push([key,...args])
  ctx.fill=()=>marks.push(['fill',ctx.fillStyle])
  ctx.stroke=()=>marks.push(['stroke',ctx.strokeStyle,ctx.lineWidth])
  return ctx
}
function view(progress){
  const f={width:390,height:844,phase:'exit',progress}
  return projection(shot(f).cam,f.width,f.height)
}

test('recorded ground retains the original projected curves, stroke scale and live camera',()=>{
  function art(g){
    g.save();g.translate(0,194);g.rotate(.34);g.scale(.86,1.18)
    oval(g,4,6,4,2,'#fd0','#654',1.25)
    path(g,['M',0,0,'Q',-8,6,-4,14,'C',-3,16,-6,11,0,0,'Z'],'#998',null)
    g.restore()
  }
  const cached=recordFloor(art)
  for(const q of [0,.05,.09,.125,.175,.35,.425,.46]){
    const a=trace(),b=trace(),cam=view(q)
    ground(a,cam,0,art)
    cached(b,cam)
    // Precomputing the affine factor changes the multiplication order
    // of stroke widths by up to one floating-point rounding step.
    const normalized=marks=>marks.map(mark=>mark.map(v=>typeof v==='number' ? v.toFixed(10) : v))
    assert.deepEqual(normalized(b.marks),normalized(a.marks))
  }
})

test('culling considers the entire control hull and keeps paint visible through the edge',()=>{
  const cam={w:390,h:844,projectWithScale(out,x,y,z){out[0]=x;out[1]=z;return 1}}
  const cached=recordFloor(g=>{
    poly(g,[[-100,4],[-90,3],[-95,21]],'hidden',null)
    path(g,['M',-5,4,'Q',40,7,-5,24],null,'curved',1)
    path(g,['M',-4,4,'L',-4,24],null,'thick',10)
  })
  const c=trace()
  cached(c,cam)
  assert.deepEqual(c.marks.filter(m=>m[0]==='stroke' || m[0]==='fill'),
    [['stroke','curved',1],['stroke','thick',10]])
})

test('long floor seams are cut in world space before crossing the eye',()=>{
  const ctx=trace()
  const cam=projection({a:Math.PI/2,tilt:0,roll:0,x:0,y:30,z:0,k:1,lens:.01,center:.5},390,844)
  const cached=recordFloor(g=>{
    poly(g,[[-200,9],[300,9],[300,11],[-200,11]],'seam',null)
    poly(g,[[110,9],[300,9],[300,11],[110,11]],'behind',null)
  })
  cached(ctx,cam)
  assert.deepEqual(ctx.marks.filter(m=>m[0]==='fill'),[['fill','seam']])
  const vertices=ctx.marks.filter(m=>m[0]==='lineTo' || m[0]==='moveTo')
  assert.equal(vertices.length,4)
  for(const [x,z] of [[-200,9],[84,9],[84,11],[-200,11]]){
    const [u,v]=cam.p(x,0,z)
    assert.ok(vertices.some(([,a,b])=>Math.hypot(a-u,b-v)<1e-6))
  }
})

test('shore and dune curves keep their visible edge when the far end passes the eye',()=>{
  const cam=projection({a:Math.PI/2,tilt:0,roll:0,x:0,y:95,z:0,k:2,lens:.01,center:.5},390,844)
  function at(points,t){
    if(points.length===1)return points[0]
    return at(points.slice(1).map(([x,y],i)=>[
      points[i][0]*(1-t)+x*t,points[i][1]*(1-t)+y*t]),t)
  }
  for(const controls of [[[-200,-30],[-80,90],[210,-60]],[[-200,-30],[-110,71],[44,-90],[210,10]]]){
    const c=trace(),op=controls.length===3?'quadraticCurveTo':'bezierCurveTo'
    const draw=recordFloor(g=>{
      g.beginPath();g.moveTo(...controls[0]);g[op](...controls.slice(1).flat())
      g.lineTo(220,110);g.lineTo(-200,110)
      g.fillStyle='shore';g.fill() // implicit closing edge
    })
    draw(c,cam)
    const samples=[]
    let start
    for(const [kind,...v] of c.marks){
      if(kind==='moveTo')start=v
      else if(kind===op){
        const part=[start]
        for(let i=0;i<v.length;i+=2)part.push([v[i],v[i+1]])
        for(let i=0;i<=128;i++)samples.push(at(part,i/128))
        start=part.at(-1)
      }
    }
    assert.ok(samples.length>128)
    for(let i=0;i<=45;i++){
      const [x,z]=at(controls,i/100),[u,v]=cam.p(x,0,z)
      assert.ok(samples.some(([a,b])=>Math.hypot(u-a,v-b)<.75),'edge slipped at '+i)
    }
    const nearY=cam.p(84,0,0)[1]
    assert.ok(c.marks.some(([kind,x,y])=>kind==='lineTo' && Math.abs(y-nearY)<1e-6))
  }
})

test('all floors remain finite through the lean and pivot, including a seated room switch',()=>{
  for(const progress of [0,.06,.125,.16,.425,.48,.5,.53,.55,.58,.615]){
    const cam=view(progress)
    for(let id=0;id<require('../miniprogram/scene/rooms').names.length;id++){
      const c=trace()
      floor(c,cam,id,2.8)
      assert.ok(c.marks.length)
      for(const mark of c.marks)for(const value of mark)
        if(typeof value==='number')assert.ok(Number.isFinite(value),id+' / '+progress)
    }
  }
})
