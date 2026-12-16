const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')

// Verify the assembled project, including platform subpackage declarations.
// An absent pack or player used to succeed at build time and redraw live
// vectors on the phone. Source tests alone cannot catch a stripped preview.
function verifyPreviewMotion(mini, source, {selective=false}={}) {
  const manifest = require(path.join(mini, 'scene/resident-motion-data.js'))
  const original = require(path.join(source, 'scene/clear-motion-data.js'))
  const app = require(path.join(mini, 'app.json'))
  const roots = new Set(app.subpackages.map(pack => pack.root))
  function sameFile(file) {
    const bytes = fs.readFileSync(path.join(mini, file))
    assert.ok(bytes.equals(fs.readFileSync(path.join(source, file))), 'Missing or replaced ' + file)
  }
  function requirePack(folder) {
    assert.ok(roots.has(folder), 'Undeclared motion subpackage ' + folder)
    assert.ok(fs.statSync(path.join(mini, folder, 'marker.js')).size > 0, 'Missing marker in ' + folder)
  }
  const firstEntry = manifest.streams.enter.frames.find(Boolean)
  assert.ok(firstEntry, 'No pre-rendered entry')
  const firstPack = path.posix.dirname(manifest.packs[firstEntry[0]].file.slice(1))
  assert.equal(firstPack, 'residentMotion/pack00')
  requirePack(firstPack)
  for (const file of ['scene/summit.js','scene/summit-people.js','scene/summit-report.js','assets/summit-residents.png',
    'scene/resident-motion.js','scene/seated-sprites.js','scene/wipe-closeup.js',
    'scene/wipe-closeup-data.js','scene/seated-art-data.js','pages/room/index.js']) sameFile(file)
  if (!selective) sameFile('scene/resident-motion-data.js')
  assert.equal(manifest.fps, 60)
  assert.equal(manifest.version, original.version)
  const used = new Set()
  const packs = manifest.packs.map(pack => {
    requirePack(path.posix.dirname(pack.file.slice(1)))
    if (!selective) sameFile(pack.file)
    const bytes = zlib.brotliDecompressSync(fs.readFileSync(path.join(mini, pack.file)))
    assert.equal(bytes.length, pack.bytes, 'Incomplete ' + pack.file)
    return bytes
  })
  const {unpackPose} = require(path.join(mini, 'scene/resident-motion.js'))
  const largestPose = Math.max(...Object.values(manifest.streams).flatMap(stream =>
    stream.frames.filter(Boolean).map(row => row[4] * row[5])))
  const pixels = new Uint32Array(largestPose), palette = new Uint32Array(256)
  for (const name of ['enter','rewind','exit']) {
    const stream = manifest.streams[name], reference = original.streams[name]
    assert.equal(stream.start, reference.start)
    assert.equal(stream.end, reference.end)
    assert.equal(stream.frames.length, reference.frames.length, 'Incomplete ' + name + ' track')
    for (const [i, row] of stream.frames.entries()) {
      const pose = reference.frames[i]
      if (!pose) { assert.equal(row, null); continue }
      assert.ok(row, 'Missing ' + name + ' frame ' + i)
      const [pack,offset,,,w,h,q,length] = row
      assert.equal(q, pose[6], 'Retimed ' + name + ' frame ' + i)
      assert.ok(w > 0 && h > 0 && Number.isInteger(pack) && offset >= 0 &&
        packs[pack] && length > 0 && offset + length <= packs[pack].length, 'Frame outside ' + name + ' pack ' + pack)
      assert.ok(unpackPose(packs[pack],row,pixels,w,palette), 'Invalid pixels in ' + name + ' frame ' + i)
      if (selective) {
        const close = name === 'enter' && q >= .43 || name === 'exit' && q <= .49
        assert.ok((row[8] || manifest.scale) >= (close ? 1.03 : .55), 'Insufficient detail in ' + name + ' frame ' + i)
      }
      used.add(pack)
    }
  }
  assert.equal(used.size, packs.length, 'Unreferenced resident motion pack')
  const seated = require(path.join(source, 'scene/seated-art-data.js'))
  for (const [folder,count,suffix] of [['motion/grip',seated.compactImages,'png'],['motion/grip-detail',seated.images,'br']]) {
    requirePack(folder)
    for (let i=0; i<count; i++) sameFile(folder + '/motion-' + i + '.' + suffix)
  }
  requirePack('motion/wipe')
  sameFile('scene/knee-sprites.js')
  sameFile('scene/knee-art-data.js')
  for(const knee of Object.values(require(path.join(mini,'scene/knee-art-data.js')))){
    requirePack(path.posix.dirname(knee.file.slice(1)))
    sameFile(knee.file)
    assert.equal(zlib.brotliDecompressSync(fs.readFileSync(path.join(mini,knee.file))).length,knee.bytes)
  }
  const wipe = require(path.join(source, 'scene/wipe-closeup-data.js'))
  for (const tile of [wipe.normal,wipe.low]) sameFile(tile.src)
}

module.exports = { verifyPreviewMotion }
