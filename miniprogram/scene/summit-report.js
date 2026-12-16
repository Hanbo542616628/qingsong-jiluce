const { interval, effort } = require('../ui')
const { summitBeats, reportRollMs } = require('../summit-clock')
const { ease } = require('./ink')

function reportLines(frame) {
  return ['本次蹲报', '共' + interval(frame.elapsed), '努力' + frame.effortCount + '次',
    '平均每次' + effort(frame.meanMs) + '秒']
}

// A skywriter's path for each numeral, in a 27 x 44 cell. Paint overlapping
// lobes along it: the counters in 0, 6, 8 and 9 remain open at phone size.
const trails={
  0:[[[13,5],[7,8],[4,18],[4,30],[8,38],[15,39],[21,34],[24,23],[23,13],[20,7],[13,5]]],
  1:[[[5,13],[12,8],[16,5],[15,22],[14,38]],[[7,39],[15,39],[22,39]]],
  2:[[[4,13],[8,7],[16,5],[22,9],[23,16],[19,23],[12,29],[5,37],[6,39],[15,39],[24,39]]],
  3:[[[5,9],[15,5],[22,8],[22,14],[17,20],[11,22],[19,22],[24,28],[23,34],[18,39],[10,39],[4,36]]],
  4:[[[19,40],[19,23],[20,5],[15,10],[9,18],[4,25],[4,27],[16,27],[25,26]]],
  5:[[[23,6],[14,6],[7,7],[6,18],[5,21],[13,19],[20,20],[24,27],[22,35],[15,39],[8,39],[4,36]]],
  6:[[[22,6],[14,6],[8,11],[4,22],[4,32],[8,38],[15,40],[22,35],[23,26],[18,21],[11,20],[5,25]]],
  7:[[[4,7],[13,6],[23,6],[21,11],[15,22],[11,32],[10,39]]],
  8:[[[14,6],[8,7],[5,13],[7,18],[15,23],[22,26],[23,32],[20,37],[13,40],[6,37],[4,32],[6,27],[13,23],[21,17],[22,12],[20,8],[14,6]]],
  9:[[[21,22],[15,24],[9,23],[5,19],[5,13],[8,8],[14,5],[20,7],[23,13],[23,24],[19,33],[13,39],[7,40]]]
}
function puffsFor(strokes,number) {
  const puffs=[]
  for(const points of strokes) {
    let prevX=points[0][0],prevY=points[0][1],remaining=0
    for(let i=0;i<points.length-1;i++) {
      const a=points[Math.max(i-1,0)],b=points[i],c=points[i+1],d=points[Math.min(i+2,points.length-1)]
      for(let step=1;step<=8;step++) {
        const t=step/8,t2=t*t,t3=t*t2
        const at=k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+
          (-a[k]+3*b[k]-3*c[k]+d[k])*t3)
        const x=at(0),y=at(1),dist=Math.hypot(x-prevX,y-prevY)
        if(dist>0) {
          while(remaining<=dist) {
            const mix=remaining/dist,phase=puffs.length*2.377+number
            puffs.push([prevX+(x-prevX)*mix,prevY+(y-prevY)*mix,3.48+.56*Math.sin(phase)])
            remaining+=3.8
          }
          remaining-=dist
        }
        prevX=x;prevY=y
      }
    }
    puffs.push([prevX,prevY,3.3])
  }
  return puffs
}
const digits={}
for(const key of Object.keys(trails))digits[key]=puffsFor(trails[key],Number(key))
digits['.']=[[4,38.5,3.8],[5.9,36.7,2.8]]
const inkFace='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'

function roundPath(c,x,y,r) {
  c.moveTo(x+r,y);c.arc(x,y,r,0,Math.PI*2)
}
function cloudNumber(c,text,x,top,height) {
  const k=height/44
  c.save();c.translate(x,top);c.scale(k,k)
  const lobes=[]
  let pen=0
  for(const char of text) {
    for(const [px,py,r] of digits[char])lobes.push([px+pen,py,r])
    pen+=char==='.' ? 11 : 32
  }
  function shape(dx,dy,expand,fill) {
    c.beginPath()
    for(const [px,py,r] of lobes)roundPath(c,px+dx,py+dy,r+expand)
    c.fillStyle=fill;c.fill()
  }
  shape(.2,2.25,.72,'#317e96')
  shape(0,1.1,.62,'#8fc5d1')
  const volume=c.createLinearGradient(0,0,9,44)
  volume.addColorStop(0,'#fffce6');volume.addColorStop(.38,'#fffae8')
  volume.addColorStop(.76,'#e4f2e9');volume.addColorStop(1,'#b7dedf')
  shape(0,0,0,volume)
  c.beginPath()
  for(let j=1;j<lobes.length;j+=4) {
    const [px,py,r]=lobes[j]
    roundPath(c,px-.28,py-r*.45,r*.57)
  }
  c.fillStyle='rgba(255,255,238,.60)';c.fill()
  c.restore()
}
function numberWidth(text,height) {
  return Array.from(text).reduce((sum,ch)=>sum+(ch==='.' ? 11 : 32),0)*height/44
}
function cloudText(c,word,x,y,size) {
  c.font='bold '+size+'px '+inkFace;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  c.strokeStyle='#398299';c.lineWidth=Math.max(.9,size*.082)
  c.strokeText(word,x,y+size*.085)
  c.strokeStyle='#acd5d9';c.lineWidth=Math.max(.65,size*.068)
  c.strokeText(word,x,y+size*.028)
  const light=c.createLinearGradient(x,y-size*.52,x+size*.12,y+size*.58)
  light.addColorStop(0,'#fff9db');light.addColorStop(.46,'#fffbea');light.addColorStop(1,'#cee9e8')
  c.fillStyle=light;c.fillText(word,x,y)
}
const artWidth=358,artHeight=278
const glyphs='0123456789.',tileWidth=32,tileHeight=50
const glyphTop=artHeight+2
const inkScale=2

