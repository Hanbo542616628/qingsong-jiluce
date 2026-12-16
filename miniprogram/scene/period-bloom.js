const {path,oval,sparkle,ease}=require('./ink')

const rose='#ac4967',pine='#2f5551',milk='#fff9df'
const sides=[-1,1]

function wash(c,a,b,...colors){
  const paint=c.createLinearGradient && c.createLinearGradient(0,a,0,b)
  if(!paint || !paint.addColorStop)return colors[1] || colors[0]
  colors.forEach((v,i)=>paint.addColorStop(i/(colors.length-1),v))
  return paint
}

// Reflection is broken up by the moving surface. A few slim, displaced
// strokes keep the colour of the drop in the lake without a second render.
function water(c,t,open,jump,p){
  const alpha=c.globalAlpha
  oval(c,-5,5,131+open*7,29,'rgba(37,100,100,.21)')
  oval(c,-2,12,109,22,'rgba(31,94,103,.29)')
  const flow=Math.sin(t*2.1)
  if(open>.001){
    c.globalAlpha=alpha*open*.54
    oval(c,-2,24,118,10,'#fb8ca1')
    oval(c,9+flow*4,36,77,3,'#ffc9ca')
    c.globalAlpha=alpha
  }
  c.globalAlpha=alpha*(.31-.08*jump)
  path(c,['M',-48,35,'Q',2,29,52,34,'Q',28,39,7,39,'L',-24,39,'Z',
    'M',-25+5*flow,42,'Q',15,39,40,42,'Q',13,46,-25+5*flow,42,
    'M',-21,48,'L',24+flow*6,46,'Q',-2,54,-21,48],p.dark,null)
  oval(c,-2-4*flow,54,10,1.4,p.rim)
  c.globalAlpha=alpha
  for(let j=0;j<2;j++){
    const age=(t*.35+.5*j)%1,amp=Math.sin(Math.PI*age)
    const w=124+age*36+6*jump,h=25+age*31+5*jump
    c.globalAlpha=alpha*amp*.89
    path(c,['M',-w+4,-6,'Q',-w-12,9,-w*.71,h*.71,
      'M',w,-3,'Q',w+4,16,w*.62,h*.78,'M',-w*.55,h*.81,
      'Q',-18,h+4,15,h,'M',w*.25,h-2,'Q',w*.49,h-4,w*.6,h*.79],
      null,'#fffde9',2)
  }
  c.globalAlpha=alpha
  oval(c,-114+flow*6,30,14,1.65,'#fffced')
  oval(c,87-flow*8,36,14,1.4,'#fffced')
  sparkle(c,125,26,3+1.6*flow,milk,null)
}

function dew(c,x,y,r){
  oval(c,x,y+1,r*1.29,r*.79,'rgba(24,93,98,.42)')
  oval(c,x,y,r,r*.77,'#7ee1c4','#477e74',.9)
  oval(c,x+r*.25,y-r*.22,r*.43,r*.27,milk)
}

function pad(c,t){
  const rim=['M',-126,-4,'C',-110,-26,-39,-33,4,-32,
    'C',63,-34,123,-20,130,-4,'Q',137,6,113,14,'Q',85,24,47,23,
    'C',24,31,-40,27,-67,22,'Q',-93,21,-106,14,
    'L',-65,4,'L',-122,7,'Q',-133,4,-126,-4,'Z']
  c.save();c.translate(0,5)
  path(c,rim,'#208778',pine,2.8)
  c.restore()
  path(c,rim,wash(c,-32,27,'#e0ed90','#77cd80','#4fb68a'),pine,2.6)
  path(c,['M',-124,-1,'C',-97,-28,-6,-31,43,-28,
    'Q',115,-22,126,-5,'Q',101,-23,33,-21,'Q',-89,-24,-124,-1],
    '#d9ee8c',null)
  path(c,['M',-106,13,'L',-71,5,'M',-115,-2,'Q',-90,-5,-57,-2,
    'M',-66,20,'Q',-45,9,-23,6,'M',-10,24,'L',0,10,
    'M',55,20,'Q',35,10,21,7,'M',100,14,'Q',67,4,37,4,
    'M',121,-6,'Q',83,-7,47,-3],null,'#378e70',1.9)
  path(c,['M',-100,14,'L',-71,7,'M',-59,20,'Q',-41,10,-23,8,
    'M',62,20,'Q',37,9,22,5,'M',105,13,'Q',70,3,41,2,
    'M',118,-8,'Q',82,-9,47,-5],null,'#b1e58c',1.8)
  dew(c,-95,-8,7);dew(c,-108,-5,3.2)
  dew(c,95,5,5.5);dew(c,105,4,2.1)
  sparkle(c,96,1,3.2+1.6*Math.sin(t*3.3),milk,null)
}

