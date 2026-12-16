const {TAU,path,poly,line}=require('./ink')
const {lidFinish}=require('./fixture-finishes')

// The seat surface, water and hinge share one datum with the seated actor.
// Below that surface each section is [height, half width, half depth, centre z].
// The four rim coefficients describe the front, back, fore/aft taper and width.
const profiles={
  apartment:[.94,.63,.07,.99], surf:[.96,.75,.115,1.01],
  clay:[1.03,.85,.062,1.018], velvet:[.81,.37,-.02,.99],
  cedar:[.88,.72,.04,1.025], river:[1.02,.95,.032,1.031],
  // Ease the front corners away from the planted heel during the shoulder
  // handoff. Preserve the square rear, the hinge axis and the lid contact.
  glacier:[.73,.49,-.011,1], lunar:[.725,.26,.022,1.012],
  pearl:[.97,.69,.168,1.02], bamboo:[.9,.83,.096,.992],
  basalt:[.74,.67,.055,1.024], noel:[.804,.42,.032,1.01],
  spring:[.745,.325,.016,1.004], valentine:[.98,.767,.116,1.017]
}
function rim(shape,rx,rz,center) {
  const [front,back,taper,width]=profiles[shape]
  return Array.from({length:40},(_,i)=>{
    const a=i*TAU/40,cs=Math.cos(a),sn=Math.sin(a),e=sn<0?back:front
    return [rx*width*Math.sign(cs)*Math.abs(cs)**e*(1+taper*sn),
      center+rz*Math.sign(sn)*Math.abs(sn)**e]
  })
}

