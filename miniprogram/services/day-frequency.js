const { EXCLUDED_DAILY_COUNT } = require('./rules')

// Use the dates printed on the sheet. Empty dates count toward the window.
// A date containing only ineligible visits is excluded, as is an old cloud
// row whose durations are unknown. Never suppress entries in the journal.
function dayFrequency(days,shortVisits) {
  let recorded=0,valid=0
  for(const {date,count} of days) {
    if(count===0){valid++;continue}
    if(!Number.isInteger(count) || count<0 || count>=EXCLUDED_DAILY_COUNT)continue
    const n=shortVisits[date]
    if(Number.isInteger(n) && n>0 && n<=count){recorded++;valid++}
  }
  return {recorded,valid}
}

function frequencyTicket(counts) {
  if(!counts || !Number.isInteger(counts.valid) || !Number.isInteger(counts.recorded) ||
     counts.valid<1 || counts.valid>30 || counts.recorded<1 || counts.recorded>counts.valid)return null
  const {recorded,valid}=counts
  const value=Math.round(100*recorded/valid)
  return {
    value,recorded,valid,
    label:'近30天，'+valid+'个有效日中有'+recorded+'天有记录，如厕频率为'+value+'%'
  }
}

module.exports={dayFrequency,frequencyTicket}