function durationParts(value,withHours,withMinutes) {
  const text=[]
  if(withHours)text.push(String(Math.floor(value/3600)))
  if(withMinutes)text.push(String(Math.floor(value/60)%60))
  text.push(String(value%60))
  return text
}

// Format all stops in the final units so a rollover such as 59 s to 1 min
// never shifts a unit or a neighbouring column while the digits are moving.
function reportRows(f) {
  const seconds=Math.max(0,Math.floor(f.elapsed||0))
  const count=Math.max(0,Math.floor(f.effortCount||0))
  const mean=effort(f.meanMs),places=(mean.split('.')[1]||'').length
  const factor=10**places,meanUnits=Math.round(Number(mean)*factor)
  const hours=seconds>=3600,minutes=seconds>=60
  const units=hours?['时','分','秒']:minutes?['分','秒']:['秒']
  const specs=[
    {target:seconds,range:3,at:760,top:39,h:83,cx:179,width:346,prefix:'共',units,
      format:v=>durationParts(v,hours,minutes)},
    {target:count,range:2,at:1180,top:130,h:63,cx:229,width:226,units:['次'],format:v=>[String(v)]},
    {target:meanUnits,range:places===2?6:2,at:reportRollMs,
      top:206,h:64,cx:229,width:226,units:['秒'],format:v=>[(v/factor).toFixed(places)]}
  ]
  return specs.map((row,index)=>{
    const begin=index ? specs[index-1].at : 0
    const waitTicks=begin ? 2*Math.max(1,Math.round(begin/300)) : 0
    const start=Math.max(0,row.target-row.range)
    const delta=row.target-start
    const turnTicks=Math.max(2,Math.min(4,delta))
    // A waiting reel cycles below the recorded score. Its first qualifying
    // page follows that loop on the very frame the preceding row locks.
    const alternate=start+Math.min(Math.max(0,delta-1),Math.ceil(delta/2))
    const stops=Array.from({length:waitTicks},(_,i)=>row.format(i%2 ? alternate : start))
    for(let i=0;i<=turnTicks;i++)stops.push(row.format(start+Math.floor(delta*i/turnTicks)))
    const unitSize=row.h*.31,gap=row.h*.048
    const columns=row.units.map((unit,i)=>({
      width:Math.max(...stops.map(parts=>numberWidth(parts[i],row.h))),
      unit,unitSize:unitSize*unit.length
    }))
    const prefix=row.prefix ? unitSize+gap : 0
    const width=prefix+columns.reduce((sum,col)=>sum+col.width+gap+col.unitSize+gap,0)-gap
    const scale=Math.min(1,row.width/width)
    let x=-width/2+prefix
    for(const col of columns){
      col.x=x
      col.caption=x+col.width+gap+col.unitSize/2
      x+=col.width+2*gap+col.unitSize
    }
    return {...row,begin,waitTicks,turnTicks,ticks:waitTicks+turnTicks,
      unitSize,scale,columns,stops,prefixX:(-width+unitSize)/2}
  })
}

