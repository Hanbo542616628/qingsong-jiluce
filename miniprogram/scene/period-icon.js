const {path,oval}=require('./ink')

// The drop's palette encodes recorded blood colour, independently of pain.
const red=['#ff4258','#c62e51','#44293f']
const colors=[red,['#ffa9b0','#f7788b','#8c3448'],red,['#a7223c','#7d112b','#442030']]
const drop=['M',-.85,-9.5,'Q',0,-10.7,.85,-9.5,'C',3,-6,7.4,-2.1,7.4,2.5,
  'C',7.4,12.3,-7.4,12.3,-7.4,2.5,'C',-7.4,-2.1,-3,-6,-.85,-9.5,'Z']

function stamp(c,x,y,k,palette,hollow) {
  const [body,shade,ink]=palette
  c.save();c.translate(x,y);c.scale(k,k)
  if(hollow) {
    path(c,drop,null,ink,3.05)
    path(c,drop,null,body,1.85)
  } else {
    path(c,drop,body,null)
    path(c,['M',-6,5,'C',-1,9,6,5,5.5,-2,'C',11,8,-2,14,-6,5],shade,null)
    path(c,drop,null,ink,1.12+.43/k)
    path(c,['M',-4.3,1.4,'Q',-4.1,-.7,-2.3,-2.7],null,'#fff',1.35+.52/k)
  }
  c.restore()
}

// Centre the same 5:4 artwork in a calendar cell or a choice button.
function drawPeriodIcon(c,x,y,size,level=0,color=0) {
  if(!(size>0))return
  const palette=colors[color] || red
  c.save();c.translate(x,y);c.scale(size/30,size/30)
  c.lineJoin=c.lineCap='round'
  if(+level===2) {
    stamp(c,-6.85,-.6,.8,palette)
    stamp(c,6.85,.6,.8,palette)
  } else {
    if(+level===3) {
      stamp(c,-9.35,.7,.6,palette)
      stamp(c,9.35,.7,.6,palette)
    }
    stamp(c,0,0,+level===1 ? 1 : .96,palette,!+level)
  }
  if(!+color)oval(c,11.4,-8.45,2.05,2.05,null,red[2],1.55)
  c.restore()
}

module.exports={drawPeriodIcon}
