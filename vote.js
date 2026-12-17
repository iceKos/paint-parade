import {randomInt} from 'node:crypto'
import {arenas} from './web/rules.js'

const levels=Object.keys(arenas)
export const votingMs=12000,revealMs=1800

export function openVote(room,now=Date.now()){
  room.vote={choices:new Map(),end:now+votingMs,winner:null}
}
export function castVote(room,ws,arena,now=Date.now()){
  const v=room.vote
  if(!v||v.winner||now>=v.end||!room.clients.includes(ws)||
    typeof arena!=='string'||!levels.includes(arena))return false
  if(v.choices.get(ws.id)===arena)return false
  v.choices.set(ws.id,arena)
  if(v.choices.size===(room.seats||room.clients).length)v.end=Math.min(v.end,now+2000)
  return true
}
export function ballot(room,now=Date.now()){
  const v=room.vote
  if(!v)return undefined
  return {windowMs:votingMs,choices:Object.fromEntries(v.choices),remaining:Math.max(0,v.end-now),winner:v.winner}
}
// Lock once, then show the same winning arena to everyone before countdown.
export function advanceVote(room,notify,now=Date.now()){
  const v=room.vote
  if(!v||now<v.end)return false
  if(!v.winner){
    const counts=levels.map(level=>[...v.choices.values()].filter(value=>value===level).length)
    const high=Math.max(...counts)
    const tied=levels.filter((_,i)=>counts[i]===high)
    room.arena=v.winner=tied[randomInt(tied.length)]
    v.end=now+revealMs
    notify(room)
    return false
  }
  room.vote=null
  return true
}
