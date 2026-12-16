const {ink,cream,sides,path,oval,line,rounded,sparkle,ease,grad,rect,face,burst}=require('./art-ink')
const wood='#965146',leaf='#397655'

function tomato(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r/16,r/16)
  oval(c,0,0,16,15,grad(c,-13,14,'#ffab55','#ff5943','#dc3440'),ink,2.5)
  path(c,['M',-11,-11,'L',-3,-12,'L',-1,-18,'L',2,-13,
    'L',9,-14,'L',4,-10,'L',6,-6,'L',-1,-9,'L',-6,-7,'L',-5,-10,'Z'],
    '#99d349',leaf,1.5)
  oval(c,-9,-5,2.8,2,cream);oval(c,-12,0,1,1,cream)
  c.restore()
}
function sprig(c,x,y,s,angle){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s)
  path(c,['M',0,0,'Q',-21,-21,-2,-41,'Q',24,-24,0,0],grad(c,-41,0,'#cee65e','#37b074'),leaf,2.1)
  path(c,['M',0,0,'L',-1,-29,'M',0,-11,'L',5,-18,'M',-1,-19,'L',-6,-23],null,leaf,1.7)
  c.restore()
}

function windowBox(c){
  rounded(c,13,17,161,174,8,'#f2a46b','#c77651',2.4)
  rounded(c,18,19,151,171,5,'#fff3cd',wood,1.4)
  rect(c,24,25,139,159,grad(c,41,179,'#7cdaf2','#b4f3ef','#ffffc4'))
  oval(c,118,96,23,23,'#fff195',cream,3)
  path(c,['M',33,118,'Q',31,111,46,110,'Q',55,93,70,103,'Q',85,101,90,113,
    'L',117,118],cream,null)
  path(c,['M',24,182,'L',24,125,'Q',40,101,53,142,'Q',61,132,71,145,
    'Q',92,130,106,151,'Q',128,118,139,132,'Q',155,109,163,123,
    'L',163,183],'#abe89e',null)
  path(c,['M',25,103,'L',53,25,'L',81,25,'L',25,163,
    'M',42,161,'L',95,25,'L',104,25,'L',50,161],'rgba(255,254,222,.37)',null)
  rect(c,23,125,141,7,'#fff5cf');rect(c,88,25,8,160,'#fff4d1')
  rounded(c,6,179,171,12,4,'#f7b369',wood,2)
  line(c,[11,181,167,181],cream,2)
  // Gingham scallops at the upper edge of the window.
  for(let i=0;i<7;i++){
    const x=13+i*23
    path(c,['M',x,18,'L',x+23,18,'L',x+23,65,'Q',x+13,85,x,65,'Z'],
      i%2?'#fff2d6':'#ff9982','#cb694d',1.5)
    rect(c,x+1,49,21,8,i%2?'#ffd6ac':'#f47a68')
  }
  for(let i=0;i<6;i++)sprig(c,43+4*i,161,.93+.21*Math.cos(i*3),i*.55-1.31)
  path(c,['M',33,152,'L',74,152,'L',68,178,'L',39,178,'Z'],
    grad(c,152,178,'#ffaf61','#d56042'),wood,2.3)
  rounded(c,29,148,49,9,3,'#fd9861',wood,2.3)
  path(c,['M',41,160,'L',43,168],null,'#ffe5a4',3)
}
function jar(c,x,h,color){
  rounded(c,x,101-h,30,h,7,'#fff5cd',wood,1.9)
  rounded(c,x+2,110-h,26,h-11,5,color,null)
  rounded(c,x-1,96-h,32,9,3,'#de8a52',wood,1.9)
  rounded(c,x+7,112-h,16,10,3,'#fff1ca',wood,1.4)
  line(c,[x+4,110-h,x+4,116-h],'white',2.6)
}
function shelves(c){
  for(let i=0;i<3;i++)jar(c,240+i*43,36+i%2*9,['#e69f4d','#e58874','#80c08e'][i])
  rounded(c,212,100,199,11,3,'#f1a766',wood,2.2)
  line(c,[218,102,390,102],cream,1.8)
  line(c,[236,111,236,121,390,121],wood,2)
  for(const x of [264,292,320]){
    c.save();c.translate(x,122)
    oval(c,0,2,4,5,'#fff2c3',wood,1.6)
    rounded(c,-2.8,6,5.6,28,2.7,'#e59955',wood,1.7)
    if(x===292){
      rounded(c,-9,30,18,20,4,'#ffbb6c',wood,1.9)
      for(const u of [-4,0,4])line(c,[u,35,u,44],wood,1.5)
    }else{
      oval(c,0,39,8,12,x===264?'#7dc2bf':'#ffc266',wood,1.9)
      path(c,['M',-4,34,'Q',-6,40,-3,43],null,cream,2)
    }
    c.restore()
  }
  c.save();c.translate(364,198);c.rotate(-.18)
  rounded(c,-9,-75,18,32,8,'#f2ab5e',wood,2.2)
  oval(c,0,-67,3.3,3.3,cream,wood,1.7)
  rounded(c,-24,-54,48,72,11,'#efb566',wood,2.4)
  rounded(c,-20,-49,40,61,9,null,'#d68751',1.8)
  path(c,['M',-13,-39,'Q',-8,-29,-13,-5,'M',11,-41,'L',13,-21],null,'#ffdb88',2)
  c.restore()
}
function paint(c){
  rect(c,-2,-440,394,665,grad(c,0,211,'#ffdbaf','#ffefcc','#ffbf96'))
  for(let y=10;y<210;y+=42){
    const off=(y%84===10)?0:-26
    for(let x=off;x<390;x+=52)
      rounded(c,x,y,52,42,4,null,'#f5bb8c',1.35)
  }
  windowBox(c);shelves(c)
  path(c,['M',110,24,'L',166,24,'L',356,219,'L',222,219],'rgba(255,255,202,.28)',null)
  rect(c,-1,209,392,106,grad(c,209,310,'#ffe89c','#ffc279','#f1a55c'))
  line(c,[0,210,390,210],wood,2.6)
  line(c,[0,213,390,213],cream,2.6)
  for(const y of [232,265,304]){
    line(c,[0,y,390,y],'#db864f',1.8)
    line(c,[0,y+2,390,y+2],'#ffe6a2',1.8)
  }
  for(let i=0;i<27;i++){
    const x=i*61%390,y=i*29%94+216
    path(c,['M',x,y,'Q',x+11,y-3,x+25,y],null,'#eb9e55',1.6)
  }
  // A striped café cloth under the bowl.
  path(c,['M',103,222,'L',287,222,'L',344,312,'L',40,312,'Z'],'#fff5d1','#ad5e43',2.4)
  for(let i=-4;i<=4;i++){
    const x=195+i*22
    path(c,['M',x-5,223,'L',x+5,223,'L',203+i*36,311,'L',186+i*36,311],
      'rgba(254,127,98,.34)',null)
  }
  path(c,['M',100,229,'L',290,229,'L',295,237,'L',95,237,
    'M',85,249,'L',303,249,'L',311,262,'L',76,262,
    'M',63,280,'L',323,280,'L',334,298,'L',51,298],'rgba(242,94,96,.39)',null)
  oval(c,35,254,42,7,'rgba(142,60,50,.26)')
  tomato(c,23,230,19);tomato(c,52,241,16);tomato(c,21,249,10)
  for(const [x,y,s] of [[325,232,8],[368,247,7],[363,238,8]]){
    oval(c,x-2,y+s,1.28*s,3,'rgba(122,62,43,.24)')
    oval(c,x,y,s,s,grad(c,y-s,y+s,'#d3e458','#6ebe43'),leaf,2)
    oval(c,x-s*.4,y-s*.4,2,1.5,cream)
  }
  c.save();c.translate(341,252);c.rotate(.4)
  sprig(c,0,-30,.87,-.69);sprig(c,0,-33,.86,.19);sprig(c,0,-30,.75,.77)
  path(c,['M',-14,-23,'C',-19,-37,15,-44,14,-23,'Q',8,-1,2,9,
    'Q',-6,17,-14,-23],grad(c,-33,5,'#ffba34','#fb6727'),ink,2.5)
  path(c,['M',-12,-24,'L',-5,-23,'M',11,-17,'L',6,-16,'M',-7,-8,'L',-1,-7],
    null,'#c95431',2.1)
  line(c,[-5,-30,2,-31],'#ffea8c',3.2)
  c.restore()
}

