// Packages the production pages and renderer into a local, offline browser preview.
// Native cloud calls are intentionally unavailable in the preview browser.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const mini = path.join(root, 'miniprogram')
const read = (name) => fs.readFileSync(path.join(mini, name), 'utf8')
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(item => {
    const file = path.join(dir, item.name)
    return item.isDirectory() ? walk(file) : [file]
  })
}
const pages = ['room', 'history', 'period', 'daily']
const pageRoot = p=>p==='daily'?'daily':'pages/'+p
const files = walk(mini)
const sources = files.filter(file => file.endsWith('.js')).map(file => {
  const name = path.relative(mini, file).replace(/\\/g, '/').replace(/\.js$/, '')
  // Keep the offline journal in its original storage namespace after cloud deployment.
  const source = name === 'services/config' ? "module.exports = { cloudEnv: '' }" : fs.readFileSync(file, 'utf8')
  return `${JSON.stringify(name)}: function(module,exports,require){\n${source}\n}`
}).join(',\n')
function browserStyles(css) {
  return css.replace(/(-?[\d.]+)rpx/g, 'calc($1 * var(--rpx))')
    .replace(/(^|[\s,>])view(?=[\s,.#:{>])/gm, '$1wx-view')
    .replace(/(^|[\s,>])text(?=[\s,.#:{>])/gm, '$1wx-text')
    .replace(/(^|[\s,>])page(?=[\s,{])/gm, '$1.wx-page')
}
// WeChat expands includes and stylesheet imports relative to the source file.
// Inline those same files in the offline document so receipts use the real calendar.
function expand(name, ancestors = []) {
  if (ancestors.includes(name)) throw Error('Circular mini program include: ' + name)
  const fileType = path.posix.extname(name)
  const references = fileType === '.wxml'
    ? /<include\s+src=["']([^"']+)["']\s*(?:\/>|>\s*<\/include>)/g
    : /@import\s+["']([^"']+)["']\s*;/g
  return read(name).replace(references, (_, ref) => {
    const resolved = ref.startsWith('/') ? ref.slice(1) : path.posix.join(path.posix.dirname(name), ref)
    return expand(resolved, ancestors.concat(name))
  })
}
const templates = Object.fromEntries(pages.map(p => [p, expand(`${pageRoot(p)}/index.wxml`)]))
const { SOUND_FILES } = require('../miniprogram/sound')
const sounds = Object.fromEntries(Object.values(SOUND_FILES).map(file=>[file,
  'data:audio/wav;base64,'+fs.readFileSync(path.join(mini,file)).toString('base64')]))
// Include the same packaged artwork for WXML images and Canvas.createImage().
// Motion atlases are excluded; the browser renderer uses the vector actors.
const images = Object.fromEntries(files.filter(file => /\.(?:png|jpe?g)$/i.test(file))
  .map(file => path.relative(mini,file).split(path.sep).join('/'))
  .filter(name => /^(assets|daily|periodArt|periodDream)\//.test(name))
  .map(name => {
    const mime = /\.png$/i.test(name) ? 'image/png' : 'image/jpeg'
    return ['/' + name, 'data:' + mime + ';base64,' + fs.readFileSync(path.join(mini,name)).toString('base64')]
  }))
const desktop = `*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden}body{display:grid;place-items:center;background:#305251}#phone{width:min(100vw,430px);height:min(100dvh,900px);position:relative;overflow:hidden;background:#a0cbbf;box-shadow:0 0 70px #102e3299}.wx-page{position:absolute;inset:0;overflow:auto}.wx-page[hidden]{display:none}wx-view,canvas{display:block}wx-text{display:inline}button{cursor:pointer}.room-page{touch-action:none;user-select:none}.gesture-surface{cursor:grab;user-select:none;touch-action:none}.gesture-surface:active{cursor:grabbing}.confetti-wrap{pointer-events:none}@media (max-width:600px),(hover:none) and (pointer:coarse),(orientation:landscape) and (max-height:550px){#phone{width:100vw;height:100vh;height:100dvh;box-shadow:none}}`
const runtime = fs.readFileSync(path.join(__dirname,'demo-runtime.js'),'utf8')
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"><title>轻松记录厕</title><style>${desktop}\n${browserStyles(expand('app.wxss') + pages.map(p=>expand(`${pageRoot(p)}/index.wxss`)).join('\n'))}</style><main id="phone" aria-label="轻松记录厕"></main><script>const MODULES={${sources}}; const TEMPLATES=${JSON.stringify(templates)}, SOUNDS=${JSON.stringify(sounds)}, IMAGES=${JSON.stringify(images)};\n${runtime}</script></html>`
const out=path.join(process.env.DAILY_PREVIEW_DIR || path.join(root,'previews','v2'),'interactive.html')
fs.mkdirSync(path.dirname(out),{ recursive:true })
fs.writeFileSync(out,html)
console.log(out)
