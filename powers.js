import {area} from './web/grid.js'
import {items,nearby,hz} from './web/rules.js'
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const kinds=Object.keys(items)
const locations=[[-4,5],[4,-5],[4,5],[-4,-5],[-7,0],[7,0],[0,-4],[0,6]]
export function setup(m){
  m.boxes=locations.slice(0,m.cars.length>3?4:2).map(([x,y])=>({x,y,cd:0}))
  m.traps=[]
  m.events=[]
}
export function emit(m,p,type,extra={}){
  m.events.push({type,id:p.id,x:p.x,y:p.y,...extra})
}
function prize(m,p){
  const behind=Math.max(...m.cars.map(q=>q.score))-p.score>15*area
  const pool=behind?[...kinds,'mega','magnet','bomb']:kinds
  return pool[Math.floor(Math.random()*pool.length)]
}
export function pickups(m){
  for(const b of m.boxes){
    if(b.cd){
      if(--b.cd)continue
      const free=locations.filter(([x,y])=>!m.boxes.some(q=>q.x===x&&q.y===y)&&m.cars.every(p=>distance(p,{x,y})>1.4))
      if(free.length)[b.x,b.y]=free[Math.floor(Math.random()*free.length)]
    }
    const p=m.cars.filter(c=>!c.item&&!c.press&&!c.jump&&!c.hit&&distance(c,b)<1).sort((a,c)=>distance(a,b)-distance(c,b))[0]
    if(p){
      p.item=prize(m,p)
      b.cd=hz*4
      emit(m,p,'pickup',{item:p.item})
    }
  }
  m.traps=m.traps.filter(t=>{
    const p=m.cars.find(c=>c.id!==t.id&&!c.press&&!c.jump&&!c.spin&&!c.shield&&distance(t,c)<.91)
    if(!p)return --t.life>0
    p.spin=25;p.boost=0
    p.vx=6*Math.sin(p.a);p.vy=6*Math.cos(p.a)
    m.cars.find(c=>c.id===t.id).joy=24
    emit(m,p,'slip')
    return false
  })
}
export function activate(m,p){
  const type=p.item
  if(!type||p.spin||p.hit||p.press||p.jump)return
  let target
  if(type==='reverse'||type==='bucket'){
    target=m.cars.filter(q=>q!==p&&!q.shield).sort((a,b)=>distance(p,a)-distance(p,b))[0]
    if(!target){emit(m,p,'blocked');return}
    target[type]=type==='reverse'?3*hz:2*hz
    target.tint=p.id
  }
  if(type==='soap'){
    m.traps.push({id:p.id,x:p.x-1.1*Math.sin(p.a),y:p.y-1.1*Math.cos(p.a),life:10*hz})
  }
  if(type==='shield'){p.reverse=p.bucket=p.spin=0;p.shield=5*hz}
  if(type==='mega')p.mega=5*hz
  if(type==='magnet')p.magnet=3*hz
  if(type==='bomb')nearby(p.x,p.y,3.3,t=>{if(distance(t,p)<3.3)m.board[t.i]=p.id+1})
  if(type==='tornado')p.tornado=24
  p.item=null;p.joy=22
  emit(m,p,type,{target:target?.id})
}
export function field(m,p){
  if(p.magnet&&p.magnet%5===0&&!p.press&&!p.jump){
    nearby(p.x,p.y,2.65,t=>{if(m.board[t.i]&&distance(t,p)<2.65)m.board[t.i]=p.id+1})
  }
  if(!p.tornado)return
  for(const q of m.cars){
    const d=distance(p,q)
    if(q===p||d>5||q.shield||q.press||q.jump)continue
    const a=Math.atan2(q.x-p.x,q.y-p.y)
    const fling=p.tornado===1
    const force=fling?18:-6
    q.vx=Math.sin(a)*force+(fling?0:4*Math.cos(a))
    q.vy=Math.cos(a)*force-(fling?0:4*Math.sin(a))
    q.hit=fling?12:2;q.boost=0
    if(fling)emit(m,q,'bump')
  }
}
