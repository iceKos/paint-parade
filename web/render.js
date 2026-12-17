import {tracePaint,width,height,subdivision,size} from './grid.js'
import {ground,overlay} from './fx.js'
import * as T from 'three'
import {GLTFLoader} from './examples/jsm/loaders/GLTFLoader.js'
import {names,colors,ink,floorTiles,wetTiles,hz,spring,eruption,candyPads} from './rules.js'
const volcanoBaseUrl=new URL('volcano-base.webp',import.meta.url).href
const floor=document.querySelector('#floor').getContext('2d')
const shadows=document.querySelector('#shadows').getContext('2d')
const labels=document.querySelector('#labels').getContext('2d')
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(2*Math.atan(36*9/32/56.7)*180/Math.PI,16/9,.1,100)
const elevation=38.1*Math.PI/180
camera.position.set(0,37.6*Math.sin(elevation),37.6*Math.cos(elevation)+.14)
camera.lookAt(0,0,.14)
camera.updateMatrixWorld()
// Fixed camera. Cache the projection instead of multiplying two matrices per point.
const projection=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements
function xy(x,z,y=0){
  const m=projection,w=1/(m[3]*x+m[7]*y+m[11]*z+m[15])
  return [(1+(m[0]*x+m[4]*y+m[8]*z+m[12])*w)*800,
          (1-(m[1]*x+m[5]*y+m[9]*z+m[13])*w)*450]
}
const sampleTimes=new WeakMap()
function sample(mixer,time){
  if(sampleTimes.get(mixer)===time)return false
  mixer.setTime(time)
  sampleTimes.set(mixer,time)
  return true
}
const sun=new T.DirectionalLight(0xfff4d6,3.15)
sun.position.set(-4,8,5)
scene.add(sun,new T.HemisphereLight(0xfffaff,0xffdbbf,2.1))
let renderer,actors=[],lastBoard=null,previous=0,particles=[]
const loader=new GLTFLoader().setPath(new URL('./',import.meta.url).href)
export const loaded=Promise.all(names.map(async(n,i)=>{
  const g=await loader.loadAsync('./'+n+'.glb')
  const model=g.scene
  // Root movement belongs to the simulation, not the baked turn/jump clips.
  for(const clip of g.animations)clip.tracks=clip.tracks.filter(t=>!t.name.startsWith('Root.')&&!/^(Wheel[LR]|Roller)\./.test(t.name))
  const mixer=new T.AnimationMixer(model)
  const actions=Object.fromEntries(g.animations.map(clip=>[clip.name,mixer.clipAction(clip)]))
  model.scale.setScalar(.475)
  scene.add(model)
  actors[i]={model,mixer,actions,yaw:0,lean:0,roll:0,
    face:model.getObjectByName(n+'_Face'),roller:model.getObjectByName('Roller'),
    wheels:['WheelL','WheelR'].map(name=>model.getObjectByName(name))}
})).then(()=>{
  renderer=new T.WebGLRenderer({canvas:document.querySelector('#cars'),alpha:true,antialias:true})
  // Keep the authored resolution as the ceiling, including on high-DPI phones.
  renderer.setSize(1600,900,false)
  const observer=new ResizeObserver(([{contentRect}])=>{
    if(!contentRect.width)return
    const units=Math.min(100,Math.ceil(contentRect.width*devicePixelRatio/16))
    if(renderer.domElement.width!==16*units)renderer.setSize(16*units,9*units,false)
  })
  observer.observe(renderer.domElement)
  // Compile skinned and morph-target shaders before the countdown.
  renderer.compileAsync(scene,camera).catch(console.warn)
  return true
}).catch(e=>{console.warn(e);return false})
// Shared geometry, separate mixers so neighboring gifts don't jump in unison.
let platform
loader.load('./SpringPad.glb',g=>{
  const root=g.scene
  root.position.set(spring.x,0,spring.y)
  const mixer=new T.AnimationMixer(root)
  const action=mixer.clipAction(g.animations[0])
  action.play()
  scene.add(root)
  platform={mixer,deck:root.getObjectByName('Deck')}
},undefined,e=>console.warn('Using fallback spring pad',e))

// The same server tick drives the deck, coil and wheels. Seek instead of
// starting a local clock so dropped frames cannot delay the launch.
function springPad(s){
  const age=s.tick-s.padTick
  const frame=age>=0&&age<=25?age:0
  const [x,y]=xy(spring.x,spring.y)
  const c=shadows
  c.save()
  c.fillStyle='#58224347'
  c.beginPath();c.roundRect(x-48,y-28,104,66,12);c.fill()
  if(platform&&renderer){
    sample(platform.mixer,frame/hz)
  }else{
    const h=frame<7?.395-.226*frame/6:frame<10?.169+.673*(frame-6)/3:.395+.447*Math.exp(-(frame-9)*.35)
    const [,top]=xy(spring.x,spring.y,h+.21)
    c.lineWidth=6;c.strokeStyle='#ffae22'
    for(let i=0;i<4;i++){
      c.beginPath();c.ellipse(x,y+(top-y)*i/4,26,11,0,0,Math.PI*2);c.stroke()
    }
    c.fillStyle='#12c575';c.beginPath();c.roundRect(x-45,top-26,90,52,8);c.fill();c.stroke()
    c.strokeStyle='white'
    for(const k of [0,15]){
      c.beginPath();c.moveTo(x-20,top+k);c.lineTo(x,top+k-13);c.lineTo(x+20,top+k);c.stroke()
    }
    c.restore()
    return h+.22
  }
  c.restore()
  return platform.deck.position.y+.22
}

