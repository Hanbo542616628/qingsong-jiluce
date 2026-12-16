// Render the actual gesture and sound clocks, using the packaged PCM files.
// Only the audition tracks are edited. The app never loads these mixes.
const fs = require('node:fs')
const path = require('node:path')
const {createFlow, ENTER_MS, SCULPT_AT_MS, CONFIRM_MS} = require('../miniprogram/flow')
const {createSound, SOUND_FILES, roomCues} = require('../miniprogram/sound')
const {paperBeats} = require('../miniprogram/calendar-paper-clock')

const root = path.resolve(__dirname, '..')
const rate = 22050
const indexAt = ms => Math.round(ms * rate / 1000)

function readTake(src) {
  const b = fs.readFileSync(path.join(root, 'miniprogram', src))
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
      b.readUInt16LE(20) !== 1 || b.readUInt16LE(22) !== 1 || b.readUInt32LE(24) !== rate ||
      b.readUInt16LE(34) !== 16 || b.toString('ascii', 36, 40) !== 'data' ||
      b.readUInt32LE(40) !== b.length - 44) throw Error('Expected 22050 Hz mono PCM16 in ' + src)
  const take = new Int16Array((b.length - 44) / 2)
  for (let i = 0; i < take.length; i++) take[i] = b.readInt16LE(44 + 2*i)
  return take
}

function record(takes, perform) {
  const events = [], players = [], flow = createFlow()
  let now = 0
  const sound = createSound({
    getStorageSync() {},
    createInnerAudioContext() {
      let current, ended
      const player = {
        volume:1,
        onEnded(fn) { ended = fn },
        offEnded() { ended = null },
        update() {
          if (current && current.end <= indexAt(now)) {
            current = null
            if (ended) ended()
          }
        },
        stop() {
          if (current) current.end = Math.min(current.end, indexAt(now))
          current = null
        },
        play() {
          this.stop()
          const take = takes[this.src], start = indexAt(now)
          current = {take, start, gain:this.volume, end:this.loop ? Infinity : start + take.length}
          events.push(current)
        }
      }
      players.push(player)
      return player
    }
  })
  sound.resume(flow.frame(0))
  function at(ms, gesture) {
    if (ms < now) throw Error('Audition gestures must follow the clock')
    do {
      now = Math.min(ms, now + 5)
      for (const player of players) player.update()
      if (now === ms && gesture) gesture(now)
      sound.frame(flow.frame(now))
    } while (now < ms)
  }
  perform({flow, sound, at})
  return events
}

function mix(events, compact = false) {
  // Trim only dead air between clips (not reverb tails or overlapping voices).
  // This keeps the long climb and reading pause short in the full visit reel.
  let tail = 0, shift = 0
  const clips = events.map(({take, start, end, gain}) => {
    if (!Number.isFinite(end)) throw Error('Loop left running at the end of the audition')
    const gap = start - tail
    if (compact && gap > indexAt(480)) shift += gap - indexAt(160)
    tail = Math.max(tail, end)
    return {take, gain, offset:start - shift, length:end - start}
  })
  const out = new Float64Array(tail - shift + indexAt(110))
  for (const {take, gain, offset, length} of clips) {
    // A gesture can stop a loop or retrigger a lane at a nonzero sample.
    const fade = Math.min(indexAt(5), length)
    for (let i = 0; i < length; i++) {
      const left = length - i - 1
      const envelope = left < fade ? .5 - .5*Math.cos(Math.PI*left/fade) : 1
      out[offset+i] += take[i % take.length] * gain * envelope
    }
  }
  return out
}

function visit({flow, sound, at}) {
  const seat = 60 + ENTER_MS, leave = seat + 1150, confirm = leave + SCULPT_AT_MS + 340
  at(60, t => {flow.start(t); sound.action('open')})
  at(seat + 290, t => flow.press(t))
  at(seat + 990, t => sound.action('release', flow.lift(t)))
  at(leave, t => flow.finish(t))
  at(confirm - 280, t => {
    if (flow.setStool({height:0, consistency:0}, t)) sound.action('shape')
  })
  at(confirm, t => flow.confirm(t))
  // Let the lid seat and the delayed flush fire. record() retains the full tail.
  at(confirm + CONFIRM_MS + 500)
}

function efforts({flow, sound, at}) {
  at(0, t => flow.start(t))
  for (const [offset, duration] of [[610, 110], [1170, 520], [2420, 3020]]) {
    at(ENTER_MS + offset, t => flow.press(t))
    at(ENTER_MS + offset + duration, t => sound.action('release', flow.lift(t)))
  }
  at(ENTER_MS + 6000)
}

function paper({flow, at}) {
  const back = paperBeats.duration + 320
  at(0, t => flow.openCalendar(t))
  at(back, t => flow.finishCalendar(t))
  at(back + paperBeats.returnMs + 150)
}

function mixAuditions() {
  const takes = Object.fromEntries(Object.values(SOUND_FILES).map(src => [src, readTake(src)]))
  const rooms = record(takes, ({sound, at}) => {
    let cue = 60
    roomCues.forEach((name, id) => {
      at(cue, () => sound.action('fixture-launch'))
      at(cue + 300, () => sound.action('fixture-land'))
      at(cue + 380, () => sound.action('room', 1, id))
      cue += 600 + Math.ceil(takes[SOUND_FILES[name]].length * 1000 / rate)
    })
  })
  const start = indexAt(ENTER_MS - 320)
  const effort = record(takes, efforts).filter(e => e.start >= start)
  const tracks = {
    'sound-demo':mix(record(takes, visit), true),
    'room-sounds':mix(rooms),
    'effort-audition':mix(effort).subarray(start),
    'paper-audition':mix(record(takes, paper))
  }
  // A single gain preserves relative loudness across the four auditions.
  let peak = 0
  for (const track of Object.values(tracks)) for (const x of track) peak = Math.max(peak, Math.abs(x))
  if (!peak) throw Error('No audible samples in auditions')
  const gain = .82 * 32767 / peak
  const folder = path.join(root, 'previews', 'v2')
  fs.mkdirSync(folder, {recursive:true})
  const header = fs.readFileSync(path.join(root, 'miniprogram', SOUND_FILES.hinge)).subarray(0, 44)
  for (const [name, samples] of Object.entries(tracks)) {
    const wav = Buffer.alloc(44 + 2*samples.length)
    header.copy(wav)
    wav.writeUInt32LE(wav.length - 8, 4)
    wav.writeUInt32LE(wav.length - 44, 40)
    for (let i = 0; i < samples.length; i++) wav.writeInt16LE(Math.round(samples[i] * gain), 44 + 2*i)
    fs.writeFileSync(path.join(folder, name + '.wav'), wav)
  }
}

module.exports = {mixAuditions}
