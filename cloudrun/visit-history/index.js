// CloudBase hosted function. Build the deployment directory with
// node scripts/build-visit-run.js so the two runtimes share the same store.
const { verifyRequest } = require('./relay')
const { createVisitService } = require('./store')

function openDatabase(context) {
  const runtime = context && context.extendedContext
  const credentials = runtime && runtime.tmpSecret
  if (!runtime || !runtime.envId || !credentials || !credentials.secretId ||
      !credentials.secretKey || !credentials.token) {
    throw new Error('CLOUD_RUN_CONTEXT_REQUIRED')
  }
  // Temporary credentials belong to this invocation, not the container.
  const cloud = require('wx-server-sdk').createNewInstance({ env: runtime.envId, context })
  return cloud.database({ throwOnNotFound: false })
}

function hostedHandler(database, key, clock = Date.now) {
  return async (input, context) => {
    const { identity, event } = verifyRequest(input, key, clock())
    const visit = createVisitService(database(context), clock)
    return { result: await visit(event, identity) }
  }
}

exports.main = hostedHandler(openDatabase, process.env.VISIT_RUN_KEY)
exports.hostedHandler = hostedHandler
exports.openDatabase = openDatabase
