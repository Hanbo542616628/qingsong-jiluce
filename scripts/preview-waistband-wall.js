// Render the same empty-visit gesture from two source trees at phone resolution.
// node scripts/preview-waistband-wall.js <extracted previous project>
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const assert = require('node:assert/strict')
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const { createCanvas, GifEncoder } = require(require.resolve('@napi-rs/canvas', { paths: [process.cwd(), bundled] }))
const root = path.resolve(__dirname, '..')
const width = 390, height = 844
const panelWidth = 244, panelHeight = Math.round(panelWidth * height / width)
const padding = 9, header = 53

function visit(source, roomId) {
  const { createFlow, ENTER_MS } = require(path.join(source, 'miniprogram/flow'))
  const { renderScene } = require(path.join(source, 'miniprogram/scene'))
  const canvas = createCanvas(width, height), ctx = canvas.getContext('2d')
  const flow = createFlow(), down = ENTER_MS + 1500
  flow.start(0)
  flow.frame(ENTER_MS)
  flow.finish(down)
  return elapsed => {
    const frame = flow.frame(down + elapsed)
    assert.equal(frame.phase, 'rewind')
    renderScene(ctx, { ...frame, width, height, roomId, fixtureId: roomId })
    return canvas
  }
}

if (!process.argv[2]) throw new Error('Pass the extracted previous project directory')
const previous = path.resolve(process.argv[2])
const { names } = require('../miniprogram/scene/rooms')
const board = createCanvas(2 * panelWidth + 3 * padding, panelHeight + header + padding)
const ctx = board.getContext('2d'), encoder = new GifEncoder(board.width, board.height, { repeat: 0, quality: 8 })
for (const roomId of [0, 6]) {
  const before = visit(previous, roomId), after = visit(root, roomId)
  const step = 40, end = 880
  for (let elapsed = 0; elapsed <= end; elapsed += step) {
    ctx.fillStyle = '#f4efe3'
    ctx.fillRect(0, 0, board.width, board.height)
    ctx.fillStyle = '#272a32'
    ctx.font = 'bold 16px "Microsoft YaHei",sans-serif'
    ctx.fillText(names[roomId] + '  ·  空蹲下滑提裤', padding + 2, 21)
    ctx.fillStyle = '#514e54'
    ctx.font = '13px "Microsoft YaHei",sans-serif'
    ctx.fillText('调整前', padding + 2, 43)
    ctx.fillText('调整后', panelWidth + 2 * padding + 2, 43)
    ctx.fillText((elapsed / 1000).toFixed(2) + ' 秒', board.width - 58, 21)
    ctx.drawImage(before(elapsed), padding, header, panelWidth, panelHeight)
    ctx.drawImage(after(elapsed), panelWidth + 2 * padding, header, panelWidth, panelHeight)
    const { data } = ctx.getImageData(0, 0, board.width, board.height)
    const delay = elapsed === 0 ? 380 : elapsed === end ? 550 : step
    encoder.addFrame(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), board.width, board.height, { delay })
  }
}
const output = path.join(root, 'previews/v2/waistband-wall.gif')
fs.writeFileSync(output, encoder.finish())
console.log(output)
