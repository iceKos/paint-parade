import {cells,width,height,subdivision} from './grid.js'
export const names=['Poppy','Kai','Sunny','Mint','Vio','Tango']
export const colors=['#ff4964','#249fff','#ffda22','#32e68b','#bb61fa','#ff852b']
export const ink=['#d72b50','#0970cf','#b77400','#008b55','#8530cb','#de5100']
export const tiles=Array.from({length:304},(_,i)=>({x:i%19-9,y:Math.floor(i/19)-7.5,i}))
export const garden=(x,y)=>Math.hypot(x+.29,y-1.53)
// One Blender frame per simulation step. Deck reaches full extension on frame 10.
export const spring={x:-3.51,y:-2.05,press:9,flight:21,reset:13}
export const floorTiles=tiles.filter(({x,y})=>garden(x,y)>2.07 && Math.hypot(x-spring.x,y-spring.y)>.78)
const allowed=new Set(floorTiles.map(t=>t.i))
export const playable=cells.filter(c=>allowed.has(c.tile))
const active=cells.map(c=>allowed.has(c.tile)?c:null)
export function nearby(x,y,r,visit){
  const left=Math.max(0,Math.floor((x+9.5-r)*subdivision))
  const right=Math.min(width-1,Math.floor((x+9.5+r)*subdivision))
  const top=Math.max(0,Math.floor((y+8-r)*subdivision))
  const bottom=Math.min(height-1,Math.floor((y+8+r)*subdivision))
  for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
    const cell=active[row*width+col]
    if(cell)visit(cell)
  }
}
function beneath(tiles){
  const ids=new Set(tiles.map(t=>t.i))
  return playable.filter(c=>ids.has(c.tile))
}
export const wetTiles=floorTiles.filter(({x,y})=>Math.hypot(x-7,y+.5)<2.25)
export const wet=beneath(wetTiles)
export const duration=120, hz=30

export const items={
  mega:['Mega Roller','🌈','Paint a triple-width trail for 5s.'],
  bomb:['Paint Bomb','💥','Paint a circle around your car.'],
  soap:['Slippery Soap','🧼','Drop a spin trap behind you.'],
  magnet:['Color Magnet','🧲','Steal nearby painted tiles for 3s.'],
  bucket:['Paint Bucket','🪣','Splash the nearest rival’s screen.'],
  reverse:['Reverse','🔄','Reverse the nearest rival’s steering for 3s.'],
  shield:['Bubble Shield','🛡️','Block attacks and bumps for 5s.'],
  tornado:['Tornado','🌪️','Pull nearby rivals in, then fling them out.']
}

export const arenas={
  square:{name:'Town Square',image:'square.webp?v=dynamic-fountain',rule:'Watch the blue tiles. The fountain washes them clean.'},
  lava:{name:'Lava Lagoon',image:'lava.webp',rule:'Lava hits flashing tiles every 10 seconds, clearing paint and bouncing cars away.'},
  candy:{name:'Candy Circuit',image:'candy.webp',rule:'Cross a candy strip for a free burst of speed and a wider trail.'}
}
export const candyPads=[[-6,1.5],[6,-1.5],[0,-4.5],[3,5.5]]
export const vents=[[-6,1.5],[5,-3.5],[-4,5.5],[6,3.5],[0,-4.5]]
const blasts=vents.map(([x,y])=>{
  const tiles=floorTiles.filter(t=>Math.hypot(t.x-x,t.y-y)<=2)
  return {x,y,tiles,cells:beneath(tiles)}
})
export function eruption(tick){
  const cycle=10*hz
  const index=Math.floor((tick+2*hz)/cycle)-1
  if(index<0||(index+1)*cycle>=duration*hz)return null
  const age=(tick-(index+1)*cycle)/hz
  if(age>.95)return null
  // Repeat the five authored Blender trajectories, including in minute two.
  const clip=index%blasts.length
  return {index:clip,age,...blasts[clip]}
}
