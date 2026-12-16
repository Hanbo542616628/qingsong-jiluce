const {clamp,mix,ease,path,oval}=require('./ink')

// The felt is 100 by 64 units. Use one continuous contour and loose threads
// so the patch follows the fabric rather than having a rigid straight edge.
const felt=['M',-5,-32,'C',24,-33,49,-26,49.6,-1,'C',50,22,31,31,4,32,
  'C',-25,33,-49,26,-49.6,2,'C',-50,-21,-33,-31,-5,-32,'Z']
const top=['M',-47,4,'C',-49,-19,-33,-29,-6,-30,'C',14,-31,30,-28,39,-19]
const hem=['M',-43,15,'C',-27,38,44,34,47.5,2]

// All thread geometry is batched once. Neither clipping nor a native dash
// implementation is needed for older versions of the mini-program canvas.
const stitches=[],warp=[],weft=[]
for(let i=0;i<34;i++){
  for(const part of [0,.53]){
    const a=Math.PI*2*(i+part)/34
    const u=Math.cos(a),v=Math.sin(a)
    stitches.push(part?'L':'M',44.7*u*(1+.29*v*v),26.9*v*(1+.29*u*u))
  }
}
for(let i=-15;i<=15;i++){
  const d=i/15.7,h=Math.sqrt(1-d*d)
  for(const side of [-1,1]){
    const lines=side<0?warp:weft
    for(const step of [-h,h]){
      lines.push(step<0?'M':'L',44*(step*.55-d*.835),side*26*(step*.835+d*.55))
    }
  }
}

const reds=['#be8379','#ffa1ad','#ff4258','#a7223c']
function pigment(value){
  const i=Math.floor(value)
  if(value===i)return reds[i]
  const a=parseInt(reds[i].slice(1),16),b=parseInt(reds[i+1].slice(1),16)
  const channel=s=>Math.round(mix((a>>s)&255,(b>>s)&255,value-i))
  return 'rgb('+channel(16)+','+channel(8)+','+channel(0)+')'
}
const drop=['M',-1.05,-21.6,'Q',0,-23.4,1.05,-21.6,'C',4.3,-15.5,15,-5.2,15,6.4,
  'C',15,26.9,-15,26.9,-15,6.4,'C',-15,-4,-4.3,-15.1,-1.05,-21.6,'Z']
const shade=['M',-13,11,'C',-5,18,11,14,13.8,.4,'C',21,20,-7,31,-13,11,'Z']
const glint=['M',-9,4.6,'Q',-8.8,.8,-4.3,-5.2]
const glaze=['M',-9,9,'L',-8.6,10,'M',5,16.5,'Q',10,14.7,11.4,10.2]
const goldThread=['M',-2.4,-22.5,'L',-4.6,-18.9,'M',-7.1,-15.7,'L',-9.4,-12.5,
  'M',-11.8,-8.9,'L',-14,-5,'M',-15.7,-.4,'L',-16.6,4.7,'M',-16.4,9.5,'L',-15,14,
  'M',-12.2,18.2,'L',-8.2,21.3,'M',-3.5,23,'L',1,23.5,'M',5.6,22.6,'L',9.9,20.4,
  'M',13.7,16.6,'L',15.7,12.5,'M',16.6,7.6,'L',16.4,3.3,'M',11.8,-8.6,'L',9.4,-12.2]
const pixelDrop=['M',-2,-22,'L',2,-22,'L',2,-17,'L',6,-17,'L',6,-10,'L',10,-10,
  'L',10,-4,'L',15,-4,'L',15,13,'L',11,13,'L',11,18,'L',6,18,'L',6,22,'L',-6,22,
  'L',-6,18,'L',-11,18,'L',-11,13,'L',-15,13,'L',-15,-4,'L',-10,-4,'L',-10,-10,
  'L',-6,-10,'L',-6,-17,'L',-2,-17,'Z']
const pixelShade=['M',10,3,'L',15,3,'L',15,13,'L',11,13,'L',11,18,'L',6,18,'L',6,22,
  'L',-6,22,'L',-6,18,'L',2,18,'L',2,13,'L',7,13,'L',7,9,'L',10,9,'Z']
const pixelGlint=['M',-10,7,'L',-10,0,'L',-6,0,'L',-6,-5,'L',-2,-5,'L',-2,4,
  'L',-6,4,'L',-6,7,'Z']

