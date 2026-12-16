const { clamp, ease, mix } = require('./ink')

// Cross-sections of whole deposits, from their rear/top edge to the foot.
// The same row and colour cell in adjacent materials morph together.
const materials = [
  {
    step:2.325, lap:1.28, inks:['#55333a','#a96143','#e7a86f','#794337','#c88955'],
    layers:[
      [[-.70,.51],[-1.23,1.12],[-1.73,1.61],[-2.04,1.93],[-2.22,2.18],[-2.02,2.08],[-1.56,1.63]],
      [[-.48,.09],[-.38,.43],[-.77,.91],[-1.23,1.24],[-1.58,1.48],[-1.55,1.41],[-1.24,1.09]],
      [[-.37,-.08],[-.41,.09],[-.32,.37],[-.63,.73],[-.96,1.03],[-1.07,1.01],[-.83,.77]]
    ],
    paint:['22224411','42222411','44422111','41111113','41111333','11133333','33333333']
  },
  {
    step:1.60, lap:1.04, inks:['#60353d','#bc7b58','#f2c18a','#955b46','#d79b6e'],
    layers:[
      [[-.95,-.13],[-1.65,.63],[-1.91,1.61],[-2.33,2.14],[-2.49,2.40],[-2.17,2.68],[-1.51,2.21]],
      [[.18,.90],[-.53,1.26],[-1.17,1.52],[-1.65,1.91],[-1.83,1.98],[-1.69,1.74],[-1.17,1.47]],
      [[-.96,-.20],[-1.28,.35],[-1.32,.75],[-1.46,1.03],[-1.50,1.25],[-1.24,1.29],[-.95,.97]]
    ],
    paint:['42224411','42222441','44241113','44111443','41111143','11143333','13333333']
  },
  {
    step:.905, lap:.78, inks:['#663b43','#ac6955','#f2bd89','#935649','#d7956b'],
    layers:[
      [[-1.18,.48],[-1.86,1.41],[-2.31,2.11],[-2.24,2.64],[-2.76,2.52],[-2.28,1.84],[-1.37,.86]],
      [[-.21,1.62],[-1.28,2.05],[-1.83,2.73],[-2.89,2.94],[-2.96,2.61],[-2.21,2.25],[-1.52,1.61]],
      [[-1.94,-.16],[-2.48,1.34],[-2.73,2.12],[-2.91,2.46],[-2.69,2.81],[-2.14,2.57],[-1.49,1.32]]
    ],
    paint:['11114111','14442111','14224111','41111141','11114411','41111111','11111113']
  }
]
const colourChannels=materials.map(m=>m.inks.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))))
const columns=8
const settled=new Map()

function stoolForm(stool={},settleInPlace=false) {
  const h=clamp(stool.height || 0,-1,1)
  const consistency=clamp(stool.consistency == null ? -1 : stool.consistency,-1,1)
  const atDetent=Number.isInteger(h) && Number.isInteger(consistency)
  const key=(h+1)*3+consistency+1
  if(atDetent && settled.has(key))return settled.get(key)
  const from=consistency<0 ? 0 : 1, to=from+1, t=consistency<0 ? consistency+1 : consistency
  const a=materials[from], b=materials[to]
  const step=mix(a.step,b.step,t), lap=mix(a.lap,b.lap,t)
  const base=step*.92
  const count=2+h, complete=Math.floor(count), travel=count-complete
  const groups=[],colours=new Map()
  function tone(i,j) {
    if(t===0)return a.inks[i]
    if(t===1)return b.inks[j]
    const key=i*5+j
    if(!colours.has(key)) {
      const channels=colourChannels[from][i].map((n,k)=>Math.round(mix(n,colourChannels[to][j][k],t)))
      colours.set(key,'rgb('+channels.join(',')+')')
    }
    return colours.get(key)
  }
  for(let index=0;index<Math.ceil(count);index++) {
    const airborne=index===complete
    // Follow the same physical piece both ways. Its underside meets the
    // existing shoulder before its final short settling motion.
    const distance=airborne && !settleInPlace ? 1-ease(0,1,travel) : 0
    const alpha=airborne ? ease(0,settleInPlace ? 1 : .30,travel) : 1
    const shiftY=-distance*mix(3.05,2.38,(consistency+1)/2)
    const shiftX=distance*(index===1?.23:-.26)
    const top=base-(index+1)*step+shiftY
    const rows=a.layers[index], rowHeight=(step+(index>0?lap:0))/rows.length
    const blocks=rows.map(([left,right],r)=>{
      const x=mix(left,b.layers[index][r][0],t)+shiftX
      const w=mix(right-left,b.layers[index][r][1]-b.layers[index][r][0],t)
      const runs=[]
      for(let j=0;j<columns;j++) {
        const k=index===1 && r%3===1 ? Math.min(columns-1,j+1) : j
        const shade=tone(+a.paint[r][k],+b.paint[r][k])
        const prev=runs[runs.length-1]
        if(prev && prev.shade===shade)prev.end=j+1
        else runs.push({start:j,end:j+1,shade})
      }
      return {x,y:top+r*rowHeight,w,h:rowHeight,runs}
    })
    groups.push({blocks,alpha,airborne})
  }
  const top=groups[groups.length-1].blocks[0].y
  const form={groups,edge:tone(0,0),top,base,height:base-top,travel}
  if(atDetent)settled.set(key,form)
  return form
}

function outlinePath(c,rows) {
  c.beginPath()
  c.moveTo(rows[0].x,rows[0].y)
  for(const row of rows){c.lineTo(row.x+row.w,row.y);c.lineTo(row.x+row.w,row.y+row.h)}
  for(let r=rows.length-1;r>=0;r--){
    const row=rows[r]
    c.lineTo(row.x,row.y+row.h);c.lineTo(row.x,row.y)
  }
  c.closePath()
}

function drawForm(c,form,direction=0,outline=.057) {
  const moving=form.groups.find(g=>g.airborne)
  c.save()
  if(moving && direction) {
    const shoulder=moving.blocks[Math.floor(moving.blocks.length/2)]
    // Displacement cues stay outside the real layer's silhouette.
    const length=.67*Math.sin(form.travel*Math.PI),alpha=moving.alpha*Math.sin(form.travel*Math.PI)
    c.save();c.globalAlpha*=alpha;c.fillStyle='#fff0bb'
    for(const [x,factor] of [[shoulder.x-.26,1],[shoulder.x+shoulder.w+.21,.68]]) {
      const y=direction>0 ? shoulder.y-length : shoulder.y+shoulder.h
      c.fillRect(x,y,.065,length*factor)
    }
    c.restore()
  }
  // Outline the union before colouring the overlapping deposits. A liquid
  // patch can join the same wet surface without an outline cutting it in two.
  for(const group of form.groups) {
    c.save();c.globalAlpha*=group.alpha
    outlinePath(c,group.blocks)
    c.strokeStyle=form.edge;c.lineWidth=outline*2;c.lineJoin='round';c.stroke()
    c.restore()
  }
  for(const group of form.groups) {
    c.save();c.globalAlpha*=group.alpha
    outlinePath(c,group.blocks);c.clip()
    for(const row of group.blocks) {
      for(const run of row.runs) {
        c.fillStyle=run.shade
        c.fillRect(row.x+row.w*run.start/columns,row.y,
          row.w*(run.end-run.start)/columns+.014,row.h+.014)
      }
    }
    c.restore()
  }
  c.restore()
}

module.exports={stoolForm,drawForm}
