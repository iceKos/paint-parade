import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {AnimationMixer} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {hz} from './web/rules.js'

test('CandyPad GLB has a looping chase and a separate press, rebound and star burst',async()=>{
  const bytes=await readFile(new URL('./art/models/CandyPad.glb',import.meta.url))
  const {scene,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
  const mixer=new AnimationMixer(scene)
  mixer.clipAction(animations[0]).play()
  const deck=scene.getObjectByName('Sherbet')
  const star=scene.getObjectByName('Spark0')
  const arrows=[0,1,2].map(i=>scene.getObjectByName('Chevron'+i))
  for(const [i,arrow] of arrows.entries()){
    mixer.setTime((3+i*5)/hz)
    assert.ok(arrow.children[0].isMesh)
    assert.ok(arrow.position.y>.14)
    assert.ok(star.scale.x<.001)
  }
  mixer.setTime(1+2/hz)
  assert.ok(deck.position.y<.05)
  mixer.setTime(1+5/hz)
  assert.ok(deck.position.y>.15)
  assert.ok(star.scale.x>.7)
  mixer.setTime(1+29/hz)
  assert.ok(star.scale.x<.001)
  assert.ok(Math.abs(deck.position.y-.1)<.001)
})
