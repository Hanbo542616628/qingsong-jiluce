// Pack consecutive poses without overlapping their filtering gutters.
function motionAtlasLayout(maxEdge,gutter){
  function allocate(page, width, height) {
    const fitting = page.free.filter(r => r.w >= width && r.h >= height)
    if (!fitting.length) return null
    fitting.sort((a,b) => Math.min(a.w-width, a.h-height) - Math.min(b.w-width, b.h-height) ||
      a.w*a.h-b.w*b.h)
    const {x,y} = fitting[0], right = x+width, bottom = y+height
    const free = []
    for (const r of page.free) {
      const rx = r.x+r.w, by = r.y+r.h
      if (x >= rx || right <= r.x || y >= by || bottom <= r.y) {free.push(r); continue}
      if (r.x < x) free.push({x:r.x, y:r.y, w:x-r.x, h:r.h})
      if (r.y < y) free.push({x:r.x, y:r.y, w:r.w, h:y-r.y})
      if (rx > right) free.push({x:right, y:r.y, w:rx-right, h:r.h})
      if (by > bottom) free.push({x:r.x, y:bottom, w:r.w, h:by-bottom})
    }
    page.free = free.filter((r,i) => !free.some((s,j) => i!==j && r.x>=s.x && r.y>=s.y &&
      r.x+r.w<=s.x+s.w && r.y+r.h<=s.y+s.h && (r.w*r.h < s.w*s.h || i>j)))
    page.w = Math.max(page.w, right)
    page.h = Math.max(page.h, bottom)
    return {u:x+gutter, v:y+gutter}
  }

  function newPage() {return {w:0,h:0,free:[{x:0,y:0,w:maxEdge,h:maxEdge}],frames:[]}}
  return {allocate,newPage}
}
module.exports={motionAtlasLayout}
