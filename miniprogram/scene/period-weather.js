const {path}=require('./ink')
const {sin,cos,PI}=Math
const gold='#fff7c5',white='#fffef3'
const wave=n=>.5+.5*sin(n)
const fade=u=>4*u*(1-u)

function dot(c,x,y,r,color,alpha){
  c.globalAlpha=alpha
  c.fillStyle=color
  c.beginPath()
  c.arc(x,y,r,0,PI*2)
  c.fill()
}

// Only local sources of light need a falloff. Keep each gradient within
// its own small square, with a plain canvas fallback.
function glow(c,x,y,r,alpha){
  const g=c.createRadialGradient && c.createRadialGradient(x,y,0,x,y,r)
  if(!g || !g.addColorStop){
    dot(c,x,y,r*.62,gold,alpha*.25)
    return
  }
  g.addColorStop(0,'#fff6bc')
  g.addColorStop(.45,'rgba(255,205,99,.52)')
  g.addColorStop(1,'rgba(255,190,80,0)')
  c.globalAlpha=alpha
  c.fillStyle=g
  c.fillRect(x-r,y-r,r*2,r*2)
}

function line(c,x,y,u,v,w,alpha){
  c.globalAlpha=alpha
  c.strokeStyle=white
  c.lineWidth=w
  c.beginPath()
  c.moveTo(x,y)
  c.lineTo(u,v)
  c.stroke()
}

// The tracks have separate end points so none of the light travels over
// the rabbit's ear. Nearer highlights pass faster than the upper ones.
const meadow=[[370,444],[380,467],[470,458],[526,495],[590,509],[645,530],[710,567],[769,625]]
function train(c,t,a){
  glow(c,175,392,113,a*(.19+.12*wave(1.7*t)))
  for(let j=0;j<meadow.length;j++){
    const [stop,y]=meadow[j],u=(j*.37+t*(.19+j*.032))%1
    const x=883-u*(883-stop)
    const light=a*fade(u)*(.34+.27*wave(2*t+j))
    line(c,x,y,x-7-j*1.65,y+1,4+j*.55,.47*light)
    dot(c,x,y,2+j*.39,gold,light)
  }
  for(let j=0;j<7;j++){
    const u=(t*.134+.41*j)%1
    const x=394+j*72-19*u,y=305+22*(j%3)+123*u
    dot(c,x,y,2.7,white,a*.83*fade(u))
  }
}

function sun(c,t,a){
  glow(c,695+20*sin(.51*t),287,122,a*(.13+.18*wave(.83*t)))
  glow(c,215+19*sin(.46*t),301,88,a*(.09+.13*wave(.76*t+1)))
  // Leave the cat's raised ear between the flowers and curtain clear.
  for(let j=0;j<12;j++){
    const u=(.418*j+t*(.084+.011*(j%4)))%1
    const x=(j%2?611:143)+(j*79)%199-41*u+13*sin(1.3*t+j*4.1)
    const y=87+u*(j%2?354:308)
    const r=2.4+(j%4)*.88
    const k=a*fade(u)*(.49+.5*wave(t*1.74+j))
    dot(c,x,y,r*2.5,gold,k*.21)
    dot(c,x,y,r,white,k*.85)
  }
}

function cocoa(c,t,a){
  const flame=wave(5.6*t+sin(3.4*t))
  glow(c,38,806,151,a*(.22+.25*flame))
  for(let j=0;j<3;j++){
    const u=(t*.46+.38*j)%1
    dot(c,32+j*24+9*sin(j+5*t),811-159*u,2.6,gold,.78*a*fade(u))
  }
  // Each pane has an independent flurry, clear of the crossbar and bear.
  for(let j=0;j<12;j++){
    const u=(t*(.2+.02*(j%3))+.39*j)%1
    const right=j%2,lower=j%4>=2
    const x=(right?828:679)+(j*47)%(right?54:94)+8*sin(t+j)
    const y=lower ? 208+u*(right?241:156) : u*144
    dot(c,x,y,3+j%3,white,a*.69*fade(u))
  }
  // Fine tapered wisps anchored to the cocoa, below the bear's nose.
  for(let j=0;j<2;j++){
    const q=t*1.57+j*2.4,b=11*sin(q),d=19*cos(q),x=434+j*18
    c.globalAlpha=a*(.11+.13*wave(q))
    path(c,['M',x,845,'C',x-38+b,785,x+74+d,790,x+12+d,716,
      'C',x+95+d,785,x-18+b,800,x,845],white,null)
  }
}

const stars=[[161,301],[259,367],[648,170],[711,452],[827,649],[96,124],[530,368],[723,578]]
function night(c,t,a){
  glow(c,446,1065,260,a*(.065+.16*wave(t*1.43)))
  glow(c,771,216,111,a*(.12+.12*wave(t*.94)))
  for(let j=0;j<stars.length;j++){
    const [x,y]=stars[j],u=wave(t*(1.3+.08*j)+j*4)
    const k=u*u,r=2+k*(j%2?10:14)
    dot(c,x,y,r*.71,gold,a*.2*k)
    c.globalAlpha=a*(.16+.74*k)
    path(c,['M',x,y-r,'Q',x+1,y-1,x+.75*r,y,'Q',x+1,y+1,x,y+r,
      'Q',x-1,y+1,x-.75*r,y,'Q',x-1,y-1,x,y-r],white,null)
  }
}