function rideHeight(p,deck){
  if(p.press)return deck
  if(p.jump){
    const t=1-p.jump/spring.flight
    return (1-t)*(1.062+5.7*t)
  }
  if(p.pad>5&&p.pad<=11)return .105*Math.sin(Math.PI*(11-p.pad)/6)
  // Ease the front wheels onto the bevel on approach.
  return deck*clamp01((1.16-Math.hypot(p.x-spring.x,p.y-spring.y))/.4)
}
const trails=new Map()
function jumpTrail(s,p,h){
  if(reducedMotion.matches)return
  if(!p.jump&&!p.press&&(!p.pad||p.pad<6)){trails.delete(p.id);return}
  const c=shadows
  if(p.press){
    trails.delete(p.id)
    const [x,y]=xy(spring.x,spring.y)
    c.save();c.lineWidth=6;c.strokeStyle='#fff69a'
    const r=62+p.press*4
    c.beginPath();c.ellipse(x,y,r,r*.59,0,0,Math.PI*2);c.stroke();c.restore()
    return
  }
  let line=trails.get(p.id)
  if(!line){line=[];trails.set(p.id,line)}
  if(p.jump&&line.at(-1)?.tick!==s.tick)line.push({x:p.x,y:p.y,a:p.a,h,tick:s.tick})
  while(line.length&&s.tick-line[0].tick>11)line.shift()
  if(line.length<2)return
  c.save()
  c.lineJoin='round';c.lineCap='round'
  for(const lane of [-1,0,1]){
    const a=line[0],b=line.at(-1)
    const grad=c.createLinearGradient(...xy(a.x,a.y,a.h),...xy(b.x,b.y,b.h))
    grad.addColorStop(0,'#ffffff00')
    grad.addColorStop(.42,lane===0?colors[p.id]+'cc':'#ffffffe0')
    grad.addColorStop(1,'#fffffc')
    c.strokeStyle=grad;c.lineWidth=lane===0?8:4
    c.globalAlpha=p.jump?1:Math.max(0,(p.pad-5)/6)
    c.beginPath()
    for(const q of line){
      const offset=lane*.27
      c.lineTo(...xy(q.x+offset*Math.cos(q.a),q.y-offset*Math.sin(q.a),q.h+.13+lane*.075))
    }
    c.stroke()
  }
  c.restore()
}

const parcels=[]
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let parcelAsset
loader.load('./ItemBox.glb',g=>{
  parcelAsset=g
},undefined,e=>console.warn('Using flat gift icons',e))

function newParcel(){
  const root=parcelAsset.scene.clone()
  const mixer=new T.AnimationMixer(root)
  const action=mixer.clipAction(parcelAsset.animations[0])
  action.play()
  scene.add(root)
  return {root,mixer,action,body:root.getObjectByName('Parcel'),lift:0}
}
function gifts(s){
  if(!renderer||!parcelAsset)return null
  const boxes=s.boxes||[]
  while(parcels.length<boxes.length)parcels.push(newParcel())
  parcels.forEach((g,i)=>{
    const box=boxes[i]
    const {root,body,mixer,action}=g
    root.visible=false
    if(!box)return
    // Cooldown starts at the pickup tick. Keep the short pop purely visual.
    const elapsed=box.cd?4-box.cd/hz:0
    if(box.cd&&(elapsed>=.3||reducedMotion.matches))return
    root.visible=true
    const pop=elapsed/.3
    const period=action.getClip().duration
    const phase=(s.tick/hz+4+i*.417-elapsed)%period
    sample(mixer,reducedMotion.matches?0:phase)
    const size=.64*(1-pop*pop)*(1+.18*Math.sin(pop*Math.PI))
    root.scale.setScalar(size)
    root.position.set(box.x,.055+pop*1.35,box.y)
    root.rotation.set(-.21,-.32+pop*Math.PI*1.9,0,'YXZ')
    g.lift=body.position.y*size
  })
  return parcels
}
const shapes=floorTiles.map(t=>{
  const path=new Path2D()
  for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]])path.lineTo(...xy(t.x+dx*.493,t.y+dy*.493))
  path.closePath()
  return {...t,path}
})
// Crop the paint at the rounded curb, topiary and launch pad.
const shapesByIndex=new Map(shapes.map(t=>[t.i,t.path]))
let maskedArena
function selectMask(id){
  if(maskedArena===id)return
  maskedArena=id
  lastBoard=null
  particles=[]
  floor.restore()
  floor.clearRect(0,0,1600,900)
  floor.save()
  const mask=new Path2D()
  for(let k=0;k<4;k++)for(let j=0;j<=12;j++){
    const a=(k+j/12)*Math.PI/2
    mask.lineTo(...xy((k===0||k===3?7.5:-7.5)+2*Math.cos(a),(k<2?6:-6)+2*Math.sin(a)))
  }
  mask.closePath()
  if(id==='candy'){
    mask.moveTo(644,465)
    mask.bezierCurveTo(644,403,710,369,753,364)
    mask.lineTo(782,331);mask.lineTo(813,364)
    mask.bezierCurveTo(885,375,920,411,920,465)
    mask.lineTo(919,507)
    mask.bezierCurveTo(900,640,659,630,644,511)
    mask.closePath()
  }else{
    const [u,v]=xy(-.29,1.53,.43)
    mask.moveTo(u+148,v)
    mask.ellipse(u,v,148,103,0,0,2*Math.PI)
    mask.closePath()
  }
  const [px,py]=xy(spring.x,spring.y)
  mask.roundRect(px-47,py-29,94,58,9)
  floor.clip(mask,'evenodd')
}
// Cache projected corners and draw only the original tile seams.
const corners=Array.from({length:height+1},(_,row)=>
  Array.from({length:width+1},(_,col)=>xy(col/subdivision-9.5,row/subdivision-8)))
