
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')

function buildModules(root) {
  const ids = new Map()
  function add(file) {
    if (ids.has(file)) return
    const source = fs.readFileSync(path.join(root, file+'.js'), 'utf8')
    ids.set(file, source)
    for (const match of source.matchAll(/require\(['"](\.[^'"]+)['"]\)/g)) {
      add(path.posix.join(path.posix.dirname(file), match[1]))
    }
  }
  for (const file of ['scene/actor','scene/camera','scene/gpu']) add(file)
  return [...ids].map(([id,source]) => JSON.stringify(id)+':function(module,exports,require){\n'+source+'\n}').join(',\n')
}

function start() {
  const cache = {}
  function load(id) {
    if(cache[id])return cache[id].exports
    const m=cache[id]={exports:{}}
    modules[id](m,m.exports,rel=>{
      const parts=id.split('/').slice(0,-1)
      for(const s of rel.split('/')) {
        if(s==='..')parts.pop()
        else if(s!=='.')parts.push(s)
      }
      return load(parts.join('/'))
    })
    return m.exports
  }
  const {shot,projection,entryFrame}=load('scene/camera')
  const {pose}=load('scene/anatomy')
  const {character}=load('scene/actor')
  let surface,reference,read,gpu,physicalW,physicalH
  function mosaic() {
    const img=document.createElement('canvas')
    img.width=physicalW*2;img.height=physicalH
    const ctx=img.getContext('2d')
    ctx.fillStyle='#63918e';ctx.fillRect(0,0,img.width,img.height)
    ctx.drawImage(reference.canvas,0,0)
    ctx.drawImage(surface,physicalW,0)
    return img.toDataURL('image/png').split(',')[1]
  }
  function resize(w,h,scale) {
    physicalW=Math.round(w*scale);physicalH=Math.round(h*scale)
    function fresh() {
      const c=document.createElement('canvas')
      c.width=physicalW;c.height=physicalH
      return c
    }
    reference=fresh().getContext('2d',{willReadFrequently:true})
    read=fresh().getContext('2d',{willReadFrequently:true})
    surface=fresh()
    gpu=load('scene/gpu').makePainter(surface)
    if(!gpu)throw new Error('No antialiased WebGL stencil context on this test device')
  }
  function compare({width,height,scale,phase,progress,extra}) {
    if(width*scale!==physicalW || height*scale!==physicalH)resize(width,height,scale)
    const f=entryFrame({width,height,phase,progress,interactiveStool:true,time:2+progress*5,phaseTime:progress*6.4,...extra})
    const state=shot(f),cam=projection(state.cam,width,height)
    reference.setTransform(1,0,0,1,0,0)
    reference.clearRect(0,0,physicalW,physicalH)
    reference.setTransform(scale,0,0,scale,0,0);reference.lineJoin=reference.lineCap='round'
    gpu.begin(width,height)
    if(state.actor) {
      const rig=pose(state.actor,f)
      character(reference,cam,state.actor,f,rig)
      character(gpu,cam,state.actor,f,rig)
    }
    gpu.flush()
    read.clearRect(0,0,physicalW,physicalH);read.drawImage(surface,0,0)
    const expected=reference.getImageData(0,0,physicalW,physicalH).data
    const actual=read.getImageData(0,0,physicalW,physicalH).data
    // Unpremultiplied RGB can vary wildly for a <1% covered edge. Compare
    // premultiplied colours plus alpha, retaining fully transparent holes.
    for(const data of [expected,actual])for(let i=0;i<data.length;i+=4) {
      const alpha=data[i+3]/255
      if(alpha!==1){data[i]*=alpha;data[i+1]*=alpha;data[i+2]*=alpha}
    }
    const stride=physicalW*4
    let visible=0,high=0,holes=0,extraPixels=0,material=0,sum=0,thick=0
    const offenders=new Uint8Array(physicalW*physicalH)
    for(let i=0;i<actual.length;i+=4) {
      if(!expected[i+3] && !actual[i+3])continue
      visible++
      let delta=0
      for(let k=0;k<4;k++){const d=Math.abs(expected[i+k]-actual[i+k]);sum+=d*d;delta=Math.max(delta,d)}
      if(delta<48)continue
      high++
      // Pixel centers differ between browser MSAA and Canvas2D. If any of
      // the eight immediately adjacent reference pixels matches, record the
      // change as a boundary pixel rather than a misplaced patch of cloth.
      const x=(i/4)%physicalW
      if(x<1||x+1>=physicalW||i<stride||i+stride>=actual.length)continue
      let best=delta,minAlpha=expected[i+3],maxAlpha=expected[i+3]
      for(const dy of [-stride,0,stride])for(const dx of [-4,0,4]) {
        const neighbor=i+dx+dy
        minAlpha=Math.min(minAlpha,expected[neighbor+3])
        maxAlpha=Math.max(maxAlpha,expected[neighbor+3])
        const neighborDelta=Math.max(...[0,1,2,3].map(k=>Math.abs(expected[neighbor+k]-actual[i+k])))
        best=Math.min(best,neighborDelta)
      }
      if(actual[i+3]<64 && minAlpha>223)holes++
      if(actual[i+3]>223 && maxAlpha<64)extraPixels++
      if(best>48) {
        material++
        const index=i/4
        offenders[index]=1
        // A filled 3x3 discrepancy is materially different from adjacent
        // boundary pixels along a fine line.
        if(x>=2 && index>=2*physicalW &&
           [-2*physicalW,-physicalW,0].every(row=>[-2,-1,0].every(col=>offenders[index+row+col])))thick++
      }
    }
    return {visible,high,holes,extraPixels,material,thick,rmse:visible?Math.sqrt(sum/(4*visible)):0}
  }
  window.compareActor=compare
  window.actorMosaic=mosaic
}

