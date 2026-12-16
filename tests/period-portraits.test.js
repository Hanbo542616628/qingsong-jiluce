const {test}=require('node:test')
const assert=require('node:assert/strict')
const {portraits}=require('../miniprogram/scene/period-portraits')
const {cue,CUE_DELAY}=require('../miniprogram/scene/period-pond')
const {names}=require('../miniprogram/scene/period-themes')
const art=require('../miniprogram/periodArt/marker')

const settle=()=>new Promise(resolve=>setImmediate(resolve))
async function mount(t,{width=320,height=568,start=0,dream=()=>true}={}){
  const images=[],panels=[],stack=[],marks=[]
  const context=new Proxy({
    globalAlpha:1,
    save(){stack.push(this.globalAlpha)},
    restore(){assert.ok(stack.length);this.globalAlpha=stack.pop()},
    translate(x,y){if(stack.length===2)marks.push({x,y})},
    scale(w,h){if(stack.length===2 && marks.length && !marks.at(-1).size)marks.at(-1).size=w*100},
    drawImage(image){panels.push(image.src)},
    createRadialGradient(){return {addColorStop(){}}}
  },{get(target,key){
    if(key in target)return target[key]
    return (...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v))}
  }})
  const node={createImage(){const image={};images.push(image);return image}}
  const journal=portraits(node,width,height,start,()=>art,dream)
  t.after(()=>journal.close())
  await new Promise(resolve=>setImmediate(resolve))
  const img=id=>images.filter(i=>i.src===(Number(id)<13?'/periodArt/':'/periodDream/')+id+'.jpg').at(-1)
  function render(time,hint=null,pain=0,extra={}){
    panels.length=0
    marks.length=0
    const frame=Object.freeze({time,hint,amount:2,color:2,pain,lift:0,dx:0,dy:0,burst:0,...extra})
    journal.paint(context,frame)
    assert.equal(stack.length,0)
    assert.equal(context.globalAlpha,1)
    return panels.map(i=>i.slice(-6,-4)).join(' ')
  }
  return {journal,img,images,render,marks}
}

test('warm gesture preview peeks and returns without selecting any theme',async t=>{
  const {journal,img,render}=await mount(t)
  journal.handle(240,90,true)
  img('07').onload()
  img('08').onload()
  assert.equal(render(0),'07')
  for(const seconds of [.3,1.3,2.8,3.8])assert.equal(render(seconds+CUE_DELAY,cue(seconds)),'07')
  assert.equal(render(5.25),'07')
  assert.equal(render(5.94),'07 08')
  assert.equal(render(6.54),'07')
  assert.equal(render(20),'07')
  journal.handle(240,90,true)
  render(21)
  journal.stopPeek()
  assert.equal(render(26.94),'07')
})

test('an idle theme hint starts early, counting only time with a visible portrait',async t=>{
  const {journal,img,render}=await mount(t)
  journal.handle(236,85,false)
  render(0)
  render(1.4)
  img('07').onload()
  img('08').onload()
  assert.equal(render(2),'07')
  assert.equal(render(2.7),'07')
  assert.equal(render(3.4),'07 08')
  assert.equal(render(4.1),'07')
})

test('native loading never blanks a partially dragged, cancelled or rapidly advanced portrait',async t=>{
  const {journal,img,render}=await mount(t)
  img('07').onload()
  assert.equal(render(0),'07')
  journal.themeDrag(-.5)
  assert.equal(render(.1),'') // No replacement paint while the neighbour is loading.
  img('08').onload()
  assert.equal(render(.2),'07 08')
  journal.themeEnd(0)
  assert.equal(render(.21),'07 08')
  assert.equal(render(.7),'07')
  journal.themeDrag(-.5)
  render(.8)
  journal.themeEnd(1)
  render(.9)
  journal.themeDrag(-.7)
  journal.themeEnd(2)
  assert.equal(render(1),'')
  img('09').onload()
  render(1.1)
  assert.equal(render(2),'09')
  for(let i=3;i<=names.length;i++){
    await settle()
    const id=names[i%names.length]
    if(img(id).onload)img(id).onload()
    journal.themeDrag(-.6)
    render(i)
    journal.themeEnd(i%names.length)
    render(i+.1)
    for(const pain of [0,1,1.4,2,2.5,3])assert.equal(render(i+.6,null,pain),id)
  }
})

