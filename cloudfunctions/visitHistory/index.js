const cloud = require('wx-server-sdk')
const { createHandler } = require('./store')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database({ throwOnNotFound: false })
const handle = createHandler(db)

// An unset service name keeps the current in-function data path. In hosted
// mode never retry an ambiguous write here. The phone already retries by ID.
exports.main = async (event, context) => {
  const identity = cloud.getWXContext()
  const name = process.env.VISIT_RUN_SERVICE
  if (!name) return handle(event, identity)
  const tcb = require('@cloudbase/node-sdk')
  const { relay } = require('./relay')
  const client = tcb.init({ env: tcb.SYMBOL_CURRENT_ENV, context })
  return relay(client, name, process.env.VISIT_RUN_KEY, event, identity)
}
