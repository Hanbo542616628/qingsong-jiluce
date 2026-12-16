const test=require('node:test')
const assert=require('node:assert/strict')
const {ProjectedPlane}=require('../miniprogram/scene/plane')

test('a wall finish crossing the near plane ends at its intersection with the wall',()=>{
  const polygons=[]
  let path=[]
  const ctx={
    beginPath(){path=[]}, moveTo(x,y){path.push([x,y])}, lineTo(x,y){path.push([x,y])},
    closePath(){}, fill(){polygons.push(path)}
  }
  const cam={
    k:1,lens:.01,depth:(x,y,z)=>z,
    scaleAt:(x,y,z)=>1/Math.max(.15,1-.01*z),
    p(x,y,z){const scale=this.scaleAt(x,y,z);return [x*scale,y*scale]}
  }
  const wall=new ProjectedPlane(ctx,cam,[0,0,70],[1,0,0],[0,1,1])
  wall.translate(-5,0)
  wall.fillRect(0,0,10,30)
  wall.fillRect(0,18,10,12)
  assert.equal(polygons.length,1,'the second band is entirely behind the near plane')
  const points=polygons[0].map(p=>p.map(v=>Math.round(v*100)/100)).sort((a,b)=>a[1]-b[1]||a[0]-b[0])
  // The wall hits the near plane at y=14, z=84. Its visible far edge is at z=70.
  assert.deepEqual(points,[[-16.67,0],[16.67,0],[-31.25,87.5],[31.25,87.5]])
})

test('turning past a wall skips fully offscreen paint while a panel spanning the viewport still draws',()=>{
  const {projection}=require('../miniprogram/scene/camera')
  const cam=projection({a:0,tilt:0,roll:0,x:0,y:0,z:0,k:1,lens:1/200,center:.5},100,100)
  let paths=0,fills=0
  const ctx={beginPath(){paths++},moveTo(){},lineTo(){},closePath(){},fill(){fills++}}
  const wall=new ProjectedPlane(ctx,cam,[0,0,0],[1,0,0],[0,-1,0])
  for(const [x,y] of [[60,0],[-71,0],[0,60],[0,-71]])wall.fillRect(x,y,10,10)
  assert.equal(paths,0)
  wall.fillRect(-60,-60,120,120)
  wall.fillRect(49,-10,20,20)
  assert.equal(fills,2)
})
