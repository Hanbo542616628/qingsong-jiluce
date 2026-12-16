// Run with node scripts/build-sounds.js. All takes and tunes are original.
// Room IDs retain the installed asset paths. Never assign by array position.
const {SOUND_FILES,roomCues}=require('../miniprogram/sound')
const {rate,track,arch,sin,smooth}=require('./foley')
const {mixAuditions}=require('./mix-auditions')
const built=new Set()
function take(name,duration,level,score,room) {
  if(!SOUND_FILES[name] || built.has(name))throw Error('Unmapped or duplicate sound '+name)
  const instrument=track(name,duration)
  score(instrument)
  instrument.render(SOUND_FILES[name],level,room)
  built.add(name)
}

// Ceramic, rubber stops, and the little click of the lifting catch.
take('hinge',.48,.137,({knock,rub,strike})=>{
  knock(.003,423,.55,.026)
  knock(.027,284,.65,.037)
  rub(.015,.356,.34,250,2.3)
  strike(.071,321,.10,.14,[[1,.75,1],[1.8,.4,.86]],.048,-.3)
  knock(.368,187,.41,.024)
  knock(.382,573,.17,.026)
})
take('lid',.257,.181,({knock,strike,wash})=>{
  knock(.001,239,.98,.033)
  knock(.013,166,1.07,.053)
  strike(.006,653,.22,.094,[[1,1,1],[1.69,.4,.91],[2.26,.41,.71],[3.82,.3,.37]])
  wash(.001,.067,1.1,485,211,1.2,x=>(1-x)**2)
  knock(.053,375,.24,.021)
},.17)
take('steps',.096,.215,({knock,wash,rub})=>{
  knock(0,154,.89,.019)
  rub(.006,.072,.37,694,.48)
  wash(.005,.05,1,207,190,1.43)
  knock(.032,291,.42,.015)
})
take('pivot',.165,.157,({rub,knock,grains})=>{
  rub(0,.136,.86,365,1.85)
  grains(.032,.10,19,1420,.23)
  knock(.086,235,.48,.02)
})
// The wrist passes the hip, then the knees, 510 ms apart. Match both
// passes to the two friction peaks instead of drawing out one long zipper.
take('fabric',1.114,.14,({knock,rub,grains})=>{
  knock(.015,510,.32,.021)
  knock(.042,849,.12,.029)
  rub(0,.223,.49,516,1.62)
  rub(.239,.536,.59,363,1.64)
  grains(.292,.38,58,2230,.14)
  rub(.814,.266,.71,576,.49)
  grains(.845,.19,29,970,.31)
  knock(1.016,263,.28,.023)
})

// A closed-mouth hum with independently drifting pitch, airflow and formants.
// Soft onset, no sung vowel or intelligible speech. Air persists as it tails off.
function hum(s,at,len,base,level) {
  let phase=0,jitter=0
  s.layer(at,len,(t,x)=>{
    jitter=.92*jitter+.08*(s.random()-.5)
    const openness=arch(x)**.6
    const pitch=base+21*smooth(x*4)-43*smooth((x-.3)*1.65)
    phase+=(pitch+sin(t*4.8)*1.5+sin(t*9.4)*.69+7*jitter)/rate
    let sample=0
    for(let n=1;n<=19;n++){
      const f=n*pitch
      const resonance=(c,w)=>1/(1+((f-c)/w)**2)
      const form=.12+resonance(257+37*openness,133)*1.45+resonance(1020-115*x,132)*.34+
        resonance(2010,178)*.18+resonance(2670,170)*.17
      sample+=sin(n*phase+.065*n*n)*form/(n**1.19)
    }
    return level*smooth(x*6)*smooth((1-x)*1.95)*sample*(1+.048*sin(t*6.9)+.23*jitter)
  })
  s.wash(at,len,.58*level,831,510,1.86)
  s.wash(at+len*.46,len*.73,.48*level,1530,710,1.35)
}
take('sit',.728,.157,s=>{
  s.knock(.006,149,.98,.037)
  s.knock(.024,302,.45,.03)
  s.rub(0,.205,.53,387,.68)
  hum(s,.067,.548,176,.46)
  s.rub(.30,.406,.15,557,.63)
},.14)
take('strain',1.62,.128,s=>{
  // Breath and pressure through fabric, separated by rests for long holds.
  // No mechanical vibrato or metronome. Envelope rests at the loop point.
  s.rub(.004,.275,.35,510,.58)
  s.rub(.97,.39,.21,295,1.47)
  s.wash(.006,.595,.57,729,467,2.73)
  s.wash(.089,.44,.37,1605,1280,2.8)
  s.wash(.092,.57,.71,240,328,4.5)
  for(const [at,f,gain] of [[.075,183,.48],[.238,171,.27],[.87,163,.38],[1.02,186,.28],[1.28,173,.16]]){
    s.strike(at,f,gain,.078,[[1,.81,1],[1.74,.31,.74],[2.68,.23,.58]],.017,.48)
    s.wash(at,.159,gain,410,197,1.23)
  }
  s.wash(.48,1.02,.48,769,344,1.5)
  s.wash(.45,1.14,.21,1610,715,1.7)
},.055)
take('relax',.178,.118,({rub,knock})=>{
  rub(0,.173,.94,810,.41)
  knock(.012,273,.61,.024)
})
take('wipe',.563,.13,({rub,grains})=>{
  rub(.02,.193,.78,413,1.14)
  rub(.255,.282,.58,640,.54)
  grains(.038,.165,22,1620,.32)
  grains(.262,.229,25,1300,.19)
},.068)

