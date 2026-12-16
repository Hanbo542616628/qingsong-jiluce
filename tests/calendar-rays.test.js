const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {makeHomeControls}=require('../miniprogram/scene/home-controls')

// Capture the native canvas calls, independent of the desktop image decoder.
async function controls(){
  const buttons=makeHomeControls({createImage:()=>({
    set src(src){this.file=src;queueMicrotask(()=>this.onload())}
  })})
  await new Promise(resolve=>setImmediate(resolve))
  function paint(time,unread,top=28,phase='idle'){
    let state={x:0,y:0,sx:1,sy:1,angle:0,globalAlpha:1}
    const images=[],stack=[]
    const context={
      save(){stack.push({...state})},restore(){state=stack.pop()},
      translate(x,y){state.x+=x;state.y+=y},
      scale(x,y){state.sx*=x;state.sy*=y},
      rotate(angle){state.angle+=angle},
      get globalAlpha(){return state.globalAlpha},
      set globalAlpha(v){state.globalAlpha=v},
      drawImage(image,...rect){images.push({...state,icon:path.basename(image.file),rect})},
      beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},closePath(){},fill(){},stroke(){}
    }
    buttons.draw(context,{time,phase},{top,unread,muted:false})
    assert.equal(stack.length,0)
    assert.deepEqual(state,{x:0,y:0,sx:1,sy:1,angle:0,globalAlpha:1})
    return images
  }
  return {paint,buttons}
}

test('only the halo behind the calendar spins, with an independent breathing cycle',async()=>{
  const {paint,buttons}=await controls()
  const unlit=paint(0,false),first=paint(0,true),middle=paint(1.1,true),end=paint(2.2,true)
  assert.deepEqual(first.map(i=>i.icon),['calendar-rays.png','toilet.png','period.png','fitness.png','food.png','sound.png'])
  for(const frame of [first,middle,end])assert.deepEqual(frame.slice(1),unlit)
  assert.ok(middle[0].globalAlpha>first[0].globalAlpha)
  assert.equal(first[0].globalAlpha,end[0].globalAlpha)
  assert.ok(Math.abs(end[0].angle-first[0].angle-Math.PI/3)<1e-10)
  assert.equal(paint(4.4,false).length,5)
  assert.deepEqual(paint(4.4,true,28,'calendarLid'),[])
  buttons.dispose()
  assert.deepEqual(paint(5,true),[])
})

test('rotating light stays inside the screen, including very short status-bar insets',async()=>{
  const {paint,buttons}=await controls()
  const data=fs.readFileSync(path.join(__dirname,'../miniprogram/assets/controls/calendar-rays.png'))
  assert.equal(data.readUInt32BE(16),240)
  assert.equal(data.readUInt32BE(20),240)
  for(const top of [0,6,18,19,28,48,66]){
    const [rays]=paint(2.24,true,top)
    assert.equal(rays.x,32)
    assert.equal(rays.y,top+22)
    assert.ok(rays.x-rays.sx*rays.rect[2]/2>=1)
    assert.ok(rays.y-rays.sy*rays.rect[3]/2>=1)
  }
  buttons.dispose()
})