// Cistern records give half-width, half-depth, top height and corner rounding.
// The rear corners clear both ±48° views with the front fixed at the hinge. Finishes
// are ordered from shade to rim light. Bands join neighbouring sections of the actual shell.
const styles=[
  {shape:'apartment',pan:['#8a8779','#b1aa96','#d3cbb6','#eee7d3','#fcf6e5'],lid:'#f3ecdb',edge:'#b8ae98',
    base:[[0,33,45,28],[3,35,47,27],[6,34,46,25],[10,29,40,21],[15,29,42,21],[20,41,58,24],[27,53,68,21],[37,60,74,14],[49,63,77,11],[62,62,77,10]],
    reservoir:[47,17,139,.39],handle:'chrome',footBolts:true},
  {shape:'surf',pan:['#155478','#227d97','#35b4bd','#8de5dc','#e4fff0'],lid:'#fff3cd',edge:'#dc9855',
    base:[[0,34,42,26],[4,38,45,25],[10,34,44,24],[16,26,40,21],[21,38,55,21],[30,52,70,17],[46,62,77,11],[52,64,78,10],[56,64,78,10],[62,62,77,10]],
    reservoir:[54,17,130,.68],handle:'button',bands:[[52,56,'#fff3ce']]},
  {shape:'clay',pan:['#73382e','#a84b32','#cf6841','#ef9558','#ffd187'],lid:'#ed9557',edge:'#ae5036',
    base:[[0,33,45,24],[5,40,49,23],[9,39,48,23],[15,30,42,22],[20,30,42,22],[28,49,64,17],[40,62,75,12],[46,63,76,12],[54,63,77,11],[59,61,76,11],[62,62,77,10]],
    reservoir:[47,20,141,.81],handle:'button',matte:true,bands:[[5,9,'#ffce77'],[46,54,'#188a8d'],[59,62,'#ffce77']]},
  {shape:'velvet',pan:['#32162e','#511c34','#7c2136','#a83a44','#e57d59'],lid:'#9d203d',edge:'#651532',
    base:[[0,41,53,23],[4,43,55,22],[7,43,54,22],[9,40,52,22],[13,31,44,20],[21,28,43,20],[29,45,67,15],[47,61,77,11],[56,63,78,10],[59,63,78,10],[62,62,77,10]],
    reservoir:[50,15,146,.28],handle:'brass',trim:'brass',bands:[[4,7,'#e6a653'],[56,59,'#f9c975']]},
  {shape:'cedar',pan:['#593421','#854626','#ab6132','#cf8545','#f7bf6e'],lid:'#edb96c',edge:'#a85a31',
    base:[[0,59,73,10],[5,58,73,10],[20,52,66,11],[34,52,66,11],[46,58,73,10],[57,61,77,10],[62,62,77,10]],
    reservoir:[49,20,136,.78],handle:'button',matte:true,skirt:true,fluted:true,trim:'bark'},
  {shape:'river',pan:['#324c56','#4a6b70','#739895','#aac6b7','#dbebce'],lid:'#9fc5b8',edge:'#5c8785',
    base:[[0,36,49,25],[5,44,52,24],[10,43,51,24],[15,35,48,23],[19,32,43,22],[23,42,57,19],[27,41,56,19],[31,36,53,17],[34,47,67,16],[45,61,76,12],[54,65,79,10],[62,62,77,10]],
    reservoir:[53,20,124,.95],handle:'button',bands:[[15,19,'#355453'],[27,31,'#385b61']]},
  {shape:'glacier',pan:['#27569a','#3d91c7','#73c6ea','#b7efff','#f6fffa'],lid:'#b8edff',edge:'#66b8e7',
    base:[[0,53,68,12],[7,55,69,12],[19,48,62,14],[30,56,68,12],[45,53,70,11],[55,63,78,10],[58,64,78,10],[62,62,77,10]],
    reservoir:[47,17,143,.34],handle:'side',skirt:true,trim:'snow',bands:[[58,62,'#edfffc']]},
  {shape:'lunar',pan:['#313952','#646e81','#8e9fab','#e2e0d5','#fffceb'],lid:'#e9ebe6',edge:'#8494a4',
    base:[[0,46,62,16],[5,48,64,15],[10,48,64,15],[14,43,60,15],[20,42,60,15],[27,49,66,14],[31,54,69,14],[49,60,75,11],[56,62,77,11],[60,62,77,11],[62,62,77,10]],
    reservoir:[50,15,132,.23],handle:'button',skirt:true,trim:'orange',bands:[[0,10,'#41475d'],[14,20,'#f56827'],[56,60,'#3e4a62']]},
  {shape:'pearl',pan:['#6a417c','#985291','#cd75a5','#f6aec1','#ffe0c9'],lid:'#ffc8ce',edge:'#be6596',
    base:[[0,35,44,26],[5,40,49,23],[8,37,46,23],[16,28,38,22],[23,38,51,21],[37,55,69,17],[47,61,76,10],[57,63,77,10],[62,62,77,10]],
    reservoir:[57,16,144,.71],handle:'button',fluted:true,trim:'pearl',bands:[[5,8,'#fee3b2'],[57,62,'#f9cbac']]},
  {shape:'bamboo',pan:['#285748','#448064','#75ad83','#b8d69a','#edf1c1'],lid:'#deefbc',edge:'#86b785',
    base:[[0,37,50,24],[4,38,51,23],[10,33,46,22],[17,33,46,21],[20,40,57,20],[32,53,69,15],[47,62,76,11],[52,63,77,10],[55,63,77,10],[62,62,77,10]],
    reservoir:[50,16,132,.42],handle:'button',trim:'cane',bands:[[0,4,'#cb924b'],[52,55,'#e3b963']]},
  {shape:'basalt',pan:['#271935','#3a2640','#51405a','#655771','#938697'],lid:'#51435f',edge:'#312743',
    base:[[0,55,70,12],[7,56,71,12],[19,48,65,14],[22,48,65,14],[31,54,68,14],[43,60,74,11],[58,63,78,10],[62,62,77,10]],
    reservoir:[49,18,141,.49],handle:'button',skirt:true,matte:true,trim:'magma',bands:[[19,22,'#ff7229'],[58,62,'#fd6a21']]},
  {shape:'noel',pan:['#113e48','#145450','#187362','#248972','#6fc49a'],lid:'#146254',edge:'#ce3745',edgeLight:'#ff775b',
    base:[[0,43,54,20],[4,46,56,20],[8,46,56,20],[15,39,52,20],[23,40,58,15],[37,59,75,11],[47,62,77,10],[50,63,78,10],[58,63,78,10],[62,62,77,10]],
    reservoir:[48,15,140,.33],handle:'brass',trim:'frost',
    bands:[[4,8,'#eab756'],[47,50,'#ffd372'],[50,58,'#cc3941'],[58,62,'#fff6d5']]},
  {shape:'spring',pan:['#721833','#9f1e2b','#cf2d2e','#ee4430','#ff8254'],lid:'#c9232e',edge:'#8b1930',edgeLight:'#ba2731',
    base:[[0,44,55,19],[4,47,58,19],[7,47,58,19],[10,39,51,20],[13,39,51,20],[19,31,44,22],[25,48,65,15],[43,62,76,11],[53,63,77,10],[57,64,78,10],[62,62,77,10]],
    reservoir:[47,15,143,.29],handle:'button',trim:'brass',
    bands:[[4,7,'#f4b74b'],[10,13,'#8a1631'],[53,57,'#ffcc59'],[57,62,'#941732']]},
  {shape:'valentine',pan:['#a95072','#cf7393','#f1a8b5','#ffd4d5','#fff3e6'],lid:'#ffdde0',edge:'#e57c98',
    base:[[0,35,48,23],[4,40,51,22],[7,40,51,22],[13,28,41,22],[19,26,41,22],[23,28,46,22],[32,46,65,15],[47,60,76,11],[56,63,78,10],[59,63,78,10],[62,62,77,10]],
    reservoir:[52,17,135,.74],handle:'button',fluted:true,trim:'roseGold',
    bands:[[4,7,'#ffda8f'],[19,23,'#c74968'],[56,59,'#df9a65']]}
]

// Follow the real crown instead of stamping an oval lip on every profile.
// Only the small arcs that catch the key light are picked out in white.
function lidArtwork(g,style,bevel) {
  if(style.shape!=='apartment')lidFinish(g,style)
  const matte=style.matte
  poly(g,bevel.shade,'rgba(53,27,48,.19)',null)
  poly(g,bevel.glow,matte?'rgba(255,238,176,.30)':'rgba(255,255,240,.57)',null)
  path(g,['M',-54,71,'Q',-54,29,-24,17,'Q',-40,32,-44,55,
    'Q',-46,67,-51,78,'Q',-54,80,-54,71,'Z'],matte?'rgba(255,247,218,.15)':'rgba(255,255,248,.58)',null)
  line(g,bevel.light,matte?'rgba(255,231,177,.6)':'rgba(255,255,250,.94)',1.7)
  if(!matte) {
    path(g,['M',-44,62,'Q',-39,39,-31,35,'Q',-35,46,-40,65,'Z'],'rgba(255,255,251,.54)',null)
    line(g,bevel.glint,'rgba(255,255,253,.85)',1.35)
  }
}

module.exports={styles,rim,lidArtwork}
