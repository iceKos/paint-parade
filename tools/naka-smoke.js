// Optional end-to-end check. Uses only local fake credentials and a loopback API.
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {WebSocket} from 'ws'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright')
const data=await mkdtemp(join(tmpdir(),'paint-smoke-'))
const port=Number(process.env.SMOKE_PORT||15278)
const game='http://127.0.0.1:'+port
const roster=['Apple','Berry'].map((username,i)=>({userId:'u'+i,username}))
const session={sessionId:'test1',game:{slug:'paint-parade'},status:'launching',roster}
const results=[],errors=[]
const api=createServer(async(req,res)=>{
  if(req.method==='GET'){
    res.setHeader('Content-Type','text/html')
    res.end(`<script>window.events=[];onmessage=e=>{if(e.origin==='${game}')events.push(e.data)}</script><iframe width="900" height="510" src="${game}/?session=test1#token=${req.url.slice(1)}"></iframe>`)
    return
  }
  assert.equal(req.headers.authorization,'Bearer demo-only')
  let raw=''
  for await(const chunk of req)raw+=chunk
  const body=JSON.parse(raw)
  function respond(status,data){
    res.writeHead(status,{'content-type':'application/json'})
    res.end(JSON.stringify({status:status===200,data}))
  }
  if(req.url==='/api/internal/game-sessions/identify'){
    const player=roster.find(p=>p.userId===body.token)
    return player?respond(200,{session,player}):respond(401,null)
  }
  assert.equal(req.url,'/api/internal/game-sessions/test1/result')
  results.push(body)
  if(results.length===1)return respond(503)
  respond(200,{sessionId:'test1',status:'finished',replayed:false})
})
api.listen(0,'127.0.0.1')
await once(api,'listening')
const parent='http://127.0.0.1:'+api.address().port
const child=spawn(process.execPath,['server.js'],{env:{...process.env,PLATFORM:'naka',NAKA_API_URL:parent+'/api',NAKA_SERVER_KEY:'demo-only',NAKA_GAME_SLUG:'paint-parade',NAKA_PENDING_FILE:join(data,'pending.json'),PORT:String(port),PUBLIC_URL:game},stdio:['ignore','pipe','inherit']})
let browser
try{
  await once(child.stdout,'data')
  const denied=new WebSocket(game.replace('http','ws')+'/ws/naka',{origin:parent})
  assert.match((await once(denied,'error'))[0].message,/403|401/)
  browser=await chromium.launch({channel:'chrome',headless:true})
  async function open(id){
    const p=await browser.newPage()
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    await p.goto(parent+'/'+id)
    await p.waitForFunction(()=>events.some(e=>e.type==='ready'),null,{timeout:12000})
    const f=p.frames()[1]
    assert.equal(await f.evaluate(()=>location.hash),'')
    assert.equal(await f.locator('#home').isVisible(),false)
    return {p,f}
  }
  const invalid=await open('invalid')
  await invalid.f.getByText(/expired/).waitFor()
  await invalid.p.close()
  const a=await open('u0')
  await a.f.getByText(/Waiting for players/).waitFor()
  assert.equal(await a.f.locator('#start').isVisible(),false)
  const b=await open('u1')
  const vote=(f,id)=>f.locator('#ballotCards [data-id='+id+']')
  await vote(a.f,'candy').click()
  await b.f.getByText('1 / 2 voted').waitFor()
  await a.f.evaluate(()=>location.reload())
  await a.f.locator('#ballotCards [aria-pressed=true]').waitFor()
  await vote(a.f,'lava').click()
  await vote(b.f,'lava').click()
  await Promise.all([a,b].map(({f})=>f.getByText('Lava Lagoon wins!').waitFor()))
  await Promise.all([a,b].map(({f})=>f.locator('#clock').waitFor()))
  assert.equal(await a.f.locator('#clock').textContent(),'2:00')
  console.log('Vote, change, reload, shared winning map and 2:00 OK')
  await a.f.evaluate(()=>location.reload())
  await a.f.locator('#clock').waitFor()
  await a.f.getByText('GO!',{exact:true}).waitFor()
  console.log('Referrer origin after reload',await a.f.evaluate(()=>document.referrer && new URL(document.referrer).origin),parent)
  await a.f.locator('#arena').click({position:{x:310,y:210}})
  await a.p.keyboard.down('ArrowRight')
  await a.p.waitForTimeout(900)
  await a.p.keyboard.up('ArrowRight')
  console.log('Origin, expired token, waiting room, automatic start and seat resume OK')
  for(const {p,f} of [a,b]){
    console.log('Inspecting iframe',await p.evaluate(()=>events.map(e=>e.type)))
    await f.locator('#results').waitFor({timeout:155000})
    console.log('Result messages',await p.evaluate(()=>events.map(e=>e.type)),results.length)
    await p.waitForFunction(()=>events.some(e=>e.type==='ended'),null,{timeout:4000})
    await f.locator('#results').waitFor()
    assert.equal(await f.locator('#results button:visible').count(),1)
    await f.locator('#results .leave').click()
    await p.waitForFunction(()=>events.some(e=>e.type==='leave'))
    assert(await p.evaluate(()=>events.every(e=>e.source==='nakalite-game'&&Object.keys(e).length===2)))
  }
  assert.equal(results.length,2)
  assert.deepEqual(results[0],results[1])
  const result=results[0]
  assert.deepEqual(result.players.map(p=>p.userId),['u0','u1'])
  assert.equal(result.map,'lava')
  assert(result.players[1].playtimeSec===120)
  assert(result.players[0].score>0)
  assert.deepEqual(result.players.map(p=>p.rank),[1,2])
  assert.deepEqual(errors,[])
  console.log('Full iframe match, all players, scores, one retry, ended and leave OK')
}finally{
  await browser?.close()
  child.kill()
  api.close()
  await rm(data,{recursive:true,force:true})
}