// Three different contacts. A small round plunk, a soft compact splat,
// and a much wider splash with a delayed crown of droplets.
take('plop',.516,.187,({knock,bubble,wash,drops})=>{
  knock(.005,156,.47,.024)
  wash(.001,.138,1.42,677,340,.85,x=>arch(x)**.38*(1-x))
  bubble(.015,212,1.22,.240,.75)
  bubble(.057,343,.43,.148,.59)
  drops(.004,.142,27,694,.091)
  bubble(.179,497,.34,.137,.24)
  bubble(.238,683,.21,.085,.34)
  drops(.208,.229,9,1100,.078)
},.22)
take('impact',.432,.166,({knock,strike,wash,grains})=>{
  knock(0,133,1.12,.057)
  strike(.002,216,.51,.067,[[1,1,1],[1.69,.74,.85],[2.84,.49,.6]],.006,.94)
  wash(0,.136,1.76,686,173,.8,x=>arch(x)**.31*(1-x))
  grains(.019,.125,26,934,.66,.021)
  knock(.119,187,.31,.029)
  knock(.241,232,.15,.018)
})
take('splash',.585,.178,({bubble,drops,wash,knock})=>{
  knock(.001,141,.47,.038)
  bubble(.012,173,.72,.174,.35)
  bubble(.028,301,.35,.149,.66)
  wash(0,.221,1.27,1210,442,1.16,x=>arch(x)**.32*(1-x))
  wash(.018,.276,.58,564,1620,.82)
  drops(.001,.191,95,785,.17)
  drops(.128,.34,68,1038,.102)
  bubble(.146,241,.51,.191,.47)
  bubble(.294,431,.23,.115,.34)
  bubble(.421,815,.11,.092,.29)
},.19)
take('flush',1.60,.154,({wash,bubble,drops,range,knock})=>{
  knock(.01,316,.26,.029)
  wash(.027,1.37,1.15,670,199,1.37,x=>arch(x)**.58*(.79+.16*sin(3*x)+.051*sin(18*x)))
  wash(0,1.16,.31,1670,468,.91,x=>smooth(x*5)*smooth((1-x)*1.7))
  drops(.022,.72,274,686,.091)
  drops(.401,.89,278,336,.103)
  for(let j=0;j<54;j++){
    const x=j/54
    bubble(.264+x*1.034+range(0,.036),range(147,482)*(1-.28*x),range(.078,.229)*arch(x)**.44,
      range(.061,.15),range(.16,.71))
  }
  bubble(1.031,179,.35,.237,.61)
  bubble(1.151,141,.33,.22,.78)
  bubble(1.345,312,.21,.152)
  drops(1.306,.211,8,683,.048)
},.18)

// An airy upsweep, a free fall, and a tiny rounded tick for snapping
// the chosen shape into place. No reward sting on every edit.
take('stamp',.132,.165,({bubble,knock})=>{
  bubble(.003,432,.73,.094,.34)
  knock(.001,362,.43,.022)
  bubble(.033,677,.18,.065,.18)
})
function air(s,at,len,from,to,gain=1) {
  s.wash(at,len,gain*2.3,from,to,2.4)
  s.wash(at,len,gain*.68,from*2,to*1.6,1.2)
  s.wash(at,len,gain*.29,1420,740,.86)
}
take('bloom',.661,.149,s=>{
  s.knock(.002,278,.39,.036)
  air(s,0,.54,295,1432)
  s.bubble(.021,286,.48,.198,1.42)
  s.mallet(.124,587.33,.19,.113,.12)
  s.mallet(.186,880,.16,.133,.09)
},.24)
take('fall',.918,.118,s=>{
  air(s,0,.939,1360,256,.74)
  s.wash(.319,.625,1.82,837,154,3.1)
  s.wash(.592,.35,.34,1066,421,1.8)
},.12)

