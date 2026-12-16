const {distance,shift,forecast}=require('../../services/period')
const weekdays=['一','二','三','四','五','六','日']
const position=day=>((distance('2000-01-03',day)%7)+7)%7
const short=day=>Number(day.slice(5,7))+'月'+Number(day.slice(8))+'日'
const label=day=>short(day)+'  ·  星期'+weekdays[position(day)]
const find=(rows,day)=>rows.find(r=>r.start<=day && (!r.end || day<=r.end))
const first=day=>day.slice(0,7)+'-01'
const forward=month=>first(shift(month,31))
const back=month=>first(shift(month,-1))
const count=(start,end)=>distance(start,end)+1
const amounts=['未填','少','中','多'], pains=['未填','轻','中','重'], colors=['未填','浅红','鲜红','暗红']
const phases={period:'下次经期',fertile:'排卵期',ovulation:'排卵日',luteal:'黄体期'}
const icon=(level,color)=>'/assets/period/d'+level+'p'+color+'.png'
function symptoms(record,day){
  return {level:record && record.flow[day] || 0,pain:record && record.pain && record.pain[day] || 0,
    color:record && record.color && record.color[day] || 0}
}
function controls(level,pain,color=0){
  return {chosenLevel:level,chosenPain:pain,chosenColor:color,chosenIcon:icon(level,color),
    summary:[
      {field:'level',name:'经量',guide:'上下滑动',value:level,text:amounts[level]},
      {field:'color',name:'血色',guide:'左右滑动',value:color,text:colors[color]},
      {field:'pain',name:'疼痛',guide:'轻点玩偶',value:pain || 1,text:pains[pain || 1],defaulted:!pain}
    ],
    amountItems:[1,2,3].map(n=>({n,name:amounts[n],src:icon(n,color || 2)})),
    colorItems:[1,2,3].map(n=>({n,name:colors[n],src:icon(1,n)})),
    painItems:[1,2,3].map(n=>({n,pain:n,name:pains[n]}))}
}
function todayView(rows,day){
  const last=rows[rows.length-1]
  const active=!!last && last.end===null,ended=!!last && day===last.end
  const state=active?'active':ended?'ended':'idle'
  const week=[]
  for(let i=-6;i<=0;i++){
    const at=shift(day,i),tracked=!!find(rows,at)
    week.push({day:at,label:label(at),weekday:weekdays[position(at)],num:i===0?'今':+at.slice(8),tracked})
  }
  const headline=active?'经期第 '+count(last.start,day)+' 天':ended?'本次共 '+count(last.start,day)+' 天':'经期记录'
  const {level,pain,color}=symptoms(active || ended ? last : null,day)
  return {week,day,state,headline,caption:label(day),active,ended,level,pain,color,...controls(level,pain,color),
    button:active?'今天结束':ended?'继续记录':'经期来了',
    recent:!last?'':active ? short(last.start)+'开始' : ended?'今天已结束':'上次 '+short(last.start)+' 至 '+short(last.end)}
}
function calendarView(rows,day,month,selected,pending){
  const cells=[],next=forward(month),offset=position(month)
  const estimate=forecast(rows,day)
  // Six rows keep the header and day grid fixed when changing months.
  const ranges=[]
  for(const phase of ['fertile','ovulation','luteal','period']){
    const dates=Object.keys(estimate.days).filter(iso=>estimate.days[iso]===phase).sort()
    if(dates.length)ranges.push({phase,name:phases[phase],
      label:short(dates[0])+(dates.length>1?' – '+short(dates[dates.length-1]):'')})
  }
  const a=pending && (pending.kind==='start'?pending.day:selected)
  const b=pending && (pending.kind==='end'?pending.day:selected)
  const preview=pending && a<=b && !rows.some(r=>r.start<=b && (!r.end || r.end>=a))
  for(let n=0;n<42;n++){
    const iso=shift(month,n-offset),valid=iso>=month && iso<next,available=valid && iso<=day
    const record=available && find(rows,iso)
    const {level,pain,color}=symptoms(record,iso)
    const draft=available && pending && (iso===pending.day || (preview && iso>=a && iso<=b))
    const phase=valid && !record && !draft && estimate.days[iso] || ''
    const left=(record && iso>record.start || draft && preview && iso>a) && n%7!==0 && iso!==month
    const right=(record && iso<(record.end || day) || draft && preview && iso<b) && n%7!==6 && shift(iso,1)!==next
    cells.push({id:n,day:valid?iso:'',num:Number(iso.slice(8)),disabled:!available,
      label:valid ? label(iso)+(record?'，经量'+amounts[level]+'，血色'+colors[color]+'，疼痛'+pains[pain]:
        phase?'，预计'+phases[phase]:'') : '',
      style:[!valid?'blank':!available?'future':'',record?'marked':draft?'candidate':'',
        phase?'estimate phase-'+phase:'',iso===selected && available?'chosen':'',iso===day?'today':'',left?'join-l':'',right?'join-r':''].filter(Boolean).join(' '),
      amount:level,pain,color,phase,src:record && (level || color)?icon(level,color):''})
  }
  const r=selected<=day && find(rows,selected),{level,pain,color}=symptoms(r,selected)
  const start=!!r && r.start===selected,end=!!r && r.end===selected
  const prior=rows.filter(row=>row.end && row.end<selected).pop(),later=rows.find(row=>row.start>selected)
  const extend=pending && pending.day===selected && (pending.kind==='start'?later:prior)
  const pendingLabel=pending ? short(pending.day)+(pending.kind==='start'?'开始，点选结束日':'结束，点选开始日'):''
  return {cells,monthTitle:month.slice(0,4)+' 年 '+Number(month.slice(5,7))+' 月',
    canNext:next<=day || !!(estimate.next && !pending && next<=estimate.endDay),futureMonth:month>day,
    forecastNote:estimate.note+(estimate.next && !estimate.note.includes('不可用于避孕')?'，不可用于避孕':''),
    ranges,forecastNext:estimate.next?short(estimate.next):'',hasPhases:ranges.length>1,
    selectedLabel:short(selected),recorded:!!r,selectedLevel:level,selectedPain:pain,start,end,
    selectedText:r ? '第 '+count(r.start,selected)+' 天' : '未记录',
    pending:pending?pending.kind:'',pendingLabel,extendStart:extend?extend.start:'',
    extendText:extend?(pending.kind==='start'?'接到 '+short(extend.start):'接上 '+short(extend.end)):'',
    selectedColor:color,...controls(level,pain,color)}
}
module.exports={weekdays,find,first,forward,back,todayView,calendarView,symptoms,controls}
