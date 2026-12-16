const { line, path, poly } = require('./ink')

// Paint coordinates run along the real wall, with the floor at zero.
const finishes = [
  ['#f4e5c8','#7fb4a2','#517f76','#c1e5c4','#446d63'],
  ['#dca369','#c48a54','#9b6640','#efc08b','#72523b'],
  ['#912f38','#a0393e','#652630','#ce5b50','#402e34'],
  ['#f0d4b9','#479b83','#287763','#84bda3','#397761'],
  ['#ffdf94','#ffdf94','#d6b46f','#fff0be','#82aab0'],
  ['#edd8bc','#e2cdb6','#c1ac93','#f8e8d0','#947d70'],
  ['#475767','#3c4d60','#2d3b4d','#5b6b79','#303946'],
  ['#abb15f','#a3a75a','#89904d','#c9ca77','#787e47'],
  ['#f2d9b7','#f2d9b7','#cfab8b','#fbe6c9','#ac6246'],
  ['#e7c8c8','#ead1ca','#bda4a3','#ffebe3','#b59899']
]
function rect(g,x,y,w,h,color) {
  g.fillStyle=color
  g.fillRect(x,y,w,h)
}
function tiled(g,lo,hi,top,pitch,rise,base,grout,gloss,offset,window) {
  rect(g,lo,-top,hi-lo,top,base)
  for(let row=0;row*rise<top;row++){
    const y=-Math.min(top,(row+1)*rise), bottom=-row*rise
    if(window && (bottom<window.top || y>window.bottom))continue
    const start=Math.floor((lo-(row%2)*offset)/pitch)*pitch+(row%2)*offset
    rect(g,lo,y,hi-lo,.9,grout)
    for(let x=start;x<hi;x+=pitch){
      if(window && (x+pitch<window.left || x>window.right))continue
      rect(g,x,y,.83,bottom-y,grout)
      if(base===finishes[0][1]){
        const n=(Math.floor(x/pitch)*13+row*7+80)&7
        if(n<5)rect(g,x+.83,y+.9,pitch-.83,bottom-y-.9,n<2?'#8dbfa9':'#76ab9b')
        line(g,[x+1.6,bottom-1,x+pitch-1,bottom-1,x+pitch-1,y+2],'#689b8c',1.1)
        if(n===1 || n===6)line(g,[x+4,y+4,x+11,y+4],'#bde4c5',1.15)
      }
      if(gloss && x+3<hi && x+pitch>lo)
        line(g,[Math.max(lo,x+2),y+1.7,Math.min(hi,x+pitch-2),y+1.7],gloss,.64)
    }
  }
}
function stone(g,lo,hi,top,window) {
  for(let row=0;row*41<top;row++){
    const y=-row*41, offset=(row%2)*49
    if(window && (y+1<window.top || y-41>window.bottom))continue
    rect(g,lo,y-1.3,hi-lo,1.2,'#313f50')
    rect(g,lo,y+.25,hi-lo,.65,'#566573')
    const first=Math.floor((lo-offset)/98)*98+offset
    for(let x=first;x<hi;x+=98){
      if(window && (x+98<window.left || x>window.right))continue
      rect(g,x,y-41,.86,41,'#2e3b4c')
      const seed=Math.abs(row*19+Math.floor(x)*13)%71,vein=y-9-seed%19
      const j=seed%12
      path(g,['M',x+3+j,vein,'Q',x+18+j,vein-2,x+29+j,vein-.5,'L',x+35+j,vein-1.5,
        'Q',x+43+j,vein+.3,x+58+j,vein-2,'M',x+69,vein-2.4,'L',x+78,vein-3.2],null,'#5b6872',.65)
      line(g,[x+15+j,vein+1,x+22+j,vein+.8],'#374552',.95)
      rect(g,x+61,vein+2,5,.77,'#33414e')
    }
  }
}
function tide(g,lo,hi,window) {
  const crest=x=>96+8*Math.sin(x/23)+2.3*Math.sin(x/13)
  const points=[[lo,0],[lo,-crest(lo)]]
  for(let x=lo+4;x<hi;x+=4)points.push([x,-crest(x)])
  points.push([hi,-crest(hi)],[hi,0])
  poly(g,points,'#67a58a',null)
  tiled(g,lo,hi,83,21,21,'#459a81','#297f6a','#90c3a2',0,window)
  const edge=[]
  for(let x=lo;x<hi;x+=4)edge.push(x,-crest(x)+1.3)
  edge.push(hi,-crest(hi)+1.3)
  line(g,edge,'#c7d4ad',1.6)
}
function wallFinish(g,id,lo,hi,top=248,window) {
  const [upper,lower,shadow,light,base]=finishes[id],w=hi-lo
  rect(g,lo,-top,w,top+.5,upper)
  switch(id) {
    case 0:
      tiled(g,lo,hi,106,45,23,lower,shadow,light,22.5,window)
      rect(g,lo,-106,w,3.2,'rgba(41,83,75,.22)')
      rect(g,lo,-111,w,5.2,shadow)
      rect(g,lo,-110,w,2.8,'#ecce92')
      rect(g,lo,-110,w,1.2,'#ffefc9')
      rect(g,lo,-8,w,4,'#5d8e7d')
      break
    case 1:
      rect(g,lo,-20,w,20,'#936645')
      rect(g,lo,-20,w,1.5,'#c69966')
      for(let x=Math.floor(lo/68)*68;x<hi;x+=68)rect(g,x,-20,.7,20,'#76553e')
      break
    case 2:
      for(let x=Math.floor(lo/13)*13;x<hi;x+=13){
        if(window && (x+7<window.left || x>window.right))continue
        rect(g,x,-top,2.7,top,shadow)
        rect(g,x+3,-top,2,top,'#b84c48')
        rect(g,x+5.5,-top,1,top,light)
      }
      rect(g,lo,-13,w,13,'#473335')
      rect(g,lo,-14.2,w,1.4,'#cf9c60')
      break
    case 3:tide(g,lo,hi,window);break
    case 5:tiled(g,lo,hi,top,32,17,lower,shadow,light,16,window);break
    case 6:
      stone(g,lo,hi,top,window)
      rect(g,lo,-11,w,8,'rgba(216,153,83,.12)')
      rect(g,lo,-7.5,w,4,'rgba(238,166,86,.23)')
      rect(g,lo,-4.8,w,2,'#eaa557')
      rect(g,lo,-3,w,1.6,'#ffd083')
      return
    case 7:
      for(let x=Math.floor(lo/67)*67;x<hi;x+=67){
        line(g,[x+5,-54,x+12,-53.4,x+18,-55],light,.52)
        line(g,[x+37,-131,x+49,-132],shadow,.56)
      }
      break
    case 8:
      rect(g,lo,-13,w,13,base)
      for(let x=Math.floor(lo/31)*31;x<hi;x+=31)rect(g,x,-12.5,.8,12.5,'#d99b72')
      rect(g,lo,-13.7,w,1.2,'#e4b590')
      return
  }
  rect(g,lo,-4.7,w,4.7,base)
  rect(g,lo,-4.9,w,1.05,light)
}
module.exports={finishes,wallFinish,rect,tiled}
