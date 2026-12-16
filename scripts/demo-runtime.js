// Browser adapters used by build-demo.js. Templates and expressions below come
// exclusively from the checked-in WXML files. No network resources are used.
const phone = document.getElementById('phone')
// The sample gallery opens dated, isolated browser journals so a holiday
// can be tried today. The native mini program always uses its real clock.
const demoQuery=new URLSearchParams(location.search)
const demoDay=demoQuery.get('day') || ''
const demoNoon=/^\d{4}-\d{2}-\d{2}$/.test(demoDay) ? Date.parse(demoDay+'T12:00:00+08:00') : NaN
if(Number.isFinite(demoNoon)){
  const realNow=Date.now.bind(Date),start=realNow()
  Date.now=()=>demoNoon+(realNow()-start)
}
const modules = new Map()
const definitions = new Map()
const stack = []
const memo = new Map()
let loadingPage = ''
function load(id) {
  if (modules.has(id)) return modules.get(id).exports
  const m = { exports: {} }
  modules.set(id, m)
  const localRequire = rel => {
    const parts = id.split('/').slice(0,-1)
    for (const part of rel.split('/')) {
      if (part === '..') parts.pop()
      else if (part !== '.') parts.push(part)
    }
    return load(parts.join('/'))
  }
  // The single-file preview already includes each subpackage's marker module.
  localRequire.async = rel => Promise.resolve().then(() => localRequire(rel))
  MODULES[id](m, m.exports, localRequire)
  return m.exports
}
function canvasImage() {
  const image = new Image()
  let path = ''
  // Keep a native HTMLImageElement for drawImage(), resolving its URL offline.
  Object.defineProperty(image, 'src', {
    get() { return path },
    set(value) {
      path = String(value)
      const key = path.startsWith('/') ? path : '/' + path
      image.setAttribute('src', IMAGES[key] || path)
    }
  })
  return image
}
function Page(def) { definitions.set(loadingPage,def) }
function App(def) { def.onLaunch() }
const prefix = 'dundun.preview.v2.'+(Number.isFinite(demoNoon)?demoDay+'.':'')
// The gesture tour opens directly on an empty sample day. Scope all its
// interactions to this browser tab's lifetime, including its selected theme.
const warmTour=demoQuery.get('mode')==='period' && demoQuery.get('tour')==='warm'
const tourStore=warmTour ? new Map() : null
const wx = {
  vibrateShort({type}) { if(navigator.vibrate)navigator.vibrate(({light:12,medium:20,heavy:32})[type] || 15) },
  canIUse: feature => feature === 'page-container',
  getWindowInfo: () => ({ pixelRatio: window.devicePixelRatio, statusBarHeight: 22,
    windowWidth:phone.clientWidth, windowHeight:phone.clientHeight }),
  getMenuButtonBoundingClientRect: () => ({ top: 28, height: 32 }),
  getStorageInfoSync: () => ({ keys: warmTour ? Array.from(tourStore.keys()) : Object.keys(localStorage).filter(k => k.startsWith(prefix)).map(k=>k.slice(prefix.length)) }),
  getStorageSync: key => JSON.parse((warmTour ? tourStore.get(key) : localStorage.getItem(prefix + key)) || 'null'),
  setStorageSync: (key, value) => { if(warmTour)tourStore.set(key,JSON.stringify(value));else localStorage.setItem(prefix + key, JSON.stringify(value)) },
  removeStorageSync: key => {if(warmTour)tourStore.delete(key);else localStorage.removeItem(prefix + key)},
  createOffscreenCanvas({width,height}) {
    const canvas=document.createElement('canvas')
    canvas.width=width;canvas.height=height
    return canvas
  },
  createInnerAudioContext() {
    const sound = new Audio()
    let src
    return { set src(value) { src=value; sound.src = SOUNDS[value] }, get src(){return src},
      get paused(){return sound.paused}, set volume(value) { sound.volume=value },
      set playbackRate(value) { sound.playbackRate=value }, set loop(value) { sound.loop=value },
      onEnded(cb) { sound.addEventListener('ended',cb) },
      play: () => sound.play().catch(()=>{}), stop() { sound.pause(); sound.currentTime = 0 },
      destroy() { sound.pause();sound.removeAttribute('src');sound.load() } }
  },
  onNetworkStatusChange() {}, offNetworkStatusChange() {},
  redirectTo(options) {
    if(stack.length>1){
      const p=stack.pop(); p.onUnload(); p.el.remove()
    }
    wx.navigateTo(options)
  },
  navigateTo: ({url,success,fail}) => {
    const [route,query] = url.split('?')
    const pageName=route.startsWith('/daily/')?'daily':route.split('/')[2]
    if (!definitions.has(pageName)) {
      if (fail) fail({errMsg:'navigateTo:fail page not found'})
      return
    }
    mount(pageName,Object.fromEntries(new URLSearchParams(query)))
    if (success) success({errMsg:'navigateTo:ok'})
  },
  navigateBack: () => {
    if (stack.length < 2) return
    const p = stack.pop(); p.onUnload(); p.el.remove()
    const prev = stack[stack.length-1]; prev.el.hidden = false; prev.onShow()
  }
}
function expr(value, data) {
  return value.replace(/\{\{([\s\S]*?)\}\}/g, (_, source) => {
    if (!memo.has(source)) memo.set(source, new Function('state','with(state){return ('+source+')}'))
    const v = memo.get(source)(data)
    return v == null ? '' : String(v)
  })
}
function children(source, scope, target) {
  let lastIf = false
  for (const node of source.childNodes) {
    if (node.nodeType === 3) {
      if (node.nodeValue.trim()) target.append(document.createTextNode(expr(node.nodeValue,scope)))
      continue
    }
    if (node.nodeType !== 1) continue
    if (node.hasAttribute('wx:if')) {
      lastIf = !['false','','0'].includes(expr(node.getAttribute('wx:if'),scope))
      if (!lastIf) continue
    } else if (node.hasAttribute('wx:else') && lastIf) continue
    const loop=node.getAttribute('wx:for')
    const scopes=loop ? loop.slice(2,-2).split('.').reduce((obj,k)=>obj[k],scope).map((value,index)=>({
      ...scope, [node.getAttribute('wx:for-item') || 'item']:value, [node.getAttribute('wx:for-index') || 'index']:index
    })) : [scope]
    for (const row of scopes) {
      if (node.tagName === 'block') { children(node,row,target); continue }
      const tag = ({ view:'wx-view', text:'wx-text', image:'img', picker:'label' })[node.tagName] || node.tagName
      const el = document.createElement(tag)
      for (const attr of node.attributes) {
        if (attr.name.startsWith('wx:')) continue
        const name = /^(catch|bind)/.test(attr.name) ? 'data-'+attr.name : attr.name
        const value = expr(attr.value, row)
        if (tag === 'page-container' && name === 'show') el.hidden = value === 'false'
        else if (tag === 'page-container' && name === 'custom-style') {
          // Native viewport-sized overlays occupy the simulated phone on desktop.
          el.style.cssText=value.replace(/\b100v[wh]\b/g,'100%')
        }
        else if (name === 'hidden') el.hidden = value === 'true'
        else if (tag === 'img' && name === 'src') el.setAttribute('src',IMAGES[value] || value)
        else if (tag === 'img' && name === 'mode' && value === 'aspectFit') el.style.objectFit='contain'
        else if (name !== 'disabled' || value === 'true') el.setAttribute(name,value)
      }
      children(node,row,el)
      if(node.tagName==='picker'){
        const input=document.createElement('input')
        input.type=el.getAttribute('mode')
        input.setAttribute('value',el.getAttribute('value'))
        if(el.hasAttribute('end'))input.max=el.getAttribute('end')
        input.style.cssText='position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;box-sizing:border-box'
        el.style.position='relative'
        el.append(input)
      }
      target.append(el)
    }
  }
}
// Patch matching nodes so the running Canvas and receipt animation are preserved.
function patch(parent, next) {
  for (let i=0; i<next.childNodes.length; i++) {
    const src = next.childNodes[i], old = parent.childNodes[i]
    if (!old) { parent.append(src.cloneNode(true)); continue }
    if (src.nodeName !== old.nodeName) { old.replaceWith(src.cloneNode(true)); continue }
    if (old.nodeType === 3) { if (old.nodeValue !== src.nodeValue) old.nodeValue = src.nodeValue; continue }
    for (const attr of Array.from(old.attributes)) {
      if (old.tagName === 'CANVAS' && ['width','height'].includes(attr.name)) continue
      if (!src.hasAttribute(attr.name)) old.removeAttribute(attr.name)
    }
    for (const attr of src.attributes) if (old.getAttribute(attr.name) !== attr.value) old.setAttribute(attr.name,attr.value)
    if(old.tagName==='INPUT' && document.activeElement!==old && old.value!==src.value)old.value=src.value
    patch(old,src)
  }
  while (parent.childNodes.length > next.childNodes.length) parent.lastChild.remove()
}
function mount(name,options = {}) {
  const prev = stack[stack.length-1]
  if (prev) { prev.onHide(); prev.el.hidden = true }
  const el = document.createElement('section'); el.className = 'wx-page'; phone.append(el)
  // WXML accepts logical && in bindings. XML requires both ampersands to be escaped.
  const xml = TEMPLATES[name].replace(/{{[\s\S]*?}}/g,binding=>binding.replace(/&&/g,'&amp;&amp;'))
    .replace(/wx:else(?=[\s>])/g,'wx:else=""')
  const template = new DOMParser().parseFromString('<root xmlns:wx="urn:wx">'+xml+'</root>', 'application/xml')
  if (template.querySelector('parsererror')) throw Error('WXML: '+template.documentElement.textContent)
  const def = definitions.get(name), page = Object.assign({},def,{el, data: JSON.parse(JSON.stringify(def.data))})
  function render() {
    const fragment = document.createDocumentFragment(); children(template.documentElement,page.data,fragment); patch(el,fragment)
  }
  let queued = false, callbacks = []
  page.setData = (values,after) => {
    Object.assign(page.data,values)
    if (after) callbacks.push(after)
    if (!queued) {
      queued = true
      queueMicrotask(() => {
        queued = false
        const ready = callbacks
        callbacks = []
        render()
        ready.forEach(fn=>fn.call(page))
      })
    }
  }
  page.createSelectorQuery = () => {
    const requests = []
    let selector
    return {
      select(s) { selector=s; return this },
      fields() { requests.push({selector,rect:false}); return this },
      boundingClientRect() { requests.push({selector,rect:true}); return this },
      exec(cb) {
        const origin=phone.getBoundingClientRect()
        cb(requests.map(request=>{
          const node=el.querySelector(request.selector)
          if (!node) return null
          if (request.rect) {
            const r=node.getBoundingClientRect()
            return {left:r.left-origin.left,top:r.top-origin.top,right:r.right-origin.left,
              bottom:r.bottom-origin.top,width:r.width,height:r.height}
          }
          node.requestAnimationFrame=window.requestAnimationFrame.bind(window)
          node.cancelAnimationFrame=window.cancelAnimationFrame.bind(window)
          if (name==='period') node.createImage=canvasImage
          const r=node.getBoundingClientRect()
          return {node,width:node.clientWidth,height:node.clientHeight,left:r.left-origin.left,top:r.top-origin.top}
        }))
      }
    }
  }
  const points = new Map()
  el.addEventListener('dragstart',e=>{if(e.target.closest('.calendar-swipe,.gesture-surface'))e.preventDefault()})
  const touches={down:'touchstart',move:'touchmove',up:'touchend',cancelTouch:'touchcancel'}
  const calendarPoints=new Map()
  let blockClick=false
  function pointer(ev,type) {
    const dial=ev.target.closest('.calendar-swipe')
    if(type==='down')blockClick=false
    if(dial || calendarPoints.has(ev.pointerId)){
      const p={identifier:ev.pointerId,clientX:ev.clientX,clientY:ev.clientY}
      if(type==='down'){
        calendarPoints.set(ev.pointerId,p)
        ev.target.setPointerCapture(ev.pointerId)
        page.swipeStart({touches:[...calendarPoints.values()],changedTouches:[p]})
      }else if(type==='up' || type==='cancelTouch'){
        calendarPoints.delete(ev.pointerId)
        if(type==='cancelTouch')page.swipeCancel()
        else blockClick=page.swipeEnd({touches:[...calendarPoints.values()],changedTouches:[p]})
      }
      return
    }
    const surface=ev.target.closest('.gesture-surface')
    if (!surface || (type!=='down' && !points.has(ev.pointerId))) return
    ev.preventDefault()
    const origin=phone.getBoundingClientRect()
    const p = { identifier:ev.pointerId, clientX:ev.clientX-origin.left, clientY:ev.clientY-origin.top }
    if (type === 'down') surface.setPointerCapture(ev.pointerId)
    if (type === 'up' || type === 'cancelTouch') points.delete(ev.pointerId)
    else points.set(ev.pointerId,p)
    const event=touches[type]
    const method=surface.getAttribute('data-catch'+event) || surface.getAttribute('data-bind'+event)
    if (method) page[method]({ type:event, currentTarget:surface, target:ev.target, touches:Array.from(points.values()), changedTouches:[p] })
  }
  for (const [event,method] of Object.entries({ pointerdown:'down',pointermove:'move',pointerup:'up',pointercancel:'cancelTouch' })) el.addEventListener(event,e=>{ if (e.buttons || event !== 'pointermove') pointer(e,method) })
  el.addEventListener('click',e=>{
    if(blockClick && e.detail){blockClick=false;e.preventDefault();return}
    const button=e.target.closest('[data-bindtap]')
    if(button)page[button.dataset.bindtap]({type:'tap',target:e.target,currentTarget:button})
  })
  for(const type of ['input','change'])el.addEventListener(type,e=>{
    const control=e.target.closest('[data-bind'+type+']')
    if(control)page[control.dataset['bind'+type]]({detail:{value:e.target.value},currentTarget:control})
  })
  el.addEventListener('click',e=>{
    if(e.target.matches('label[mode] input') && e.target.showPicker){
      try{e.target.showPicker()}catch(_){}
    }
  })
  stack.push(page); render(); page.onLoad(options); page.onShow(); if(page.onReady)page.onReady()
}
function resize() { phone.style.setProperty('--rpx', phone.clientWidth / 750 + 'px'); stack.forEach(p=>{if (!p.el.hidden && p.onResize) p.onResize()}) }
window.addEventListener('resize',resize)
window.addEventListener('keydown',event=>{
  if(event.key!=='Escape' || event.repeat)return
  const page=stack[stack.length-1]
  const container=page?.el.querySelector('page-container:not([hidden])')
  const close=container?.getAttribute('data-bindbeforeleave') || container?.getAttribute('data-bind:beforeleave')
  if(close && typeof page[close]==='function') {
    event.preventDefault()
    page[close]({type:'beforeleave'})
  } else if(stack.length>1) {
    event.preventDefault()
    wx.navigateBack()
  }
})
document.addEventListener('visibilitychange',()=>{ const p=stack[stack.length-1]; if(document.hidden)p.onHide(); else p.onShow() })
load('app')
if(warmTour){
  const start=load('services/period').today()
  wx.setStorageSync('dundun.period.v1',[{start,end:null,flow:{}}])
}
const demoRoom=Number(demoQuery.get('room'))
if(Number.isFinite(demoNoon) && demoQuery.has('room') && Number.isInteger(demoRoom) &&
   demoRoom>=0 && demoRoom<load('scene/rooms').names.length) load('services/room-selection').rememberRoom(demoRoom)
for (const name of ['room','history','period','daily']) { loadingPage=name; load(name==='daily'?'daily/index':'pages/'+name+'/index') }
resize(); mount('room')
const direct=demoQuery.get('mode')
if(['period','fitness','food'].includes(direct))stack[0].changeMode({currentTarget:{dataset:{mode:direct}}})
