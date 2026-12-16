import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {AnimationMixer} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {eruption,hz,duration} from './web/rules.js'

test('Blender fireball launches from the crater and lands on each warning at contact',async()=>{
  const bytes=await readFile(new URL('./art/models/Volcano.glb',import.meta.url))
  const {scene,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
  const mixer=new AnimationMixer(scene)
  mixer.clipAction(animations[0]).play()
  const ball=scene.getObjectByName('Fireball')
  for(let t=10;t<duration;t+=10){
    const vent=eruption(t*hz)
    const start=vent.index*3
    mixer.setTime(start+.8)
    assert.ok(Math.hypot(ball.position.x+.29,ball.position.z-1.53)<.001)
    mixer.setTime(start+1.4)
    assert.ok(ball.position.y>4)
    mixer.setTime(start+2)
    assert.ok(ball.scale.x>.4)
    assert.ok(Math.hypot(ball.position.x-vent.x,ball.position.z-vent.y)<.001)
    assert.ok(ball.position.y<.2)
  }
})
