import {randomBytes} from 'node:crypto'
import {rankByValue,NakaPlatformError} from './kit.js'
import {Match} from '../match.js'
import {openVote,advanceVote,ballot} from '../vote.js'
import {names,hz} from '../web/rules.js'
import {broadcast} from '../broadcast.js'

const waitMs=90000,resumeMs=30000
const send=(ws,data)=>{if(ws.readyState===1)ws.send(JSON.stringify(data))}
function reject(ws,message){
  send(ws,{type:'nakaError',message})
  ws.close(4003,'Launch refused')
}
function announce(r){
  const list=r.seats.map(({id,name,ws})=>({id,name,online:!!ws}))
  for(const c of r.clients)send(c,{type:'room',platform:true,id:c.id,vote:ballot(r),arena:r.arena,list,playing:!!r.match})
}
export function resultFor(r,endedAt){
  const entries=r.seats.map(({userId,id})=>({userId,value:r.match.cars[id].score}))
  const players=rankByValue(entries).map((entry,i)=>({...entry,score:entries[i].value,
    playtimeSec:Math.round(r.seats[i].ticks/hz)}))
  return {sessionId:r.sessionId,players,startedAt:r.startedAt,endedAt,mode:'classic',map:r.arena}
}

export class NakaRooms{
  constructor({api,slug,store}){
    this.api=api
    this.slug=slug
    this.store=store
    this.rooms=new Map()
    this.closed=new Map()
  }
  announce(r){announce(r)}
  async join(ws,m){
    if(ws.joining||ws.room)return
    ws.joining=true
    const sid=m.session
    if(typeof sid!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(sid))return reject(ws,'Invalid session. Return to Naka Lite.')
    let r,seat
    const denied='This seat is unavailable. Open the game again from Naka Lite.'
    try{
      if(typeof m.token==='string'&&m.token){
        const {player,session}=await this.api.identify(m.token)
        if(ws.readyState!==1)return
        const roster=session?.roster
        if(session?.sessionId!==sid||session.status!=='launching'||session.game?.slug!==this.slug||
          !Array.isArray(roster)||roster.length<2||roster.length>names.length||
          roster.some(p=>typeof p?.userId!=='string'||!p.userId)||
          new Set(roster.map(p=>p.userId)).size!==roster.length)return reject(ws,denied)
        const id=roster.findIndex(p=>p.userId===player?.userId)
        if(id<0||this.closed.has(sid)||(await this.store.all()).some(j=>j.id===sid))return reject(ws,denied)
        r=this.rooms.get(sid)
        if(!r){
          const seats=roster.map(({userId,username},i)=>({userId,id:i,
            name:String(username||names[i]).slice(0,24),ticks:0}))
          r={sessionId:sid,clients:[],inputs:new Map(),seats,expires:Date.now()+waitMs,
            arena:null}
          this.rooms.set(sid,r)
        }
        if(r.seats.length!==roster.length||r.seats.some((p,i)=>p.userId!==roster[i].userId))return reject(ws,denied)
        seat=r.seats[id]
      }else if(typeof m.resume==='string'&&m.resume){
        r=this.rooms.get(sid)
        seat=r?.seats.find(p=>p.resume===m.resume)
      }
    }catch(e){
      if(e.kind==='bad_key')console.error('[naka] Server key rejected')
      return reject(ws,e instanceof NakaPlatformError?e.message:'Could not verify this match. Return to Naka Lite.')
    }
    if(!seat||(!r.match&&Date.now()>=r.expires)||
       ((r.match||r.vote)&&seat.offlineAt&&Date.now()-seat.offlineAt>resumeMs))return reject(ws,denied)
    if(seat.ws){
      const old=seat.ws
      old.room=null
      r.clients=r.clients.filter(c=>c!==old)
      send(old,{type:'nakaError',message:'This seat is open in another tab.'})
      old.close(4001,'Replaced')
    }
    r.inputs.delete(seat.id)
    seat.ws=ws
    seat.offlineAt=null
    if(m.token)seat.resume=randomBytes(32).toString('base64url')
    ws.id=seat.id
    ws.room=r
    ws.paintBase=null
    r.clients.push(ws)
    send(ws,{type:'seat',resume:seat.resume})
    if(!r.match&&!r.vote&&r.seats.every(p=>p.ws?.readyState===1)){
      openVote(r)
      r.expires=Date.now()+resumeMs
    }
    announce(r)
  }
  leave(ws){
    const r=ws.room
    if(!r)return
    ws.room=null
    const seat=r.seats[ws.id]
    if(seat.ws!==ws)return
    seat.ws=null
    seat.offlineAt=Date.now()
    if(r.vote)r.expires=seat.offlineAt+resumeMs
    r.clients=r.clients.filter(c=>c!==ws)
    r.inputs.delete(ws.id)
    announce(r)
  }
  advance(now){
    for(const [sid,expiry] of this.closed)if(now>=expiry)this.closed.delete(sid)
    for(const [sid,r] of this.rooms){
      if(r.vote&&r.seats.every(p=>p.ws?.readyState===1)){
        if(!advanceVote(r,announce,now))continue
        r.match=new Match(r.seats,false,r.arena)
        announce(r)
      }
      if(!r.match){
        if(now<r.expires)continue
        this.rooms.delete(sid)
        this.closed.set(sid,now+600000)
        for(const ws of r.clients){ws.room=null;reject(ws,'Not everyone joined in time. Return to Naka Lite.')}
        continue
      }
      r.match.advance(r.inputs)
      const state=r.match.snapshot()
      if(state.tick===0)r.startedAt=now
      if(state.tick>0)for(const seat of r.seats)if(seat.ws)seat.ticks++
      if(state.done){
        this.rooms.delete(sid)
        this.closed.set(sid,now+600000)
        void this.api.reportResult(resultFor(r,now)).catch(e=>console.error('[naka] Result failed',e.kind||'storage'))
      }
      broadcast(r.clients,state,r.match.board)
      if(state.done)for(const ws of r.clients)ws.room=null
    }
  }
}
