// Offline only. Keep simulated visits out of storage, cloud totals and the
// user's calendar. Each cohort gets its exact requested monthly visit count.
const {EXCLUDED_DAILY_COUNT}=require('../miniprogram/services/rules')
const cohorts=[
  {people:490,perDay:1/.8},
  {people:70,perDay:1},
  {people:35,perDay:1.3},
  {people:35,perDay:2},
  {people:70,perDay:1/.5}
]
function simulate(){
  const windowDays=30,cap=EXCLUDED_DAILY_COUNT-1
  let seed=20261210
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  const bins=Array(windowDays+1).fill(0)
  const totals=cohorts.map(({people,perDay})=>{
    let visits=0
    for(let i=1;i<=people;i++){
      // Assign 37 and 38 visits alternately for the 1.25/day group.
      const n=Math.round(i*perDay*windowDays)-visits
      visits+=n
      // Sample slots without replacement. Repeated visits on one day only
      // contribute once, and no simulated day reaches the exclusion cutoff.
      const slots=Array.from({length:windowDays*cap},(_,j)=>Math.floor(j/cap))
      const dates=new Set()
      for(let j=0;j<n;j++){
        const index=Math.floor(random()*slots.length)
        dates.add(slots[index])
        slots[index]=slots[slots.length-1]
        slots.pop()
      }
      bins[dates.size]++
    }
    return {people,visits}
  })
  return {windowDays,bins,totals}
}
// This is an offline experiment. Never generate files in the app package.
if(require.main===module)console.log(JSON.stringify(simulate()))
module.exports={simulate}
