// node scripts/preview-toe-curl.js <extracted previous project>
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const bundled = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const { createCanvas } = require(require.resolve('@napi-rs/canvas', { paths: [process.cwd(), bundled] }))

if (!process.argv[2]) throw new Error('Pass the previous project directory')
const root = path.resolve(__dirname, '..')
const width = 390, height = 844, density = 3
const samples = [
  ['放松', 0], ['开始勾趾', 65], ['持续用力', 320], ['松开后', 1100]
]

function replay(source) {
  const { createFlow, ENTER_MS } = require(path.join(source, 'miniprogram/flow'))
  const { renderScene } = require(path.join(source, 'miniprogram/scene'))
  const canvas = createCanvas(width * density, height * density)
  const ctx = canvas.getContext('2d'), flow = createFlow()
  const down = ENTER_MS + 1000
  const releaseAt = 400
  let held = true
  flow.start(0)
  flow.frame(ENTER_MS)
  flow.press(down)
  return elapsed => {
    if (held && elapsed >= releaseAt) {
      flow.lift(down + releaseAt)
      held = false
    }
    const frame = flow.frame(down + elapsed)
    assert.equal(frame.phase, 'seated')
    ctx.reset()
    ctx.scale(density, density)
    renderScene(ctx, { ...frame, width, height, pixelScale: density, roomId: 5, fixtureId: 5 })
    return canvas
  }
}

const before = replay(path.resolve(process.argv[2])), after = replay(root)
const panelWidth = 468, panelHeight = 140, pad = 12, labelWidth = 86, header = 52
const board = createCanvas(labelWidth + 2 * (panelWidth + pad) + pad, header + samples.length * (panelHeight + pad))
const ctx = board.getContext('2d')
ctx.fillStyle = '#f8f4eb'
ctx.fillRect(0, 0, board.width, board.height)
ctx.fillStyle = '#2d3440'
ctx.font = 'bold 19px "Microsoft YaHei", sans-serif'
ctx.fillText('调整前', labelWidth + pad, 33)
ctx.fillText('调整后', labelWidth + panelWidth + 2 * pad, 33)
ctx.font = 'bold 16px "Microsoft YaHei", sans-serif'
for (const [index, [label, elapsed]] of samples.entries()) {
  const y = header + index * (panelHeight + pad)
  ctx.fillText(label, pad, y + panelHeight / 2 + 5)
  for (const [side, render] of [before, after].entries()) {
    const x = labelWidth + pad + side * (panelWidth + pad)
    ctx.drawImage(render(elapsed), 78 * density, 258 * density, 234 * density, 70 * density,
      x, y, panelWidth, panelHeight)
  }
}
const output = path.join(root, 'previews/v2/toe-curl.png')
fs.writeFileSync(output, board.toBuffer('image/png'))
console.log(output)
