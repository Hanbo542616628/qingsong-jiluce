// The embroidery, expressions and light are anchored in the original portrait
// coordinates. None of these layers scales or distorts the underlying scene.
const {ease,oval,path}=require('../scene/ink')
const {breeze}=require('../scene/period-weather')

// patch = [centre x, centre y, local angle, surface]. These are measurements
// of the actual object in its illustration. Size is set once by the viewport.
const models=[
  {patch:[447,1127,0,'ink'],eyes:[[333,725,36],[553,671,35]],slope:-.26,
    fur:['#e9b580','#f7cb96'],lip:[460,729,43,15,'#f0bd87'],seam:'#713616'},
  {patch:[440,1086,0,'ink'],eyes:[[487,589,53],[629,688,42]],slope:.61,
    fur:['#ffbc68','#ffba69'],lip:[523,691,49,15,'#ffcc8d'],seam:'#864021',sleep:true},
  {patch:[442,1062,0,'ceramic'],eyes:[[347,611,30],[574,556,30]],slope:-.235,
    fur:['#a14818','#ab5827'],lip:[525,660,56,30,'#e39e61'],seam:'#45210e',corner:true},
  {patch:[446,1065,-.045,'gold'],eyes:[[348,747,53],[573,634,49]],slope:-.47,
    fur:['#fac493','#ffd0a2'],lip:[486,731,49,16,'#ffd39e'],seam:'#8f4a20',sleep:true},
  {patch:[455,1091,0,'ink'],eyes:[[344,737,37],[580,708,37]],slope:-.125,
    fur:['#fdc891','#efab67'],lip:[476,799,41,12,'#edb476'],seam:'#663317'},
  {patch:[456,1096,0,'ink'],eyes:[[300,735,64],[583,687,58]],slope:-.16,
    fur:['#dbb49a','#ffdab4'],lip:[458,787,81,19,'#d2aa8e'],seam:'#633b2b',sleep:true,naturalBrow:true},
  {patch:[423,1035,0,'gold'],eyes:[[211,762,63],[454,694,58]],slope:-.28,
    fur:['#5166c3','#4047a4'],lip:[334,755,52,24,'#9e86c4'],seam:'#24163f',sleep:true},
  {patch:[446,1024,0,'ink'],eyes:[[341,715,46],[553,713,45]],slope:0,
    fur:['#ffdfc3','#ffdfc0'],seam:'#5c352c'},
  {patch:[445,1096,0,'pixel'],eyes:[[409,790],[561,790]],pixel:true,sleep:true,seam:'#462238'},
  {patch:[444,1161,0,'pixel'],eyes:[[345,682],[558,674]],pixel:true,seam:'#432539'}
]