const drops=[[20,370,602],[54,346,585],[103,325,599],[136,319,581],[177,320,598],
  [215,323,436],[319,334,371],[360,366,429],[401,411,504],[437,458,519]]
const leaf=['M',0,19,'Q',-6,12,-17,10,'L',-12,6,'L',-23,-5,'L',-10,-4,
  'L',-11,-12,'L',-5,-8,'L',0,-24,'L',6,-8,'L',11,-12,'L',10,-4,
  'L',23,-5,'L',12,6,'L',17,10,'Q',6,12,0,19]
function autumn(c,t,a){
  glow(c,832,644,91,a*(.18+.15*wave(1.79*t)))
  for(let j=0;j<drops.length;j++){
    const [x,top,end]=drops[j],u=(.29*j+t*(.18+.05*(j%4)))%1
    const y=top+(end-top)*u,k=a*fade(u)
    line(c,x,y,x+1,y-17-8*sin(t+j),2,k*.51)
    dot(c,x,y,3.8,white,k*.76)
  }
  const u=(.27+t*.114)%1
  if(u<.74){
    const p=u/.74
    c.save()
    c.globalAlpha=.74*a*fade(p)
    c.translate(149+49*sin(9*p),327+253*p)
    c.rotate(1.1*sin(10*p)-.5)
    c.scale(.74+.24*cos(15*p),.86)
    path(c,leaf,'#dd762e',null)
    path(c,['M',0,-14,'Q',-2,17,2,28,'M',0,6,'L',-14,0,'M',0,6,'L',14,0],null,'#faba50',2)
    c.restore()
  }
}

function seaside(c,t,a){
  const flicker=sin(4.6*t+.68*sin(6*t)),tip=855+3*flicker
  glow(c,854,687,95,a*(.32+.17*flicker))
  c.globalAlpha=.82*a
  path(c,['M',855,705,'Q',840,698,tip,657+6*flicker,'Q',869,695,855,705],white,null)
  glow(c,154,262,53,a*(.06+.78*Math.pow(wave(t*1.24),6)))
  glow(c,620,376,115,a*(.15+.18*wave(t*.91)))
  for(let j=0;j<11;j++){
    const q=t*2.2+j*3.6,k=wave(q)
    const y=438+j*11+2*cos(q)
    const x=616+j*2+((j*59)%81-40)+9*sin(.6*q)
    line(c,x-8*k,y,x+8*k,y,2.5+k*2,a*.78*k*k)
  }
}

const bayStars=[[123,569],[272,389],[486,421],[786,913],[74,916],[838,326],[585,310],[649,154]]
function moonBay(c,t,a){
  glow(c,395,421,89,a*(.1+.21*wave(1.23*t)))
  for(let j=0;j<bayStars.length;j++){
    const [x,y]=bayStars[j],k=wave(t*(1.41+.1*j)+3.7*j)**3
    const r=3+11*k
    line(c,x-r,y,x+r,y,2,a*.66*k)
    line(c,x,y-r,x,y+r,2,a*.74*k)
    dot(c,x,y,3.4,gold,a*.75*k)
  }
  for(let j=0;j<6;j++){
    const q=t*2+j*3.6,k=wave(q),x=315+j*22+11*sin(q),y=1336+4*j
    line(c,x-14*k,y,x+14*k,y,3,a*.62*k*k)
  }
}

// Keep the hanging lights centred on the painted ornaments. A small
// reflection travels down each chain as its star brightens.
const pendants=[[101,449,607],[792,411,531],[572,1236,1332]]
function lanterns(c,t,a){
  for(let j=0;j<pendants.length;j++){
    const [x,top,y]=pendants[j],u=(t*(.21+.02*j)+j*.39)%1
    const k=wave(2*PI*(u-.54))
    glow(c,x,y,75,a*(.09+.38*k*k))
    dot(c,x,top+(y-46-top)*u,3.8,gold,a*.82*fade(u))
  }
}

function pixelSun(c,t,a){
  // Match the square motes in the slats of light above the sleeping cat.
  c.fillStyle=gold
  for(let j=0;j<10;j++){
    const u=(.37*j+t*(.12+.013*(j%3)))%1,side=j%3?6:9
    const x=389+(j*47)%128-76*u+8*sin(t+j),y=343+(j*73)%242+124*u
    c.globalAlpha=a*fade(u)*(.4+.33*wave(t*1.3+j))
    c.fillRect(3*Math.round(x/3),3*Math.round(y/3),side,side)
  }
}

// Each run ends before a window rail or the tips of the corgi's ears.
const panes=[[278,23,133],[362,32,236],[454,43,245],[553,12,165],
  [370,308,438],[449,310,475],[559,312,422],[657,306,393],[746,318,464],[852,313,478]]
function greenhouse(c,t,a){
  for(let j=0;j<panes.length;j++){
    const [x,top,end]=panes[j],u=(.43*j+t*(.29+.06*(j%4)))%1
    const y=top+(end-top)*u,k=a*fade(u)
    line(c,x,y,x+1,y-12-6*sin(t+j),2.5,.39*k)
    dot(c,x,y,3.6,white,.67*k)
  }
}

// Coordinates are local to each original 887 x 1774 illustration.
const scenes=[train,sun,cocoa,night,autumn,seaside,moonBay,lanterns,pixelSun,greenhouse]
function breeze(c,i,t){
  if(!scenes[i])return
  c.save()
  c.lineCap='round'
  scenes[i](c,t,c.globalAlpha)
  c.restore()
}

module.exports={breeze}
