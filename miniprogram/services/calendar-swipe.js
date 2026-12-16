// Day taps, long presses and vertical scrolling stay with the journal. A
// completed horizontal stroke turns exactly one page, even across many cells.
function swipeHandlers(method) {
  return {
    swipeStart(e) {
      const t=e.touches
      this.calendarFinger=t && t.length===1 ? t[0] : null
    },
    swipeCancel(){this.calendarFinger=null},
    swipeEnd(e) {
      const a=this.calendarFinger,b=e.changedTouches && e.changedTouches[0]
      this.calendarFinger=null
      if(!a || !b || a.identifier!==b.identifier || e.touches && e.touches.length)return false
      const dx=b.clientX-a.clientX,dy=b.clientY-a.clientY
      if(!(Math.abs(dx)>=34 && Math.abs(dx)>Math.abs(dy)*1.35))return false
      const step=dx<0?1:-1
      if(this[method](step)!==false && this.setData){
        this.slideOdd=!this.slideOdd
        this.setData({calendarSlide:(step>0?'cal-next':'cal-prev')+(this.slideOdd?'1':'2')})
      }
      return true
    }
  }
}
module.exports={swipeHandlers}
