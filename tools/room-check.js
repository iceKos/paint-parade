// Run against a local server with node tools/room-check.js
import assert from 'node:assert/strict'
import {protocol,createDecoder,encodeMove} from '../web/wire.js'
import {WebSocket} from 'ws'
import {applyPaint,size} from '../web/grid.js'
import {once} from 'node:events'
const address=process.env.URL||'ws://localhost:5178'
function peer(){
  const socket=new WebSocket(address,protocol)
  const decode=createDecoder()
  let last
  const board=new Uint8Array(size)
  socket.on('message',(raw,binary)=>{
    const m=last=binary?decode(raw):JSON.parse(raw)
    if(m.type!=='game')return
    assert(!('board' in m))
    if(m.clearPaint)board.fill(0)
    if(m.paint)applyPaint(board,m.paint)
    const scores=new Uint16Array(7)
    for(const v of board)scores[v]++
    for(const p of m.cars)assert.equal(p.score,scores[p.id+1])
  })
  const send=(type,data={})=>socket.send(type==='move'?encodeMove(data):JSON.stringify({type,...data}))
  const wait=fn=>new Promise(resolve=>{
    const handler=()=>{
      const msg=last
      if(fn(msg)){socket.off('message',handler);resolve(msg)}
    }
    socket.on('message',handler)
  })
  return {socket,send,wait,board}
}
const timeout=setTimeout(()=>{throw Error('Timeout')},165000)
const a=peer(),b=peer()
await Promise.all([a,b].map(p=>once(p.socket,'open')))
a.send('create',{name:'Apple'})
const {code}=await a.wait(m=>m.type==='room')
a.send('fill',{fill:false})
b.send('join',{code,name:'Berry'})
assert.equal((await b.wait(m=>m.type==='room')).list.length,2)
const result=Promise.all([a,b].map(p=>p.wait(m=>m.done)))
a.send('start')
await b.wait(m=>m.vote)
for(const p of [a,b])p.send('vote',{arena:'square'})
await a.wait(m=>m.tick===0)
a.send('move',{x:1,y:0,dash:true});b.send('move',{x:-1,y:0})
const pickup=await b.wait(m=>m.events?.some(e=>e.id===0&&e.type==='pickup'))
const prize=pickup.cars[0].item
assert(prize)
const used=Promise.all([a,b].map(peer=>peer.wait(m=>m.events?.some(e=>e.id===0&&e.type===prize))))
a.send('move',{x:1,y:0,use:true})
const [left,right]=await used
assert.deepEqual(left,right)
assert.equal(left.cars[0].item,null)
console.log('Shared pickup and use',prize)
const game=await b.wait(m=>m.tick>=30)
assert.equal(game.cars.length,2)
assert(game.cars.every(c=>c.score>0))
console.log('Two drivers',game.cars.map(c=>c.score))
a.send('move',{x:0,y:-1});b.send('move',{x:0,y:1})
await a.wait(m=>m.tick===95)
a.send('move',{x:-1,y:0});b.send('move',{x:1,y:0})
const [ra,rb]=await result
assert.deepEqual(ra,rb)
assert.deepEqual(a.board,b.board)
assert(a.board.some(Boolean))
console.log('Same final board and scores',ra.cars.map(p=>p.score))
a.send('start')
await b.wait(m=>m.vote)
for(const p of [a,b])p.send('vote',{arena:'square'})
await b.wait(m=>m.tick<0)
assert(!b.board.some(Boolean))
a.socket.close()
assert.equal((await b.wait(m=>m.type==='room')).list[0].name,'Berry')
assert((await b.wait(m=>m.cars)).cars[0].bot)
console.log('Rematch, host transfer and bot takeover OK')
b.socket.close()
clearTimeout(timeout)
