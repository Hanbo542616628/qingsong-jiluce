const paperBeats = Object.freeze({
  duration:2400, crack:.105, emerge:.18, catch:.48, close:.58, flat:.95,
  // Hold the paper at its reading pose while the ink recedes. Reuse the
  // exact unfolding trajectory for the quicker trip back through the lid.
  settleMs:180, returnMs:1450
})

function returnProgress(age){
  const {settleMs,returnMs,flat}=paperBeats
  return age<=settleMs ? 1-(1-flat)*age/settleMs : flat*Math.max(0,(returnMs-age)/(returnMs-settleMs))
}

module.exports = { paperBeats,returnProgress }