// Soft, local lids let us blink and squint over the glass eyes, while leaving
// every surrounding wool fibre, ear, paw and whisker in its original place.
function lid(c,x,y,rx,ry,tone,alpha){
  if(alpha<.01)return
  c.save()
  c.translate(x,y)
  c.scale(rx,ry)
  c.globalAlpha*=alpha
  const wash=c.createRadialGradient && c.createRadialGradient(0,0,0,0,0,1)
  if(wash && wash.addColorStop){
    wash.addColorStop(.59,tone)
    const v=parseInt(tone.slice(1),16)
    wash.addColorStop(1,'rgba('+(v>>16)+','+((v>>8)&255)+','+(v&255)+',0)')
  }
  oval(c,0,0,1,1,wash || tone)
  c.restore()
}
function seam(c,d,tone,weight){
  path(c,d,null,'rgba(101,39,12,.17)',weight+4)
  path(c,d,null,tone,weight)
}
// The alarm cat has straight sleeping lids, and the corgi has open eyes.
// Keep each change on the pixel grid, with the nose and whiskers exposed.
function pixelFace(c,m,t,worry,frown,wince,shut){
  const squeeze=m.sleep?frown:Math.max(shut,wince)
  for(let i=0;i<2;i++){
    const [x,y]=m.eyes[i]
    c.save()
    c.translate(x,y);c.scale(i?1:-1,1)
    if(squeeze>.01){
      c.save()
      c.globalAlpha*=squeeze
      if(m.sleep){
        c.fillStyle='#ffdbaf'
        c.fillRect(-48,-6,96,16)
      }else{
        lid(c,0,0,52,61,'#ff9f53',1)
      }
      c.fillStyle=m.seam
      for(let j=0;j<4;j++){
        const x=-28+j*14
        c.fillRect(x,2-j*5,15,8)
      }
      if(wince>0){
        c.globalAlpha*=wince
        for(let j=0;j<4;j++)c.fillRect(-28+j*14,2+j*4,15,8)
      }
      c.restore()
    }
    if(worry>0){
      c.globalAlpha*=worry
      c.fillStyle=m.seam
      for(let j=0;j<3;j++)c.fillRect(-25+16*j,(m.sleep?-33:-61)+j*6,17,8)
    }
    c.restore()
  }
  if(!m.sleep && frown>.01){
    c.save()
    c.globalAlpha*=frown
    lid(c,459,765,110,63,'#ffdbaf',1)
    lid(c,391,737,21,22,'#ffdbaf',1)
    lid(c,525,732,21,22,'#ffdbaf',1)
    c.fillStyle=m.seam
    c.fillRect(454,715,9,32)
    c.fillRect(443,743,31,8)
    for(const x of [433,473])c.fillRect(x,748,11,8)
    for(const x of [425,484])c.fillRect(x,754,9,9)
    c.restore()
  }
  if(wince>.01){
    c.save()
    c.globalAlpha*=wince
    c.translate(m.eyes[0][0]-35,m.eyes[0][1]+29+Math.round(1.3*Math.sin(t*3))*4)
    c.fillStyle='#75bdde'
    c.fillRect(-4,0,8,25);c.fillRect(-10,8,20,14)
    c.fillStyle='#e2f6ff';c.fillRect(-6,11,6,6)
    c.restore()
  }
}
function expression(c,m,t,stress,burst){
  // The relaxed illustration is level one. Missing records share that pose,
  // including its idle blink, without creating a fourth facial expression.
  const worry=ease(1,1.72,stress)
  const frown=ease(1.1,1.8,stress)
  const wince=ease(2,3,stress)
  const beat=t%5.6
  const shut=m.sleep?0:Math.max(ease(3,3.09,beat)*(1-ease(3.12,3.25,beat)),burst*.9)
  if(worry+shut<.001)return
  if(m.pixel)return pixelFace(c,m,t,worry,frown,wince,shut)
  for(let i=0;i<2;i++){
    const [x,y,r]=m.eyes[i],sgn=i?1:-1
    c.save()
    c.translate(x,y);c.rotate(m.slope)
    c.scale(sgn,1)
    // The owl keeps its beak. Its middle expression is a soft blink.
    const squeeze=Math.max(shut,wince,m.sleep || !m.lip?frown:0)
    if(squeeze>.005){
      lid(c,0,0,1.7*r,(m.sleep ? .88 : 1.67)*r,m.fur[i],ease(0,.54,squeeze))
      c.save();c.globalAlpha*=ease(.13,.75,squeeze)
      const k=Math.max(30,r*.79)
      // Bend a closed eyelid into a squint, then fade in the lower crease.
      const corner=-4+9*wince
      seam(c,['M',-k,corner,'Q',-k*.25*wince,18*(1-wince),k,-4-10*wince],m.seam,8)
      if(wince>0){
        c.globalAlpha*=wince
        seam(c,['M',-k,corner,'Q',k*.18,6,k,6+9*wince],m.seam,8)
      }
      c.restore()
    }
    if(worry>0 && !m.naturalBrow){
      c.globalAlpha*=worry
      const high=-(r+14)-4*Math.sin(2.1*t)
      seam(c,['M',-28,high-10,'Q',-15,high+7,27,high+14],m.seam,7)
    }
    c.restore()
  }
  if(m.lip && frown>.01){
    const [x,y,w,h,tone]=m.lip
    c.save()
    c.translate(x,y);c.rotate(m.slope)
    lid(c,0,0,w*1.58,h*1.74,tone,ease(0,.6,frown))
    if(m.corner)lid(c,45,-18,23,22,tone,frown)
    c.globalAlpha*=ease(.23,1,frown)
    const k=Math.min(32,w*.58)
    seam(c,['M',-k,9,'Q',-k*.55,-4-wince*10,0,-1,'Q',.48*k,-6-wince*11,k,9],m.seam,7)
    c.restore()
  }
  if(wince>.01){
    const [x,y,r]=m.eyes[0]
    c.save()
    c.globalAlpha*=wince
    c.translate(x-r*1.34,y+r*.94+5*Math.sin(t*2.8))
    path(c,['M',0,-14,'Q',-21,18,0,18,'Q',21,18,0,-14],'#b7e3e9','#864734',2.8)
    oval(c,-3,5,2.5,4,'#fff7e9')
    c.restore()
  }
}
function render(c,id,frame){
  const m=models[id]
  breeze(c,id,frame.time)
  expression(c,m,frame.time,frame.pain,frame.burst)
  return m.patch
}
module.exports={render}
