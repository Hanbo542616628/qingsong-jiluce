// A single offline handoff. The iframe runs the generated production WXML
// adapter with its own journal prefix, never the viewer's regular preview keys.
const fs=require('node:fs')
const path=require('node:path')
const dir=path.resolve(__dirname,'../previews/v2')
const read=name=>fs.readFileSync(path.join(dir,name),'utf8')
const guide=read('daily.html')
const demo=read('interactive.html')
  .replace('new URLSearchParams(location.search)',"new URLSearchParams('mode=__DAILY_TARGET__')")
  .replace("'dundun.preview.v2.'","'dundun.plan.v1.'")
if(!demo.includes('__DAILY_TARGET__') || !demo.includes('dundun.plan.v1.'))throw Error('Demo adapter changed')
const bundle=Buffer.from(demo).toString('base64')
const setup=`
const source=new TextDecoder().decode(Uint8Array.from(atob('${bundle}'),s=>s.charCodeAt(0)))
const names=['fitness','food','period','room']
function show(mode){
  if(!names.includes(mode))return
  document.querySelector('iframe').srcdoc=source.replace('__DAILY_TARGET__',mode)
  document.getElementById('full').href='?view='+mode
}
const viewer=new URLSearchParams(location.search).get('view')
if(names.includes(viewer)){
  const frame=document.querySelector('iframe')
  document.body.replaceChildren(frame)
  frame.style.cssText='display:block;width:100%;height:100dvh;border:0;border-radius:0'
  frame.srcdoc=source.replace('__DAILY_TARGET__',viewer)
}else show('fitness')
`
const single=guide.replace(/src="([^"]+\.(?:jpg|png))"/g,(_,name)=>{
  const mime=name.endsWith('.png')?'png':'jpeg'
  return 'src="data:image/'+mime+';base64,'+fs.readFileSync(path.resolve(dir,name)).toString('base64')+'"'
}).replace('src="interactive.html?mode=fitness"','').replace('href="interactive.html?mode=fitness"','href="?view=fitness"')
  .replace('href="interactive.html"','href="?view=room"')
  .replace(/  const url='interactive.html[\s\S]+?getElementById\('full'\).href=url/,'  show(tab.dataset.mode)')
  .replace('</script>',()=>setup+'</script>')
const out=path.resolve(dir,'../daily-plan.html')
fs.writeFileSync(out,single)
console.log('Saved',out)

