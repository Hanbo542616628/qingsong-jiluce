const {makeMotionPlayer}=require('./motion-player')
const manifest=require('./clear-motion-data')
const {loadCanvasImage}=require('./packed-image')

// The native PNG and the resident runs are sampled on the same 60 Hz clock.
// Memory pressure reduces the decode window while the artwork keeps its resolution.
function makeDeviceMotionAtlas(canvas, platform, profile){
  if(!canvas || typeof canvas.createImage!=='function')return null
  return makeMotionPlayer(canvas,manifest,path=>loadCanvasImage(canvas,path),profile)
}

module.exports={makeDeviceMotionAtlas,makeLiteMotionPlayer:makeDeviceMotionAtlas}
