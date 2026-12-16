// Offline mono foley tools. Time in seconds, frequency in Hz and decay in
// seconds per e-fold. No decoding, filters or synthesis run in the mini app.
const fs = require('node:fs')
const path = require('node:path')
const rate=22050, tau=Math.PI*2
const sin=x=>Math.sin(tau*x)
const clip=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clip(x)**2*(3-2*clip(x))
const arch=x=>sin(.5*clip(x))**2

function track(name,duration) {
  const data=new Float64Array(Math.round(duration*rate))
  // Each take has its own repeatable source, independent of rendering order.
  let seed=7
  for(const ch of name)seed=Math.imul(seed,31)+ch.charCodeAt(0)
  function random() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
  const range=(a,b)=>a+random()*(b-a)
  function layer(at,len,sample){
    const start=Math.round(at*rate), count=Math.round(len*rate)
    for(let i=0;i<count && start+i<data.length;i++) {
      const s=sample(i/rate,i/count)
      if(i+start>=0)data[start+i]+=s
    }
  }

  // Constant skirt-gain biquads driven by independent, gently tapered gusts.
  // Variable centre frequencies let cloth, wind and spray open up in motion.
  function wash(at,len,gain,lo,hi=lo,q=.9,env=arch) {
    let y1=0,y2=0,n1=0,n2=0,b=0,a1=0,a2=0,tick=0
    layer(at,len,(t,x)=>{
      if((tick++&15)===0) {
        const w=tau*(lo+(hi-lo)*smooth(x))/rate
        const alpha=Math.sin(w)/(2*q)
        b=alpha/(1+alpha)
        a1=2*Math.cos(w)/(1+alpha)
        a2=(alpha-1)/(alpha+1)
      }
      const n=2*random()-1
      const y=b*(n-n2)+a1*y1+a2*y2
      n2=n1;n1=n;y2=y1;y1=y
      return y*env(x)*gain
    })
  }
  // Several ringing modes of a struck object. The partials die separately.
  function strike(at,f,gain,decay,partials,attack=.002,bend=.02) {
    for(const [ratio,level,ring] of partials) {
      const pitch=f*ratio, fall=ring*decay
      if(pitch>8800)continue
      layer(at,fall*7,(t,x)=>gain*level*smooth(t/attack)*Math.exp(-t/fall)*
        sin(pitch*(t+bend*.013*(1-Math.exp(-t/.013)))))
    }
  }
  function rub(at,len,gain,f,up=1.5){
    const grit=range(20,37),ripple=x=>arch(x)*(.79+.14*sin(x*len*grit)+.07*sin(5*x+.4))
    wash(at,len,3.5*gain,f,f*up,1.5,ripple)
    wash(at,len,1.1*gain,f*2.1,f*1.8*up,.83,ripple)
    wash(at,len,.36*gain,2950,2260,.95,ripple)
  }
  function grains(at,len,n,f,gain,width=.012) {
    for(let j=0;j<n;j++) {
      const x=random(),center=f*range(.68,1.7)
      wash(at+len*x,width*range(.45,1.4),gain*range(.15,1)*arch(x)**.45,center,center*.8,range(1.1,3))
    }
  }
  function bubble(at,f,gain,len=.08,rise=.32) {
    const b=range(.12,.27)
    layer(at,len,(t,x)=>{
      const p=t*f*(1+rise*x*.5)
      return gain*smooth(x/.043)*(1-x)**3*(sin(p)+b*sin(2.03*p))
    })
  }
  function drops(at,len,count,pitch,gain){
    for(let j=0;j<count;j++){
      const x=random(),f=range(.6,2.8)*pitch
      bubble(at+x*len,f,gain*range(.14,1)*arch(x)**.56,range(.025,.067),range(.09,.58))
    }
  }
  const shell=[[1,1,1],[1.44,.52,.85],[2.39,.53,.44],[3.28,.28,.6],[5.2,.23,.32],[7.03,.1,.34]]
  function knock(at,f,gain,decay=.035) {
    strike(at,f,gain,decay,shell,.0013,.08)
    wash(at,.038,1.42*gain,1250,520,.9,x=>(1-x)**4)
    wash(at,.027,.47*gain,2560,1700,.89,x=>(1-x)**3)
  }
  // Plucked strings over a short wooden soundboard, with a quiet detuned
  // sympathetic course. The transient is a felt mallet, never a bare sine.
  function mallet(at,f,gain,tail=.17,bell=.35) {
    strike(at,f,gain,tail,[[1,.77,1],[1.003,.23,1.19],[2.002,.31,.64],
      [3.015,.14,.4],[4.06,bell,.26],[6.29,bell*.32,.18],[2.76,bell*.48,.43]],.004,.005)
    strike(at,f*.498,gain*.37,.04,shell,.002)
    wash(at,.031,.59*gain,1030,500,1.8,x=>(1-x)**2)
  }
  function render(file,target,room=.09) {
    const dry=data.slice()
    // Early reflections, with progressively darker high end.
    for(const [time,weight] of [[.009,.93],[.017,-.72],[.029,.61],[.043,.43],[.067,-.27],[.087,.22],[.123,.17],[.154,-.12]]){
      let prev=0
      for(let i=Math.round(rate*time),j=0;i<data.length;i++,j++) {
        prev+=(dry[j]-prev)*.54
        data[i]+=prev*weight*room
      }
    }
    let dc=0,low=0,peak=0,sum=0
    for(let i=0;i<data.length;i++) {
      dc+=.017*(data[i]-dc)
      low+=.77*(data[i]-dc-low)
      const end=(data.length-i-1)/rate
      const s=data[i]=low*smooth(i/12)*smooth(end/Math.min(.059,duration*.19))
      peak=Math.max(peak,Math.abs(s))
      sum+=s*s
    }
    // Tame the transients while preserving the differences between paper,
    // air, body, water and pitched notes. Leave room for overlapping tracks.
    const gain=Math.min(1.48/peak,target/Math.sqrt(sum/data.length))
    const out=Buffer.alloc(44+data.length*2)
    out.write('RIFF');out.writeUInt32LE(out.length-8,4);out.write('WAVEfmt ',8)
    out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(1,22)
    out.writeUInt32LE(rate,24);out.writeUInt32LE(2*rate,28)
    out.writeUInt16LE(2,32);out.writeUInt16LE(16,34)
    out.write('data',36);out.writeUInt32LE(out.length-44,40)
    for(let i=0;i<data.length;i++)out.writeInt16LE(Math.round(29200*Math.tanh(data[i]*gain)),44+i*2)
    fs.writeFileSync(path.join(__dirname,'../miniprogram',file),out)
  }
  return {layer,random,range,wash,rub,grains,strike,bubble,drops,knock,mallet,render}
}
module.exports={rate,track,arch,sin,smooth}

