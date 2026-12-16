const {clamp,ease,mix}=require('./ink')

// The rear of the T-shirt unrolls over the jeans; the short side vent still
// leaves room for the fingers to pull the waistband. The seat takes up the
// extra length as the wearer transfers their weight onto it.
function backHemDrop(level,front,loose,sit) {
  return (7+3*loose)*(1-ease(-26,6,level))*ease(.02,.86,-front)*(1-ease(.04,.36,sit))
}

function drapedHem(g,r) {
  const spread=ease(.31,.83,r.sit)
  if(spread===0)return
  // As each thigh turns towards horizontal, the cloth rolls over its crown.
  // The unattached span sags between the legs; the outer edges fall around
  // their flanks. Both supports follow their own knee during a fidget.
  const supports=r.localLegs.map(leg=>{
    const axis=leg.knee.map((v,i)=>v-leg.hip[i])
    const length=Math.hypot(axis[1],axis[2])
    return {leg,axis,upY:axis[2]/length,upZ:-axis[1]/length}
  })
  // A little slack rests on the wearer's right thigh. The return fold fans
  // open towards the other knee, so the hanging edge has two different arcs.
  const tuckAt=t=>mix(-.08,-.39,t)
  const bell=(x,w)=>Math.exp(-((x/w)**2))
  function fabric(u,t) {
    const side=u<0 ? -1 : 1, v=Math.abs(u),{leg,axis,upY,upZ}=supports[side<0?0:1]
    const hem=.47-.16*(1-ease(.08,.64,v))-.09*ease(.80,1,v)+.025*Math.sin(5*u+.7)
      -.040*bell(u+.38,.10)+.032*bell(u+.21,.14)
    const f=mix(-.26,hem,t)
    const thigh=leg.hip.map((p,i)=>p+axis[i]*f)
    const radius=mix(16.6,14.6,t),crownWidth=.63
    const outer=clamp((v-crownWidth)/(1-crownWidth)), a=1.69*outer
    const crest=Math.abs(thigh[0]), x=v<crownWidth ? crest*v/crownWidth : crest+radius*Math.sin(a)
    const crown=radius*(v<crownWidth ? mix(.31,1,ease(0,1,v/crownWidth)) : Math.cos(a))
    const distance=u-tuckAt(t)
    const weight=crown+1.6*Math.sin(5*u+.9)*Math.sin(t*Math.PI)
      +(1.6*bell(distance-.105,.092)-1.7*bell(distance,.12))*(.35+.65*t)
    const rolled=[side*x,thigh[1]+upY*weight,thigh[2]+upZ*weight]
    const gathered=[side*v*14,r.hip[1]-2+v*v*2,r.hip[2]+mix(-8,10.5,t)]
    return rolled.map((p,i)=>mix(gathered[i],p,spread))
  }
  const across=Array.from({length:61},(_,i)=>(i-30)/30)
  const row=t=>across.map(u=>fabric(u,t))
  const front=row(1)
  const anchor=fabric(.3,.67)
  g.group(38*spread,()=>g.atJoint(anchor,()=>{
    const outer=row(-.03),middle=row(.43)
    // Keep the jersey continuous from the near body into the lower edge.
    // Bow the longitudinal seams with the knees, including in the side view.
    g.mark(outer.concat(middle.slice().reverse()),'#f6f5ee',null,0)
    g.mark(middle.concat(front.slice().reverse()),'#f6f5ee',null,0)
    for(const [a,b,color] of [[-.99,-.82,'#d3d8d6'],[-.82,-.73,'#e6e8e3'],[.77,1,'#e4e7e2']]) {
      const strip=[0,.2,.4,.6,.8,1].map(t=>fabric(a,t))
      for(const t of [1,.8,.6,.4,.2,0])strip.push(fabric(b,t))
      g.mark(strip,color,null,0,.1)
    }
    // Paint the turn into that tuck in two soft tones. Its shadow is wider
    // where the fabric hangs free of the thighs.
    function tuckedBand(inner,outer,color) {
      const a=[],b=[]
      for(let i=0;i<=12;i++){
        const t=i/12,stretch=.54+.46*Math.sin(t*Math.PI*.78)
        a.push(fabric(tuckAt(t)+inner*stretch,t))
        b.unshift(fabric(tuckAt(t)+outer*stretch,t))
      }
      g.mark(a.concat(b),color,null,0,.12)
    }
    tuckedBand(-.065,.095,'#e9ece6')
    tuckedBand(.045,.085,'#e0e5df')
    // Shallow diagonal folds follow the two supports back to the waist.
    function pleat(start,end,from,to,width,color) {
      const left=[],right=[]
      for(let i=0;i<=8;i++){
        const t=i/8,center=mix(start,end,t)+.026*Math.sin(Math.PI*t)
        const breadth=width*Math.sin(Math.PI*t)**1.4
        left.push(fabric(center-breadth,mix(from,to,t)))
        right.unshift(fabric(center+breadth,mix(from,to,t)))
      }
      g.mark(left.concat(right),color,null,0,.13)
    }
    pleat(-.06,-.27,.12,.97,.039,'#fffef9')
    pleat(.20,.46,.14,.91,.044,'#fffef9')
    pleat(.25,.53,.18,.93,.020,'#e0e4e0')
    const hemFold=row(.974)
    g.mark(hemFold.concat(front.slice().reverse()),'#e3e6e1',null,0,.16)
    g.mark(hemFold,null,'#c8ceca',.18,.18)
    g.mark(front,null,'#777d81',.63,.2)
  }))
}

module.exports={backHemDrop,drapedHem}