// Three tiers unfold around the same hinge, leaving a shallow cup for
// the character. Petal tips lag the outer sepals as the flower opens.
function lilyBack(c,open,jump,t){
  const spread=ease(0,.86,open)
  if(spread<=0)return
  const lift=4*Math.sin(t*1.9)*open-6*jump
  c.save();c.globalAlpha*=ease(0,.22,open)
  const back=wash(c,-72,0,'#fffbee','#ffb2be','#db5482')
  const bud=ease(0,.52,open)
  path(c,['M',-47*bud,0,'Q',-53*bud,-22*bud,0,-49*bud,
    'Q',53*bud,-22*bud,47*bud,0,'Z'],back,rose,2.4)
  for(const d of sides){
    c.save()
    c.translate(0,2)
    c.scale(d*(.36+.64*spread),.56+.44*spread)
    path(c,['M',3,2,'Q',38,-46,84,-81+lift,
      'Q',89,-47,72,-18,'Q',59,6,3,2],back,rose,2.6)
    path(c,['M',19,-2,'C',44,-35,76,-41,112,-65+lift*.4,
      'C',116,-44,113,-1,45,2,'Z'],back,rose,2.6)
    path(c,['M',58,-5,'Q',95,-21,106,-54,
      'Q',105,-17,58,-5],'#ef829f',null)
    path(c,['M',42,3,'C',71,-17,107,-34,143,-30+lift*.25,
      'Q',117,17,42,3],back,rose,2.7)
    path(c,['M',79,1,'Q',124,-10,133,-26,
      'Q',117,2,79,1],'#f389a6',null)
    c.restore()
  }
  // A continuous soft centre connects both tiers even at the jump apex.
  oval(c,0,0,66*spread,12*spread,'#f998a4')
  oval(c,0,0,44*spread,10*spread,'#ffc966')
  c.restore()
}

function lilyFront(c,open,jump,amount){
  const spread=ease(.04,1,open)
  if(spread<=0)return
  c.save()
  c.scale(.54+.46*spread,.41+.59*spread)
  c.globalAlpha*=ease(.04,.33,open)
  const outer=wash(c,-15,26,'#fffaf0','#ffbdc8','#f380a2')
  for(const d of sides){
    c.save();c.scale(d,1)
    path(c,['M',18,6,'C',60,-10,110,-12,129,6,'Q',115,12,101,18,
      'Q',60,32,18,6],outer,rose,2.4)
    path(c,['M',55,9,'Q',89,5,115,11,'Q',82,11,70,17,'Z'],'#f590a7',null)
    path(c,['M',0,6,'C',38,-11,64,16,89,21,
      'C',72,38,17,30,0,6],outer,rose,2.4)
    path(c,['M',31,12,'Q',54,25,76,24,
      'Q',53,30,31,12],'#e47197',null)
    c.restore()
  }
  path(c,['M',-45,10,'Q',-2,-4,45,10,'C',35,26,12,26,0,36-2*jump,
    'C',-14,26,-34,26,-45,10],outer,rose,2.5)
  path(c,['M',-25,15,'Q',-9,16,1,28,'Q',1,18,22,14,'Q',3,23,0,31,'Z'],
    '#ee89a0',null)
  for(let i=0;i<amount;i++){
    const x=12*(i-(amount-1)*.5),r=ease(i,i+1,amount)
    oval(c,x,7,4.2*r,4.2*r,'#ffb337','#a65244',1.4*r)
    oval(c,x+r,7-1.7*r,1.6*r,1.4*r,'#fff7b5')
  }
  c.restore()
}
// Expression tracks pain. Only the drop itself changes pigment while dragging.
const palette={
  ink:'#44293f',milk:'#fff9df',leaf:'#86d180',leafDark:'#61c995',leafLine:'#376d67',
  petal:'#fff9db',petalBase:'#ffbe9e',pollen:'#ffb62c',pollenRim:'#933c45',
  iris:'#925471',light:'#fffdec',glint:'#fff7db',star:'#fff084',mouth:'#752844',
  tongue:'#ff9ca3',shine:'#ffebce',shineSide:'#fff1ba',shineSpot:'#ffe9af',
  shineTop:'#fff2bd',tear:'#a3e5e0'
}
const tones={
  armDeep:['#e66075','#ce224c','#851634'],
  arm:['#ff9da1','#ff5661','#b52949'],
  armShine:['#ffddca','#ffac87','#f18379'],
  cheek:['#ff728d','#ff94a0','#f6808f'],
  blush:['#ffecce','#ffdbb6','#ffcda0'],
  brow:['#83304c','#972c51','#521b37'],
  cap:['#ffd4ad','#ff9664','#db5657'],
  side:['#ff9aa6','#ff4053','#a72540'],
  dark:['#fa7690','#f02951','#851731'],
  bottom:['#cc4765','#b8234b','#641329'],
  rim:['#ffb5c2','#ff7180','#d35960'],
  forehead:['#ffd1ba','#ff855b','#de634f'],
  top:['#ffacaf','#ff4a4f','#bc3546'],
  body:['#ff95a8','#ff4560','#ac2745'],
  belly:['#fc7c92','#ee3452','#931836'],
  edge:['#fff2c8','#ffb371','#ff876b'],
  edgeLeft:['#ffe0ca','#ff8274','#e66866'],
  shineBottom:['#ffe0dc','#ff8185','#de687b']
}
let lastColor
function tint(color){
  if(lastColor===color)return palette
  const n=color>2?1:0,u=color-1-n
  for(const key in tones){
    const row=tones[key]
    if(!u||u===1)palette[key]=row[n+u]
    else{
      const a=parseInt(row[n].slice(1),16),b=parseInt(row[n+1].slice(1),16)
      let result=0x1000000
      for(let j=0;j<24;j+=8){
        const start=(a>>j)&255,end=(b>>j)&255
        result+=Math.round(start+(end-start)*u)<<j
      }
      palette[key]='#'+result.toString(16).slice(1)
    }
  }
  lastColor=color
  return palette
}


