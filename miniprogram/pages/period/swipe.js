// A gesture edits one axis only. Missing values remain missing on the
// other axis even though the idle character is drawn as a single red drop.
const clamp=v=>Math.max(1,Math.min(3,v))
function track(touch,p){
  const dx=p.clientX-touch.x,dy=p.clientY-touch.y
  if(!touch.axis){
    if(Math.max(Math.abs(dx),Math.abs(dy))<10)return
    touch.axis=Math.abs(dx)>Math.abs(dy)?'color':'level'
  }
  const horizontal=touch.axis==='color'
  const delta=horizontal?dx:dy
  const start=touch[touch.axis] || (horizontal?2:1)
  const amount=clamp(start+delta/touch.step)
  const moved=Math.abs(delta)>=Math.max(17,touch.step*.33)
  // A short, intentional flick advances one step. A held drag can cross two.
  const chosen=moved?clamp(start+Math.sign(delta)*Math.max(1,Math.round(Math.abs(delta)/touch.step))):touch[touch.axis]
  return {level:horizontal?touch.level:chosen,color:horizontal?chosen:touch.color,
    liveAmount:horizontal?touch.level:amount,liveColor:horizontal?amount:touch.color,
    dx:horizontal?Math.tanh(dx/50)*12:0,dy:horizontal?0:Math.tanh(dy/50)*10}
}
module.exports={track}
