const {line,path,rounded}=require('./ink')
const {loadCanvasImage}=require('./packed-image')

const {bar}=require('../modes/bar')
// Draw in logical units matching the WXML hit targets.
const size=44,glyph=35,inset=(size-glyph)/2
const ink='#30233d',cream='#fff0cc',mint='#8bf4cc',coral='#ff805e',gold='#ffd069'

function fallbackIcon(c,name,x,y){
  c.save()
  c.translate(x+inset,y+inset);c.scale(glyph/72,glyph/72)
  c.lineJoin=c.lineCap='round'
  if(name==='period'){
    path(c,['M',35,7,'C',30,18,12,30,12,43,'C',12,72,59,72,59,43,'Q',59,31,35,7],'#ff5169',cream,3)
    line(c,[21,35,28,25],cream,5)
    line(c,[26,43,26,46],ink,4);line(c,[44,43,44,46],ink,4)
    path(c,['M',30,50,'Q',35,55,40,50],null,ink,3)
  }else if(name==='fitness'){
    line(c,[10,45,62,23],cream,9)
    for(const x of [13,23,48,58])line(c,[x-7,37-x/3,x+5,64-x/3],mint,7)
  }else if(name==='food'){
    line(c,[41,41,60,9,48,37,66,18],gold,4)
    path(c,['M',7,31,'Q',35,-4,63,31,'Z'],cream,ink,2)
    path(c,['M',7,33,'C',8,65,61,65,63,33,'Z'],coral,cream,3)
  }else if(name==='toilet'){
    rounded(c,9,8,23,30,3,cream,ink,2)
    path(c,['M',15,35,'L',63,35,'Q',60,49,44,53,'L',45,61,'L',17,61,'Z'],cream,ink,2)
    line(c,[13,35,61,35],mint,6)
  }else{
    path(c,['M',8,29,'L',20,29,'L',35,15,'Q',38,13,39,17,'L',39,56,
      'Q',38,60,34,56,'L',21,44,'L',8,44,'Z'],mint,ink,2.8)
    c.fillStyle=cream;c.fillRect(13,33,5,6)
    if(name==='mute'){
      line(c,[47,27,62,44],coral,5);line(c,[62,27,47,44],coral,5)
    }else{
      path(c,['M',46,27,'Q',57,36,46,45,'M',53,18,'Q',71,36,53,55],null,gold,4)
    }
  }
  c.restore()
}

function button(c,x,y){
  rounded(c,x+2,y+3,size,size,13,'#271f34',null)
  rounded(c,x+1,y+1,size-2,size-2,12,'#30263e','#fff0bd',2)
}

function halo(c,x,y,seconds,rays){
  // Nested translucent strokes avoid a per-frame shadow-blur surface.
  const strength=.18+.41*(1-Math.cos(seconds*Math.PI*2/2.2))
  c.save()
  const opacity=c.globalAlpha
  // Fit the rim inside the left edge and any unusually short top inset.
  // The rotation happens inside the bounds, behind both opaque buttons.
  c.save()
  c.translate(x+size/2,y+size/2)
  c.scale(31/40,Math.min(1,(y+21)/40))
  c.rotate((seconds%13.2)*Math.PI*2/13.2)
  c.globalAlpha=opacity*(.63+.37*strength)
  let drawn=false
  if(rays){
    try{c.drawImage(rays,-40,-40,80,80);drawn=true}catch(_){/* Native texture was evicted. */}
  }
  if(!drawn){
    c.beginPath()
    for(let i=0;i<12;i++){
      c.moveTo(0,0);c.lineTo(30,-3.8);c.lineTo(i%2?35:39,0);c.lineTo(30,3.8);c.closePath()
      c.rotate(Math.PI/6)
    }
    c.fillStyle='#ffdf71';c.fill()
  }
  c.restore()
  for(const [spread,alpha] of [[6,.12],[3.5,.24],[1.5,.54]]){
    c.globalAlpha=opacity*strength*alpha
    rounded(c,x-spread,y-spread,size+2*spread,size+2*spread,13+spread,null,'#ffd56e',3)
  }
  c.restore()
}

function makeHomeControls(canvas){
  const icons={}
  let disposed=false
  if(canvas && typeof canvas.createImage==='function'){
    for(const name of ['toilet','sound','mute','calendar-rays','period','fitness','food']){
      loadCanvasImage(canvas,'/assets/controls/'+name+'.png').then(image=>{
        if(!disposed)icons[name]=image
      },()=>{})
    }
  }
  function icon(c,name,x,y){
    if(icons[name]){
      try{c.drawImage(icons[name],x+inset,y+inset,glyph,glyph);return}
      catch(_){delete icons[name]}
    }
    fallbackIcon(c,name,x,y)
  }
  return {
    draw(c,frame,{top,muted,unread,layout}){
      if(disposed || frame.phase!=='idle')return
      c.save()
      const b=layout && layout.tabs ? layout : bar('room',frame.width)
      const scale=b.barSize/size
      if(unread)halo(c,10+(b.barSize-size)/2,top+(b.barSize-size)/2,frame.time || 0,icons['calendar-rays'])
      function paint(name,x,y,picked){
        c.save()
        if(scale!==1){c.translate(x,y);c.scale(scale,scale);x=y=0}
        button(c,x,y)
        if(picked){
          rounded(c,x+1,y+1,42,42,12,'#784161','#ffda72',2)
          rounded(c,x+13,y+46,18,4,2,'#ffda72','#37243a',1)
        }
        icon(c,name,x,y)
        c.restore()
      }
      for(const tab of b.tabs)paint(tab.icon,tab.x,top,tab.active)
      paint(muted?'mute':'sound',b.soundX,top+b.soundOffset,false)
      c.restore()
    },
    dispose(){
      disposed=true
      for(const name of Object.keys(icons))delete icons[name]
    }
  }
}

module.exports={makeHomeControls}
