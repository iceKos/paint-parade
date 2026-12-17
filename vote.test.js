import test from 'node:test'
import assert from 'node:assert/strict'
import {openVote,castVote,advanceVote,ballot,votingMs,revealMs} from './vote.js'
import {arenas} from './web/rules.js'

const room=()=>({clients:[{id:0},{id:3},{id:4}],arena:'square'})
const noop=()=>{}
test('votes are per seat, editable and locked before countdown',()=>{
  const r=room(),[a,b,c]=r.clients
  openVote(r,0)
  assert(!castVote(r,{id:0},'candy',1))
  assert(!castVote(r,a,'__proto__',1))
  assert(castVote(r,a,'square',1))
  assert(!castVote(r,a,'square',2))
  assert(castVote(r,b,'lava',3))
  assert(castVote(r,c,'candy',4))
  assert.equal(r.vote.end,2004)
  assert(castVote(r,a,'lava',5))
  assert.deepEqual(ballot(r,5).choices,{0:'lava',3:'lava',4:'candy'})
  assert(!castVote(r,a,'square',2004))
  assert(!advanceVote(r,noop,2004))
  assert.equal(r.arena,'lava')
  assert(!castVote(r,b,'candy',2005))
  assert(!advanceVote(r,noop,2004+revealMs-1))
  assert(advanceVote(r,noop,2004+revealMs))
  assert(!ballot(r))
  openVote(r,5000)
  assert.deepEqual(ballot(r,5000).choices,{})
})
test('abstentions keep the full timer, ties only pick among leaders and empty ballots still advance',()=>{
  for(let n=0;n<40;n++){
    const r=room()
    openVote(r,0)
    if(n){
      castVote(r,r.clients[0],'candy',1)
      castVote(r,r.clients[1],'lava',2)
    }
    assert.equal(r.vote.end,votingMs)
    advanceVote(r,noop,votingMs)
    assert(Object.hasOwn(arenas,r.arena))
    if(n)assert.notEqual(r.arena,'square')
    assert(advanceVote(r,noop,votingMs+revealMs))
  }
})
