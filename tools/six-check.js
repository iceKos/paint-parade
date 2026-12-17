import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from 'ws'
const peers=Array.from({length:7},()=>new WebSocket(process.env.URL||'ws://localhost:5178'))
await Promise.all(peers.map(s=>once(s,'open')))
const receive=async ws=>JSON.parse((await once(ws,'message'))[0])
const host=peers[0]
host.send(JSON.stringify({type:'create'}))
const {code}=await receive(host)
for(let i=1;i<7;i++){
  peers[i].send(JSON.stringify({type:'join',code}))
  const response=await receive(peers[i])
  if(i===6)assert.equal(response.type,'error')
  else assert.equal(response.list.length,i+1)
}
const six=peers.slice(0,6)
const games=six.map(ws=>new Promise(resolve=>ws.on('message',msg=>{
  const s=JSON.parse(msg)
  if(s.vote&&!s.vote.choices[s.id])ws.send(JSON.stringify({type:'vote',arena:s.id<4?'candy':'lava'}))
  if(s.tick===-80)ws.send(JSON.stringify({type:'move',x:1,y:0}))
  if(s.tick===15)resolve(s)
})))
host.send(JSON.stringify({type:'start'}))

const results=await Promise.all(games)
for(const r of results){
  assert.deepEqual(r,results[0])
  assert.equal(r.arena,'candy')
  assert.equal(r.cars.length,6)
  assert(r.cars.every(p=>!p.bot&&p.score>0))
}
console.log('Six humans in sync, seventh refused')
for(const ws of peers)ws.close()