function flower(c,t,jump,p){
  c.save()
  c.translate(35,-116)
  c.rotate(.16+.08*Math.sin(t*2.4)-.21*jump)
  path(c,['M',-3,-3,'Q',-13,-26,2,-30,'Q',17,-10,-3,-3],
    p.leaf,p.ink,2.7)
  path(c,['M',5,0,'Q',11,-22,32,-18,'Q',30,1,5,0],
    p.leafDark,p.ink,2.7)
  path(c,['M',0,-5,'Q',2,-14,0,-23,'M',11,-4,'Q',19,-10,24,-13],null,p.leafLine,1.7)
  // One continuous five-lobed outline keeps the small blossom legible.
  path(c,['M',-8,-10,'C',-9,-24,10,-23,8,-10,
    'C',20,-17,26,1,13,4,'C',22,15,5,24,0,12,
    'C',-6,24,-22,14,-13,4,'C',-27,0,-20,-16,-8,-10],
    p.petal,p.ink,3)
  path(c,['M',-2,-5,'Q',0,-19,3,-6,'Q',18,-11,6,1,'Q',12,15,0,7,
    'Q',-14,16,-7,2,'Q',-19,-10,-2,-5],p.petalBase,null)
  oval(c,0,0,6.9,6.9,p.pollen,p.pollenRim,1.8)
  oval(c,1.6,-2.1,2.6,2.3,p.milk)
  c.restore()
}

function arm(c,d,t,joy,p){
  c.save()
  c.scale(d,1)
  c.translate(55,-27-8*joy)
  c.rotate(-joy*(2.18+.12*d)+.05*Math.sin(t*2.6+d))
  path(c,['M',8,-2,'C',15,11,10,24,-4,26,
    'C',-16,29,-23,20,-14,12,'Q',-8,8,-8,4],
    p.armDeep,p.ink,3.6)
  path(c,['M',7,-2,'C',13,10,6,21,-7,22,
    'Q',-17,20,-11,12,'C',-7,9,-7,7,-6,2,'Q',-1,-8,7,-2],
    p.arm,null)
  path(c,['M',7,6,'Q',6,11,2,14],null,p.armShine,3.5)
  c.restore()
}