const seams=new Path2D()
for(let col=subdivision;col<width;col+=subdivision){
  seams.moveTo(...corners[0][col]);seams.lineTo(...corners[height][col])
}
for(let row=subdivision;row<height;row+=subdivision){
  seams.moveTo(...corners[row][0]);seams.lineTo(...corners[row][width])
}
const pointPool=[]
const displayed=new Uint8Array(size)
let lastVersion=-1
// Stamp the same tiny droplets on each redraw until that edge is painted over.
function flecks(path,board,p,owner){
  const key=Math.imul(p.i*4+p.d+83,0x9e3779b1)
  const seed=Math.imul(key^(key>>>16),0x85ebca6b)>>>0
  const dx=[0,1,0,-1][p.d],dy=[-1,0,1,0][p.d]
  const x=p.x-.5*dy
  const y=p.y+.5*dx
  const outside=p.i+dx+dy*width
  if(p.pin||board[outside]||outside<0||outside>=size)return
  const fresh=board===lastBoard&&displayed[p.i]!==owner
  if(fresh&&!reducedMotion.matches&&(seed&7)===0){
    const vx=.45+(seed>>>24)/180,side=((seed>>>8)&255)/170-.75
    particles.push({x:x/subdivision-9.5,y:y/subdivision-8,
      dx:dx*vx-dy*side,dy:dy*vx+dx*side,t:0,id:owner-1})
  }
  if(seed%12>1)return
  const reach=.31+((seed>>>12)&255)/385
  const jitter=((seed>>>4)&255)/255-.5
  for(let k=0;k<(seed%2?1:2);k++){
    const u=x+dx*reach-dy*(jitter+.46*k),v=y+dy*reach+dx*(jitter+.46*k)
    if(u<0||u>=width||v<0||v>=height||board[Math.floor(v)*width+Math.floor(u)])continue
    const [a,b]=xy(u/subdivision-9.5,v/subdivision-8)
    const r=(1.65+(seed>>>24)/91)*(k?.51:1)
    path.moveTo(a+r,b)
    path.ellipse(a,b,r,r*.69,0,0,Math.PI*2)
  }
}
function paint({board,paintVersion}){
  if(board===lastBoard&&paintVersion===lastVersion)return
  floor.clearRect(0,0,1600,900)
  const paths=colors.map(()=>new Path2D()),drops=colors.map(()=>new Path2D())
  tracePaint(board,(owner,points)=>{
    const path=paths[owner-1]
    for(const p of points){
      flecks(drops[owner-1],board,p,owner)
      const row=Math.floor(p.y),col=Math.floor(p.x)
      const t=Math.min(row,height-1),l=Math.min(col,width-1)
      const a=corners[t][l],b=corners[t][l+1],c=corners[t+1][l],d=corners[t+1][l+1]
      const u=p.x-l,v=p.y-t
      p.x=(a[0]*(1-u)+b[0]*u)*(1-v)+(c[0]*(1-u)+d[0]*u)*v
      p.y=a[1]*(1-v)+c[1]*v
    }
    const last=points.at(-1)
    path.moveTo((last.x+points[0].x)/2,(last.y+points[0].y)/2)
    for(let i=0;i<points.length;i++){
      const p=points[i],q=points[(i+1)%points.length]
      if(p.pin)path.lineTo(p.x,p.y)
      path.quadraticCurveTo(p.x,p.y,(p.x+q.x)/2,(p.y+q.y)/2)
    }
    path.closePath()
  },pointPool)
  floor.save()
  floor.lineJoin='round'
  floor.lineWidth=1.4
  paths.forEach((path,id)=>{
    floor.strokeStyle=colors[id]
    floor.stroke(path)
    floor.fillStyle=colors[id]+'f4'
    floor.fill(path)
    floor.fill(drops[id])
    // A thin, translucent wet rim catches the light without hiding the tile lines.
    floor.strokeStyle='#ffffff36'
    floor.stroke(path)
  })
  floor.globalCompositeOperation='source-atop'
  floor.strokeStyle='#54263644'
  floor.lineWidth=1
  floor.stroke(seams)
  floor.restore()
  displayed.set(board)
  lastBoard=board
  lastVersion=paintVersion
}
// Blender Fountain.blend: one 3 s clip, valve opens at frame 34 and the
// first water lands on frame 46. Sample Outlet once for each launch tick.
let pump
const pumpBase=[9.963,-.217]
const restTip=[pumpBase[0]-.541,pumpBase[1],1.018]
loader.load('./Fountain.glb',g=>{
  const root=g.scene
  root.position.set(pumpBase[0],0,pumpBase[1])
  const mixer=new T.AnimationMixer(root)
  const action=mixer.clipAction(g.animations[0])
  action.play()
  const tip=root.getObjectByName('Outlet')
  const pos=new T.Vector3()
  const samples=Array.from({length:91},(_,frame)=>{
    mixer.setTime(frame/hz)
    tip.getWorldPosition(pos)
    return [pos.x,pos.z,pos.y]
  })
  mixer.setTime(0)
  scene.add(root)
  pump={root,mixer,samples}
},undefined,e=>console.warn('Using flat fountain',e))

