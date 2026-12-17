import {area} from './web/grid.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from './match.js'
import {hz,duration,playable,wet,spring} from './web/rules.js'
function duel(){
  const m=new Match([{id:0},{id:1}],false)
  m.tick=0
  return m
}
test('repainting transfers ownership, stationary drivers cannot reclaim',()=>{
  const m=duel()
  const [a,b]=m.cars
  m.advance(new Map([[0,{x:1,y:0}]]))
  const score=a.score
  assert(score>0)
  Object.assign(b,{x:-7,y:5})
  a.x=2
  m.advance(new Map([[1,{x:1,y:0}]]))
  assert.equal(a.score,0)
  assert.equal(b.score,score)
})
test('boost knocks back opponents and has cooldown',()=>{
  const m=duel()
  const [a,b]=m.cars
  b.x=-5.5;b.y=5
  m.advance(new Map([[0,{x:1,y:0,dash:true}]]))
  assert(b.hit&&b.vx>0)
  assert.equal(a.cd,4*hz)
  m.advance(new Map([[0,{dash:true}]]))
  assert.equal(a.cd,4*hz-1)
})
test('water clears only targeted cells, spring skips paint',()=>{
  const m=duel()
  for(const t of playable)m.board[t.i]=2
  m.tick=13*hz-1
  Object.assign(m.cars[0],{x:-3.5,y:-2})
  m.advance(new Map([[0,{x:1,y:0}]]))
  assert(m.cars[0].press && !m.cars[0].jump)
  assert.equal(m.cars[0].score,0)
  assert.equal(m.cars[1].score,playable.length-wet.length)
})
test('six drivers finish after countdown + 120s and scores sum to painted area',()=>{
  const m=new Match([{id:0}],true)
  assert.equal(duration,120)
  for(let i=0;i<(duration+3)*hz-1;i++)m.advance(new Map())
  assert(!m.snapshot().done)
  m.advance(new Map())
  assert(m.snapshot().done)
  assert.equal(m.cars.length,6)
  assert.equal(m.cars.reduce((sum,p)=>sum+p.score,0),m.board.filter(Boolean).length)
})

const input=(x=0,y=0,use=false)=>new Map([[0,{x,y,use}]])
test('steering carries momentum into a drift and stops painting on release',()=>{
  const m=duel(),p=m.cars[0]
  for(let i=0;i<7;i++)m.advance(input(1))
  const x=p.x
  m.advance(input(0,-1))
  assert(p.x>x&&p.dy<0&&p.drift>0)
  const board=m.board.slice()
  for(let i=0;i<20;i++)m.advance(input())
  assert.deepEqual(m.board,board)
  assert(!p.moving)
})
test('one slot, one pickup per box, timed respawn and no overwrite',()=>{
  const m=duel(),[p,q]=m.cars,b=m.boxes[0]
  p.x=b.x;p.y=b.y
  m.advance(input())
  const first=p.item
  assert(first&&b.cd===4*hz)
  q.x=b.x;q.y=b.y;p.x=0
  m.advance(input())
  assert(!q.item)
  q.x=7;p.x=4;p.y=-5
  m.advance(input())
  assert.equal(p.item,first)
  assert.equal(m.boxes[1].cd,0)
  for(let i=0;i<4*hz;i++)m.advance(input())
  assert.equal(b.cd,0)
})
test('mega roller triples width then expires',()=>{
  const m=duel(),p=m.cars[0]
  p.item='mega'
  m.advance(input(1,0,true))
  assert(p.score>=6&&p.mega===5*hz&&!p.item)
  for(let i=0;i<5*hz;i++)m.advance(input())
  assert.equal(p.mega,0)
})
test('bomb claims neutral tiles, magnet steals only occupied tiles',()=>{
  const m=duel(),p=m.cars[0]
  const t=playable.find(t=>Math.hypot(t.x-p.x,t.y-p.y)<1)
  m.board[t.i]=2
  p.item='magnet';m.advance(input(0,0,true))
  assert.equal(p.score,1)
  p.item='bomb';m.advance(input(0,0,true))
  assert(p.score>15)
})
test('soap trips a rival once and suppresses paint',()=>{
  const m=duel(),[p,q]=m.cars
  p.item='soap';p.a=Math.PI/2
  m.advance(input(0,0,true))
  q.x=m.traps[0].x;q.y=m.traps[0].y
  m.advance(input())
  assert(q.spin>0&&p.spin===0&&!m.traps.length)
  assert(m.events.some(e=>e.type==='slip'))
})
test('bucket and reverse target the nearest rival, shield cancels both',()=>{
  const m=duel(),[p,q]=m.cars
  p.item='bucket';m.advance(input(0,0,true))
  assert.equal(q.bucket,2*hz)
  p.item='reverse';m.advance(new Map([[0,{use:true}],[1,{x:1,y:0}]]))
  assert(q.reverse===3*hz&&q.dx<0)
  q.item='shield';p.item='bucket'
  m.advance(new Map([[0,{use:true}],[1,{use:true}]]))
  assert(q.shield&& !q.reverse&&!q.bucket)
  assert.equal(p.item,'bucket')
})
test('tornado pulls then ejects rivals, shielded drivers stay put',()=>{
  const m=duel(),[p,q]=m.cars
  q.x=-4;q.y=5
  p.item='tornado'
  m.advance(input(0,0,true))
  assert(q.vx<0)
  for(let i=0;i<23;i++)m.advance(input())
  assert(Math.hypot(q.vx,q.vy)>17)
  assert(m.events.some(e=>e.type==='bump'))
  Object.assign(q,{x:-4,y:5,shield:30,vx:0,vy:0,hit:0})
  p.item='tornado'
  m.advance(input(0,0,true))
  assert.equal(q.vx,0)
})

