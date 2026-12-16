// The native HUD and the browser preview rotate this same small transparent
// layer behind the calendar. Keep gradients and sparkle geometry off the
// live canvas path; only the angle and light intensity change at runtime.
const path=require('node:path'),os=require('node:os')
const {poly,sparkle,TAU}=require('../miniprogram/scene/ink')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.cwd(),bundled]}))
const sharp=require(require.resolve('sharp',{paths:[process.cwd(),bundled]}))
const size=80,density=3,canvas=createCanvas(size*density,size*density)
const c=canvas.getContext('2d')
c.scale(density,density)
c.translate(size/2,size/2)
function glow(stops){
  const g=c.createRadialGradient(0,0,0,0,0,size/2)
  for(const [r,color] of stops)g.addColorStop(r,color)
  return g
}
c.fillStyle=glow([[0,'#ffad22'],[.56,'#ffc038'],[.74,'rgba(255,173,36,.46)'],[1,'rgba(255,181,55,0)']])
c.fillRect(-40,-40,80,80)
const gold=glow([[0,'#ffe083'],[.73,'#ffc039'],[.96,'#ffab19'],[1,'rgba(255,173,25,0)']])
const sun=glow([[0,'#fffbb1'],[.73,'#fffddd'],[.94,'#ffe981'],[1,'rgba(255,227,82,0)']])
c.rotate(-.13)
for(let i=0;i<6;i++){
  poly(c,[[0,0],[31,-5.4],[39.9,-.8],[31,5.4]],gold,null)
  poly(c,[[0,0],[31,-3.65],[39.5,-.8],[31,3.65]],sun,null)
  c.save()
  c.rotate(.46)
  poly(c,[[0,0],[29,-2.7],[35.2,0],[29,2.7]],gold,null)
  poly(c,[[0,0],[29,-1.54],[34.5,0],[29,1.54]],sun,null)
  c.rotate(.28)
  sparkle(c,34.8,0,3.45,'#fffdd2','#fba91d')
  c.restore()
  c.rotate(TAU/6)
}
const target=path.resolve(__dirname,'../miniprogram/assets/controls/calendar-rays.png')
sharp(canvas.toBuffer('image/png')).png({palette:true,colours:128,dither:.15})
  .toFile(target).then(()=>console.log(target)).catch(err=>{console.error(err);process.exitCode=1})