function outlet(age){
  if(!pump||!renderer||reducedMotion.matches)return restTip
  const frame=Math.min(90,Math.max(0,(age+1.5)*hz))
  const i=Math.min(89,Math.floor(frame))
  const a=pump.samples[i],b=pump.samples[i+1]
  return [a[0]+(b[0]-a[0])*(frame-i),a[1],a[2]+(b[2]-a[2])*(frame-i)]
}
function pressure(c,age){
  const [x,y]=xy(...pumpBase)
  pool(c,x+4,y+2,40,'#50244544')
  if(pump&&renderer){
    sample(pump.mixer,reducedMotion.matches?0:Math.max(0,Math.min(3,age+1.5)))
  }else{
    // Match the baked arena even on browsers without WebGL.
    pool(c,x,y-4,37,'#ffb625')
    c.fillStyle='#219df8'
    c.beginPath();c.moveTo(x-28,y-7);c.lineTo(x-10,y-59)
    c.lineTo(x+20,y-59);c.lineTo(x+27,y-7);c.fill()
    pool(c,x,y-8,28,'#219df8')
    pool(c,x+6,y-43,20,'#ffbe24')
    const [tx,ty]=xy(...restTip)
    c.fillStyle='#ffba18';c.fillRect(tx,ty-7,34,16)
    pool(c,x+10,y-64,17,'#ffbf1a')
    pool(c,x-3,y-17,7,'#fffce7')
  }
}
const wetPaths=shapes.filter(t=>wetTiles.some(v=>v.i===t.i))
const washMask=new Path2D()
for(const t of wetPaths)washMask.addPath(t.path)
const fullTurn=2*Math.PI
const clamp01=v=>Math.min(1,Math.max(0,v))
function pool(c,x,y,r,color,line=0){
  c.beginPath()
  c.ellipse(x,y,r,r*.61,0,0,fullTurn)
  if(line){c.strokeStyle=color;c.lineWidth=line;c.stroke()}
  else{c.fillStyle=color;c.fill()}
}
function droplet(c,x,y,r,angle){
  c.save()
  c.translate(x,y);c.rotate(angle)
  c.beginPath();c.ellipse(0,0,r*1.48,r,0,0,fullTurn)
  c.fillStyle='#249fdc';c.fill()
  c.beginPath();c.ellipse(0,-r*.18,r*1.36,r*.8,0,0,fullTurn)
  c.fillStyle='#6be4ff';c.fill()
  c.beginPath();c.ellipse(-r*.28,-r*.52,r*.62,r*.28,0,0,fullTurn)
  c.fillStyle='#f1ffff';c.fill()
  c.restore()
}
function washFloor(age){
  const c=shadows
  const [x,y]=xy(7,-.5)
  c.save()
  c.clip(washMask)
  if(age<0){
    const pulse=.5+.5*Math.cos(age*4*Math.PI)
    c.fillStyle='rgba(37,178,255,'+(.19+pulse*.26)+')'
    c.fill(washMask)
    c.strokeStyle='rgba(237,255,255,'+(.32+pulse*.5)+')'
    c.lineWidth=3;c.stroke(washMask)
  }else{
    c.globalAlpha=clamp01((1.77-age)*1.5)
    const radius=14+172*(1-Math.exp(-age*6))
    pool(c,x,y,radius,'#70dfff48')
    pool(c,x,y,radius,'#fbffffdd',5)
    pool(c,x,y,radius*.89,'#5edaff',3)
    for(let i=0;i<4;i++){
      const k=(age+i*.27)%1.08
      if(k>age)continue
      c.globalAlpha=clamp01(1-k)*clamp01((1.77-age)*2)
      pool(c,x,y,20+101*k,'#ffffff',3)
    }
  }
  c.restore()
}
// A section of the stream travels for 0.4 s. Launch early so the
// leading edge reaches the tiles on the exact server clear tick.
function jet(c,age,lipOnly=false){
  const start=clamp01((age-.66)/.4),end=clamp01(1+age/.4)
  if(start>=end)return
  const arc=u=>{
    const launch=age-.4*u
    const spread=Math.sin(launch*11)*.10
    const [x,y,h]=outlet(launch)
    const z=h*(1-u)+4*u*(1-u)*(.92+.035*Math.cos(launch*19))
    return xy(x+(7-spread-x)*u,y+(-.45-y+.08*Math.sin(launch*14))*u,z)
  }
  // The first centimeters of the jet pass in front of the brass lip.
  // Keep the remainder behind riders on the ground canvas.
  const stop=lipOnly?Math.min(end,.105):end
  if(start>=stop)return
  const nodes=[]
  const sections=lipOnly?5:32
  for(let i=0;i<=sections;i++){
    const u=start+(stop-start)*i/sections
    const [x,y]=arc(u),[x1,y1]=arc(u+.001)
    const len=Math.hypot(y1-y,x1-x)
    const r=(5.3+2.1*Math.min(1,u*14)+8.8*u)*(1+.046*Math.cos(39*u-age*40))
    nodes.push({x,y,nx:(y1-y)*r/len,ny:(x-x1)*r/len})
  }
  // Curved bands give the stream a shaded underside and a glossy rim.
  function band(low,high,color){
    c.beginPath()
    for(const p of nodes)c.lineTo(p.x+low*p.nx,p.y+low*p.ny)
    for(let i=nodes.length-1;i>=0;i--){
      const p=nodes[i];c.lineTo(p.x+high*p.nx,p.y+high*p.ny)
    }
    c.closePath();c.fillStyle=color;c.fill()
  }
  band(-1,1,'#178fce')
  band(-1,.8,'#32baf3')
  band(-1,.38,'#65dcff')
  band(-.97,-.62,'#a7f4ff')
  band(-.1,.14,'#49c9f6')
  c.lineCap='round'
  for(let i=0;i<3;i++){
    c.lineDashOffset=age*(460+i*37)+i*49
    c.setLineDash([15+i*8,19+i*16,4,27])
    c.strokeStyle=i===1?'#faffff':'#d5fcff'
    c.lineWidth=i===1?4:2.6
    c.beginPath()
    const k=[-.82,-.42,.37][i]
    for(const p of nodes)c.lineTo(p.x+k*p.nx,p.y+k*p.ny)
    c.stroke()
  }
  c.setLineDash([])
  if(lipOnly)return
  if(end<1)droplet(c,...arc(end),6+end*5,.84)
  for(let i=0;i<20;i++){
    const u=(age*2.34+i*.381966+2)%1
    if(u<start||u>end||u<.08)continue
    const [x,y]=arc(u),[x1,y1]=arc(u+.01)
    const angle=Math.atan2(y-y1,x-x1)
    const d=(i%2?1:-1)*(7+u*10+(7+9*Math.sin(i*8))*Math.sin(Math.PI*u))
    droplet(c,x-d*Math.sin(angle),y+d*Math.cos(angle),2+i%4,angle)
  }
}
function impact(c,age){
  const [x,y]=xy(7-.1*Math.sin((age-.4)*11),-.45)
  const power=clamp01(age*12)*clamp01((1.27-age)*5)
  // Radial splash lobes, followed by ballistic beads falling back to the floor.
  if(power>0){
    for(let i=0;i<13;i++){
      const a=i*fullTurn/13,r=(21+10*Math.sin(17*age+i*4))*power
      const dx=Math.cos(a)*r,dy=Math.sin(a)*r*.62
      c.lineCap='round'
      for(const [w,col] of [[14,'#299ed4'],[11,'#74e3ff'],[6,'#efffff']]){
        c.lineWidth=w*power;c.strokeStyle=col
        c.beginPath();c.moveTo(x,y)
        c.quadraticCurveTo(x+dx*.6,y+dy*.5-5*power,x+dx,y+dy-(i%3+1)*power*4)
        c.stroke()
      }
    }
    pool(c,x,y-4,16*power,'white')
  }
  for(let i=0;i<28;i++){
    const life=.32+.045*(i%5)
    const k=(age/life+i*.618)%1
    const launch=age-k*life
    if(launch<0||launch>1.06)continue
    const a=i*2.4,dist=(35+11*(i%6))*k
    const h=(24+11*(i%4))*4*k*(1-k)
    const u=x+Math.cos(a)*dist,v=y+Math.sin(a)*dist*.61
    if(k>.88)pool(c,u,v,9*(k-.88)/.12,'#fbffff',1.7)
    else droplet(c,u,v-h,2.4+i%3,Math.atan2((2*k-1)*120,Math.cos(a)*66))
  }
}
function fountain(tick){
  const c=shadows,time=tick/hz,age=time%15-13
  c.save()
  const [x,y]=xy(...outlet(age))
  if(age>=-2&&age<1.78)washFloor(age)
  pressure(c,age)
  if(age>-.4&&age<1.06){
    const [endX,endY]=xy(7,-.45)
    const [sx,sy]=xy(...pumpBase)
    c.globalAlpha=.16*clamp01((age+.4)*5)*clamp01((1.06-age)*5)
    c.strokeStyle='#315475';c.lineWidth=16;c.lineCap='round'
    const front=clamp01(1+age/.4),tail=clamp01((age-.66)/.4)
    c.beginPath()
    c.moveTo(sx-21+(endX-sx+21)*tail,sy+(endY-sy+6)*tail)
    c.lineTo(sx-21+(endX-sx+21)*front,sy+(endY-sy+6)*front);c.stroke()
    c.globalAlpha=1
    jet(c,age)
    if(age<.71){
      labels.save()
      jet(labels,age,true)
      labels.restore()
    }
  }else{
    // A small bead at the lip makes the fountain readable between bursts.
    const cycle=((time+4)*.72)%1
    const fall=clamp01((cycle-.76)/.19)
    if(cycle<.95)droplet(c,x-2-fall*13,y+3+fall*fall*49,2.4+2.3*cycle,1.4)
    if(cycle>.95)pool(c,x-16,y+53,(cycle-.95)*200,'#b5f3ff',2)
  }
  if(age>=0&&age<1.6)impact(c,age)
  c.restore()
}
function effects(dt){
  if(particles.length>240)particles.splice(0,particles.length-240)
  particles=particles.filter(p=>(p.t+=dt)<.36)
  for(const p of particles){
    labels.fillStyle=colors[p.id]
    labels.beginPath()
    labels.arc(...xy(p.x+p.dx*p.t,p.y+p.dy*p.t,14*p.t*(.36-p.t)),4.2-p.t*9,0,7)
    labels.fill()
  }
}
function animate(a,p,dt,win,jump,tick){
  const {model,actions,mixer,face,roller,wheels}=a
  model.visible=true
  if(tick<=0){a.lean=0;a.turnTime=0;a.roll=0}
  if(Math.abs(p.turn)>.3&&p.moving){
    a.turnTime=.35
    a.turnClip=p.turn>0?'TurnLeft':'TurnRight'
  }
  a.turnTime=Math.max(0,(a.turnTime||0)-dt)
  const clip=win?'Celebrate':(p.press||p.jump)?'Jump':a.turnTime?a.turnClip:'Drive'
  if(a.clip!==clip){
    if(a.clip)actions[a.clip].fadeOut(.09)
    actions[clip].reset().fadeIn(.09).play()
    a.clip=clip
  }
  const action=actions[clip]
  action.timeScale=clip==='Jump'?0:clip==='Drive'?Math.max(.55,p.speed/5):1.5
  if(clip==='Jump'){
    const phase=p.press?.25*(1-p.press/spring.press):.25+.68*(1-p.jump/spring.flight)
    action.time=phase*action.getClip().duration
  }
  mixer.update(dt)
  const k=tick<=0?1:Math.min(1,dt*24)
  const bounce=p.hit?.19*Math.abs(Math.sin(p.hit*.66)):0
  model.position.x=p.x
  model.position.z=p.y
  model.position.y+=(jump+bounce-model.position.y)*k
  // Don't let interpolation sink a wheel into the moving deck.
  if(p.press||p.jump||p.pad>=6)model.position.y=jump
  const squash=p.press?.13*Math.sin(Math.PI*(1-p.press/spring.press)*.97):p.pad===11?.09:0
  model.scale.set(.475*(1+squash*.45),.475*(1-squash),.475*(1+squash*.45))
  const diff=(win?0:p.a)-a.yaw
  a.yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*k
  a.lean+=((p.hit?.18:p.turn*.24)-a.lean)*Math.min(1,dt*11)
  model.rotation.set(p.jump?.32*(1-2*p.jump/spring.flight):p.boost?-.075:0,a.yaw+p.spin/25*Math.PI*4,a.lean,'YXZ')
  // Skinning uses the local X axis for both the roller and rear wheels.
  if(!win)a.roll+=p.speed*dt/.475
  roller.rotation.x=-a.roll/.5
  roller.scale.x=p.mega?3:1
  for(const wheel of wheels)wheel.rotation.x=-a.roll/.285
  const expression=(name,n)=>face.morphTargetInfluences[face.morphTargetDictionary[name]]=n
  if(p.hit||p.spin||p.bucket||p.reverse){
    expression('Amazed',1);expression('BrowRaise',1);expression('Laugh',0)
  }else if(p.joy){
    expression('Laugh',1);expression('Joy.L',1);expression('Joy.R',1)
  }else if(p.boost)expression('Focus',1)
}
// Blender timeline has five 3-second sections, each with contact at +2s.
let volcano
const field=document.querySelector('#field')
async function loadVolcano(){
  const base=new Image()
  base.src=volcanoBaseUrl
  const [g]=await Promise.all([loader.loadAsync('./Volcano.glb'),base.decode()])
  const root=g.scene,mixer=new T.AnimationMixer(root)
  mixer.clipAction(g.animations[0]).play()
  root.visible=false
  const glow=new T.PointLight(0xff640c,0,3)
  root.add(glow)
  scene.add(root)
  const embers=root.children.filter(o=>o.isMesh)
  volcano={root,mixer,glow,embers,ball:root.getObjectByName('Fireball')}
}
loadVolcano().catch(console.warn)
const strips=[]
const idlePads=new T.Group()
idlePads.visible=false
scene.add(idlePads)
const instanceMatrix=new T.Matrix4()
let instancedTick
loader.load('./CandyPad.glb',g=>{
  for(const [x,y] of candyPads){
    const root=g.scene.clone()
    root.position.set(x,0,y)
    root.visible=false
    const mixer=new T.AnimationMixer(root)
    mixer.clipAction(g.animations[0]).play()
    const arrows=[0,1,2].map(i=>{
      const arrow=root.getObjectByName('Chevron'+i).children[0]
      arrow.material=arrow.material.clone()
      arrow.material.emissive.set(0xffbe38)
      return arrow.material
    })
    const stars=Array.from({length:10},(_,i)=>root.getObjectByName('Spark'+i))
    const deck=root.getObjectByName('Sherbet')
    const meshes=['CandyPad', 'Sherbet', 'Chevron0', 'Chevron1', 'Chevron2']
      .map(name=>root.getObjectByName(name+'_enamel'))
    if(!strips.length)for(const mesh of meshes){
      const batch=new T.InstancedMesh(mesh.geometry,mesh.material,candyPads.length)
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      batch.frustumCulled=false
      idlePads.add(batch)
    }
    const [u,v]=xy(x,y)
    strips.push({root,mixer,arrows,stars,deck,meshes,u,v,
      w:xy(x+1.1,y)[0]-u,h:xy(x,y+.61)[1]-v})
  }
},undefined,e=>console.warn('Using fallback candy strips',e))