test('deck compresses first, launches once, then resumes painting at touchdown',()=>{
  const m=duel(),p=m.cars[0]
  Object.assign(p,{x:spring.x-.77,y:spring.y})
  m.advance(input(1))
  const contact=m.snapshot().padTick
  assert.equal(contact,m.tick)
  assert.deepEqual(m.events.map(e=>e.type),['press'])
  p.item='bomb'
  for(let i=1;i<spring.press;i++){
    m.advance(new Map([[0,{x:1,y:0,use:true,dash:true}]]))
    assert(p.press&&!p.jump&&!p.boost&&!p.score)
    assert.equal(p.item,'bomb')
  }
  m.advance(input(1))
  assert.equal(m.tick-contact,spring.press)
  assert.equal(p.jump,spring.flight)
  assert.equal(m.events[0].type,'jump')
  assert(Math.abs(p.x-spring.x)<.01)
  for(let i=1;i<spring.flight;i++){
    m.advance(input(1))
    assert(p.jump&&!p.score)
    assert.equal(m.snapshot().padTick,contact)
  }
  m.advance(input(1))
  assert.equal(m.events[0].type,'land')
  assert(!p.jump&&p.score>0)
  assert(p.x>spring.x+3)
  m.advance(input(1))
  assert(!m.events.some(e=>e.type==='land'))
})
test('two simultaneous arrivals cannot trigger the same compression twice',()=>{
  const m=duel()
  m.cars.forEach((p,i)=>Object.assign(p,{x:spring.x+(i?.71:-.71),y:spring.y}))
  m.advance(new Map())
  assert.equal(m.cars.filter(p=>p.press).length,1)
  assert.equal(m.events.filter(e=>e.type==='press').length,1)
})

test('lava warning, eruption and shield respect the arena and round clock',()=>{
  const m=new Match([{id:0},{id:1}],false,'lava')
  m.tick=10*hz-2
  const [p,q]=m.cars
  Object.assign(p,{x:-6.7,y:1.5})
  Object.assign(q,{x:-5.3,y:1.5,shield:10})
  for(const t of playable)m.board[t.i]=1
  m.advance(input())
  assert.equal(p.score,playable.length)
  m.advance(input())
  assert.equal(m.snapshot().arena,'lava')
  assert(p.hit&&p.vx<0&&!q.hit)
  assert.equal(p.score,playable.length-13*area)
  m.tick=13*hz-1
  m.advance(input())
  assert.equal(p.score,playable.length-13*area)
})
test('candy strip gives a single free boost and never runs the town fountain',()=>{
  const m=new Match([{id:0},{id:1}],false,'candy')
  m.tick=0
  const p=m.cars[0]
  Object.assign(p,{x:-6.9,y:1.5})
  m.advance(input(1))
  assert.equal(p.boost,14)
  assert.equal(p.cd,0)
  m.advance(input(1))
  assert.equal(p.boost,13)
  m.tick=13*hz-1
  for(const t of wet)m.board[t.i]=2
  m.advance(input())
  assert(wet.every(t=>m.board[t.i]===2))
})

test('candy strips timestamp separate cars on the same tick and reset on rematch',()=>{
  const create=()=>new Match([{id:0},{id:1}],false,'candy')
  const m=create()
  m.tick=0
  Object.assign(m.cars[0],{x:-6.9,y:1.5})
  Object.assign(m.cars[1],{x:5.1,y:-1.5})
  const controls=new Map([[0,{x:1,y:0}],[1,{x:1,y:0}]])
  m.advance(controls)
  assert.deepEqual(m.snapshot().stripTicks,[1,1,-200,-200])
  m.advance(controls)
  assert.deepEqual(m.snapshot().stripTicks,[1,1,-200,-200])
  assert.deepEqual(create().snapshot().stripTicks,[-200,-200,-200,-200])
})
