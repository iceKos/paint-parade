// Start a local server first. Test room selection, match lock and rematch.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from 'ws'
function peer(){
  const socket=new WebSocket(process.env.URL||'ws://localhost:5178')
  const send=(type,data={})=>socket.send(JSON.stringify({type,...data}))
  const wait=fn=>new Promise(resolve=>{
    function listener(data){
      const msg=JSON.parse(data)
      if(fn(msg)){socket.off('message',listener);resolve(msg)}
    }
    socket.on('message',listener)
  })
  return {socket,send,wait}
}
const a=peer(),b=peer()
const timeout=setTimeout(()=>{throw Error('Timed out')},80000)
await Promise.all([a,b].map(p=>once(p.socket,'open')))
a.send('create',{arena:'lava'})
const room=await a.wait(m=>m.type==='room')
assert.equal(room.arena,'lava')
b.send('join',{code:room.code})
assert.equal((await b.wait(m=>m.type==='room')).arena,'lava')
const sync=fn=>Promise.all([a,b].map(p=>p.wait(fn)))
const lobby=sync(m=>m.type==='room'&&m.arena==='candy')
a.send('arena',{arena:'candy'})
await lobby
b.send('arena',{arena:'square'})
await new Promise(resolve=>setTimeout(resolve,100))
a.send('arena',{arena:'invalid'})
const countdown=sync(m=>m.type==='game')
a.send('start')
for(const s of await countdown)assert.equal(s.arena,'candy')
a.send('arena',{arena:'lava'})
for(const s of await sync(m=>m.tick===5))assert.equal(s.arena,'candy')
console.log('Host selection shared, guest and mid-match changes ignored')
for(const s of await sync(m=>m.done))assert.equal(s.arena,'candy')
const change=sync(m=>m.type==='room'&&m.arena==='lava')
a.send('arena',{arena:'lava'})
await change
const next=sync(m=>m.type==='game')
a.send('start')
for(const s of await next)assert.equal(s.arena,'lava')
console.log('Rematch successfully changed to Lava Lagoon')
for(const p of [a,b])p.socket.close()
clearTimeout(timeout)
