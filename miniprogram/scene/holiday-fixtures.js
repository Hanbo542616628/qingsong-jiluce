// All inlays are local to the moving lid or reservoir face. Their attachment
// planes, occlusion and bevel mask come from the same model as the porcelain.
const {oval,path,poly,line,sparkle}=require('./ink')
const ivory='#fff6d8', gold='#ffd064', amber='#b76635', berry='#bd2845'

function star(g,x,y,size){
  g.save();g.translate(x,y);g.scale(size,size)
  path(g,['M',0,-1,'L',.27,-.32,'L',1,-.3,'L',.44,.17,'L',.62,.93,'L',0,.53,
    'L',-.62,.93,'L',-.44,.17,'L',-1,-.3,'L',-.27,-.32,'Z'],gold,amber,.13)
  path(g,['M',-1,-.3,'L',-.27,-.32,'L',0,-1,'L',0,0,'Z'],ivory,null)
  g.restore()
}

function noel(g){
  // Snow over a fir-green enamel field, under a stepped evergreen.
  path(g,['M',-70,105,'Q',-31,91,8,107,'Q',27,115,68,88,'L',70,160,'L',-70,160,'Z'],'#bcdfdc',null)
  path(g,['M',-69,110,'Q',-13,127,24,105,'Q',42,96,71,104,'L',71,163,'L',-69,163,'Z'],ivory,null)
  oval(g,0,78,54,67,null,gold,2)
  for(const [x,y,s] of [[-36,51,4],[27,41,4],[43,75,5],[-45,86,3],[11,20,2.2]])
    sparkle(g,x,y,s,ivory,null)
  path(g,['M',-7,100,'L',7,100,'L',8,124,'L',-8,124,'Z'],amber,'#66322c',1.8)
  for(const [y,w,col] of [[108,39,'#14836e'],[84,30,'#38ae80'],[61,21,'#69c187']]){
    path(g,['M',0,y-37,'Q',w*.53,y-10,w,y,'Q',w*.45,y+9,0,y+8,
      'Q',-w*.65,y+8,-w,y,'Q',-w*.6,y-11,0,y-37],col,'#0a4b43',2)
    path(g,['M',-w+1,y,'Q',-w*.58,y-9,-w*.34,y-17,'Q',-w*.18,y,0,y-7,
      'Q',w*.22,y-1,w*.4,y-14,'L',w-1,y,'Q',0,y+14,-w+1,y],ivory,null)
  }
  star(g,0,29,11)
  for(const [x,y] of [[-3,49],[13,73],[-9,76],[2,96],[-22,99],[24,99]]){
    oval(g,x,y,4.6,5,berry,gold,1.35)
    oval(g,x-1.5,y-1.3,1.4,1.5,ivory)
  }
}

function giftBow(g){
  path(g,['M',-6,-24,'L',6,-24,'L',6,38,'L',0,34,'L',-6,38,'Z'],berry,'#822537',1)
  for(const s of [-1,1]){
    g.save();g.scale(s,1)
    path(g,['M',2,-3,'Q',7,10,23,14,'L',16,16,'L',16,22,'Q',5,20,0,2,
      'C',37,17,29,-30,4,-8,'Z'],'#e93744','#75243c',1.6)
    path(g,['M',4,-3,'Q',21,-15,22,-6,'Q',19,0,4,-3],'#9c2342',null)
    path(g,['M',6,-7,'Q',17,-16,21,-12],null,'#ff9376',2.1)
    g.restore()
  }
  oval(g,0,-3,6.3,6.5,gold,'#943445',1.6)
  oval(g,-1,-5,2.3,2.3,ivory)
}

function plum(g,x,y,size){
  g.save();g.translate(x,y);g.scale(size,size)
  path(g,['M',-.36,-.5,'C',-.55,-1.18,.55,-1.18,.36,-.5,
    'C',1,-.92,1.3,.14,.57,.15,'C',1.12,.68,.19,1.19,0,.58,
    'C',-.19,1.19,-1.12,.68,-.57,.15,'C',-1.3,.14,-1,-.92,-.36,-.5],
    '#ffe2c3','#8d1e32',.125)
  oval(g,0,0,.44,.44,'#fe998f')
  oval(g,0,0,.19,.19,'#b51d30')
  g.restore()
}
function spring(g){
  // Brass longevity knot on a pair of interleaving lacquer diamonds.
  poly(g,[[0,3],[67,69],[0,136],[-67,69]],'#9d1228',gold,2)
  poly(g,[[0,11],[58,69],[0,127],[-58,69]],'#d12823','#f99944',1.4)
  oval(g,0,65,40,40,'#b61a27',gold,2)
  const weave=['M',0,47,'L',18,65,'L',0,83,'L',-18,65,'Z',
    'M',0,37,'L',28,65,'L',0,93,'L',-28,65,'Z']
  for(const s of [-1,1]){
    path(g,['M',-12,65,'C',-40,65+s*2,-34,65+s*34,-14,65+s*18,'L',13,65-s*11,
      'C',30,65-s*31,41,65,17,65],null,'#ffb836',4.4)
  }
  path(g,weave,null,'#8e2822',7.6)
  path(g,weave,null,gold,5.1)
  path(g,['M',-19,56,'L',-5,42,'M',6,88,'L',22,72],null,ivory,1.4)
  poly(g,[[0,56],[9,65],[0,74],[-9,65]],gold,null)
  line(g,[0,93,0,110],gold,2.6)
  path(g,['M',-3,110,'L',3,110,'L',5,122,'L',0,120,'L',-5,122,'Z'],gold,amber,1)
  oval(g,0,108,3.8,3.8,ivory,amber,1)
  for(const s of [-1,1]){
    g.save();g.scale(s,1)
    path(g,['M',11,155,'Q',51,114,40,83,'L',40,110,'L',24,104,'L',38,115,
      'Q',32,122,29,128,'L',15,125,'L',26,132,'L',4,152,'Z'],'#671832',null)
    plum(g,42,97,9);plum(g,27,106,6.4);plum(g,21,129,9)
    g.restore()
  }
  for(const [x,y] of [[-38,23],[-28,35],[38,24],[29,34],[0,133]])sparkle(g,x,y,4.3,gold,null)
}

