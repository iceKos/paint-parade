// Six real sockets. Sample the same ticks on a legacy peer and a current one.
import {WebSocket} from 'ws'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {size,applyPaint} from '../web/grid.js'
const legacy=process.argv.includes('--legacy')
const wire=legacy?null:await import('../web/wire.js')
const url=process.env.URL||'ws://localhost:5178'
const players=Array.from({length:6},(_,i)=>{
  const binary=!legacy&&i!==0
  const ws=new WebSocket(url,binary?wire.protocol:[])
  const board=new Uint8Array(size)
  const decoder=binary?wire.createDecoder():null
  const p={ws,board,bytes:0,binary,send:m=>ws.send(JSON.stringify(m))}
  ws.on('message',(data,isBinary)=>{
    const m=isBinary?decoder(data):JSON.parse(data)
    if(m.vote&&!m.vote.choices[m.id])p.send({type:'vote',arena:'square'})
    if(m.type!=='game')return
    assert.equal(isBinary,binary)
    if(m.clearPaint)board.fill(0)
    if(m.paint)applyPaint(board,m.paint)
    if(m.tick<1||m.tick>180)return
    if(m.tick%15===1){
      const angle=i+Math.floor(m.tick/15)*.5
      const input={x:Math.sin(angle),y:Math.cos(angle),dash:m.tick===1,use:true}
      if(binary)ws.send(wire.encodeMove(input))
      else p.send({type:'move',...input})
    }
    p.bytes+=data.byteLength
    const scores=new Uint16Array(7)
    for(const v of board)scores[v]++
    for(const c of m.cars)assert.equal(scores[c.id+1],c.score)
    if(m.tick===180){
      p.final=board.slice()
      p.finish()
    }
  })
  p.done=new Promise(resolve=>p.finish=resolve)
  return p
})
const timeout=setTimeout(()=>{throw Error('Network check timed out')},35000)
await Promise.all(players.map(p=>once(p.ws,'open')))
const [host]=players
host.send({type:'create',name:'Tester'})
const {code}=JSON.parse((await once(host.ws,'message'))[0])
for(const p of players.slice(1)){
  p.send({type:'join',code})
  await once(p.ws,'message')
}
host.send({type:'start'})
await Promise.all(players.map(p=>p.done))
for(const p of players){
  assert.deepEqual(p.final,host.final)
  p.ws.close()
}
clearTimeout(timeout)
console.log('Six clients synchronized. Downstream game payload bytes per second',players.map(p=>Math.round(p.bytes/6)))
