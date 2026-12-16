const {floor}=require('./themed-ground')
const {rear,fittings,furniture,structure}=require('./theme-stage')
const {enclosure,innerFace,OPEN_EDGE,POCKET,HALF_WIDTH,HEIGHT}=require('./privacy-stall')
const {finishes,rect}=require('./wall-materials')
const {wallAccent}=require('./festival-decor')
const {landscape}=require('./landscape')

function wall(c,cam,id,time=0,frame,paintStrip) {
  if(id)return landscape(c,cam,id,time,paintStrip,frame && frame.festival,frame)
  // The sliding panel moves under a fixed plaster lintel.
  if(!cam.lens)innerFace(c,cam,[HALF_WIDTH,0,0],[0,0,1],OPEN_EDGE,POCKET,g=>{
    rect(g,OPEN_EDGE,-570,POCKET-OPEN_EDGE,571-HEIGHT,finishes[id][0])
    rect(g,OPEN_EDGE,-570,POCKET-OPEN_EDGE,571-HEIGHT,'rgba(40,50,65,.12)')
  },570)
  rear(c,cam,id,time,frame)
  enclosure(c,cam,id,frame)
  structure(c,cam,id,time)
  fittings(c,cam,id,time,frame)
  if(frame && frame.festival)wallAccent(c,cam,frame.festival,time,id)
  // Visible faces of this convex enclosure form the far side of the room.
  // The projecting shelves, cabinet and brick intrados lie in front of it.
  furniture(c,cam,id,time,frame)
}

module.exports={floor,wall}
