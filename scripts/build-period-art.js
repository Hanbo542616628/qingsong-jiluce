// Both optional packages use the 887 x 1774 grid of the scene's anchors.
const fs=require('node:fs'), path=require('node:path'), os=require('node:os')
const paths=[process.cwd(),path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths}))
const {names}=require('../miniprogram/scene/period-themes')
const width=887,height=1774
async function encode(id){
  // Only the owl's original envelope already had a wide uninterrupted face.
  const source=(id==='14'?'':'large/')+id+'.png'
  const image=await loadImage(path.join(__dirname,'../previews/period-designs',source))
  if(Math.abs(2*image.width/image.height-1)>.01)
    throw Error('Expected a 1:2 portrait for '+source+', got '+image.width+'x'+image.height)
  const frame=createCanvas(width,height), c=frame.getContext('2d')
  const scale=Math.min(width/image.width,height/image.height)
  const w=image.width*scale,h=image.height*scale
  if(scale!==1)c.imageSmoothingQuality='high'
  // Fill any narrow rounding margins with the artwork, then fit the entire
  // original over it at a uniform scale so no details are cut off.
  if(image.width*2!==image.height)c.drawImage(image,0,0,width,height)
  c.drawImage(image,(width-w)/2,(height-h)/2,w,h)
  return frame.toBuffer('image/jpeg',86)
}
async function build(){
  const packages={periodArt:names.slice(0,6),periodDream:names.slice(6)}
  const files=[]
  for(const [root,ids] of Object.entries(packages)){
    const dir=path.join(__dirname,'../miniprogram',root)
    let bytes=fs.statSync(path.join(dir,'marker.js')).size
    for(const id of ids){
      const data=await encode(id)
      bytes+=data.length
      files.push([path.join(dir,id+'.jpg'),data])
    }
    if(bytes>2010*1024)throw Error(root+' too large: '+bytes+' bytes')
    console.log(root+': '+ids.length+' warm portraits, '+bytes+' bytes')
  }
  // Validate every source and both size limits before replacing any artwork.
  files.forEach(([file,data])=>fs.writeFileSync(file,data))
}
build().catch(error=>{console.error(error);process.exitCode=1})
