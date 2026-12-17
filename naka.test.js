import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createNakaPlatform,memoryResultStore} from './naka/kit.js'
import {fileStore,configure,allowedOrigin} from './naka/config.js'
import {NakaRooms,resultFor} from './naka/rooms.js'
import {hz,duration} from './web/rules.js'

const roster=Array.from({length:6},(_,i)=>({userId:'u'+i,username:'Player '+i}))
function setup(n=2){
  const session={sessionId:'party',game:{slug:'paint-parade'},status:'launching',roster:roster.slice(0,n)}
  const results=[]
  const api={identify:async token=>({session,player:{userId:token}}),reportResult:async result=>results.push(result)}
  const rooms=new NakaRooms({api,slug:'paint-parade',store:memoryResultStore()})
  async function connect(token,extra={}){
    const ws={readyState:1,bufferedAmount:0,messages:[],send(s){this.messages.push(JSON.parse(s))},close(code){this.code=code;this.readyState=3}}
    await rooms.join(ws,{session:'party',token,...extra})
    return ws
  }
  return {rooms,results,session,connect}
}
test('only the exact session, game and unique roster are accepted',async()=>{
  const {connect,rooms,session}=setup()
  assert.equal((await connect('stranger')).code,4003)
  assert.equal((await connect('u0',{session:'other'})).code,4003)
  session.game.slug='another-game'
  assert.equal((await connect('u0')).code,4003)
  session.game.slug='paint-parade'
  session.roster[1]=session.roster[0]
  assert.equal((await connect('u0')).code,4003)
  assert.equal(rooms.rooms.size,0)
})
test('missing seat times out without bots or results',async()=>{
  const {connect,rooms,results}=setup()
  const a=await connect('u0')
  assert(!a.room.match)
  rooms.advance(a.room.expires)
  assert.equal(rooms.rooms.size,0)
  assert.equal(results.length,0)
  assert.equal(a.code,4003)
  assert.equal((await connect('u1')).code,4003)
})
test('replacement closes old tab, rotates credentials and resumes the same seat',async()=>{
  const {connect,rooms}=setup()
  const first=await connect('u0')
  const old=first.messages[0].resume
  const second=await connect('u0')
  assert.equal(first.code,4001)
  assert.equal((await connect(null,{resume:old})).code,4003)
  await connect('u1')
  const room=second.room
  rooms.leave(second)
  const fresh=await connect(null,{resume:second.messages[0].resume})
  assert.equal(fresh.id,0)
  assert.equal(fresh.room,room)
  assert(!fresh.paintBase)
  rooms.leave(fresh)
  room.seats[0].offlineAt-=31000
  assert.equal((await connect('u0')).code,4003)
})
test('six seats start in roster order and send one authoritative result including the disconnected player',async()=>{
  const {connect,rooms,results}=setup(6)
  const all=await Promise.all(roster.slice().reverse().map(p=>connect(p.userId)))
  const r=all[0].room
  assert(!r.match&&r.vote)
  rooms.advance(r.vote.end)
  rooms.advance(r.vote.end)
  assert.equal(r.match.cars.length,6)
  assert(r.match.cars.every(p=>!p.bot))
  rooms.leave(all[1])
  r.match.tick=-1
  rooms.advance(10000)
  r.match.tick=duration*hz-1
  rooms.advance(130000)
  rooms.advance(131000)
  assert.equal(results.length,1)
  assert.deepEqual(results[0].players.map(p=>p.userId),roster.map(p=>p.userId))
  assert.equal(results[0].players[4].playtimeSec,0)
  assert.equal(results[0].startedAt,10000)
  assert.equal(results[0].endedAt,130000)
  r.match.cars.forEach((p,i)=>p.score=[4,8,4,2,1,1][i])
  assert.deepEqual(resultFor(r,70000).players.map(p=>p.rank),[2,1,2,4,5,5])
})
test('persist before send, recover after restart and keep wrong-key failures only until fixed',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'pp-queue-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=join(dir,'pending.json')
  let status=503
  const api=()=>createNakaPlatform({apiUrl:'https://example.invalid/api',serverKey:'fake',store:fileStore(path),
    retryDelaysMs:[],log:()=>{},fetch:async (url,req)=>{
      assert.equal(req.headers.authorization,'Bearer fake')
      assert.equal(fileStore(path).all().length,1)
      return Response.json({status:status===200,data:{sessionId:'test',replayed:true}},{status})
    }})
  const result={sessionId:'test',startedAt:1000,endedAt:61000,players:[{userId:'a',rank:1},{userId:'b',rank:2}]}
  assert((await api().reportResult(result)).queued)
  status=401
  assert.equal(await api().flushPending(),0)
  assert.equal(fileStore(path).all().length,1)
  status=200
  assert.equal(await api().flushPending(),1)
  assert.equal(fileStore(path).all().length,0)
  status=400
  await assert.rejects(api().reportResult(result),{kind:'rejected'})
  assert.equal(fileStore(path).all().length,0)
})
test('platform configuration fails closed, with loopback allowed for development',()=>{
  assert.equal(configure({}),null)
  assert.throws(()=>configure({PLATFORM:'naka'}))
  assert.throws(()=>allowedOrigin('http://example.org'))
  assert.equal(allowedOrigin('http://127.0.0.1:5000/api'),'http://127.0.0.1:5000')
})