function lantern(g){
  const rim='#922734'
  for(const s of [-1,1]){
    g.save();g.scale(s,1)
    path(g,['M',16,0,'C',16,-9,25,-9,26,-4,'C',34,-6,34,4,28,4,'L',17,4],null,gold,1.75)
    g.restore()
  }
  line(g,[0,-22,0,16],gold,2.6)
  path(g,['M',-4,14,'L',4,14,'L',6,25,'L',0,23,'L',-6,25,'Z'],gold,amber,1)
  oval(g,0,-2,17,14,'#ed4227',rim,1.6)
  oval(g,0,-2,11.5,13,'#ff7633',gold,1.35)
  oval(g,0,-2,5.8,13,'#f95020',gold,1.3)
  for(const y of [-15,11])line(g,[-7,y,7,y],gold,4)
}

function heart(g,x,y,w){
  g.save();g.translate(x,y);g.scale(w,w)
  path(g,['M',0,-.47,'C',.74,-1.35,1.89,-.54,0,1,
    'C',-1.89,-.54,-.74,-1.35,0,-.47],'#e63563','#a12753',.11)
  path(g,['M',-.66,-.16,'Q',-.78,-.71,-.26,-.53,'Q',-.52,-.39,-.66,-.16],ivory,null)
  g.restore()
}
function feather(g){
  path(g,['M',7,1,'Q',21,0,31,-13,'Q',33,-3,26,-1,'Q',30,0,21,5,
    'Q',21,10,9,10,'Z'],ivory,'#bb655b',1.3)
  path(g,['M',14,3,'L',25,-1,'M',16,6,'L',21,5],null,'#eeab82',1.4)
}
function valentine(g){
  // A paired swan motif in the glaze leaves a heart in the negative space.
  oval(g,0,79,52,66,'#f68fa9','#cf566d',2)
  oval(g,0,79,49,63,'#ed638c',gold,2.5)
  path(g,['M',-51,93,'Q',-41,107,-8,99,'Q',31,107,51,93,
    'Q',39,142,0,142,'Q',-36,142,-51,93],'#be4372',null)
  for(const s of [-1,1]){
    g.save();g.scale(s,1)
    path(g,['M',18,85,'C',50,55,11,23,6,52,'Q',6,61,14,56,
      'C',23,47,33,64,9,80,'Q',-8,95,7,108,'Q',27,120,44,77,
      'Q',39,83,18,85],ivory,'#ab4661',1.8)
    path(g,['M',12,98,'Q',24,87,38,88,'Q',33,99,22,102,'L',27,98,
      'Q',18,105,12,102], '#ffd7bd','#da8b85',1.1)
    poly(g,[[6,50],[12,55],[0,62]],'#ffbc4a','#a73e44',1)
    oval(g,12,49,1.65,1.8,'#662e50')
    path(g,['M',4,115,'Q',20,119,29,111,'M',10,122,'L',21,120],null,'#ffa8c1',2)
    g.restore()
  }
  heart(g,0,31,8)
  for(const [x,y,s] of [[-33,50,5],[34,71,4],[0,129,4]])sparkle(g,x,y,s,ivory,null)
}

function wingedHeart(g){
  feather(g)
  g.save();g.scale(-1,1);feather(g);g.restore()
  heart(g,0,0,14)
}

function holidayInset(g,type){
  // The exposed underside faces the bowl when its hinge is horizontal.
  g.save();g.translate(0,96);g.scale(1,-1)
  if(type==='noel')star(g,0,0,13)
  if(type==='spring')plum(g,0,0,14)
  if(type==='valentine')heart(g,0,0,12)
  g.restore()
}

module.exports={noel,spring,valentine,holidayInset,giftBow,lantern,wingedHeart}
