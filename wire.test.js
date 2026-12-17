import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from './match.js'
import {encodeGame,createDecoder,decodeMove,encodeMove} from './web/wire.js'
import {applyPaint,size} from './web/grid.js'
import {broadcast} from './broadcast.js'
import {items} from './web/rules.js'

test('binary controls carry steering and both action edges in five bytes',()=>{
  const input={x:-1,y:.54,dash:true,use:true}
  const bytes=Buffer.from(encodeMove(input))
  assert.equal(bytes.length,5)
  const m=decodeMove(bytes)
  assert.equal(m.x,-1)
  assert(Math.abs(m.y-input.y)<.00002)
  assert(m.dash&&m.use)
  assert.equal(decodeMove(bytes.subarray(0,4)),null)
  bytes[4]=9
  assert.equal(decodeMove(bytes),null)
})
test('round trip variable-length names, signed ticks, items, effects and long paint runs',()=>{
  const match=new Match([{id:2,name:'รถสีฟ้า 🏎️'}],true,'candy')
  const decode=createDecoder()
  const s=match.snapshot(),p=s.cars[2]
  Object.assign(p,{turn:-1,cd:120,mega:150,score:4576,tint:0,a:-5.89,boost:14})
  s.traps=[{x:-1.25,y:2.5,life:300,id:4}]
  s.paint=[0,((size-1)<<16)|6]
  s.events=[{type:'pickup',id:2,item:'bomb',x:0,y:0}]
  for(const item of Object.keys(items)){
    p.item=item
    s.clearPaint=item==='mega'
    const payload=encodeGame(s)
    const framed=Buffer.concat([Buffer.from([42]),payload]).subarray(1)
    const out=decode(framed)
    for(const key of ['tick','arena','padTick','stripTicks','events','boxes','traps','paint','done'])assert.deepEqual(out[key],s[key])
    for(const key of ['name','turn','item','cd','mega','score','tint','boost'])assert.equal(out.cars[2][key],p[key])
    assert(Math.abs(out.cars[2].a-p.a)<.00001)
  }
})
function peer(){
  const decode=createDecoder()
  return {binary:true,readyState:1,bufferedAmount:0,board:new Uint8Array(size),
    send(bytes){
      const msg=decode(bytes)
      if(msg.clearPaint)this.board.fill(0)
      if(msg.paint)applyPaint(this.board,msg.paint)
      this.last=msg
    }}
}
test('a slow socket skips obsolete frames then gets cumulative paint and forced final score',()=>{
  const m=new Match([{id:0,name:'นากา'}],true)
  const fast=peer(),slow=peer()
  const step=()=>{
    m.advance(new Map())
    broadcast([fast,slow],m.snapshot(),m.board)
    assert.deepEqual(fast.board,m.board)
  }
  slow.bufferedAmount=1024
  m.tick=0
  step()
  assert(!slow.last)
  slow.bufferedAmount=0
  step()
  assert(slow.last.clearPaint)
  assert.equal(slow.last.cars[0].name,'นากา')
  slow.bufferedAmount=5
  for(let i=0;i<23;i++)step()
  assert.equal(slow.last.tick,2)
  slow.bufferedAmount=0
  step()
  assert.deepEqual(slow.board,fast.board)
  slow.bufferedAmount=40000
  m.tick=3599
  step()
  assert(slow.last.done)
  assert.deepEqual(slow.board,fast.board)
  assert.deepEqual(slow.last.cars,fast.last.cars)
})
