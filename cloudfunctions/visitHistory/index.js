const cloud = require('wx-server-sdk')
const { createHandler } = require('./store')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database({ throwOnNotFound: false })
const handle = createHandler(db)

exports.main = (event) => handle(event, cloud.getWXContext())
