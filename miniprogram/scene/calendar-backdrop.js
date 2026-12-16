// A normal image can sit below the native calendar controls even on runtimes
// that composite Canvas 2D above WXML. Export only once per paper flight.
function captureRoomBackdrop(canvas,page){
  const dataUrl=()=>{
    const src=canvas.toDataURL('image/png')
    if(!src || src.length<30)throw Error('Empty calendar backdrop')
    return src
  }
  if(typeof wx.canvasToTempFilePath!=='function')return Promise.resolve().then(dataUrl)
  return new Promise((resolve,reject)=>wx.canvasToTempFilePath({
    canvas,fileType:'png',destWidth:canvas.width,destHeight:canvas.height,
    success:result=>result.tempFilePath ? resolve(result.tempFilePath) : reject(Error('Empty calendar backdrop')),
    fail:reject
  },page)).catch(dataUrl)
}

module.exports={captureRoomBackdrop}
