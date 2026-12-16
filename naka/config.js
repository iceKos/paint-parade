import {mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {createNakaPlatform} from './kit.js'

// Single server process. Write a complete replacement before swapping it in.
export function fileStore(file){
  mkdirSync(dirname(file),{recursive:true})
  let jobs=[]
  try{jobs=JSON.parse(readFileSync(file,'utf8'))}
  catch(e){if(e.code!=='ENOENT')throw e}
  if(!Array.isArray(jobs))throw Error('Invalid Naka result queue')
  function save(next){
    writeFileSync(file+'.tmp',JSON.stringify(next),{mode:0o600,flush:true})
    renameSync(file+'.tmp',file)
    jobs=next
  }
  return {
    put:job=>save([...jobs.filter(j=>j.id!==job.id),job]),
    remove:id=>save(jobs.filter(j=>j.id!==id)),
    all:()=>jobs.slice()
  }
}

export function allowedOrigin(value){
  const url=new URL(value)
  if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname)))
    throw Error('Naka requires HTTPS outside local development')
  return url.origin
}
export function configure(env){
  if(env.PLATFORM!=='naka')return null
  const {NAKA_API_URL:apiUrl,NAKA_SERVER_KEY:serverKey}=env
  if(!apiUrl||!serverKey)throw Error('Missing NAKA_API_URL or NAKA_SERVER_KEY')
  allowedOrigin(apiUrl)
  const origin=env.PUBLIC_URL?allowedOrigin(env.PUBLIC_URL):null
  const store=fileStore(env.NAKA_PENDING_FILE||join(env.DATA_DIR||'.naka-data','pending.json'))
  const api=createNakaPlatform({apiUrl,serverKey,store})
  const flush=()=>api.flushPending().catch(()=>console.error('[naka] Result queue unavailable'))
  setInterval(flush,60000).unref()
  void flush()
  return {api,origin,slug:env.NAKA_GAME_SLUG||'paint-parade',store}
}
