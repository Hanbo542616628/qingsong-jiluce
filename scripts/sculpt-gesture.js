// Exercise the same visible mosaic that the phone's touch handler hit-tests.
// The desktop preview can be centred inside a wider browser window.
async function sculptPoint(page) {
  return page.evaluate(()=>{
    const room=stack[stack.length-1]
    const {width,height}=room
    const frame={...room.flow.frame(Date.now()),width,height}
    const point=load('scene/reveal').sculptTarget(frame)
    const rect=document.querySelector('#room').getBoundingClientRect()
    return [rect.left+point.x,rect.top+point.y]
  })
}

async function tapSculpt(page) {
  await page.mouse.click(...await sculptPoint(page))
}

async function dragSculpt(page,dx,dy,steps=16) {
  const [x,y]=await sculptPoint(page)
  await page.mouse.move(x,y)
  await page.mouse.down()
  for(let i=1;i<=steps;i++) {
    await page.mouse.move(x+dx*i/steps,y+dy*i/steps)
    await page.waitForTimeout(20)
  }
  await page.mouse.up()
}

module.exports={sculptPoint,tapSculpt,dragSculpt}