function stripHeight(p){
  let h=0
  if(!idlePads.visible)return 0
  for(const {root,deck} of strips){
    const dx=Math.abs(p.x-root.position.x)-1.06
    const dz=Math.abs(p.y-root.position.z)-.58
    h=Math.max(h,clamp01(1-Math.max(dx,dz,0)/.56)*(root.visible?deck.position.y+.15:.25))
  }
  return h
}

// First second loops the chase. The second plays once per entry.
function updatePads(s){
  if(instancedTick===s.tick)return
  instancedTick=s.tick
  let source,count=0
  for(let i=0;i<strips.length;i++){
    const strip=strips[i],age=s.tick-s.stripTicks?.[i]
    const hit=age>=0&&age<hz
    const {root,mixer,arrows,stars}=strip
    if(hit!==root.visible){
      root.visible=hit
      if(hit)scene.add(root)
      else scene.remove(root)
    }
    // All idle strips have the same pose. Evaluate it once and instance the
    // five rigid parts. A pressed strip gets its own mixer and star burst.
    if(hit||!source){
      const reduced=reducedMotion.matches
      const frame=reduced?0:hit?hz+age:((s.tick%hz)+hz)%hz
      sample(mixer,frame/hz)
      for(const star of stars)star.visible=hit&&!reduced&&star.scale.x>.001
      arrows.forEach((m,j)=>{
        const wave=Math.max(0,Math.cos((frame-5*j-3)*fullTurn/hz))**4
        m.emissiveIntensity=hit?1.4*(1-age/hz):reduced?0:.72*wave
      })
      if(hit)continue
      source=strip
      root.updateMatrixWorld(true)
    }
    for(let j=0;j<idlePads.children.length;j++){
      const batch=idlePads.children[j],mesh=source.meshes[j]
      batch.material=mesh.material
      instanceMatrix.copy(mesh.matrixWorld)
      instanceMatrix.elements[12]+=root.position.x-source.root.position.x
      instanceMatrix.elements[14]+=root.position.z-source.root.position.z
      batch.setMatrixAt(count,instanceMatrix)
    }
    count++
  }
  for(const batch of idlePads.children){
    batch.count=count
    batch.instanceMatrix.needsUpdate=true
  }
}
function candyStrip({u:x,v:y,w,h},age){
  shadows.fillStyle='#53114e44'
  shadows.beginPath()
  shadows.roundRect(x-w,y-h+4,w*2,h*2,7)
  shadows.fill()
  if(!(age>=0&&age<=18)||reducedMotion.matches)return
  const k=age/18
  shadows.save()
  shadows.globalAlpha=1-k
  pool(shadows,x,y,65+83*k,'#fff4ad',9)
  pool(shadows,x,y,57+65*k,'#ff5ec0',5)
  shadows.restore()
}
function arenaEffects(s){
  const candy=s.arena==='candy'&&!!renderer&&strips.length>0
  if(candy)updatePads(s)
  else if(idlePads.visible){
    instancedTick=undefined
    for(const {root} of strips){scene.remove(root);root.visible=false}
  }
  idlePads.visible=candy
  const active=s.arena==='lava'&&!!renderer&&!!volcano
  if(volcano&&volcano.root.visible!==active){
    volcano.root.visible=active
    if(active)field.style.setProperty('--scene','url("'+volcanoBaseUrl+'")')
    else field.style.removeProperty('--scene')
  }
  if(pump)pump.root.visible=s.arena==='square'
  if(s.arena==='square'){fountain(s.tick);return}
  const c=shadows,t=s.tick/hz
  c.save()
  if(s.arena==='candy'){
    for(const [i,[x,y]] of candyPads.entries()){
      if(candy){
        candyStrip(strips[i],s.tick-s.stripTicks?.[i])
        continue
      }
      const [u,v]=xy(x,y)
      c.save();c.translate(u,v);c.scale(1,.68)
      c.lineJoin='round';c.lineCap='round'
      c.fillStyle='#67205277';c.beginPath();c.roundRect(-68,-25,136,61,19);c.fill()
      c.fillStyle='#f13f91';c.strokeStyle='white';c.lineWidth=5
      c.beginPath();c.roundRect(-68,-30,136,60,19);c.fill();c.stroke()
      for(let i=-1;i<=1;i++){
        c.strokeStyle=Math.floor(t*5-i)%3===0?'#ffe445':'white'
        c.lineWidth=10;c.beginPath()
        c.moveTo(i*33-8,-14);c.lineTo(i*33+9,0);c.lineTo(i*33-8,14);c.stroke()
      }
      c.restore()
    }
  }else{
    const vent=eruption(s.tick)
    if(active){
      if(sample(volcano.mixer,vent?3*vent.index+vent.age+2:0)){
        for(const ember of volcano.embers)ember.visible=ember.scale.x>.001
      }
      volcano.glow.position.copy(volcano.ball.position)
      volcano.glow.position.y+=.55
      volcano.glow.intensity=vent?9*Math.max(0,Math.min(1,2+vent.age,1-vent.age*4)):0
    }
    if(!reducedMotion.matches){
      for(const [x,y] of [[-.29,1.53],[-10,-9.45],[10,-9.45],[-4.7,-11.1],[5.4,-11.15]]){
        const [u,v]=xy(x,y,x===-.29?1.39:1.47)
        const halo=c.createRadialGradient(u,v,3,u,v,85)
        halo.addColorStop(0,'#ffec6299');halo.addColorStop(1,'#ff510000')
        c.fillStyle=halo;c.fillRect(u-85,v-85,170,170)
        for(let i=0;i<22;i++){
          const life=((t+4)*(.71+i%4*.13)+i*.618)%1
          const dx=Math.sin(i*4.37)*life*53
          c.fillStyle=i%2?'#ff9822':'#fff4ae'
          c.beginPath();c.arc(u+dx,v-144*life*(1-life)-life*13,3.7*(1-life),0,Math.PI*2);c.fill()
        }
      }
    }
    if(vent){
      const [x,y]=xy(vent.x,vent.y)
      const k=vent.age
      for(const tile of vent.tiles){
        const path=shapesByIndex.get(tile.i)
        c.fillStyle=k<0?'rgba(255,76,0,'+(.4+.2*Math.cos(k*13))+')':'rgba(255,69,0,'+(.96-k)+')'
        c.fill(path)
        c.lineWidth=3;c.strokeStyle='#ffe773';c.stroke(path)
      }
      if(k>=-1.2&&k<0){
        const f=1+k/1.2
        const ax=-.29+(vent.x+.29)*f,az=1.53+(vent.y-1.53)*f
        const [sx,sy]=xy(ax,az)
        pool(c,sx,sy,22,'#42143555')
        if(!active){
          const [u,v]=xy(ax,az,1.62-1.48*f+13.8*f*(1-f))
          c.fillStyle='#ff5000';c.beginPath();c.arc(u,v,32,0,Math.PI*2);c.fill()
          c.fillStyle='#ffdf36';c.beginPath();c.arc(u-6,v-7,18,0,Math.PI*2);c.fill()
        }
      }
      if(k<0){
        // Keep the countdown readable even with a car on the target.
        const r=40-21*k
        labels.save()
        labels.translate(x,y)
        labels.lineCap='round'
        labels.beginPath()
        labels.ellipse(0,0,r,r*.63,0,0,fullTurn)
        labels.strokeStyle='#962512';labels.lineWidth=9;labels.stroke()
        labels.strokeStyle='#ffed72';labels.lineWidth=5;labels.stroke()
        labels.beginPath();labels.arc(0,0,22,0,fullTurn)
        labels.fillStyle='#b3240d';labels.fill()
        labels.strokeStyle='white';labels.lineWidth=3;labels.stroke()
        labels.fillStyle='white';labels.textAlign='center';labels.font='900 35px Arial'
        labels.fillText('!',0,12)
        labels.restore()
      }else if(active){
        c.globalAlpha=Math.max(0,1-k*1.6)
        pool(c,x,y,28+k*185,'#fff5a1',9)
      }else{
        for(let i=0;i<34;i++){
          const a=i*2.4,r=k*(55+i%7*15)
          const height=k*(1-k)*(150+i%6*48)
          const u=x+r*Math.cos(a),v=y+r*.58*Math.sin(a)-height
          pool(c,u,v,14*(1-k),'#ff6500')
          pool(c,u,v,14*(1-k),'#ffda33',3)
        }
      }
    }
  }
  c.restore()
}
const tagNames=[],tagWidths=[]
export function draw(s,me,time){
  selectMask(s.arena)
  const dt=Math.min(.08,(time-previous)/1000)
  previous=time
  if(s.tick<0){trails.clear();particles=[]}
  paint(s)
  labels.clearRect(0,0,1600,900)
  shadows.clearRect(0,0,1600,900)
  const deck=springPad(s)
  arenaEffects(s)
  ground(shadows,s,xy,gifts(s))
  effects(dt)
  for(const a of actors)if(a)a.model.visible=false
  const winningScore=s.done?Math.max(...s.cars.map(q=>q.score)):-1
  for(const p of s.cars){
    const a=actors[p.id],mine=me===p.id
    const jump=Math.max(rideHeight(p,deck),p.jump?0:stripHeight(p))
    jumpTrail(s,p,jump)
    const [x,y]=xy(p.x,p.y)
    const size=1-.15*jump
    shadows.fillStyle='rgba(71,36,67,'+(.27-.075*jump)+')'
    shadows.beginPath();shadows.ellipse(x,y,54*size,31*size,0,0,7);shadows.fill()
    if(mine||p.boost){
      shadows.lineWidth=p.boost?8:4;shadows.strokeStyle=p.boost?'#ffe500':'white';shadows.stroke()
    }
    if(renderer&&a){
      const win=p.score===winningScore
      animate(a,p,dt,win,jump,s.tick)
    }else{
      labels.fillStyle=colors[p.id]
      labels.beginPath();labels.arc(x,y-18-52*jump,32,0,7);labels.fill()
      labels.save();labels.translate(x,y-18-52*jump);labels.rotate(-p.a)
      labels.fillStyle='white';labels.fillRect(-25,20,50,12);labels.restore()
    }
    const [u,v]=xy(p.x,p.y,2.03+jump)
    const title=(mine?'▼ You':'P'+(p.id+1)+' '+p.name.slice(0,9))+(p.reverse?' ↔':p.spin?' 🌀':p.item?' ★':'')
    labels.font='900 23px Arial, sans-serif';labels.textAlign='center'
    if(tagNames[p.id]!==title){
      tagNames[p.id]=title
      tagWidths[p.id]=labels.measureText(title).width+26
    }
    const w=tagWidths[p.id]
    const top=Math.max(85,v-39)
    const tagX=Math.min(1596-w/2,Math.max(4+w/2,u))
    labels.fillStyle=ink[p.id];labels.strokeStyle='white';labels.lineWidth=mine?5:3
    labels.beginPath();labels.roundRect(tagX-w/2,top,w,35,17);labels.fill();labels.stroke()
    labels.fillStyle='white';labels.fillText(title,tagX,top+25)
  }
  overlay(labels,s,xy,dt,me)
  if(renderer)renderer.render(scene,camera)
}
