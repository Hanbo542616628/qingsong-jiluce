const {makePainter}=require('./gpu')

// Some WeChat runtimes expose a WebGL offscreen canvas but cannot copy it
// into a 2D canvas. Exercise the actual destination once before using it.
function makeCompositedActor(platform,destination,width,height) {
  if(!platform.createOffscreenCanvas)return null
  let painter=null,accepted=false
  destination.save()
  try {
    const source=platform.createOffscreenCanvas({type:'webgl',width,height})
    painter=makePainter(source)
    if(!painter)return null
    painter.begin(width,height)
    painter.beginPath();painter.moveTo(0,0);painter.lineTo(7,0);painter.lineTo(0,7)
    painter.closePath();painter.fillStyle='#ff0000';painter.fill();painter.flush()
    destination.setTransform(1,0,0,1,0,0)
    destination.fillStyle='#0000ff';destination.fillRect(0,0,8,8)
    destination.drawImage(source,0,0,8,8,0,0,8,8)
    const pixels=destination.getImageData(0,0,8,8).data
    const red=(1*8+1)*4,blue=(6*8+6)*4
    if(pixels[red]<245 || pixels[red+2]>10 || pixels[blue]>10 || pixels[blue+2]<245)return null
    // Composite at the original painter's position so release effects and
    // the live fixture see the same pose in the same onscreen frame.
    painter.composite=(ctx,w,h)=>ctx.drawImage(source,0,0,w,h)
    accepted=true
    return painter
  } catch (_) { return null }
  finally {
    destination.restore()
    if(painter && !accepted)painter.dispose()
  }
}
module.exports={makeCompositedActor}