function bead(c,x,y,k,alpha,thread,filled,material,tilt){
  if(alpha<=0)return
  c.save()
  c.translate(x,y)
  if(tilt)c.rotate(tilt)
  c.scale(k,k)
  c.globalAlpha*=alpha
  const pixel=material==='pixel',shape=pixel?pixelDrop:drop
  if(material==='gold'){
    // The glow follows each strand, including when only an outline is present.
    path(c,drop,null,'rgba(255,191,40,.29)',11)
    path(c,drop,null,'#ac641e',6.2)
    path(c,drop,null,'#efa026',4.7)
    path(c,goldThread,null,'#fff8bb',1.7)
  }else if(material==='ceramic'){
    // A narrow fired rim keeps even the pale pink legible on yellow glaze.
    path(c,drop,null,'rgba(118,49,20,.78)',5.8)
  }
  // A broad hollow rim is still legible when just one axis was set.
  // Never imply a selected colour with a solid fill before both exist.
  const rim=material==='gold'?2.1:3.3
  if(pixel)path(c,shape,null,'rgba(93,30,52,.70)',6)
  path(c,shape,'#fff6e9',thread,rim+(1-filled)*2.1)
  if(filled>0){
    c.globalAlpha*=filled
    path(c,shape,thread,material==='gold'?null:'rgba(107,24,40,.24)',1.4)
    if(material!=='ink')path(c,pixel?pixelShade:shade,'rgba(96,8,32,.25)',null)
    if(pixel)path(c,pixelGlint,'#fff8e6',null)
    else path(c,glint,null,'rgba(255,254,240,.85)',3.2)
    if(material==='ceramic')path(c,glaze,null,'rgba(255,249,212,.83)',2.5)
  }
  c.restore()
}

function patch(c){
  c.save()
  c.translate(.6,1.5)
  path(c,felt,'rgba(88,34,17,.24)','rgba(88,34,17,.10)',2)
  c.restore()
  path(c,felt,'#ffedd1','#e7ba94',1.1)
  path(c,warp,null,'rgba(177,113,53,.15)',.88)
  path(c,weft,null,'rgba(255,255,251,.65)',1.1)
  path(c,top,null,'#fffaf0',1.65)
  path(c,hem,null,'#eec69f',1.6)
  path(c,stitches,null,'#cd8e66',1.4)
}

function stitch(c,x,y,width,angle=0,amount=0,color=0,lift=0,dx=0,dy=0,material='felt'){
  if(!(width>0))return
  amount=clamp(amount,0,3)
  color=clamp(color,0,3)
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(width*.01,width*.01)
  c.lineCap=c.lineJoin='round'
  if(material==='felt')patch(c)
  if(material==='pixel')c.lineJoin='miter'

  // Only fill in the embroidery after both dimensions have been recorded.
  // Two drops move apart and recede as the new centre drop rises in front.
  const thread=pigment(color),filled=ease(0,1,Math.min(amount,color))
  c.globalAlpha*=.78+.22*ease(0,1,Math.max(amount,color))
  const pair=ease(1,2,amount),third=ease(2,3,amount)
  // Allow for the extra pixel and metallic rims when all three are shown.
  const offset=17.5*pair+13.5*third
  const k=1-.09*pair-.27*third

  // Drag and cue offsets already ease back to zero. Only the drops follow
  // them, with less room for travel as the outer two approach the hem.
  const sway=clamp(dx/12,-1,1),tilt=material==='pixel'?0:.13*sway
  c.translate(sway*(5-3*third),1.45*clamp(dy/10,-1,1)-.45*clamp(lift))
  bead(c,-offset,third,k*(.5+.5*pair),pair,thread,filled,material,tilt)
  bead(c,offset,third,k,1,thread,filled,material,tilt)
  bead(c,0,3*(1-third),.42+.58*third,third,thread,filled,material,tilt)
  c.restore()
}

// Round glove with a knitted, heart-stitched cuff. The fingertip at (0,0)
// is the pivot, so the contact ring stays put while the wrist follows.
const hand=['M',-6.6,23.5,'L',-6.6,6.4,'C',-6.6,-2.7,6.5,-2.8,6.5,6.4,
  'L',6.5,14.8,'C',9.8,10.9,16.4,12.6,17.1,17.1,
  'C',20.5,14.7,26.1,16.6,26.6,21.1,'C',30.9,19.6,35.5,22.7,35.1,28.6,
  'L',34.6,34.6,'C',34.2,40.7,29.6,44.1,28.6,48,
  'Q',16,53,1.2,48,'C',-.4,43,-8.7,41.3,-12.4,35.2,
  'L',-18.2,25.4,'C',-22.1,18.2,-13.4,13.6,-8.4,20.8,'Z']
