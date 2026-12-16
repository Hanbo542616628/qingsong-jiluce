const assert = require('node:assert/strict')
const test = require('node:test')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { verifyPreviewMotion } = require('../scripts/verify-preview-motion')

test('a request for a live-only QR build fails before producing a staging directory', () => {
  const script = path.resolve(__dirname, '../scripts/build-loop-preview.js')
  const run = spawnSync(process.execPath, [script,'--live'], {encoding:'utf8'})
  assert.notEqual(run.status, 0)
  assert.equal(run.stdout.trim(), '')
  assert.match(run.stderr, /require pre-rendered actor motion/)
})

test('a missing visible entry frame fails package verification even when all declared pack files exist', t => {
  const mini = path.resolve(__dirname, '../miniprogram')
  const frames = require(path.join(mini,'scene/resident-motion-data.js')).streams.enter.frames
  const index = frames.findIndex(Boolean)
  const saved = frames[index]
  t.after(() => { frames[index] = saved })
  frames[index] = null
  assert.throws(() => verifyPreviewMotion(mini,mini), new RegExp('Missing enter frame ' + index))
})