const glaze={
  breakfast:['#ff9264','#e94e41','#ac3447'],
  lunch:['#58dfd3','#23aab7','#18748c'],
  dinner:['#af9eee','#845bb9','#5a4187'],
  snack:['#ffbf44','#fa7a33','#b84d34']
}
function bowl(c,colors){
  rounded(c,-39,-8,78,12,5,colors[2],ink,3)
  path(c,['M',-90,-50,'Q',-85,-4,0,0,'Q',85,-4,90,-50,
    'Q',0,-35,-90,-50],grad(c,-45,1,...colors),ink,3.6)
  path(c,['M',-77,-33,'Q',0,-19,77,-33],null,cream,2.5)
  path(c,['M',-65,-24,'Q',-4,2,65,-24,'Q',4,11,-65,-24],colors[0],null)
  for(let i=1;i<=4;i++)for(const d of sides)oval(c,d*(i*11+12),-17-i*1.2,2.4,2.4,cream)
  path(c,['M',-91,-57,'Q',-2,-43,91,-57,'C',100,-57,98,-45,88,-44,
    'Q',0,-29,-88,-44,'C',-98,-45,-100,-57,-91,-57],
    grad(c,-56,-39,'#fffeeb','#ffddb2'),ink,3.4)
  oval(c,0,-22,15.5,14.5,cream,ink,2.6)
  path(c,['M',0,-13,'C',-25,-24,-6,-35,0,-26,'C',8,-35,23,-24,0,-13],
    '#fa6264','#ab4747',1.7)
}
function toque(c,t,hop){
  c.save()
  c.translate(-12,-47)
  c.rotate(-.13+.04*Math.cos(3.1*t)-.14*hop)
  path(c,['M',-21,4,'C',-48,1,-38,-27,-21,-25,
    'C',-13,-44,16,-42,21,-24,'C',46,-24,42,6,21,4,'Z'],
    grad(c,-37,5,'#fffdef','#fff9df','#ffce97'),ink,3.5)
  path(c,['M',-12,-6,'L',-15,-13,'M',-1,-6,'L',1,-19,'M',12,-6,'L',15,-14],
    null,'#ce8865',2.5)
  path(c,['M',-24,-6,'Q',-1,-10,24,-6,'L',22,9,'Q',0,5,-22,9,'Z'],
    '#fffcde',ink,3.1)
  path(c,['M',-18,3,'Q',4,0,19,3],null,'#ffc67c',2.3)
  c.restore()
}
function chef(c,t,hop,sway){
  c.save()
  c.translate(4*sway,-93-23*hop+Math.cos(t*3)*3)
  c.rotate(.045*sway+.056*hop)
  path(c,['M',-52,-12,'C',-61,-50,-24,-47,-16,-51,'C',16,-63,29,-38,36,-38,
    'C',63,-35,51,-18,61,-10,'C',80,9,61,22,58,30,
    'C',49,57,23,44,13,52,'C',-14,70,-33,49,-48,48,
    'C',-67,44,-54,29,-64,19,'C',-76,4,-61,-8,-52,-12],
    grad(c,-50,49,'#ffffef','#fffadc','#ffcb91'),ink,3.5)
  path(c,['M',-51,-22,'Q',-50,-41,-33,-39,'M',43,-29,'Q',51,-25,50,-16,
    'M',-58,4,'Q',-63,7,-55,14],null,'#ffffff',5)
  oval(c,0,0,47,45,grad(c,-38,45,'#ffe955','#ffbf32','#ff8128'),'#b45430',2.6)
  path(c,['M',-40,3,'Q',-23,46,26,29,'Q',-15,63,-40,3],'#ff9b35',null)
  path(c,['M',-37,-17,'Q',-31,-29,-16,-32],null,'#fff3a2',5)
  oval(c,-39,-9,2.6,2.3,cream)
  path(c,['M',30,-24,'Q',36,-20,37,-14],null,'#fff6a4',3.3)
  face(c,t,hop,0,true)
  toque(c,t,hop)
  c.restore()
}
function hands(c,hop,sway){
  for(const d of sides){
    c.save();c.scale(d,1)
    c.translate(45+d*4*sway,-53-9*hop)
    c.rotate(d*.1*sway+hop*.63)
    path(c,['M',-9,3,'C',-15,-6,-3,-18,7,-12,
      'C',19,-7,18,9,6,9,'Q',-5,11,-9,3],
      grad(c,-12,8,'#fffef4','#ffdfaa'),ink,2.9)
    path(c,['M',-3,2,'Q',3,4,7,1],null,'#eda873',2)
    c.restore()
  }
}
function steam(c,t,hop){
  for(const d of sides){
    const k=t*3+.9*d
    c.save()
    c.translate(d*(81+4*Math.cos(k)),-86-6*Math.sin(k)-4*hop)
    c.scale(d,1)
    path(c,['M',1,5,'C',14,-13,-21,-21,1,-42,
      'C',-6,-17,16,-22,1,5],'rgba(255,255,230,.94)',null)
    path(c,['M',11,-13,'Q',1,-23,15,-32],null,'#fff6d9',2.7)
    c.restore()
  }
}
function move(c,t,phase,hop,age,kind){
  const sway=Math.sin(t*2),colors=glaze[kind]||glaze.breakfast
  oval(c,-3,4,99,12,'rgba(151,66,60,.27)')
  oval(c,-3,2,56,6,'rgba(125,57,60,.32)')
  steam(c,t,hop)
  burst(c,age,'#be5640')
  oval(c,0,-53,94,15,colors[2],ink,3.3)
  oval(c,0,-52,86,11,'#ffb83e')
  for(const d of sides){
    c.save();c.scale(d,1)
    sprig(c,56,-57,1.08,.43+.1*sway)
    sprig(c,66,-54,.9,.98-.08*sway)
    c.restore()
    sparkle(c,101*d,-67,5+2*Math.sin(3*t+d),cream,null)
  }
  chef(c,t,hop,sway)
  for(const d of sides){
    oval(c,d*17,-53,8,7,'#97d843',leaf,2)
    oval(c,d*36,-54-16*hop,8,8,'#77c34c',leaf,2)
    tomato(c,d*(69+9*hop),-61-hop*(d>0?45:35),13)
  }
  bowl(c,colors)
  hands(c,hop,sway)
}
module.exports={paint,move}
