const {path,oval,line,rounded,sparkle,ease}=require('../scene/ink')
const ink='#422b43',cream='#fffae2',sides=[-1,1]

function grad(c,y,end,...colors){
  const g=c.createLinearGradient&&c.createLinearGradient(0,y,0,end)
  if(!g||!g.addColorStop)return colors[0]
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}
function rect(c,x,y,w,h,color){
  c.fillStyle=color;c.fillRect(x,y,w,h)
}

function face(c,t,hop,zen,egg){
  const blink=ease(.981,1,Math.cos(1.76*t+.9)),shut=Math.max(blink,zen,hop*hop)
  const dx=Math.sin(t*1.7)*1.35
  c.save()
  c.translate(dx,-hop*1.3)
  for(const d of sides){
    const x=21*d,y=-hop*1.6
    oval(c,32*d,10,9.5,5.5,egg?'#ff7a5c':'#ff987e')
    line(c,[32*d-4,11,32*d-2,8],cream,1.6)
    line(c,[32*d+1,11,32*d+3,8],cream,1.6)
    if(shut>.79){
      path(c,['M',x-7,y+2,'Q',x,y-3-7*hop,x+7,y+2],null,ink,3.8)
    }else{
      const h=9.3*(1-shut)
      oval(c,x,y,7.45,h,ink)
      if(h>4){
        oval(c,x,y+h*.55,4.5,2.2,'#9d5971')
        oval(c,x+2,y-h*.4,3,3,'#fffdf2')
        oval(c,x-3,y+.7,1.2,1.2,'#fffdf2')
      }
    }
    const b=-14.5-3*hop
    path(c,['M',x-d*4,b,'Q',x,b-4,d*5+x,b-2+1.7*egg],null,ink,2.35)
  }
  const w=8+4*hop,q=8+6*hop-4*zen
  path(c,['M',-w,4,'Q',1,6-hop*3,w,4,'C',w-1,4+q*1.4,1-w,4+q*1.4,-w,4],'#742640',ink,3)
  if(zen<.5)path(c,['M',-w*.66,4+q*.42,'Q',0,3+q*.15,w*.66,4+q*.42,
    'Q',0,4+q*1.31,-w*.66,4+q*.42],'#ff9393',null)
  c.restore()
}

const confetti=['#ff7066','#68edb7','#fff285','#ffbb44','#fff4da']
function burst(c,age,accent){
  if(age<0||age>=.89)return
  c.save()
  c.globalAlpha*=ease(0,.09,age)*(1-ease(.53,.89,age))
  const u=age/.89
  for(let i=0;i<14;i++){
    const d=i%2===0?1:-1
    const x=d*(58+(2*u-u*u)*(33+(i*53%81)))
    const y=-66-9*(i%4)-u*(225+i*131%162)+u*u*344
    const color=confetti[i%5]
    if(i%3===0)sparkle(c,x,y,8.2,color,accent)
    else{
      c.save();c.translate(x,y);c.rotate(i+u*d*7)
      rounded(c,-3,-5,6,11,1.5,color,accent,1.35)
      c.restore()
    }
  }
  c.restore()
}
module.exports={ink,cream,sides,path,oval,line,rounded,sparkle,ease,grad,rect,face,burst}
