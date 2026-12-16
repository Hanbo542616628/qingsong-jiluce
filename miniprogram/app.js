const history = require('./services/history')
const {startRoomSession}=require('./services/room-selection')

App({
  onLaunch() {
    startRoomSession()
    history.initCloud()
  }
})