function poses(quick) {
  const result=[]
  const add=(phase,progress,extra={})=>result.push({phase,progress,extra})
  const entry=quick?[.23,.43,.54,.68,.85,.94,1]:[.13,.166,.205,.23,.278,.32,.36,.41,.445,.475,.49,.51,.55,.60,.66,.72,.76,.795,.82,.85,.873,.90,.92,.94,.96,.98,1]
  entry.forEach(q=>add('enter',q))
  for(const q of (quick?[.04,.16,.35,.65,.83]:[0,.02,.06,.11,.16,.194,.22,.248,.3,.36,.4,.445,.51,.58,.62,.69,.73,.78,.81,.84,.86,.90,.99]))add('rewind',q)
  for(const q of (quick?[.10,.31,.43,.50,.59,.635]:[0,.023,.07,.11,.14,.19,.22,.27,.31,.36,.40,.425,.46,.48,.50,.52,.55,.57,.59,.613,.631,.635,.67]))add('exit',q)
  for(const extra of [{},{pressed:true,hold:.015},{pressed:true,hold:.09},{pressed:true,hold:.4},{release:.8,releaseHoldMs:490},{idleSeatSeconds:10.9},{numb:true,numbTime:2.35}])add('seated',0,extra)
  add('idle',0)
  return result
}

async function main() {
  const args=process.argv.slice(2),quick=args.includes('--quick')
  const sourceArg=args.indexOf('--source')
  const root=sourceArg<0?path.resolve(__dirname,'../miniprogram'):path.resolve(args[sourceArg+1])
  const dep=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
  const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),dep]}))
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dd-actor-parity-'))
  const browser=await chromium.launch({headless:true,executablePath:process.env.EDGE_BIN||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  try {
    const html=path.join(dir,'check.html')
    fs.writeFileSync(html,'<!doctype html><meta charset=utf-8><script>const modules={'+buildModules(root)+'};('+start.toString()+')()<'+ '/script>')
    const page=await browser.newPage()
    await page.goto(pathToFileURL(html).href)
    let total=0,worst=0,maxThick=0,maxHole=0,maxExtra=0,maxMaterial=0
    const sizes=quick?[[390,844,2],[844,390,1]]:[[390,844,2],[320,568,1],[430,932,1.5],[844,390,1]]
    for(const [width,height,scale] of sizes) {
      const results=[]
      for(const frame of poses(quick)){
        const value=await page.evaluate(args=>window.compareActor(args),{width,height,scale,...frame})
        if(!value.visible && frame.phase==='seated')throw new Error('Both renderers failed to draw the seated actor')
        const entry={...frame,...value}
        results.push(entry)
        if(value.thick>maxThick || value.holes>maxHole || value.extraPixels>maxExtra) {
          fs.writeFileSync(path.join(dir,'worst.png'),Buffer.from(await page.evaluate(()=>window.actorMosaic()),'base64'))
        }
        worst=Math.max(worst,value.rmse);maxThick=Math.max(maxThick,value.thick)
        maxHole=Math.max(maxHole,value.holes);maxExtra=Math.max(maxExtra,value.extraPixels)
        maxMaterial=Math.max(maxMaterial,value.material)
      }
      total+=results.length
      fs.writeFileSync(path.join(dir,width+'x'+height+'.json'),JSON.stringify(results,null,2))
      const largest=results.slice().sort((a,b)=>b.thick-a.thick||b.material-a.material)[0]
      console.log(width+'x'+height+' @'+scale, results.length+' frames', JSON.stringify(largest))
    }
    console.log({frames:total,worstRmse:worst,maxThick,maxHole,maxExtra,maxMaterial,reports:dir})
    assert.equal(maxThick,0,'A material patch differs by at least 3x3 device pixels')
    assert.equal(maxHole,0,'Found transparent pixels inside the original opaque silhouette')
    assert.equal(maxExtra,0,'Found opaque pixels outside the original silhouette')
  } finally {await browser.close()}
}
main().catch(error=>{console.error(error.message);process.exitCode=1})