function face(c,t,joy,ending,p,sore,ache){
  const blink=ease(.985,1,Math.cos(t*1.83+.84))
  const smile=ending ? joy : 0
  const open=(1-blink)*(1-ease(.24,.83,smile))*(1-ease(.1,1,ache))
  const look=1.85*Math.sin(t*.81)+.85*Math.sin(t*1.56)
  const eyeY=-60-3*joy
  for(const d of sides){
    const x=d*27+look
    oval(c,d*43+look,-46,12+joy*1.5,7.8,p.cheek)
    path(c,['M',d*43+look-5,-44,'L',d*43+look-3,-48,
      'M',d*43+look+2,-44,'L',d*43+look+4,-48],null,p.blush,2.3)
    const squint=1-ease(0,.3,open)
    if(squint>0){
      const slant=ache*squint
      path(c,['M',x+8*d,eyeY+1-slant*8,
        'Q',x-10*d*slant,eyeY-(5+6*smile)*(1-slant),x-8*d,eyeY,
        'Q',x-9*d*slant,eyeY-4*(1-slant),x+8*d,eyeY+1+slant*6],null,p.ink,4*squint)
    }
    if(open>.015){
      const h=open*(11+2*joy)
      oval(c,x,eyeY,8.5+joy,h,p.ink)
      if(open>.35){
        const gl=ease(.35,.68,open)
        oval(c,x,eyeY+h*.55,4.6*gl,(2.5+1.6*sore)*open,p.iris)
        oval(c,x+2.4,eyeY-.38*h,3.4*gl,3.7*open,p.light)
        oval(c,x-3.4,eyeY+.1*h,(1.45+.75*sore)*gl,1.45*open,p.glint)
        if(joy>.1)sparkle(c,x-2,eyeY+h*.44,5*joy,p.star,null)
      }
    }
    const browY=eyeY-16-joy*3-1.8*sore-3*ache
    path(c,['M',x-d*(4+2*sore),browY-3*sore,'Q',x,browY-4+7*sore,
      x+d*(5+2*sore),browY-1+4*sore+ache],null,p.brow,2.6+ache*.5)
    if(ache>0){
      const r=ache*(3.6+.4*Math.sin(3.3*t+d))
      oval(c,x+d*9,eyeY+6,r,r*.8,p.tear,p.ink,1.4*ache)
      oval(c,x+d*9+1.2,eyeY+5,r*.42,r*.35,p.light)
    }
  }
  c.save()
  c.translate(look,-47)
  const gasp=joy*(ending ? .42 : 1)*(1-sore)
  const w=9+4*gasp-2*sore+2*ache,y=-2+5*sore
  const low=9+11*gasp-8*sore+4*ache
  path(c,['M',-w,y,'Q',0,1-5*gasp-6*sore-5*ache,w,y,
    'C',w-1,low,-w+1,low,-w,y],p.mouth,p.ink,3.2)
  if(sore<1){
    c.globalAlpha*=1-ease(.05,.77,sore)
    path(c,['M',-.64*w,1+3*gasp,'Q',-.04*w,-1+.5*gasp,.64*w,1+3*gasp,
      'Q',0,8+12*gasp,-.64*w,1+3*gasp],p.tongue,null)
  }
  c.restore()
}

function ruby(c,t,jump,ending,p,sore,ache,side){
  const shape=['M',0,0,'C',-42,0,-73,-16,-73,-52,
    'C',-73,-84,-49,-101,-32,-117,
    'Q',-14,-133,-10,-148,'Q',-8,-157,1,-151,
    'C',19,-138,19,-127,39,-110,
    'C',62,-90,73,-75,73,-52,'C',73,-16,42,0,0,0,'Z']
  path(c,shape,wash(c,-150,2,p.cap,p.side,p.dark,p.bottom),p.ink,4.5)
  path(c,['M',-63,-30,'C',-51,-4,26,4,54,-23,
    'Q',72,-35,70,-60,'C',71,-10,27,-1,4,-2,
    'Q',-46,-1,-63,-30],p.rim,null)
  path(c,['M',-68,-52,'C',-69,-84,-39,-95,-20,-125,
    'C',-6,-147,-4,-147,13,-131,'C',37,-108,65,-91,67,-58,
    'C',68,-21,36,-14,4,-14,'C',-32,-14,-68,-23,-68,-52],
    wash(c,-134,-14,p.forehead,p.top,p.body,p.belly),null)
  path(c,['M',-5,-148,'C',13,-141,16,-127,35,-110,
    'C',61,-88,69,-75,70,-53,'Q',65,-77,33,-96,
    'C',15,-107,17,-125,-5,-148],p.edge,null)
  path(c,['M',-63,-63,'C',-59,-92,-24,-99,-13,-130,
    'Q',-21,-99,-39,-88,'Q',-56,-77,-63,-63],
    p.edgeLeft,null)
  path(c,['M',-48,-84,'Q',-45,-92,-32,-99,'Q',-27,-101,-28,-96,
    'Q',-33,-85,-43,-81,'Q',-50,-79,-48,-84],
    p.shine,null)
  oval(c,-52,-74,3.6,3.9,p.milk)
  path(c,['M',43,-95,'Q',56,-84,60,-73],null,p.shineSide,5.8)
  oval(c,63,-64,2.6,3.2,p.shineSpot)
  sparkle(c,-8,-112,5+1.55*Math.sin(t*2.7),p.milk,null)
  oval(c,-1,-121,1.8,1.8,p.shineTop)
  path(c,['M',-29,-16,'Q',-15,-10,0,-11],null,p.shineBottom,2.8)
  face(c,t,jump,ending,p,sore,ache)
  flower(c,t,jump,p)
  arm(c,-1,t,jump*(1-.78*Math.abs(side)),p)
  arm(c,1,t,jump,p)
}

