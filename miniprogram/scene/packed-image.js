// WeChat includes .br files in uploaded code packages. The compressed content
// is a complete WebP, decoded by the native image loader at its authored size.
function loadCanvasImage(canvas,src){
  return new Promise((resolve,reject)=>{
    const image=canvas.createImage()
    image.onload=()=>{image.onload=image.onerror=null;resolve(image)}
    image.onerror=err=>{image.onload=image.onerror=null;reject(err)}
    image.src=src
  })
}
function makePackedImageLoader(canvas,platform) {
  const fs=platform.getFileSystemManager(),folder=platform.env.USER_DATA_PATH+'/wearer-textures'
  let diskReady=null,useFiles=false
  function operation(method,options){
    return new Promise((resolve,reject)=>fs[method]({...options,success:resolve,fail:reject}))
  }
  function readyFolder(){
    if(!diskReady)diskReady=operation('mkdir',{dirPath:folder,recursive:true})
      .catch(()=>operation('access',{path:folder}))
      .catch(error=>{diskReady=null;throw error})
    return diskReady
  }
  return async function loadImage(path,active=()=>true){
    // Local code-package paths in the filesystem API start at the package root.
    const filePath=path.replace(/^\//,'')
    const {data}=await operation('readCompressedFile',{filePath,compressionAlgorithm:'br'})
    // A gesture can start while the filesystem is inflating this image.
    // Check at each native handoff before allocating or decoding any texture.
    if(!active())return null
    if(!useFiles && typeof platform.arrayBufferToBase64==='function'){
      try{return await loadCanvasImage(canvas,'data:image/webp;base64,'+platform.arrayBufferToBase64(data))}
      catch(_){if(!active())return null;useFiles=true}
    }
    await readyFolder()
    if(!active())return null
    // Reuse the same app-owned filename on rebake. Bounds come from the
    // shipped manifest; a new preview never reuses bytes from an older pose.
    const out=folder+'/'+filePath.replace(/\//g,'-').replace(/\.br$/,'.webp')
    await operation('writeFile',{filePath:out,data})
    if(!active())return null
    return loadCanvasImage(canvas,out)
  }
}
module.exports={makePackedImageLoader,loadCanvasImage}
