// Build the real mini program with one 60 Hz transition-actor source for the
// phone preview. Pages, film, storage, sounds and seated sprites stay identical.
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { execFileSync } = require('node:child_process')
const { verifyPreviewMotion } = require('./verify-preview-motion')

const root = path.resolve(__dirname, '..')
const source = path.join(root, 'miniprogram')
const options = process.argv.slice(2)
if (options.some(option => option !== '--selective')) {
  throw Error('Preview builds require pre-rendered actor motion. Usage: node scripts/build-loop-preview.js [--selective]')
}
const selective = options.includes('--selective')
const target = fs.mkdtempSync(path.join(os.tmpdir(), 'dundun-loop-'))
const mini = path.join(target, 'miniprogram')
const app = require(path.join(source, 'app.json'))
const project = require(path.join(root, 'project.config.json'))
const localConfig = path.join(root, 'project.private.config.json')
const libVersion = project.libVersion || (fs.existsSync(localConfig) && require(localConfig).libVersion)
let keep = app.subpackages.filter(({root}) => root==='daily' || root==='periodArt' || root==='periodDream' ||
  root==='motion/wipe' || root==='motion/knees' || root==='motion/knees-low' ||
  root.startsWith('residentMotion/') || root==='motion/grip' || root==='motion/grip-detail')
const unusedModules = new Set(['scene/lite-motion.js', 'scene/motion-plates.js',
  'scene/lite-motion-data.js', 'scene/clear-motion-data.js', 'scene/layered-motion.js'])
const excluded = new Set(app.subpackages.filter(pack => !keep.includes(pack)).map(pack => pack.root))

fs.cpSync(source, mini, { recursive: true, filter(from) {
  const name = path.relative(source, from).split(path.sep).join('/')
  if (selective && (name === 'residentMotion' || name === 'scene/resident-motion-data.js')) return false
  return !excluded.has(name) && !unusedModules.has(name) && !['clearMotion', 'liteMotion'].includes(name)
} })
if (selective) {
  // Use the same source for close waist, jeans and feet. Only the distant
  // approach, dressed walk and late turn spend fewer pixels in this variant.
  execFileSync(process.env.PYTHON || 'python', [path.join(__dirname, 'build-resident-motion.py'),
    '--out', mini, '--source', source, '--selective', '--scale', '1.03', '--opaque', '40'], {stdio: 'pipe'})
  const baked = require(path.join(mini, 'scene/resident-motion-data.js'))
  const roots = baked.packs.map(pack => ({root: path.posix.dirname(pack.file.slice(1)), pages: []}))
  keep = keep.filter(pack => !pack.root.startsWith('residentMotion/')).concat(roots)
}
fs.writeFileSync(path.join(mini, 'scene/layered-motion.js'),
  '// This build uses residentMotion for moving shots and the authored vectors as fallback.\n' +
  'module.exports = { makeStreamedMotion() { return null } }\n')
fs.writeFileSync(path.join(mini, 'app.json'), JSON.stringify({ ...app, subpackages: keep }, null, 2))
const include = project.packOptions.include.filter(rule => rule.type !== 'file' ||
  fs.existsSync(path.join(mini, rule.value)))
fs.writeFileSync(path.join(target, 'project.config.json'), JSON.stringify({
  ...project,
  ...(libVersion ? { libVersion } : {}),
  setting: { ...project.setting, uploadWithSourceMap: false },
  packOptions: { ...project.packOptions, include }
}, null, 2))
verifyPreviewMotion(mini, source, {selective})
console.log(target)