// Distinct arcs keep petals and glints clear of the face and each other.
const spray=[
  [-104,-43,-133,-136], [82,-30,153,-74], [-96,-42,-65,-184],
  [93,-58,112,-159], [-93,-60,-145,-92], [86,-51,123,-124],
  [-125,-31,-152,-40], [86,-87,86,-185], [-85,-59,-105,-156],
  [85,-54,143,-103], [-95,-45,-117,-75], [104,-34,126,-43]
]
function petals(c,t,amount,jump){
  if(jump<.012)return
  const alpha=c.globalAlpha
  const fade=alpha*ease(0,.2,jump),count=6+amount*2
  for(let i=0;i<count;i++){
    c.globalAlpha=fade*ease(i,i+1,count)
    const [a,b,u,v]=spray[i],d=Math.sign(a)
    const x=a+(u-a)*jump+d*4*Math.cos(t*4.8+i)
    const y=b+(v-b)*jump+5*Math.sin(t*4.5+i)
    if(i%3===0)sparkle(c,x,y,3+6*jump,'#fff9c8','#fea852')
    else{
      c.save();c.translate(x,y);c.rotate(d*(t*3+i*1.28))
      c.scale(.45+.55*jump,.6+.4*jump)
      path(c,['M',0,9,'Q',-13,-4,-4,-9,'Q',-1,-11,0,-7,
        'Q',3,-11,5,-7,'Q',9,1,0,9],i%2?'#ffacbf':'#fff9ef','#c0566e',1.5)
      c.restore()
    }
  }
  c.globalAlpha=alpha
}

// The first drop never disappears. It shares the leaf with its mirror
// at level 2, then returns to centre as its companions move upstage.
function drop(c,time,jump,ending,p,sore,ache,x,y,size,side){
  if(size<.01)return
  const rise=.016*Math.sin(time*2.25)+.039*jump-.035*ache
  c.save()
  c.translate(x+1.4*Math.sin(time*1.18),y-jump*(ending?20:37)*size)
  c.rotate(.024*Math.sin(time*1.26)+.042*jump+.045*side)
  c.scale((side<0?-size:size)*(1-.67*rise),size*(1+rise))
  ruby(c,time,jump,ending,p,sore,ache,side)
  c.restore()
}

function drawBloom(c,t,open=0,jump=0,level=0,ending=false,pain=1,hintX=0,hintY=0,color=2){
  const amount=Math.max(0,Math.min(3,level))
  const pair=ease(1,2,amount),trio=ease(2,3,amount),two=pair-trio
  const p=tint(Math.max(1,Math.min(3,color))),sore=ease(1,2,pain),ache=ease(2,3,pain)
  c.save()
  c.lineJoin=c.lineCap='round'
  water(c,t,open,jump,p)
  c.translate(0,1.5*Math.sin(t*1.56)+2*jump)
  c.rotate(.014*Math.sin(t*1.77))
  pad(c,t)
  lilyBack(c,open,jump,t)
  oval(c,-4,1,59+44*pair-18*jump,9-4*jump,'rgba(70,54,80,.25)')
  petals(c,t,amount,jump)
  c.save()
  c.translate(hintX,hintY)
  const y=2-3*open,back=y-(6+12*open)*trio,space=58+7*jump
  drop(c,t+1.35,jump,ending,p,sore,ache,-50*(1-pair)-space*two-93*trio,back,.83*pair-.27*trio,-1)
  drop(c,t+3.8,jump,ending,p,sore,ache,space+(93-space)*trio,back,.56*trio,1)
  drop(c,t,jump,ending,p,sore,ache,space*two,y,1-.17*pair+.13*trio,two)
  c.restore()
  lilyFront(c,open,jump,amount)
  c.restore()
}
module.exports={drawBloom}

