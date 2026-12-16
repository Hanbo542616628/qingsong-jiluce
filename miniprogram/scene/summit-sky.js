const { clamp, ease, path } = require('./ink')

// Silhouettes and interior scallops share a light direction, from upper right.
// Each bank reuses the three painted clouds at a different depth and wind speed.
const outline = ['M',2,86,'Q',3,76,19,74,'Q',18,65,32,63,'Q',29,49,44,43,
  'Q',50,39,58,41,'C',57,25,71,18,85,23,'C',88,8,102,2,116,6,
  'Q',129,8,134,19,'Q',150,11,160,24,'Q',179,18,184,39,
  'C',197,31,213,40,212,53,'Q',226,48,231,65,'Q',246,64,248,74,
  'Q',252,75,254,83,'Q',244,90,221,90,'Q',209,96,182,94,
  'Q',160,103,142,96,'Q',122,104,100,97,'Q',75,103,61,95,'Q',23,99,2,86,'Z']
const underside = ['M',5,82,'Q',20,84,32,77,'Q',48,81,60,70,'Q',65,56,83,59,
  'Q',93,61,97,71,'Q',111,77,121,68,'Q',124,51,142,51,'Q',155,50,163,61,
  'Q',178,58,184,70,'Q',200,75,210,65,'Q',220,62,226,70,
  'Q',236,72,243,67,'L',258,89,'L',253,105,'L',0,105,'Z']
const topLight = ['M',33,61,'Q',34,41,56,44,'Q',60,46,64,47,
  'Q',60,30,75,26,'Q',83,23,90,29,'C',91,11,107,3,120,11,
  'Q',129,15,131,25,'Q',144,17,154,27,'Q',163,35,162,41,
  'Q',164,29,175,34,'Q',169,18,151,19,'L',143,14,'L',121,-2,'L',83,4,
  'L',54,25,'L',34,39,'Z']
const wisps = ['M',11,84,'Q',27,79,41,81,'Q',33,84,11,84,'Z',
  'M',67,72,'Q',73,59,85,63,'Q',77,61,67,72,'Z','M',139,55,'Q',153,48,163,63,
  'Q',154,54,139,55,'Z','M',178,78,'Q',192,83,205,74,'Q',197,85,178,78,'Z']
const cloudTones = [
  ['#9cd8d8','#c6e5de','#86c2cd','#73b1c8'],
  ['#d3e9e3','#f4efd8','#a8d4d6','#97bdcd'],
  ['#fbf3d9','#fffbdf','#cee4df','#adcbd6']
]
const cloudWidth=256,cloudHeight=106,density=2
function paintCloud(c,depth) {
  const [body,lit,shade,base]=cloudTones[depth]
  c.save()
  path(c,outline,body,null)
  c.clip()
  path(c,underside,shade,null)
  path(c,topLight,lit,null)
  path(c,wisps,lit,null)
  path(c,['M',0,85,'Q',30,91,52,85,'Q',83,97,111,87,'Q',135,92,155,85,
    'Q',187,93,205,83,'Q',229,88,254,78,'L',257,109,'L',0,109,'Z'],base,null)
  c.restore()
}

const skies=new WeakMap()
function prepare(c,w,h,makeCanvas) {
  const old=skies.get(c)
  if(old && old.w===w && old.h===h && (!makeCanvas || old.atlasTried))return old
  const air=c.createLinearGradient(0,0,w*.13,h)
  air.addColorStop(0,'#20577e');air.addColorStop(.34,'#267e9e')
  air.addColorStop(.66,'#43a5b5');air.addColorStop(1,'#b4dcd3')
  const sky={w,h,air,atlas:old && old.atlas,atlasTried:old && old.atlasTried}
  if(makeCanvas && !sky.atlasTried) {
    sky.atlasTried=true
    try {
      const atlas=makeCanvas(cloudWidth*density,cloudHeight*density*3)
      const g=atlas.getContext('2d')
      g.scale(density,density)
      for(let i=0;i<3;i++){paintCloud(g,i);g.translate(0,cloudHeight)}
      sky.atlas=atlas
    }catch(_){/* Draw the same banks directly on older canvases. */}
  }
  skies.set(c,sky)
  return sky
}

