import test from 'node:test'
import assert from 'node:assert/strict'
import {Motion} from './web/motion.js'
import {hz} from './web/rules.js'

const frame=(tick,x)=>({tick,cars:[{id:3,x,y:x*2,boost:tick}]})
test('render poses interpolate without mutating or predicting beyond server state',()=>{
  const view=new Motion(hz)
  const a=frame(1,1),b=frame(2,3)
  view.accept(a,0)
  view.accept(b,33)
  const p=view.frame(33+500/hz).cars[0]
  assert(Math.abs(p.x-2)<1e-6&&Math.abs(p.y-4)<1e-6)
  assert.equal(p.boost,2)
  assert.deepEqual(a,frame(1,1))
  assert.deepEqual(b,frame(2,3))
  assert.equal(view.frame(100),b)
})
test('rematches, long gaps and changed player IDs clear old render positions',()=>{
  const view=new Motion(hz)
  view.accept(frame(40,5),0)
  view.accept(frame(65,8),800)
  assert.equal(view.frame(800).cars[0].x,8)
  view.accept(frame(-89,2),850,true)
  assert.equal(view.frame(850).cars[0].x,2)
  const s=frame(1,4)
  s.cars[0].id=1
  view.accept(s,900)
  assert.equal(view.frame(900).cars[0].x,4)
})
test('bursts do not teleport a moving car or build a backlog',()=>{
  const view=new Motion(hz)
  view.accept(frame(1,0),0)
  view.accept(frame(2,1),33)
  const visible=view.frame(45).cars[0].x
  view.accept(frame(3,2),45)
  view.accept(frame(4,3),45)
  assert.equal(view.frame(45).cars[0].x,visible)
  assert.equal(view.frame(79).cars[0].x,3)
})
test('three packets arriving together after 90 ms spread movement across the next interval',()=>{
  const view=new Motion(hz)
  view.accept(frame(1,0),0)
  for(let n=2;n<=4;n++)view.accept(frame(n,n-1),90)
  assert.equal(view.frame(135).cars[0].x,1.5)
  assert.equal(view.frame(180).cars[0].x,3)
  view.accept(frame(5,4),180)
  view.accept(frame(6,5),213)
  assert.equal(view.frame(248).cars[0].x,5)
})