// One short musical idea in D, answered in a lower register at the summit.
// No repeating notes or looping music while the player reads the report.
take('quest',1.184,.179,({mallet,wash})=>{
  for(const [at,f,level] of [[0,293.66,1],[.043,440,.42],[.112,740,.69],
    [.256,659.26,.51],[.31,493.88,.4],[.375,880,.53],[.391,440,.58],[.59,1318.51,.12]])
    mallet(at,f,level,.217,.31)
  wash(.063,.72,.34,830,2360,2.3)
},.23)
take('result',1.54,.17,({mallet})=>{
  for(const [at,f,level] of [[0,220,.88],[.019,329.63,.43],[.066,554.37,.62],
    [.181,659.26,.56],[.343,293.66,.82],[.36,440,.63],[.394,587.33,.52],[.462,739.99,.39],
    [.697,1174.66,.18],[.764,880,.23]])
    mallet(at,f,level,.268,.19)
},.25)

take('paper-flight',.573,.149,s=>{
  air(s,.016,.525,496,1073,.41)
  for(const [at,d,f,g] of [[.005,.142,831,.94],[.078,.198,1423,.56],
    [.246,.153,790,.58],[.319,.175,1368,.47],[.428,.113,652,.31]]) {
    s.rub(at,d,g,f,.68)
    s.grains(at,d*.89,21,2251,g*.72,.009)
    s.knock(at+.008,f*.4,g*.30,.011)
  }
})
take('paper-unfold',.506,.156,s=>{
  for(const [at,g] of [[.001,1],[.031,.42],[.122,.37],[.235,.68],[.269,.42],[.372,.25]]){
    s.knock(at,s.range(274,486),g,.018)
    s.grains(at,.069,28,1719,g*1.39,.008)
    s.wash(at,.047,g,2272,1154,.9,x=>(1-x)**2)
  }
  s.rub(.006,.23,.39,1160,.55)
  s.rub(.173,.269,.43,1379,.48)
},.05)
for(const up of [true,false])take(up?'room-next':'room-prev',.191,.143,s=>{
  air(s,0,.189,up?417:965,up?965:417,.73)
  s.mallet(.026,up?392:293.66,.44,.054,.19)
})
take('fixture-launch',.295,.154,s=>{
  s.knock(.002,184,.78,.027)
  air(s,.018,.302,287,1172,.68)
  s.bubble(.032,226,.59,.215,1.27)
})
take('fixture-land',.302,.162,s=>{
  s.knock(.005,142,1,.047)
  s.knock(.023,311,.55,.036)
  s.wash(0,.198,1.44,648,267,.98)
  s.knock(.151,248,.28,.024)
  s.knock(.16,426,.17,.018)
},.16)

