import {changes,size} from './web/grid.js'
import {encodeGame} from './web/wire.js'

const blank=new Uint8Array(size)
// WebSockets are ordered. Leave a slow socket's baseline alone while it drains.
// The next frame then includes every outstanding paint change, even a clear.
export function broadcast(clients,state,board){
  const batches=new Map()
  let current
  for(const c of clients){
    if(c.readyState!==1)continue
    if(!state.done&&c.bufferedAmount>0)continue
    const base=c.paintBase
    let batch=batches.get(base)
    if(!batch){
      const paint=changes(board,base||blank,false)
      if(!paint.length)current=base||blank
      batch={frame:{...state,clearPaint:base?undefined:true,paint:paint.length?paint:undefined}}
      batches.set(base,batch)
    }
    if(c.binary)c.send(batch.binary??=encodeGame(batch.frame))
    else c.send(batch.text??=JSON.stringify(batch.frame))
    current??=board.slice()
    c.paintBase=current
  }
}