function cloudStamp(c,sky,id,x,y,w,h) {
  if(sky.atlas) {
    try {
      c.drawImage(sky.atlas,0,id*cloudHeight*density,cloudWidth*density,cloudHeight*density,x,y,w,h)
      return
    }catch(_){sky.atlas=null}
  }
  c.save();c.translate(x,y);c.scale(w/cloudWidth,h/cloudHeight);paintCloud(c,id);c.restore()
}

function bank(c,sky,id,x,y,width,thickness,mirror) {
  const height=width*(cloudHeight/cloudWidth)*thickness
  c.save()
  c.translate(x,y);c.scale(mirror ? -1 : 1,1)
  const blur=sky.exposure || 0
  if(blur>.001) {
    // Each exposure samples the same cloud, farther from the optical axis
    // at the earlier end of the shutter. Near banks travel faster.
    const axisX=(x-sky.w*.5)*(mirror ? -1 : 1),axisY=y-sky.h*.465
    const alpha=c.globalAlpha, trail=blur*(.10+id*.043)
    const samples=2
    for(let i=samples;i>0;i--) {
      const t=i/samples,scale=1+trail*t
      c.globalAlpha=alpha*blur*(.13+.31*(1-t))
      cloudStamp(c,sky,id,axisX*(scale-1)-width*scale/2,axisY*(scale-1)-height*scale/2,width*scale,height*scale)
    }
    c.globalAlpha=alpha*(1-.43*blur)
  }
  cloudStamp(c,sky,id,-width/2,-height/2,width,height)
  c.restore()
}

function sunshafts(c,x,y,length,time) {
  c.save();c.translate(x,y)
  // Moving gaps in the bank change each shaft's angle and intensity as
  // the viewer reads.
  for(let i=0;i<5;i++) {
    const width=length*[.035,.061,.018,.044,.024][i]
    const angle=[.09,.28,.42,.59,.78][i]+.021*Math.sin(time*.47+i)
    c.save();c.rotate(angle)
    // Follow the expanding penumbra from the opening in the cloud.
    const g=c.createLinearGradient(0,0,0,length)
    const opacity=.053+.019*Math.sin(time*.68+i*.81)
    g.addColorStop(0,'rgba(255,245,201,'+(opacity*1.5)+')')
    g.addColorStop(.5,'rgba(255,239,185,'+opacity+')')
    g.addColorStop(1,'rgba(255,239,183,0)')
    for(const spread of [1.2,.94,.69,.47]) {
      const r=width*spread
      path(c,['M',-r*.19,0,'L',r*.19,0,'L',r,length,'L',-r,length,'Z'],g,null)
    }
    c.restore()
  }
  c.restore()
}

function drawSummitSky(c,f,altitude,makeCanvas,retreat=0) {
  const w=f.width,h=f.height,z=clamp(altitude),time=f.time || 0
  const sky=prepare(c,w,h,makeCanvas),unit=Math.min(w,h*1.18)
  sky.exposure=ease(.04,.42,retreat)*(1-ease(.71,.98,retreat))
  if(!retreat && sky.cloudBuffer)sky.cloudBuffer.ready=false
  c.save()
  c.fillStyle=sky.air;c.fillRect(0,0,w,h)
  const sunX=w*.88+unit*.018*Math.sin(time*.21),sunY=h*(.15-.09*z)
  const aura=c.createRadialGradient(sunX,sunY,0,sunX,sunY,unit*.61)
  aura.addColorStop(0,'rgba(255,241,185,.69)');aura.addColorStop(.35,'rgba(255,232,177,.19)')
  aura.addColorStop(1,'rgba(255,226,163,0)')
  c.fillStyle=aura;c.fillRect(0,0,w,h)
  sunshafts(c,sunX,sunY,Math.hypot(w,h)*1.14,time)
  const blur=sky.exposure
  if(!blur || !drawRetreatClouds(c,sky,w,h,z,time,unit,sunY,makeCanvas,retreat)) {
    drawClouds(c,sky,w,h,z,time,unit,sunY)
  }
  c.restore()
}

