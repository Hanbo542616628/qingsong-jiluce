const { MAX_REFERENCE_DURATION, EXCLUDED_DAILY_COUNT, populationReference, referencePercent } = require('./rules')

function shortVisit($) {
  const duration = $.subtract(['$endedAt', '$startedAt'])
  return $.and([$.gte([duration, 0]), $.lte([duration, MAX_REFERENCE_DURATION])])
}

async function readReference(db, appId, weeks, sessions, owner, dates, personal) {
  const _ = db.command, $ = _.aggregate
  const eligible = $.and([shortVisit($), $.eq(['$referenceConsent', 1])])
  const daily = {
    _id: '$day', raw: $.sum(1),
    visits: $.sum($.cond({if: eligible, then: 1, else: 0}))
  }
  const inWindow = $.and([$.gte(['$_id', dates[0]]), $.lte(['$_id', dates[dates.length - 1]])])
  const perOwner = {
    _id: null, visits: $.sum('$visits'), days: $.sum(1),
    recentDays: $.sum($.cond({if: inWindow, then: 1, else: 0})),
    recentVisits: $.sum($.cond({if: inWindow, then: '$visits', else: 0}))
  }
  const other = $.neq(['$_id', owner])
  const overall = {
    _id: null, visits: $.sum('$total.visits'), days: $.sum('$total.days'),
    comparisonVisits: $.sum($.cond({if: other, then: '$total.recentVisits', else: 0}))
  }
  if (personal) {
    const below = $.lt([$.multiply(['$total.recentVisits', personal.days]),
      $.multiply(['$total.recentDays', personal.visits])])
    overall.lowerVisits = $.sum($.cond({if: $.and([other, below]), then:'$total.recentVisits', else:0}))
  }
  // Keep a bounded histogram throughout. An account with years of sessions
  // contributes a single compact document to the join.
  for (let i = 0; i < 9; i++) {
    const name = 'form' + i
    const matches = $.and([eligible, $.eq(['$stool.height', Math.floor(i / 3) - 1]),
      $.eq(['$stool.consistency', i % 3 - 1])])
    daily[name] = $.sum($.cond({if: matches, then: 1, else: 0}))
    perOwner[name] = $.sum('$' + name)
    overall[name] = $.sum('$total.' + name)
  }
  // Historical visit documents have no appId. Week documents supply the
  // trusted app -> owner mapping, and the existing owner index finds visits.
  const rows = await db.collection(weeks).aggregate().match({appId, referenceConsent:1})
    .group({_id: '$owner'})
    .lookup({
      from: sessions, let: {subject: '$_id'},
      pipeline: $.pipeline().match(_.expr($.eq(['$owner', '$$subject'])))
        .group(daily).match({raw: _.lt(EXCLUDED_DAILY_COUNT), visits: _.gt(0)})
        .group(perOwner).done(),
      as: 'total'
    }).unwind('$total').group(overall).end()
  const totals = rows.list[0] || {}
  const comparisonVisits = totals.comparisonVisits || 0
  return {
    ...populationReference(totals), comparisonVisits, comparedOn: dates[dates.length - 1],
    personalDailyRate: personal ? personal.visits / personal.days : null,
    percentBelow: referencePercent(personal, comparisonVisits, totals.lowerVisits || 0)
  }
}

module.exports = {shortVisit, readReference}
