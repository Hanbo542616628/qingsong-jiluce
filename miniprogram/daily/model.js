const {today,shift,valid,distance}=require('../services/period')

const activities={walk:'快走',run:'跑步',ride:'骑行',strength:'力量',yoga:'瑜伽',swim:'游泳',ball:'球类',other:'其他'}
const meals={breakfast:'早餐',lunch:'午餐',dinner:'晚餐',snack:'加餐'}
const foodNames={grain:'主食',veg:'蔬菜',fruit:'水果',protein:'肉蛋豆',dairy:'奶类',other:'其他'}
const names={...activities,...meals}
const intensity=['轻松','适中','费力'], amounts=['少量','适量','较多']
const pad=n=>String(n).padStart(2,'0')
function clock(ms=Date.now()){
  const t=new Date(ms)
  return pad(t.getHours())+':'+pad(t.getMinutes())
}
function elapsed(s){
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(pad).join(':')
}
function mealAt(time){
  const h=Number(time.slice(0,2))
  if(h>=5 && h<11)return 'breakfast'
  if(h>=11 && h<15)return 'lunch'
  if(h>=17 && h<21)return 'dinner'
  return 'snack'
}
function stamp(day,now){
  return day===now?'今天':day===shift(now,-1)?'昨天':
    (day.slice(0,4)!==now.slice(0,4)?day.slice(0,4)+'年':'')+(+day.slice(5,7))+'月'+(+day.slice(8))+'日'
}
function list(map){
  return Object.keys(map).map(key=>({key,label:map[key],icon:'/daily/icons/'+key+'.png'}))
}
function foods(group){
  return list(foodNames).map(item=>({...item,icon:item.key==='other'?'/daily/icons/extra.png':item.icon,picked:group.includes(item.key)}))
}
function defaults(mode,records,day=today()){
  const time=clock()
  return {id:'',day,time,kind:mode==='fitness' && records.length?records[0].kind:
    mode==='fitness'?'walk':mealAt(time),minutes:30,intensity:2,groups:[],amount:2,note:''}
}
function describe(r,fitness){
  const detail=fitness?[r.minutes+' 分钟', r.sets && r.sets+' 组', r.distance && r.distance+' 公里', intensity[r.intensity-1]].filter(Boolean).join(' · '):
    [amounts[r.amount-1],...r.groups.map(k=>foodNames[k])].join(' · ')
  return {id:r.id,time:r.time,title:names[r.kind],icon:'/daily/icons/'+r.kind+'.png',detail,note:r.note || ''}
}
const weekdays=['一','二','三','四','五','六','日']
const first=day=>day.slice(0,8)+'01'
function last(start){
  const next=shift(start,31)
  return next ? shift(first(next),-1) : '9999-12-31'
}
// Remember the desired day separately, so Jan 31 → Feb 29 → Mar 31 works.
function moveMonth(selected,step,preferred,now){
  if(!valid(selected) || (step!==1 && step!==-1))return selected
  const target=shift(first(selected),step===1?31:-1)
  if(!target || first(target)>now)return selected
  const start=first(target),end=last(start)
  const day=start.slice(0,8)+pad(Math.min(+end.slice(8),preferred || +selected.slice(8)))
  return day>now?now:day
}
function historyView(rows,mode,selected,now){
  const fitness=mode==='fitness',start=first(selected),end=last(start)
  const offset=((distance('2000-01-03',start)%7)+7)%7
  const dates=Array.from({length:+end.slice(8)},(_,i)=>{
    const day=start.slice(0,8)+pad(i+1)
    return {day,label:i+1,selected:day===selected,today:day===now,future:day>now,num:0,minutes:0}
  })
  const entries=[]
  let days=0,count=0,minutes=0,snacks=0,peak=1
  for(const r of rows){
    if(r.day<start || r.day>end || r.day>now)continue
    const cell=dates[+r.day.slice(8)-1]
    if(!cell.num)days++
    cell.num++;count++
    if(fitness){
      minutes+=r.minutes;cell.minutes+=r.minutes
      peak=Math.max(peak,cell.minutes)
    }else{
      if(r.kind==='snack')snacks++
      // A day with several meal types gets a shared plate. A cookie beside
      // the combined count would otherwise make every meal look like a snack.
      const icon='/daily/icons/'+r.kind+'.png'
      cell.icon=!cell.icon || cell.icon===icon ? icon : '/assets/controls/food.png'
    }
    if(cell.selected)entries.push(describe(r,fitness))
  }
  for(const d of dates){
    if(d.minutes)d.fill=Math.max(9,Math.round(d.minutes/peak*100))
    d.hint=d.day+(d.future?'，未到':!d.num?'，无记录':fitness?'，运动'+d.minutes+'分钟':'，'+d.num+'餐')
  }
  const total=fitness?[days+' 天运动',count+' 次',minutes+' 分钟']:
    [days+' 天有记录',count-snacks+' 顿正餐',snacks+' 次加餐']
  return {total,dates,entries,selected,selectedLabel:stamp(selected,now),
    blanks:weekdays.slice(0,offset),weeks:Math.ceil((offset+dates.length)/7),
    interval:start.slice(0,4)+' 年 '+(+start.slice(5,7))+' 月'}
}
const mealTimes={breakfast:'08:00',lunch:'12:00',dinner:'18:30',snack:'15:30'}
const suggestions={
  breakfast:['鸡蛋','牛奶','包子','豆浆','面包','燕麦'],
  lunch:['米饭','青菜','鸡肉','牛肉','面条','鱼'],
  dinner:['米饭','蔬菜','鱼','豆腐','面条','汤'],
  snack:['水果','酸奶','坚果','咖啡','饼干','奶茶']
}
const dateTitle=day=>+day.slice(5,7)+'月'+(+day.slice(8))+'日'
const foodTitle=r=>r.note || r.groups.map(k=>foodNames[k]).join('、')
// A repeat is always based on an earlier day, never a future meal when backfilling.
function diary(rows,day,now,time){
  const saved=rows.filter(r=>r.day===day)
  const current=day===now?mealAt(time):''
  const plates=list(meals).map(({key,label})=>{
    const mealsOfKind=saved.filter(r=>r.kind===key)
    const last=!mealsOfKind.length && rows.find(r=>r.day<day && r.kind===key && foodTitle(r))
    return {key,label,plate:'/daily/plates/'+key+'.png',current:current===key,
      last:last?last.id:'',lastTitle:last?foodTitle(last):'',
      items:mealsOfKind.map(r=>({id:r.id,title:foodTitle(r),time:r.time,amount:amounts[r.amount-1]})).reverse()}
  })
  return {journal:day,dateTitle:dateTitle(day),relative:day===now?'今天':day===shift(now,-1)?'昨天':'周'+'日一二三四五六'[new Date(day+'T12:00:00').getDay()],
    plates,mealCount:saved.length}
}
function mealTime(kind,day,now,time){
  return day===now && (kind===mealAt(time) || kind==='snack')?time:mealTimes[kind]
}
function sports(kind,rows){
  const quick=[...new Set([...rows.slice(0,10).map(r=>r.kind),'walk','run','strength'])].slice(0,3)
  if(!quick.includes(kind))quick[2]=kind
  return quick.map(key=>({key,label:activities[key],icon:'/daily/icons/'+key+'.png'}))
}
module.exports={diary,mealTime,suggestions,sports,foodTitle,activities,meals,names,intensity,amounts,list,foods,clock,elapsed,mealAt,stamp,historyView,weekdays,moveMonth,defaults}
