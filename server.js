import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {gzip} from 'node:zlib'
import {promisify} from 'node:util'
import {networkInterfaces} from 'node:os'
import {createHash,randomInt} from 'node:crypto'
import {WebSocketServer} from 'ws'
import {protocol,decodeMove} from './web/wire.js'
import {broadcast} from './broadcast.js'
import {configure,allowedOrigin} from './naka/config.js'
import {NakaRooms} from './naka/rooms.js'
import {openVote,castVote,ballot,advanceVote} from './vote.js'
import {Match} from './match.js'
import {names,hz,arenas} from './web/rules.js'

const config=configure(process.env)
const naka=config&&new NakaRooms(config)
const port=Number(process.env.PORT||5178)
const lan=Object.values(networkInterfaces()).flat().find(i=>!i.internal&&i.family==='IPv4')?.address
const base=lan?'http://'+lan+':'+port:''
const routes=new Map(['index.html','style.css','app.js','naka-kit.js','entertainer.mp3','render.js','fx.js','rules.js','grid.js','wire.js','motion.js','square.webp','start.webp','lava.webp','volcano-base.webp','candy.webp'].map(f=>['/'+f,'web/'+f]))
for(const n of [...names,'ItemBox','SpringPad','Fountain','Volcano','CandyPad'])routes.set('/'+n+'.glb','art/models/'+n+'.glb')
for(const f of ['build/three.module.js','examples/jsm/loaders/GLTFLoader.js','examples/jsm/utils/BufferGeometryUtils.js'])routes.set('/'+f,'node_modules/three/'+f)
// A versioned directory keeps relative imports and media on the same release.
const release=createHash('sha256')
for(const [path,file] of routes){
  if(path==='/index.html')continue
  const data=await readFile(new URL(file,import.meta.url))
  release.update(JSON.stringify([path,data.length])).update(data)
}
const assetPrefix='/assets/'+release.digest('hex').slice(0,20)
const html=Buffer.from((await readFile(new URL('web/index.html',import.meta.url),'utf8')).replaceAll('__ASSET_ROOT__','.'+assetPrefix))
const mime={mp3:'audio/mpeg',html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',glb:'model/gltf-binary',webp:'image/webp'}
// One entry per whitelisted asset. Share asynchronous compression across clients.
const compress=promisify(gzip)
const compressed=new Map()
async function asset(file,gz){
  if(file==='web/index.html')return gz?compressedHtml:html
  const url=new URL(file,import.meta.url)
  if(!gz)return readFile(url)
  const {mtimeMs,size}=await stat(url)
  const cached=compressed.get(file)
  if(cached?.mtimeMs===mtimeMs&&cached.size===size)return cached.data
  const data=readFile(url).then(bytes=>compress(bytes,{level:4}))
  const entry={mtimeMs,size,data}
  compressed.set(file,entry)
  try{return await data}
  catch(error){
    if(compressed.get(file)===entry)compressed.delete(file)
    throw error
  }
}
const compressedHtml=await compress(html,{level:4})
const server=createServer(async(req,res)=>{
  const path=req.url.split('?')[0]
  if(path==='/healthz'){
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
    return res.end(JSON.stringify({ok:true,platform:naka?'naka':'standalone'}))
  }
  const versioned=path.startsWith(assetPrefix+'/')
  const route=versioned?path.slice(assetPrefix.length):path==='/'?'/index.html':path
  const file=versioned&&route==='/index.html'?undefined:routes.get(route)
  if(file)try{
    const ext=file.split('.').pop()
    const cacheControl=ext==='html'?'no-store':versioned?'public, max-age=31536000, immutable'
      :['glb','webp','mp3'].includes(ext)?'public, max-age=3600':'no-cache'
    const headers={'Content-Type':mime[ext],'Cache-Control':cacheControl}
    const canCompress=['js','css','glb','html'].includes(ext)
    const gz=canCompress&&(req.headers['accept-encoding']||'').split(',').some(token=>{
      const [name,quality]=token.trim().toLowerCase().split(';')
      return name==='gzip'&&(!quality||Number(quality.split('=')[1])>0)
    })
    if(canCompress)headers.Vary='Accept-Encoding'
    if(gz)headers['Content-Encoding']='gzip'
    const data=await asset(file,gz)
    headers['Content-Length']=data.length
    res.writeHead(200,headers)
    return res.end(data)
  }catch{}
  res.writeHead(404,{'Cache-Control':'no-store'}).end()
})
const validArena=value=>typeof value==='string'&&Object.hasOwn(arenas,value)
const rooms=new Map()
function verifyClient({origin,req}){
  if(req.url==='/')return !origin||sameOrigin(origin,req)
  return req.url==='/ws/naka'&&sameOrigin(origin,req)
}
function sameOrigin(origin,req){
  try{
    if(config?.origin)return origin===config.origin
    if(naka)return allowedOrigin(origin)===origin&&new URL(origin).host===req.headers.host
    return new URL(origin).host===req.headers.host
  }catch{return false}
}
const wss=new WebSocketServer({server,maxPayload:8192,verifyClient})
const send=(ws,msg)=>{if(ws.readyState===1)ws.send(JSON.stringify(msg))}
const error=(ws,message)=>send(ws,{type:'error',message})
function info(r){
  const list=r.clients.map(({id,name})=>({id,name}))
  for(const w of r.clients)send(w,{type:'room',id:w.id,code:r.code,base,list,vote:ballot(r),arena:r.arena,fill:r.fill,playing:!!r.match})
}
function leave(ws){
  const r=ws.room
  if(!r)return
  if(ws.platform)return naka.leave(ws)
  ws.room=null
  r.clients=r.clients.filter(c=>c!==ws)
  r.inputs.delete(ws.id)
  if(r.vote&&!r.vote.winner)r.vote.choices.delete(ws.id)
  if(r.vote&&!r.fill&&r.clients.length<2)r.vote=null
  const c=r.match?.cars.find(p=>p.id===ws.id)
  if(c)c.bot=true
  if(!r.clients.length)rooms.delete(r.code)
  else info(r)
}
function start(r){
  r.inputs.clear()
  for(const c of r.clients)c.paintBase=null
  r.match=new Match(r.clients,r.fill,r.arena)
  info(r)
}
wss.on('connection',(ws,req)=>{
  ws.platform=req.url==='/ws/naka'
  ws.binary=ws.protocol===protocol
  ws.alive=true
  ws.on('pong',()=>ws.alive=true)
  ws.on('error',()=>ws.terminate())
  ws.on('close',()=>leave(ws))
  ws.on('message',(raw,isBinary)=>{
    let m
    if(isBinary){
      if(!ws.binary)return
      m=decodeMove(raw)
    }else try{m=JSON.parse(raw)}catch{return}
    if(!m||typeof m.type!=='string')return
    if(m.type==='leave')return leave(ws)
    let r=ws.room
    if(ws.platform&&!r){
      if(!naka)return send(ws,{type:'nakaError',message:'Naka Lite is not enabled on this server.'})
      if(m.type==='launch')void naka.join(ws,m).catch(()=>ws.close(1011,'Unable to join'))
      return
    }
    if(!r){
      if(m.type==='create'){
        let code
        do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
        r={code,arena:validArena(m.arena)?m.arena:'square',clients:[],inputs:new Map(),fill:true}
        rooms.set(code,r)
      }else if(m.type==='join'){
        r=rooms.get(String(m.code))
        if(!r)return error(ws,'Room not found. Check the code and try again.')
        if(r.match||r.vote)return error(ws,'Match in progress. Try again when the host returns to the lobby.')
        if(r.clients.length>=6)return error(ws,'This room is full.')
      }else return
      ws.room=r
      ws.id=names.findIndex((_,i)=>!r.clients.some(c=>c.id===i))
      ws.name=String(m.name||'').trim().slice(0,14)||names[ws.id]
      r.clients.push(ws)
      if(m.type==='create'&&m.quick)start(r)
      else info(r)
      return
    }
    if(r.vote){
      if(m.type==='vote'&&castVote(r,ws,m.arena)){
        if(ws.platform)naka.announce(r)
        else info(r)
      }
      return
    }
    if(m.type==='move'&&r.match){
      const axis=x=>Number.isFinite(x)?Math.min(1,Math.max(-1,x)):0
      r.inputs.set(ws.id,{x:axis(m.x),y:axis(m.y),dash:!!m.dash||r.inputs.get(ws.id)?.dash,use:!!m.use||r.inputs.get(ws.id)?.use})
    }
    if(ws.platform||r.clients[0]!==ws)return
    if(m.type==='arena'&&(!r.match||r.done)&&validArena(m.arena)){
      r.arena=m.arena
      info(r)
    }
    if(m.type==='fill'&&!r.match){r.fill=!!m.fill;info(r)}
    if(m.type==='back'&&r.done){r.match=null;r.done=false;info(r)}
    if(m.type==='start'&&(!r.match||r.done)){
      if(!r.fill&&r.clients.length<2)return error(ws,'Wait for another player or enable bots.')
      r.done=false
      if(r.clients.length===1)start(r)
      else{
        r.match=null
        r.inputs.clear()
        openVote(r)
        info(r)
      }
    }
  })
})
setInterval(()=>{
  naka?.advance(Date.now())
  for(const r of rooms.values()){
    if(r.vote&&advanceVote(r,info))start(r)
    if(!r.match||r.done)continue
    r.match.advance(r.inputs)
    const state=r.match.snapshot()
    r.done=state.done
    broadcast(r.clients,state,r.match.board)
  }
},1000/hz)
setInterval(()=>{
  for(const w of wss.clients){
    if(!w.alive)w.terminate()
    else{w.alive=false;w.ping()}
  }
},15000)
server.listen(port,'0.0.0.0',()=>console.log('http://localhost:'+port,base))