function drawRetreatClouds(c,sky,w,h,z,time,unit,sunY,makeCanvas,retreat) {
  if(!makeCanvas || sky.bufferFailed)return false
  const alpha=c.globalAlpha
  try {
    const pad=.09,overscan=1+2*pad
    if(!sky.cloudBuffer) {
      const ratio=Math.min(.52,512/h,384/w),bw=Math.ceil(w*ratio),bh=Math.ceil(h*ratio)
      const source=makeCanvas(bw,bh),output=makeCanvas(bw,bh)
      const g=source.getContext('2d'),out=output.getContext('2d')
      g.scale(bw/(w*overscan),bh/(h*overscan));g.translate(w*pad,h*pad)
      sky.cloudBuffer={source,output,g,out,bw,bh}
    }
    const buffer=sky.cloudBuffer,{source,output,g,out,bw,bh}=buffer
    const blur=sky.exposure
    // Freeze a single exposure of the actual cloud field, including the
    // offscreen margin. During the subsecond dolly only its scale and shutter
    // mix vary. This keeps the expensive radial integration off the frame loop.
    if(!buffer.ready) {
      g.clearRect(-w*pad,-h*pad,w*overscan,h*overscan)
      sky.exposure=0
      try {drawClouds(g,sky,w,h,z,time,unit,sunY)} finally {sky.exposure=blur}
      out.clearRect(0,0,bw,bh)
      for(let i=5;i>=0;i--) {
        const t=i/5,scale=1+t*.095
        out.globalAlpha=i===0 ? .52 : .15+.31*(1-t)
        out.drawImage(source,bw*.5*(1-scale),bh*((.465+pad)/overscan)*(1-scale),bw*scale,bh*scale)
      }
      buffer.ready=true
    }
    const scale=1-.084*ease(0,1,retreat)
    const x=w*(.5*(1-scale)-pad*scale),y=h*(.465*(1-scale)-pad*scale)
    const width=w*overscan*scale,height=h*overscan*scale
    if(blur<1) {
      c.globalAlpha=alpha*(1-blur)
      c.drawImage(source,x,y,width,height)
    }
    c.globalAlpha=alpha*blur
    c.drawImage(output,x,y,width,height)
    return true
  }catch(_) {
    sky.bufferFailed=true
    return false
  }finally {c.globalAlpha=alpha}
}

function drawClouds(c,sky,w,h,z,time,unit,sunY) {
  const wind=Math.sin(time*.205),other=Math.sin(time*.29+1.8)
  bank(c,sky,0,w*.14+unit*.039*wind,h*(.27+.06*z),unit*.29,.43,false)
  bank(c,sky,1,w*1.02+unit*.04*other,sunY-unit*.016,unit*.59,.9,true)
  bank(c,sky,2,w*1.07+unit*.018*wind,sunY-unit*.08,unit*.42,1.24,false)
  // Different cross-sections of a rising cumulus tower pass the left edge.
  bank(c,sky,0,-unit*.16+unit*.048*wind,h*(.40+.056*z),unit*.49,1.16,true)
  bank(c,sky,1,-unit*.14+unit*.035*other,h*(.425+.056*z),unit*.42,.63,false)
  bank(c,sky,0,w*.75+unit*.039*wind,h*(.66+.09*z),unit*.29,.50,true)
  bank(c,sky,1,w*.035+unit*.048*other,h*(.68+.07*z),unit*.52,.71,false)
  // Partially overlap towers along the horizon. Overscan on both sides
  // prevents drift from uncovering a hard edge on tall and wide devices.
  for(let i=0;i<5;i++) {
    const spread=Math.max(unit*.64,w*.32)
    bank(c,sky,0,(i-.22)*w*.265+unit*.038*wind,h*(.81+.04*z)+unit*.045*Math.sin(i*2.4),spread,.78,i%2)
  }
  for(let i=0;i<4;i++) {
    const offset=unit*(i%2 ? .04 : -.055)
    bank(c,sky,1,(i-.05)*w*.33+unit*.060*other,h*(.91+.012*z)+offset,
      Math.max(unit*.75,w*.46),.91,i%2)
  }
  bank(c,sky,2,w*.97+unit*.06*wind,h*.95,Math.max(unit*.69,w*.4),1.18,false)
  bank(c,sky,2,w*.045-unit*.067*other,h*1.005,Math.max(unit*.85,w*.42),.98,true)
}

module.exports={drawSummitSky}
