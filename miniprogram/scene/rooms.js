const names = ['薄荷水磨石','椰风海滩','落日沙海','爵士酒吧','蘑菇森林','小溪石滩','日照雪山','月球基地','珊瑚海底','日出茶山','熔岩火山',
  '雪夜圣诞村','新春灯火院','玫瑰心湖']
const regularCount=11
const festivalRooms=Object.freeze({christmas:11,spring:12,valentine:13})
const wrap = number => (number % names.length + names.length) % names.length
module.exports = { names, wrap, regularCount, festivalRooms }