// One distinct room signature per actual destination, short enough for
// swiping through several rooms. Assets were historically named for props.
take('enamel-rack',.544,.159,s=>{ // terrazzo: porcelain and a drop
  s.mallet(0,587.33,.82,.106,.66)
  s.bubble(.123,743,.72,.119,.28)
  s.bubble(.206,951,.41,.107,.3)
},.27)
take('coastal-ceramic',.771,.151,s=>{ // shoreline: wash over sand
  s.wash(0,.82,2.27,602,321,.85,x=>smooth(5*x)*smooth((1-x)*1.38))
  s.wash(.035,.719,.93,1882,1108,.68)
  s.grains(0,.603,156,2730,.46)
  s.drops(.159,.512,114,941,.056)
},.13)
take('corner-slippers',.574,.153,s=>{ // desert: double seed shaker
  for(const [at,g,f] of [[0,1,311],[.124,.57,466],[.264,.84,349]]){
    s.grains(at,.115,59,1885,g*1.07,.007)
    s.knock(at,f,g*.54,.024)
    s.mallet(at,f*.75,g*.32,.058,.09)
  }
})
take('brass-latch',.767,.176,s=>{ // jazz bar: brushed offbeat and a ninth
  s.mallet(.002,174.61,.93,.147,.12)
  s.rub(0,.156,.35,1729,1.26)
  for(const [j,f] of [261.63,329.63,440,587.33].entries())s.mallet(.104+j*.012,f,.54,.161,.18)
  s.mallet(.344,523.25,.44,.136,.18)
},.19)
take('courtyard-leaves',.703,.142,s=>{ // forest: two birds behind leaves
  s.rub(0,.531,.37,769,1.65)
  s.grains(.012,.395,57,1367,.23)
  for(const [a,d,f,k] of [[.063,.14,1260,574],[.226,.094,1450,-234],[.38,.18,1132,416]]){
    s.layer(a,d,(t,x)=>.19*arch(x)*(sin(t*(f+x*k*.5)+.21*sin(3*x))+.12*sin(2*f*t+k*x*t)))
  }
},.24)
take('roof-rain',.661,.157,s=>{ // stream: intermittent trickling
  s.wash(0,.649,.64,1480,1040,1.14)
  s.drops(.003,.547,204,641,.091)
  for(const [t,f] of [[.047,703],[.149,438],[.311,573],[.411,372]])
    s.bubble(t,f,.35,.103,.21)
})
take('wide-key',.591,.149,s=>{ // snow: crystal over soft powder
  s.grains(.003,.26,123,1480,.47)
  s.rub(.014,.422,.39,640,.59)
  s.mallet(.013,659.26,.59,.134,.56)
  s.mallet(.145,987.77,.44,.137,.41)
},.22)
take('arched-pipe',.686,.159,s=>{ // lunar: slowly blooming harmonics
  for(const [at,f] of [[0,220],[.043,330],[.056,493.88],[.113,554.37]])
    s.strike(at,f,.49,.248,[[1,1,1],[1.009,.49,.86],[2.009,.14,.76]],.091,-.26)
  air(s,.005,.621,350,1016,.21)
},.29)
take('night-refill',.537,.15,s=>{ // reef: air pockets rising
  s.wash(0,.556,.92,223,355,1.96)
  for(const [at,f] of [[.023,213],[.062,277],[.145,321],[.29,466],[.334,608],[.398,780]])
    s.bubble(at,f,236/f,.159,.29)
  s.drops(.019,.394,29,510,.05)
})
take('tea-bamboo',.565,.146,s=>{ // tea hills: hollow bamboo in a breeze
  for(const [at,f,g] of [[0,440,1],[.115,587.33,.67],[.284,392,.73]]){
    s.knock(at,f*.61,g*.82,.034)
    s.strike(at,f,g,.093,[[1,1,1],[2.48,.39,.57],[4.92,.19,.41]])
  }
  s.rub(.034,.52,.19,820,.48)
},.19)
take('laundry-drum',.662,.153,s=>{ // volcanic stone and a single lava pop
  s.wash(0,.571,2.5,372,174,1.1)
  s.knock(.015,135,.82,.058)
  s.grains(.032,.437,149,1154,.72,.006)
  s.bubble(.224,191,.52,.162,.39)
  s.knock(.422,314,.23,.03)
})
take('frost-bells',.432,.14,s=>{
  // Two groups of small sleigh bells sharing the same jostled harness.
  for(const [at,f,g] of [[0,784,.58],[.025,987.77,.31],[.142,1174.66,.49],[.156,784,.47]]){
    s.grains(at,.054,18,2360,g*.7,.008)
    s.strike(at,f,g,.089,[[1,1,1],[1.008,.52,.82],[2.43,.37,.68],[3.56,.19,.52]])
  }
},.19)
take('courtyard-gong',.412,.162,s=>{
  // A taut drum skin answers the bright, slightly bending bronze.
  s.knock(.002,167,.94,.047)
  s.knock(.065,332,.42,.023)
  s.strike(.102,483,.68,.11,[[1,1,1],[1.53,.45,.72],[2.08,.26,.69],[3.65,.2,.56]],.005,-.193)
  s.wash(.096,.159,.51,2080,923,1.4,x=>(1-x)**2)
},.21)
take('rose-duet',.437,.153,s=>{
  // Soft harp dyads passing between the swans.
  for(const [at,f,g] of [[0,293.66,.71],[.028,440,.58],[.119,554.37,.52],[.159,739.99,.39]])
    s.mallet(at,f,g,.108,.13)
  s.wash(.007,.354,.16,375,925,1.55)
},.24)
if(built.size!==Object.keys(SOUND_FILES).length || new Set(roomCues).size!==roomCues.length)
  throw Error('Missing audio take or reused room signature')
mixAuditions()

