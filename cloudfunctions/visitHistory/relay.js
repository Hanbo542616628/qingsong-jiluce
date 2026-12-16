const crypto = require('node:crypto')
const { getIdentity } = require('./store')

// Only pass journal fields. Client-supplied identity, headers and CloudBase
// metadata never cross the service boundary.
function projectEvent(event) {
  switch (event && event.action) {
    case 'commit': {
      const { id, startedAt, endedAt, effortsMs, stool, referenceConsent } = event.session || {}
      return { action: 'commit', session: { id, startedAt, endedAt, effortsMs, stool, referenceConsent } }
    }
    case 'dashboard':
      return { action: 'dashboard', referenceVersion: event.referenceVersion, skipPopulation: event.skipPopulation }
    case 'calendar':
      return { action: 'calendar', page: event.page }
    default:
      throw new Error('ACTION_INVALID')
  }
}

function sign(payload, key) {
  if (typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key)) throw new Error('RELAY_KEY_REQUIRED')
  return crypto.createHmac('sha256', Buffer.from(key, 'hex')).update('visit-history/v1\n').update(payload).digest()
}

function makeRequest(event, context, key, now = Date.now()) {
  const identity = getIdentity(context)
  const payload = JSON.stringify({ ...identity, at: now, event: projectEvent(event) })
  return { payload, signature: sign(payload, key).toString('hex') }
}

function verifyRequest(input, key, now = Date.now()) {
  const { payload, signature } = input || {}
  if (typeof payload !== 'string' || Buffer.byteLength(payload) > 192 * 1024 ||
      typeof signature !== 'string' || !/^[a-f0-9]{64}$/.test(signature) ||
      !crypto.timingSafeEqual(sign(payload, key), Buffer.from(signature, 'hex'))) {
    throw new Error('RELAY_UNAUTHORIZED')
  }
  const { appId, owner, at, event } = JSON.parse(payload)
  if (!Number.isSafeInteger(at) || at > now + 5000 || now - at > 60000 ||
      !appId || typeof appId !== 'string' || !/^[a-f0-9]{32}$/.test(owner)) {
    throw new Error('RELAY_UNAUTHORIZED')
  }
  return { event, identity: { appId, owner } }
}

async function relay(client, name, key, event, context) {
  const response = await client.callContainer({
    name, method: 'POST', path: '/', data: makeRequest(event, context, key)
  })
  if (!response || response.statusCode !== 200 || !response.data || !response.data.result) {
    throw new Error('VISIT_SERVICE_UNAVAILABLE')
  }
  return response.data.result
}

module.exports = { relay, makeRequest, verifyRequest }
