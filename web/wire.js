// WebSocket subprotocol. Lobby traffic stays JSON. Game packets are little-endian.
// Each frame carries complete render poses. Only names and paint need prior state.
export const protocol='paint-v1'
const levels=['square','lava','candy']
const prizes=[null,'mega','bomb','soap','magnet','bucket','reverse','shield','tornado']
const timers=['press','jump','pad','cd','drift','boost','spin','shield','mega','magnet','bucket','reverse','tornado','joy','hit']
const encoder=new TextEncoder(),decoder=new TextDecoder()

export function encodeMove({x,y,dash,use}){
  const data=new DataView(new ArrayBuffer(5))
  data.setInt16(0,Math.round(x*32767),true)
  data.setInt16(2,Math.round(y*32767),true)
  data.setUint8(4,(dash?1:0)|(use?2:0))
  return data.buffer
}
export function decodeMove(bytes){
  if(bytes.byteLength!==5)return null
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const flags=data.getUint8(4)
  if(flags>3)return null
  return {type:'move',x:data.getInt16(0,true)/32767,y:data.getInt16(2,true)/32767,dash:!!(flags&1),use:!!(flags&2)}
}

export function encodeGame(s){
  const paint=s.paint||[]
  const names=s.clearPaint?encoder.encode(JSON.stringify(s.cars.map(p=>p.name))):null
  const events=s.events.length?encoder.encode(JSON.stringify(s.events)):null
  const capacity=32+s.cars.length*54+s.boxes.length*3+s.traps.length*11+
    paint.length*5+(names?.length||0)+(events?.length||0)
  const data=new DataView(new ArrayBuffer(capacity))
  let at=0
  function byte(n){data.setUint8(at++,n)}
  function word(n){data.setUint16(at,n,true);at+=2}
  function float(n){data.setFloat32(at,n,true);at+=4}
  function append(bytes){new Uint8Array(data.buffer,at,bytes.length).set(bytes);at+=bytes.length}
  byte(levels.indexOf(s.arena)|(s.done?4:0)|(names?8:0))
  word(s.tick);word(s.padTick)
  if(s.stripTicks)for(const tick of s.stripTicks)word(tick)
  if(names){word(names.length);append(names)}
  byte(s.cars.length)
  for(const p of s.cars){
    byte(p.id|(p.bot?8:0)|(p.moving?16:0))
    float(p.x);float(p.y);float(p.a)
    word(p.score)
    word(Math.round(p.speed*256))
    byte(Math.round(p.turn*127))
    byte(prizes.indexOf(p.item)|((p.tint??7)<<4))
    let mask=0
    for(let j=0;j<timers.length;j++)if(p[timers[j]])mask|=1<<j
    word(mask)
    for(let j=0;j<timers.length;j++)if(mask&(1<<j))byte(p[timers[j]])
  }
  byte(s.boxes.length)
  for(const b of s.boxes){byte(b.x);byte(b.y);byte(b.cd)}
  word(s.traps.length)
  for(const t of s.traps){byte(t.id);float(t.x);float(t.y);word(t.life)}
  word(paint.length)
  // The low word is the cell and owner. Most runs are single cells.
  for(const run of paint){
    word(run)
    const extra=run>>>16
    if(extra<255)byte(extra)
    else{byte(255);word(extra)}
  }
  if(events)append(events)
  return new Uint8Array(data.buffer,0,at)
}

export function createDecoder(){
  let names=[]
  return input=>{
    const data=input instanceof ArrayBuffer?new DataView(input):new DataView(input.buffer,input.byteOffset,input.byteLength)
    let at=0
    function byte(){return data.getUint8(at++)}
    function signed(){return data.getInt8(at++)}
    function word(){at+=2;return data.getUint16(at-2,true)}
    function tick(){at+=2;return data.getInt16(at-2,true)}
    function float(){at+=4;return data.getFloat32(at-4,true)}
    function json(length){
      const view=new Uint8Array(data.buffer,data.byteOffset+at,length)
      at+=length
      return JSON.parse(decoder.decode(view))
    }
    const flags=byte()
    const s={type:'game',arena:levels[flags&3],done:!!(flags&4),tick:tick(),padTick:tick(),cars:[],boxes:[],traps:[]}
    if(s.arena==='candy')s.stripTicks=[tick(),tick(),tick(),tick()]
    if(flags&8){s.clearPaint=true;names=json(word())}
    const count=byte()
    for(let i=0;i<count;i++){
      const f=byte()
      const p={id:f&7,name:names[i],bot:!!(f&8),moving:!!(f&16),x:float(),y:float(),a:float(),score:word(),speed:word()/256,turn:signed()/127}
      const item=byte()
      p.item=prizes[item&15]
      if((item>>4)!==7)p.tint=item>>4
      const mask=word()
      for(let j=0;j<timers.length;j++)p[timers[j]]=mask&(1<<j)?byte():0
      s.cars.push(p)
    }
    for(let n=byte();n>0;n--)s.boxes.push({x:signed(),y:signed(),cd:byte()})
    for(let n=word();n>0;n--)s.traps.push({id:byte(),x:float(),y:float(),life:word()})
    const runs=word()
    if(runs){
      s.paint=new Array(runs)
      for(let i=0;i<runs;i++){
        const low=word(),extra=byte()
        s.paint[i]=low|((extra===255?word():extra)<<16)
      }
    }
    s.events=at<data.byteLength?json(data.byteLength-at):[]
    return s
  }
}
