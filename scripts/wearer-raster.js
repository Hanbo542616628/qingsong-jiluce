// Render the authored camera and wearer for both PNG and WebP offline bakes.
const path=require('node:path')
const os=require('node:os')
const {shot, projection, entryFrame} = require('../miniprogram/scene/camera')
const {character} = require('../miniprogram/scene/actor')
const {entryPace} = require('../miniprogram/entry-timing')
const {riseClock} = require('../miniprogram/exit-beats')
const project = path.resolve(__dirname, '..')
const dependencyPaths = [project, path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
const {createCanvas} = require(require.resolve('@napi-rs/canvas', {paths: dependencyPaths}))

function createWearerRaster(width,height,scale,version,margin={x:64,y:32}){
  // A 16:9 phone sees about 47 CSS pixels beyond either side of the reference
  // shot near the shoulder turn. Keep that lateral space in the baked art.
  const bleed = {x: Math.round(margin.x * scale), y: Math.round(margin.y * scale)}
  const rasterWidth = Math.round(width * scale) + 2 * bleed.x
  const rasterHeight = Math.round(height * scale) + 2 * bleed.y
  const canvas = createCanvas(rasterWidth, rasterHeight)
  const ctx = canvas.getContext('2d')
  const pace = entryPace(version)

  function progressAt(phase, ms) {
    if (phase === 'enter') return pace.poseAtTime(ms)
    if (phase === 'exit') return riseClock.poseAtTime(ms)
    return 1 - pace.poseAtTime(pace.enterMs * (1 - ms / pace.rewindMs))
  }

  // Retain the exact perspective and camera fit of the canonical device. Expanding
  // the visibility rectangle also keeps hands just outside the nominal viewport
  // when a phone uses a wider window (for example around the home indicator).
  function overscan(view) {
    const dx = bleed.x / scale, dy = bleed.y / scale
    const shift = point => {
      point[0] += dx
      point[1] += dy
      return point
    }
    return {...view, w: rasterWidth / scale, h: rasterHeight / scale,
      p: (x, y, z) => shift(view.p(x, y, z)),
      forActor(origin, yaw, allocatePoint) {
        const project = view.forActor(origin, yaw, allocatePoint)
        return point => shift(project(point))
      },
      floorAt: (x, y) => view.floorAt(x - dx, y - dy)
    }
  }

  function paint(phase, ms) {
    const progress = progressAt(phase, ms)
    const frame = entryFrame({width, height, pixelScale: scale, phase, progress,
      phaseTime: ms / 1000, time: ms / 1000, roomId: 0, fixtureId: 0,
      orbitTime: 0, timingVersion: version, interactiveStool: true})
    const {cam, actor} = shot(frame)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, rasterWidth, rasterHeight)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.lineJoin = ctx.lineCap = 'round'
    if (actor) character(ctx, overscan(projection(cam, width, height)), actor, frame)
    const data = ctx.getImageData(0, 0, rasterWidth, rasterHeight).data
    return {data, progress}
  }
  return {rasterWidth,rasterHeight,bleed,paint}
}
module.exports={createWearerRaster}