const palm=['M',-17.5,23.4,'C',-13.6,27,-10.2,35,-3.3,36.4,
  'C',6.3,42.6,31.5,42.2,33.9,26,'Q',36.4,36.5,29.2,44.9,
  'L',27.4,48,'L',2,48,'C',-1,42,-9,41,-12,35,'Z']
const fingers=['M',6.5,14.8,'L',6.4,21.7,'M',17.1,17.1,'L',17,24,
  'M',26.6,21.1,'L',26,27,'M',-6.6,23.5,'Q',.8,24,3.5,32]
const cuff=['M',1,43.9,'Q',15.4,47.6,28,43.9,
  'C',33.2,42.3,35,55.9,29.2,57.6,'Q',14,61,-.4,57.2,
  'C',-5.5,56.2,-4.3,42.6,1,43.9,'Z']
const rib=['M',2.5,48.7,'L',2,53.6,'M',6.8,49.5,'L',6.4,54.7,
  'M',22.4,49.6,'L',22.9,54.6,'M',26.8,48.9,'L',27.4,53.7]
const heart=['M',14.7,56.4,'C',5.2,50.3,12,46.7,14.7,50.5,
  'C',17.7,46.6,24,50.3,14.7,56.4,'Z']
const shine=['M',-3,13,'L',-3,6.1,'Q',-3,3.5,-.2,3.5,
  'M',-14.3,21,'Q',-12.6,20.3,-11.1,22.7]
const outline='#703748'
const glintStar=['M',0,-4.5,'Q',.4,-.6,3.6,0,'Q',.4,.6,0,4.5,
  'Q',-.4,.6,-3.6,0,'Q',-.4,-.6,0,-4.5,'Z']

function guide(c,x,y,width,hint){
  if(!hint || !(width>0))return
  const pulse=clamp(hint.pulse || 0)
  const alpha=hint.alpha==null?pulse:clamp(hint.alpha)
  if(alpha<=0)return
  const scale=width*.01
  const dx=hint.vertical?0:clamp((hint.x || 0)/14,-1,1)*26
  const dy=hint.vertical?clamp((hint.y || 0)/11,-1,1)*22:0
  c.save()
  c.globalAlpha*=alpha
  c.translate(x+dx*scale,y+(65+dy)*scale)
  c.scale(scale,scale)
  c.lineCap=c.lineJoin='round'
  // The stroke joins the starting point to the current contact. As the
  // finger springs back, the stroke retracts along the very same axis.
  if(pulse>.12){
    const trail=['M',-dx,-dy,'L',0,0]
    path(c,trail,null,'rgba(103,39,53,.35)',8.4)
    path(c,trail,null,'#fff7df',6.2)
    path(c,trail,null,'#ff897a',3.6)
    oval(c,-dx,-dy,3.5,3.5,'#fff6d8','#dc636a',1.4)
  }
  const radius=9+6*pulse
  oval(c,0,0,radius,radius,'rgba(255,179,128,.5)','rgba(115,43,52,.45)',4.6)
  oval(c,0,0,radius,radius,null,'#fff6dc',2.7)
  if(pulse>.42){
    c.save()
    c.globalAlpha*=ease(.42,.93,pulse)
    c.translate(15+pulse*2,-10-pulse*2)
    path(c,glintStar,'#fff1a5','#915046',1.24)
    c.restore()
  }
  c.rotate(-.14+dx*.003+dy*.0015)
  c.scale(1+.019*pulse,1-.064*pulse)
  c.save()
  c.translate(.4,2.4)
  path(c,hand,'rgba(72,27,29,.26)','rgba(72,27,29,.2)',6.4)
  path(c,cuff,'rgba(72,27,29,.26)','rgba(72,27,29,.2)',6.4)
  c.restore()
  path(c,hand,'#fff5df','#fffef2',6.1)
  path(c,palm,'#f8ccb0',null)
  path(c,hand,null,outline,2.5)
  path(c,fingers,null,outline,2.15)
  path(c,shine,null,'#fff',2.45)
  path(c,cuff,'#ec7180','#fffdf0',5.8)
  path(c,cuff,null,outline,2.4)
  path(c,rib,null,'#ffb5a4',2.1)
  path(c,heart,'#fff4dc',null)
  c.restore()
}

module.exports={stitch,guide}
