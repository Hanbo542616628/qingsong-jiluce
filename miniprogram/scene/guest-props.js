const {oval,line,path,rounded,TAU}=require('./ink')
const {sin,cos}=Math

function perch(c,id,g){
  const [x,y,k]=g.support
  c.save();c.translate(x,y);c.scale(k,k)
  if(id===5){
    const tide=(g.t*.8)%1
    oval(c,0,1,42+15*tide,12+7*tide,null,'rgba(223,255,251,'+(.86-.83*tide)+')',1.6)
    oval(c,0,3,38,10,'#30837a',null)
    path(c,['M',34,5,'C',11,15,-40,10,-39,0,'C',-37,-13,35,-16,38,0,'L',7,0,'Z'],'#91cd45','#325940',1.8)
    line(c,[-29,2,-4,0,-13,7],'#558638',1.4)
    oval(c,19,6,3,1.5,'#e8f9b5',null)
  }else if(id===9){
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1)
      path(c,['M',0,4,'Q',13,-13,31,-8,'Q',21,11,0,4],'#669c34','#415520',1.6)
      line(c,[1,4,23,-5],'#c5cf67',1.2)
      c.restore()
    }
    for(let i=0;i<5;i++)oval(c,8*sin(i*TAU/5),6*cos(i*TAU/5),6.9,5.6,'#fffce0','#dfb24a',1.1)
    oval(c,0,0,5,4.4,'#ffaa2b','#c2822c',1.1)
  }else if(id===12){
    const h=g.seat?14:28
    oval(c,3,h+4,44,7,'rgba(57,23,45,.33)',null)
    path(c,['M',-34,0,'Q',-42,h*.55,-34,h,'Q',0,h+11,34,h,'Q',42,h*.55,34,0,'Z'],'#bd2531','#501a35',2.2)
    oval(c,0,h,34,5.2,'#781f34','#ef9e3e',1.6)
    oval(c,0,1,36,7.8,'#ffeab4','#681e2a',2.1)
    oval(c,0,1,32,5,'#ffd074','#e99b41',1)
    for(let j=-3;j<=3;j++)oval(c,j*10,10-j*j*.48,1.75,1.7,'#ffe998',null)
    if(!g.seat){
      rounded(c,-12,11,24,13,6,'#ef4331','#751632',1.4)
      oval(c,0,18,5,5,'#ffb630','#fff6ac',1.3)
    }
  }
  c.restore()
}
function tracks(c,id,g){
  const t=g.t
  if(id===0){
    const pop=g.tapAge
    if(pop===undefined || pop>.46){
      oval(c,0,0,43,43,'rgba(200,251,255,.2)','#d9ffff',1.6)
      path(c,['M',-36,-13,'Q',-32,-26,-20,-31],null,'#fffeef',4.8)
      path(c,['M',14,36,'Q',28,32,33,22],null,'#ffc3d1',3.6)
    }else for(let i=0;i<8;i++){
      const r=44+37*pop,a=TAU*i/8
      oval(c,r*sin(a),r*cos(a),3-6*pop,3-6*pop,'#effffe','#a2edfa',.9)
    }
  }else if(id===6){
    for(let i=0;i<7;i++){
      const p=(t*2.7+i/7)%1
      oval(c,-20-38*p,26-48*p*(1-p)+(i%2)*4,3.7-3*p,2.6-2*p,'#f7feff','#a2cfe6',.8)
    }
    path(c,['M',-34,23,'Q',-31,31,24,26,'Q',38,26,41,19,'Q',42,36,24,33,'L',-24,33,'Q',-36,32,-34,23],'#ff525e','#263251',2.3)
    line(c,[-16,30,14,30],'#ffdc61',2.1)
  }else if(id===7){
    const aim=49+17*sin(t*3.4)
    path(c,['M',30,1,'L',aim+15,25,'L',aim-12,25,'Z'],'rgba(112,255,236,.32)',null)
    oval(c,aim,25,13,2,'#bdfff1',null)
  }else if(id===10){
    for(let i=0;i<7;i++){
      const p=(t*1.6+i*.143)%1
      oval(c,-11-27*p+sin(i*4+t)*9,6+30*p,3*(1-p),5*(1-p),i%2?'#ffcc38':'#ff6d28',null)
    }
  }
}
module.exports={perch,tracks}

