import test from 'node:test'
import assert from 'node:assert/strict'
import {width,height,size,changes,applyPaint,area,tracePaint} from './web/grid.js'
import {playable,floorTiles,hz,wet,wetTiles,eruption} from './web/rules.js'
import {Match} from './match.js'

test('fine paint keeps the original floor and warning footprints',()=>{
  assert.deepEqual([width,height,size],[76,64,4864])
  assert.equal(playable.length,floorTiles.length*16)
  assert.equal(wet.length,wetTiles.length*16)
  for(let i=1;i<=5;i++){
    const v=eruption(10*hz*i)
    assert.equal(v.cells.length,13*area)
    assert(v.cells.every(c=>v.tiles.some(t=>t.i===c.tile)))
  }
})
test('a diagonal roller covers partial tiles and matches the world-space radius',()=>{
  const m=new Match([{id:0}],false)
  m.tick=0
  m.advance(new Map([[0,{x:1,y:-1}]]))
  const p=m.cars[0],tiles=new Map()
  for(const c of playable){
    const d=Math.hypot(c.x-p.x-.52*Math.sin(p.a),c.y-p.y-.52*Math.cos(p.a))
    assert.equal(m.board[c.i],Number(d<.88))
    if(m.board[c.i])tiles.set(c.tile,(tiles.get(c.tile)||0)+1)
  }
  assert([...tiles.values()].some(n=>n>0&&n<area))
})
test('patches skip untouched cells and keep independent baselines after missed ticks',()=>{
  const board=new Uint8Array(size)
  const fast=board.slice(),slow=board.slice(),client=board.slice()
  board.fill(6)
  const runs=changes(board,fast)
  assert.equal(runs.length,1)
  applyPaint(client,runs)
  assert.deepEqual(client,board)
  assert.deepEqual(changes(board,fast),[])
  board[0]=0
  board[size-1]=1
  const edges=changes(board,fast)
  assert.equal(edges.length,2)
  applyPaint(client,edges)
  assert.deepEqual(client,board)
  board[15]=2
  board.fill(0,34,99)
  const late=new Uint8Array(size)
  applyPaint(late,changes(board,slow))
  assert.deepEqual(late,board)
})
test('replay sparse updates across hazards, overwrites and throttled sends',()=>{
  for(const arena of ['lava','square','candy']){
    const m=new Match([{id:0}],false,arena)
    const client=new Uint8Array(size),baseline=client.slice()
    m.tick=(arena==='lava'?10:13)*hz-12
    for(const c of playable)m.board[c.i]=2
    for(let i=0;i<30;i++){
      m.advance(new Map([[0,{x:1,y:0}]]))
      if(i%5!==0)continue
      const frame=m.snapshot()
      assert(!('board' in frame))
      applyPaint(client,JSON.parse(JSON.stringify(changes(m.board,baseline))))
      assert.deepEqual(client,m.board)
    }
  }
})

test('paint outlines preserve holes, diagonal contacts and single dots without changing scores',()=>{
  const board=new Uint8Array(size)
  for(let y=4;y<11;y++)board.fill(1,y*width+3,y*width+10)
  board[7*width+6]=0
  board[11*width+10]=1
  const before=board.slice(),loops=[]
  tracePaint(board,(id,points)=>{
    assert.equal(id,1)
    loops.push(points)
    for(const p of points)assert(Math.hypot(p.x-p.ox,p.y-p.oy)<.451)
  })
  assert.deepEqual(loops.map(l=>l.length),[28,4,4])
  const winding=loop=>Math.sign(loop.reduce((sum,p,i)=>{
    const q=loop[(i+1)%loop.length]
    return sum+p.x*q.y-q.x*p.y
  },0))
  assert.deepEqual(loops.map(winding),[1,-1,1])
  assert.deepEqual(board,before)
})
test('two owners trace the same smoothed curve at a diagonal border',()=>{
  const board=new Uint8Array(size),seen=new Map()
  for(let row=0;row<height;row++){
    const split=row*width+row+4
    board.fill(2,row*width,split)
    board.fill(6,split,(row+1)*width)
  }
  let shared=0
  tracePaint(board,(_,loop)=>{
    for(const {x,y,ox,oy} of loop){
      const k=oy*(width+1)+ox
      if(seen.has(k)){
        const [a,b]=seen.get(k)
        assert(Math.hypot(x-a,y-b)<1e-8)
        shared++
      }
      seen.set(k,[x,y])
    }
  })
  assert.equal(shared,height*2)
})
test('clients sharing a baseline can skip different messages without corrupting it',()=>{
  const base=new Uint8Array(size),live=base.slice()
  live.fill(2,30,40)
  const fast=base.slice()
  applyPaint(fast,changes(live,base,false))
  assert.deepEqual(fast,live)
  live.fill(5,35,45)
  live[30]=0
  const slow=base.slice()
  applyPaint(slow,changes(live,base,false))
  applyPaint(fast,changes(live,fast,false))
  assert.deepEqual(fast,slow)
  assert.deepEqual(slow,live)
  assert(!base.some(Boolean))
})
test('reused paint points produce identical curves across multiple redraws',()=>{
  const board=new Uint8Array(size),pool=[]
  const curves=cache=>{
    const result=[]
    tracePaint(board,(owner,pts)=>result.push([owner,pts.map(p=>[p.x,p.y,p.d,p.pin])]),cache)
    return result
  }
  for(let i=1;i<=6;i++){
    board.fill(i,i*73,i*73+101)
    assert.deepEqual(curves(pool),curves())
  }
})