test('no unanchored drop while either package is loading and no duplicate load on a reverse swipe',async t=>{
  let complete,attempts=0
  const wait=new Promise(resolve=>{complete=resolve})
  const {journal,img,marks,render}=await mount(t,{dream:()=>{attempts++;return wait}})
  render(0)
  assert.equal(marks.length,0)
  img('07').onload()
  render(.1)
  journal.themeDrag(.6)
  journal.themeEnd(9)
  await settle()
  assert.equal(render(.2),'')
  assert.equal(marks.length,0)
  assert.equal(attempts,1)
  assert.equal(img('16'),undefined)
  complete(true)
  await settle()
  img('16').onload()
  render(.3)
  assert.equal(render(1),'16')
})

test('each host keeps the same position during drag and the same drop size across themes',async t=>{
  for(const [width,height] of [[320,568],[375,667],[390,844],[440,956]]){
    const scale=Math.max(width/887,height/1774)
    const sizes=new Set()
    for(const [start,id] of names.entries()){
      const {img,render,marks}=await mount(t,{width,height,start})
      img(id).onload()
      assert.equal(render(1),id)
      const mark=marks[1]
      sizes.add(mark.size)
      assert.ok(mark.x>width*.25 && mark.x<width*.75)
      assert.ok(mark.y>height*.5 && mark.y<height*.69)
      // Measurements in the 887 x 1774 artwork, excluding outer stitching,
      // paws, the cup rim, paper folds and the alarm clock bezel.
      const hosts={
        '07':[447,1127,498,266,.90], '08':[440,1086,485,216,.5],
        '09':[442,1062,444,210,.35], '10':[446,1065,440,292,.71],
        '11':[455,1091,432,210,.5], '12':[456,1096,396,210,.72],
        '13':[423,1035,330,224,.5], '14':[446,1024,305,208,.5],
        '15':[445,1096,480,200,.91], '16':[444,1161,380,210,.91]
      }
      const [x,y,w,h,bias]=hosts[id]
      assert.equal(mark.x,(width-887*scale)/2+x*scale)
      assert.equal(mark.y,(height-1774*scale)*bias+y*scale)
      assert.ok(mark.size*.88<w*scale && mark.size*.58<h*scale,id+' print fits')
      assert.ok(mark.y+mark.size*.29<height*.72,id+' print above dock')
      for(const hint of [cue(.3),cue(1.3),cue(2.8),cue(3.8),null]){
        render(1.1,hint,3,{amount:3,dx:32,dy:-29,lift:1})
        assert.deepEqual(marks[1],mark)
        if(hint){
          const hand=marks.at(-1)
          assert.ok(hand.size>=width*.215,id+' hand remains large enough to notice')
          assert.ok(Math.abs(hand.x-mark.x)>mark.size*.43+hand.size*.18)
          assert.ok(hand.x>hand.size*.19 && hand.x+hand.size*.43<width)
          assert.ok(hand.y+hand.size*.62<height*.72)
        }
      }
    }
    assert.equal(sizes.size,1)
    const unit=[...sizes][0]
    assert.ok(unit*.77>=width*.26,'three drops occupy at least 26% of the screen')
    assert.ok(unit*.44>=width*.15,'single drop is large enough to read')
  }
})

test('a page closed during the asynchronous package request cannot schedule image loading',async()=>{
  let result
  const wait=new Promise(resolve=>{result=resolve})
  let count=0
  const journal=portraits({createImage(){count++;return {}}},390,844,3,()=>wait)
  journal.close()
  result(art)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(count,0)
})

test('during a half swipe the touch follows the visible animal on either side of the join',async t=>{
  const {journal,img,render}=await mount(t,{width:390,height:844})
  assert.equal(journal.hit(195,395),false)
  img('07').onload()
  img('08').onload()
  render(0)
  journal.themeDrag(-.5)
  assert.equal(render(.1),'07 08')
  assert.equal(journal.hit(195,235),false)
  assert.equal(journal.hit(12,386),true)
  assert.equal(journal.hit(377,386),true)
  journal.themeEnd(1)
  render(.11)
  render(.8)
  assert.equal(journal.hit(195,386),true)
})
