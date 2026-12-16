// node scripts/preview-visitors.js [assembled-mini-project]
const fs=require('node:fs'), path=require('node:path'), os=require('node:os')
const assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const mini=path.resolve(process.argv.slice(2).find(a=>a!=='--gallery') || root,'miniprogram')
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {createCanvas,GifEncoder}=require(require.resolve('@napi-rs/canvas',{paths:[root,bundled]}))
const {renderScene,createPoseCache,shot,projection}=require(path.join(mini,'scene'))
const {visitorStates,hitGuest}=require(path.join(mini,'scene/visitors'))
const folder=path.join(root,'previews/v2')
const makeView=(id,width,height,phase='idle')=>{
  const surface=createCanvas(width,height),ctx=surface.getContext('2d')
  const cache=createPoseCache(createCanvas,1)
  let guestTap
  return (time,tap=false)=>{
    const f={width,height,phase,progress:0,time,phaseTime:time,orbitTime:time,
      roomId:id,fixtureId:id,timingVersion:12,pressed:false,guestTap}
    if(tap){
      const cam=projection(shot(f).cam,width,height)
      const target=visitorStates(f,id,cam).find(g=>g.number===0)
      const number=hitGuest(f,cam,target.x,target.y-target.scale*target.lift)
      assert.equal(number,0)
      guestTap={id,number,at:time}
    }
    renderScene(ctx,f,null,cache)
    return surface
  }
}
// A local review surface, external to the mini program. Load just the
// selected canvas to avoid fourteen simultaneous render and sound loops.
function gallery(){
  const {names}=require(path.join(mini,'scene/rooms'))
  const locations=[
    [11,'礼盒里弹出雪人','2026-12-25'],[12,'小狮子跃上鼓面','2027-02-06'],[13,'飞信绕过天鹅湖','2027-02-14'],
    [3,'黑猫跳上吧凳'],[4,'松鼠顺着树干下探'],[5,'青蛙跃上荷叶'],
    [1,'两只蟹分头赶海'],[2,'骆驼走近嚼树叶'],[6,'企鹅绕过雪坡'],
    [7,'月球车出舱探路'],[8,'小丑鱼从珊瑚间上浮'],[9,'蝴蝶绕着茶花停落'],
    [10,'小龙从火山口飞出'],[0,'泡泡鸭沿着瓷砖升起']
  ]
  const choices=locations.map(([id,story,day],index)=>{
    const preview=makeView(id,178,384)
    const thumbnail=preview(4).toBuffer('image/jpeg',88).toString('base64')
    return '<button data-id="'+id+'" data-day="'+(day||'2026-12-12')+'" aria-pressed="'+(index===0)+'"><img alt="" src="data:image/jpeg;base64,'+thumbnail+'"><span><b>'+names[id]+'</b><small>'+story+'</small></span></button>'
  })
  const markup=fs.readFileSync(path.join(__dirname,'preview-visitors.html'),'utf8')
    .replace('<!--holidays-->',choices.slice(0,3).join('')).replace('<!--everyday-->',choices.slice(3).join(''))
  fs.writeFileSync(path.join(folder,'places.html'),markup)
}
function sheet(){
  const w=242,h=522,gap=6
  const make=(cols,rows,height)=>{
    const panel=createCanvas(cols*w+gap*(cols+1),rows*height+gap*(rows+1))
    const g=panel.getContext('2d')
    g.fillStyle='#fff3d9';g.fillRect(0,0,panel.width,panel.height)
    return panel
  }
  const ids=[0,1,2,3,4,5,6,7,8,9,10,11,12,13]
  const cover=make(3,1,h),panel=make(5,3,h),seat=make(5,3,180)
  const add=(canvas,view,i,rows=5,height=h)=>canvas.getContext('2d')
    .drawImage(view,0,0,w,height,gap+(i%rows)*(w+gap),gap+Math.floor(i/rows)*(height+gap),w,height)
  for(const id of ids){
    const draw=makeView(id,w,h)
    if(id!==0)draw(3.58,true)
    const shot=draw(4)
    if(id>=11)add(cover,shot,id-11,3)
    add(panel,shot,id)
    add(seat,makeView(id,w,h,'seated')(4),id,5,180)
  }
  add(panel,makeView(2,w,h,'seated')(4),14)
  add(seat,makeView(5,w,h)(3.42),14,5,180)
  for(const [name,canvas] of [['visitors',panel],['visitors-seated',seat],['festival-guests',cover]])
    fs.writeFileSync(path.join(folder,name+'.jpg'),canvas.toBuffer('image/jpeg',94))
}
function trio(ids,file){
  const w=200,h=432,gap=4,stage=createCanvas(3*w+gap*2,h),g=stage.getContext('2d')
  const guests=ids.map(id=>makeView(id,w,h))
  g.fillStyle='#fff3d9';g.fillRect(0,0,stage.width,h)
  const gif=new GifEncoder(stage.width,h,{repeat:0,quality:9})
  for(let n=0;n<114;n++){
    for(const [i,draw] of guests.entries())g.drawImage(draw(n/20,n===65+i*7),i*(w+gap),0)
    const pixels=g.getImageData(0,0,stage.width,h).data
    gif.addFrame(new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength),stage.width,h,{delay:50})
  }
  fs.writeFileSync(path.join(folder,file+'.gif'),gif.finish())
}
function pair(){
  const w=252,h=544,scene=createCanvas(w*2+4,h),ctx=scene.getContext('2d')
  const left=makeView(2,w,h),right=makeView(1,w,h)
  ctx.fillStyle='#fff3d9';ctx.fillRect(w,0,4,h)
  const gif=new GifEncoder(scene.width,h,{repeat:0,quality:7})
  for(let i=0;i<220;i++){
    const t=i/20
    ctx.drawImage(left(t,i===99),0,0)
    ctx.drawImage(right(t,i===61),w+4,0)
    const pixels=ctx.getImageData(0,0,scene.width,h).data
    gif.addFrame(new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength),scene.width,h,{delay:50})
  }
  fs.writeFileSync(path.join(folder,'crabs-and-camel.gif'),gif.finish())
}
gallery()
if(!process.argv.includes('--gallery')){
sheet()
trio([11,12,13],'festival-guests')
trio([3,4,5],'stool-tree-bridge')
pair()
}


