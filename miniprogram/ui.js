const { validStool } = require('./services/rules')

function pad(value) { return String(value).padStart(2, '0') }

function timer(seconds) {
  const n = Math.max(0, Math.floor(seconds || 0))
  const hours = Math.floor(n / 3600)
  return (hours ? pad(hours) + ':' : '') + pad(Math.floor(n / 60) % 60) + ':' + pad(n % 60)
}

function interval(seconds) {
  const n = Math.max(0, Math.floor(seconds || 0))
  const hours = Math.floor(n / 3600)
  if(n<60)return n+'秒'
  return (hours ? hours + '时' : '') + Math.floor(n / 60) % 60 + '分' + n % 60 + '秒'
}

function effort(ms) { return Number((ms / 1000).toFixed(2)).toString() }

function insets() {
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const menu = wx.getMenuButtonBoundingClientRect ? wx.getMenuButtonBoundingClientRect() : null
  const top = menu && menu.height > 0 ? menu.top : (info.statusBarHeight || 20) + 5
  return { top, height: menu && menu.height > 0 ? menu.height : 32 }
}

function stoolMark(stool) {
  if (!validStool(stool)) return { icon:'', shapeLabel:'未记录形态', shapeKey:'', stampShift:0 }
  const h=stool.height+1, s=stool.consistency+1
  const contemporary=stool.edition>=2
  const consistency=(contemporary ? ['成形','偏软','稀摊'] : ['偏硬','常规','偏稀'])[s]
  // Top painted row of each 96 px stamp. All swatches have the same box,
  // but the press needs to travel farther down to meet a shallow puddle.
  const paintedTop=stool.edition===3 ? [[33,35,38],[18,22,30],[4,10,22]]
    : contemporary ? [[33,33,38],[18,19,31],[4,5,23]] : [[32,31,36],[19,17,27],[7,4,18]]
  const stampShift=27-Math.round((48-paintedTop[h][s])*76/96)
  const folder=stool.edition===3 ? 'stools-v3' : contemporary ? 'stools' : 'stools-v1'
  return { icon:'/assets/'+folder+'/'+h+'-'+s+'.png', shapeKey:h+'-'+s,
    shapeLabel:['低','中','高'][h]+'、'+consistency, consistency, stampShift, stampTop:paintedTop[h][s]*100/96 }
}

function monthSummary(d) {
  const totals={}
  const editions={}
  let count=0, activeDays=0
  for (const day of d.days) {
    count+=day.count
    if(day.count>0) activeDays++
    for (const [key,n] of Object.entries(day.shapes || {})) {
      // The stacked and earlier formed drawings describe the same selection.
      const group=key.replace(/^3-/, '2-')
      totals[group]=(totals[group] || 0)+n
      editions[group]=Math.max(editions[group] || 1,Number(key.split('-')[0]))
    }
  }
  const keys=Object.keys(totals).sort((a,b)=>totals[b]-totals[a] || a.localeCompare(b))
  const key=keys[0]
  const [,h,s]=key ? key.split('-').map(Number) : []
  const edition=editions[key]
  const modal=key && d.shapeStatsReady!==false ? stoolMark({height:h-1,consistency:s-1,...(edition>=2 ? {edition} : {})}) : null
  const average=activeDays ? String(Number((count/activeDays).toFixed(2))) : '0'
  return { average, activeDays, modalIcon:modal ? modal.icon : '', modalLabel:modal ? modal.shapeLabel : '' }
}

function calendar(days) {
  if (!days.length) return []
  const first = days[0].date.split('-').map(Number)
  const offset = (new Date(Date.UTC(first[0], first[1] - 1, first[2])).getUTCDay() + 6) % 7
  const cells = Array.from({ length: offset }, (_, i) => ({ id: 'empty' + i, blank: true }))
  days.forEach((day, index) => {
    const parts = day.date.split('-').map(Number)
    cells.push({ id: day.date, count: day.count, ...(day.unavailable?{unavailable:true}:{}), day: parts[2], month: parts[1],
      showMonth: index === 0 || parts[2] === 1, today: index === days.length - 1,
      ...stoolMark(day.latest && day.latest.stool) })
  })
  return cells
}

module.exports = { timer, interval, effort, insets, calendar, stoolMark, monthSummary }