function reelPosition(row,age) {
  if(age<=0)return {index:0,t:0}
  if(age>=row.at-1e-6)return {index:row.ticks,t:0}
  let distance
  if(age<row.begin) {
    distance=row.waitTicks*age/row.begin
  } else {
    const span=row.at-row.begin,t=(age-row.begin)/span
    // Carry the waiting reel's velocity through the hand-off, then brake to
    // a full stop on the true value. The first row accelerates from rest.
    const startingSlope=row.begin ? row.waitTicks/row.begin*span/row.turnTicks : 0
    const travel=t*t*(3-2*t)+startingSlope*t*(1-t)*(1-t)
    distance=row.waitTicks+row.turnTicks*travel
  }
  const index=Math.min(Math.floor(distance),row.ticks-1)
  return {index,t:distance-index}
}
function positionRow(c,row) {
  c.translate(row.cx,row.top+(1-row.scale)*row.h/2)
  c.scale(row.scale,row.scale)
}
function paintCaptions(c,rows) {
  cloudText(c,'本次蹲报',artWidth/2,17,23)
  cloudText(c,'努力次数',56,rows[1].top+rows[1].h*.53,20)
  cloudText(c,'平均每次',56,rows[2].top+rows[2].h*.53,20)
  for(const row of rows){
    c.save();positionRow(c,row)
    if(row.prefix)cloudText(c,row.prefix,row.prefixX,row.h*.71,row.unitSize)
    for(const col of row.columns)cloudText(c,col.unit,col.caption,row.h*.71,row.unitSize)
    c.restore()
  }
}
function stampNumber(c,cache,text,x,y,h) {
  if(!cache || !cache.image){cloudNumber(c,text,x,y,h);return}
  const k=h/44
  for(const digit of text) {
    const width=digit==='.'?11:tileWidth
    if(cache.image){
      try {
        c.drawImage(cache.image,glyphs.indexOf(digit)*tileWidth*inkScale,glyphTop*inkScale,width*inkScale,tileHeight*inkScale,
          x,y,width*k,tileHeight*k)
      }catch(_){cache.image=null;cache.failed=true}
    }
    if(!cache.image)cloudNumber(c,digit,x,y,h)
    x+=width*k
  }
}
function stampStop(c,row,parts,y,alpha,cache) {
  if(alpha<=0)return
  c.save();c.globalAlpha*=alpha
  row.columns.forEach((col,i)=>{
    const text=parts[i]
    const x=col.x+col.width-numberWidth(text,row.h)
    stampNumber(c,cache,text,x,y,row.h)
  })
  c.restore()
}
function paintNumbers(c,rows,age,cache) {
  for(const row of rows) {
    const {index,t}=reelPosition(row,age)
    c.save();positionRow(c,row)
    if(index===row.ticks || t===0)stampStop(c,row,row.stops[index],0,1,cache)
    else{
      c.beginPath();c.rect(-artWidth/row.scale,-1,artWidth*2/row.scale,row.h+6);c.clip()
      const fade=ease(.04,.96,t)
      stampStop(c,row,row.stops[index],-row.h*t,1-fade,cache)
      stampStop(c,row,row.stops[index+1],row.h*(1-t),fade,cache)
    }
    c.restore()
  }
}

const inscriptions=new WeakMap()
function prepareReport(c,f,makeCanvas,batch=glyphs.length) {
  let cache=inscriptions.get(c)
  if(!cache || cache.elapsed!==f.elapsed || cache.count!==f.effortCount || cache.mean!==f.meanMs) {
    cache={elapsed:f.elapsed,count:f.effortCount,mean:f.meanMs,rows:reportRows(f),image:null}
    inscriptions.set(c,cache)
  }
  if(makeCanvas && !cache.image && !cache.failed){
    try{
      // Only publish the texture when its captions and every digit are ready.
      // A visit restored mid-report completes any missing work on demand.
      if(!cache.atlas) {
        cache.atlas=makeCanvas(artWidth*inkScale,(glyphTop+tileHeight)*inkScale)
        const g=cache.atlas.getContext('2d')
        g.scale(inkScale,inkScale);paintCaptions(g,cache.rows)
        cache.next=0
      }
      const end=Math.min(cache.next+batch,glyphs.length),g=cache.atlas.getContext('2d')
      for(let i=cache.next;i<end;i++)cloudNumber(g,glyphs[i],i*tileWidth,glyphTop,44)
      cache.next=end
      if(end===glyphs.length)cache.image=cache.atlas
    }catch(_){cache.atlas=null;cache.failed=true}
  }
  return cache
}
function drawSkyReport(c,f,p,makeCanvas) {
  const b=summitBeats
  if(p>=b.reportGone){inscriptions.delete(c);return}
  if(f.effortCount==null)return
  if(p<=b.reportIn){
    // Prepare the captions and numerals over the last half-second of sky.
    if(makeCanvas && (b.reportIn-p)*b.durationMs<590)prepareReport(c,f,makeCanvas,1)
    return
  }
  const age=Math.max(0,(p-b.reportIn)*b.durationMs)
  const fade=ease(0,160,age)*(1-ease(b.reportOut,b.reportGone,p))
  const scale=Math.min(f.width/390,f.height/420)
  const cache=prepareReport(c,f,makeCanvas)
  c.save();c.globalAlpha*=fade
  c.translate((f.width-artWidth*scale)/2,f.height*.487-artHeight*scale/2)
  c.scale(scale,scale)
  if(cache.image) {
    try {c.drawImage(cache.image,0,0,artWidth*inkScale,artHeight*inkScale,0,0,artWidth,artHeight)}
    catch(_){cache.image=null;cache.failed=true}
  }
  if(!cache.image)paintCaptions(c,cache.rows)
  paintNumbers(c,cache.rows,age,cache)
  c.restore()
}

module.exports={reportLines,reportRows,reelPosition,drawSkyReport}
