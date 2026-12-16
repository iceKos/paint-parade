import {size} from './web/grid.js'
import {playable,nearby,wet,garden,spring,duration,hz,names,candyPads,eruption} from './web/rules.js'
import {setup,emit,activate,pickups,field} from './powers.js'
const {hypot,sin,cos,atan2,random}=Math
const starts=[[-7,5],[7,-5],[7,5],[-7,-5],[0,-6],[0,6]]
const clamp=(x,k)=>Math.max(-k,Math.min(x,k))
const timers=['cd','hit','jump','boost','spin','shield','mega','magnet','bucket','reverse','tornado','joy','pad']
function constrain(p){
  p.x=clamp(p.x,8.86)
  p.y=clamp(p.y,7.36)
  const d=garden(p.x,p.y)
  if(d<2.55){
    const a=atan2(p.x+.29,p.y-1.53)
    p.x=-.29+sin(a)*2.55
    p.y=1.53+cos(a)*2.55
  }
}
function drive(m,p,u){
  if(p.press){
    // Roll the last fraction of a tile onto the platform while the coil compresses.
    p.x+=(spring.x-p.x)*.45
    p.y+=(spring.y-p.y)*.45
    p.painting=false
    p.speed*=.5
    u.dash=false
    if(--p.press===0){
      p.jump=spring.flight
      p.vx=p.vy=0
      p.dx=sin(p.a)*5.6;p.dy=cos(p.a)*5.6
      emit(m,p,'jump')
    }
    return
  }
  const x=u.x||0,y=u.y||0
  const steer=hypot(x,y)>.1&&!p.hit&&!p.spin
  const angle=atan2(x,y)+(p.reverse?Math.PI:0)-p.a
  const turn=steer?atan2(sin(angle),cos(angle)):0
  const drifting=p.speed>3.6&&Math.abs(turn)>.78&&!p.jump
  p.turn=clamp(turn,1)
  p.drift=drifting?6:Math.max(0,p.drift-1)
  if(steer)p.a+=clamp(turn,p.jump?.085:p.speed<1?Math.PI:p.boost?.24:.43)
  if(u.dash&&!p.cd&&!p.hit&&!p.spin&&!p.jump){
    p.boost=12;p.cd=4*hz
    emit(m,p,'boost')
  }
  u.dash=false
  const speed=p.hit||p.spin?0:p.boost?12:steer||p.jump?p.bot?4.25:5.6:0
  const grip=p.hit||p.spin?1:p.boost?.84:p.drift?.21:steer?.42:.4
  // Wheel velocity tracks the steering direction. Collision impulses decay independently.
  p.dx+=(speed*sin(p.a)-p.dx)*grip
  p.dy+=(speed*cos(p.a)-p.dy)*grip
  const ox=p.x,oy=p.y
  p.x+=(p.dx+p.vx)/hz;p.y+=(p.dy+p.vy)/hz
  p.vx*=p.spin?.97:.85;p.vy*=p.spin?.97:.85
  constrain(p)
  p.speed=hypot(p.x-ox,p.y-oy)*hz
  p.moving=p.speed>.22
  p.painting=p.moving&&!!(steer||p.boost)
  if(m.arena==='candy'){
    const strip=candyPads.findIndex(([x,y])=>Math.abs(x-p.x)<1.06&&Math.abs(y-p.y)<.58)
    const onStrip=strip>=0
    if(onStrip&&!p.onStrip&&p.moving&&!p.spin&&!p.jump&&!p.hit){
      m.stripTicks[strip]=m.tick
      p.boost=Math.max(p.boost,14)
      emit(m,p,'boost')
    }
    p.onStrip=onStrip
  }
  if(!p.pad&&!p.hit&&!p.spin&&m.tick-m.padTick>=spring.reset&&hypot(p.x-spring.x,p.y-spring.y)<.76){
    m.padTick=m.tick
    p.press=spring.press
    p.pad=spring.press+spring.flight+11
    p.boost=p.drift=p.turn=0
    p.painting=false
    emit(m,p,'press')
  }
}
function collide(m,p,q){
  if(p.jump||q.jump||p.press||q.press)return
  const x=q.x-p.x,y=q.y-p.y,d=hypot(x,y)
  if(d>=1.22)return
  const nx=d?x/d:1,ny=d?y/d:0
  const closing=(p.dx+p.vx-q.dx-q.vx)*nx+(p.dy+p.vy-q.dy-q.vy)*ny
  for(const [car,other,s] of [[p,q,-1],[q,p,1]]){
    car.x+=s*nx*(1.22-d)/2;car.y+=s*ny*(1.22-d)/2
    if(!car.shield&&!car.boost&&!car.hit&&closing>.3){
      const force=other.boost?15:Math.min(8,3+closing*.43)
      car.vx=s*nx*force;car.vy=s*ny*force;car.hit=other.boost?10:4
      if(other.boost)other.joy=22
      emit(m,car,'bump',{source:other.id})
    }
    constrain(car)
  }
}
export class Match{
  constructor(players,fill,arena='square'){
    this.arena=arena
    this.tick=-3*hz
    this.padTick=-100
    if(arena==='candy')this.stripTicks=candyPads.map(()=>-200)
    this.board=new Uint8Array(size)
    this.cars=starts.flatMap(([x,y],id)=>{
      const player=players.find(q=>q.id===id)
      if(!player&&!fill)return []
      return [{id,name:player?.name||names[id],bot:!player,x,y,a:atan2(-x,-y),
        press:0,vx:0,vy:0,dx:0,dy:0,speed:0,turn:0,drift:0,item:null,moving:false,score:0,
        ...Object.fromEntries(timers.map(k=>[k,0]))}]
    })
    this.ai=new Map()
    this.targets=[]
    this.scores=new Uint16Array(names.length+1)
    setup(this)
  }
  bot(p){
    let goal=this.ai.get(p)
    if(!goal||this.tick%45===0||hypot(goal.x-p.x,goal.y-p.y)<.7){
      const box=!p.item&&this.boxes.find(b=>!b.cd&&hypot(b.x-p.x,b.y-p.y)<5)
      goal=box
      if(!goal){
        let count=0
        for(const t of playable){
          const x=t.x-p.x,y=t.y-p.y
          if(this.board[t.i]!==p.id+1&&x*x+y*y>9)this.targets[count++]=t
        }
        goal=count?this.targets[Math.floor(random()*count)]:{x:0,y:-5}
      }
      this.ai.set(p,goal)
    }
    let x=goal.x-p.x,y=goal.y-p.y
    if(garden(p.x,p.y)<2.9&&x*(p.x+.29)+y*(p.y-1.53)<0){
      x=1.53-p.y;y=p.x+.29
    }
    return {x,y,dash:random()<.011,use:p.item&&random()<.034}
  }
  advance(inputs){
    this.events=[]
    if(++this.tick<0)return
    const order=this.cars.map((_,i)=>this.cars[(i+this.tick)%this.cars.length])
    const controls=order.map(p=>p.bot?this.bot(p):inputs.get(p.id)||{})
    const landing=order.filter(p=>p.jump===1)
    for(const p of order)for(const k of timers)if(p[k])p[k]--
    // Resolve defenses before attacks, rotate priority on contested tiles.
    for(const defense of [true,false])order.forEach((p,i)=>{
      const u=controls[i]
      if(u.use&&(p.item==='shield')===defense){activate(this,p);u.use=false}
    })
    order.forEach((p,i)=>{
      drive(this,p,controls[i])
      if(landing.includes(p))emit(this,p,'land')
    })
    for(const p of order)for(const q of order)if(p.id<q.id)collide(this,p,q)
    pickups(this)
    for(const p of order){
      field(this,p)
      if(p.jump||p.hit||p.spin||!p.painting)continue
      const sx=sin(p.a),sy=cos(p.a)
      const cx=p.x+.52*sx,cy=p.y+.52*sy,r=p.boost?1.24:.88
      nearby(cx,cy,p.mega?2.76:r,t=>{
        const x=t.x-cx,y=t.y-cy
        const covered=p.mega?Math.abs(x*sy-y*sx)<2.64&&Math.abs(x*sx+y*sy)<.8:x*x+y*y<r*r
        if(covered)this.board[t.i]=p.id+1
      })
    }
    if(this.arena==='square'&&this.tick%(15*hz)===13*hz)for(const t of wet)this.board[t.i]=0
    if(this.arena==='lava'&&this.tick%(10*hz)===0){
      const vent=eruption(this.tick)
      if(vent){
        for(const t of vent.cells)this.board[t.i]=0
        for(const p of order){
          const x=p.x-vent.x,y=p.y-vent.y
          if(p.jump||p.press||p.shield||Math.hypot(x,y)>2)continue
          const angle=atan2(x,y)
          p.vx=sin(angle)*12;p.vy=cos(angle)*12;p.hit=9;p.boost=0
          emit(this,p,'bump')
        }
      }
    }
    const scores=this.scores.fill(0)
    for(let i=0;i<this.board.length;i++)scores[this.board[i]]++
    for(const p of this.cars)p.score=scores[p.id+1]
  }
  snapshot(){
    return {type:'game',arena:this.arena,tick:this.tick,padTick:this.padTick,stripTicks:this.stripTicks?.slice(),cars:this.cars,boxes:this.boxes,traps:this.traps,events:this.events,done:this.tick>=duration*hz}
  }
}
