import {items,colors,ink,hz,duration} from './rules.js'
const tau=Math.PI*2
const field=document.querySelector('#field')
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)')
let bursts=[],shake=0,skids=[],lastTick=-1
const cues={
  launch:[70,96,150,225],pickup:[659,988,1318],boost:[160,360],press:[240,155],jump:[360,650,1100],land:[148,94],bump:[135,72],
  slip:[820,493,233],mega:[330,494,659,988],bomb:[150,80,46],
  soap:[580,990],magnet:[440,632,880],bucket:[280,135,90],
  reverse:[740,450,740,450],shield:[523,784,1047],tornado:[180,280,460,684],blocked:[145,125]
}
export function cue(ctx,type,gain){
  if(!ctx)return
  const hit=['bump','bomb','bucket'].includes(type)
  cues[type]?.forEach((freq,i)=>{
    const start=ctx.currentTime+i*(hit?.035:.062)
    const osc=ctx.createOscillator(),v=ctx.createGain()
    osc.type=hit?'triangle':'sine'
    osc.frequency.setValueAtTime(freq,start)
    if(type==='jump'){
      osc.frequency.exponentialRampToValueAtTime(freq*1.7,start+.044)
      osc.frequency.exponentialRampToValueAtTime(freq*.73,start+.12)
      osc.frequency.exponentialRampToValueAtTime(freq*1.16,start+.20)
    }else osc.frequency.exponentialRampToValueAtTime(freq*(hit?.36:type==='boost'?2.3:1.09),start+.14)
    v.gain.setValueAtTime(.0001,start)
    v.gain.linearRampToValueAtTime(gain,start+.009)
    v.gain.exponentialRampToValueAtTime(.0001,start+.23)
    osc.connect(v).connect(ctx.destination);osc.start(start);osc.stop(start+.25)
  })
}
// Filtered noise rises with the jet, then softens as the spray settles.
let waterNoise
function spray(ctx){
  if(!waterNoise){
    waterNoise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*1.7),ctx.sampleRate)
    const samples=waterNoise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  }
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),volume=ctx.createGain()
  const t=ctx.currentTime
  source.buffer=waterNoise
  filter.type='bandpass'
  filter.frequency.setValueAtTime(2800,t)
  filter.frequency.exponentialRampToValueAtTime(1220,t+.4)
  filter.frequency.exponentialRampToValueAtTime(3600,t+1.5)
  volume.gain.setValueAtTime(0,t)
  volume.gain.linearRampToValueAtTime(.057,t+.08)
  volume.gain.linearRampToValueAtTime(.115,t+.42)
  volume.gain.linearRampToValueAtTime(.063,t+1.04)
  volume.gain.exponentialRampToValueAtTime(.0001,t+1.66)
  source.connect(filter).connect(volume).connect(ctx.destination)
  source.start(t)
}
export function receive(s,me,ctx){
  if(ctx&&s.arena==='square'&&s.tick%(15*hz)===Math.round(12.6*hz))spray(ctx)
  if(ctx&&s.arena==='lava'&&s.tick>0&&s.tick<(duration-10)*hz&&s.tick%(10*hz)===8.8*hz)cue(ctx,'launch',.073)
  if(ctx&&s.arena==='lava'&&s.tick>0&&s.tick<duration*hz&&s.tick%(10*hz)===0)cue(ctx,'bomb',.085)
  if(s.tick<0){bursts=[];shake=0;skids=[];lastTick=-1;field.style.transform='';return}
  for(const e of s.events||[]){
    const local=e.id===me||e.target===me||e.source===me
    if(local||e.type==='bomb')cue(ctx,e.type,local?.085:.019)
    if(local&&['bump','slip','bomb'].includes(e.type))shake=1
    if(e.type!=='blocked'&&e.type!=='press')bursts.push({...e,age:0})
  }
  if(s.done)field.style.transform=''
}
function oval(c,x,y,w,h,fill,stroke,width=3){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function rect(c,x,y,w,h,r,fill,stroke){
  c.beginPath();c.roundRect(x,y,w,h,r)
  c.fillStyle=fill;c.fill()
  if(stroke){c.strokeStyle=stroke;c.lineWidth=3;c.stroke()}
}
function sparkle(c,x,y,k){
  c.beginPath()
  for(let i=0;i<8;i++){
    const a=i*tau/8,r=i%2?k*.32:k
    c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)
  }
  c.closePath();c.fillStyle='#fffed3';c.fill()
}
// Fallback while loading or when WebGL is unavailable.
const gift=document.createElement('canvas')
gift.width=200;gift.height=220
{
  const c=gift.getContext('2d')
  c.scale(2,2);c.translate(50,62)
  const grad=c.createLinearGradient(0,-28,0,29)
  grad.addColorStop(0,'#eb96ff');grad.addColorStop(.55,'#b45aff');grad.addColorStop(1,'#7536ec')
  const edge='#402057'
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);c.rotate(-.55)
    oval(c,31,-25,16,10,'#ffae23',edge)
    oval(c,30,-24,8,4,'#eb653f')
    c.restore()
  }
  rect(c,-31,-20,62,53,9,grad,edge)
  rect(c,-8,-20,16,52,2,'#ffc229')
  rect(c,-35,-30,70,18,6,'#ff76d2',edge)
  rect(c,-9,-29,18,16,2,'#ffdd40')
  rect(c,-31,-27,62,4,2,'#ffffff88')
  oval(c,0,8,20,20,'#402266','#ffde4c',4)
  c.font='1000 32px Arial';c.textAlign='center';c.fillStyle='#fff';c.fillText('?',0,19)
}
export function ground(c,s,xy,parcels){
  const t=s.tick/hz
  for(const [index,b] of (s.boxes||[]).entries()){
    if(b.cd)continue
    const [x,y]=xy(b.x,b.y)
    const w=t*3+b.x
    const lift=parcels?.[index].lift||0
    oval(c,x,y,42,21,'#fff4ac66','#fff6a2',3)
    oval(c,x,y,36-16*lift,17-8*lift,'#52277760')
    c.save();c.translate(x,y-45+(parcels?-52*lift:5*Math.sin(w)))
    if(!parcels){
      c.rotate(.09*Math.sin(w))
      c.drawImage(gift,-50,-62,100,110)
    }
    sparkle(c,39,-25,8+4*Math.sin(w*2));sparkle(c,-43,12,7-4*Math.sin(w*2))
    c.restore()
  }
  for(const trap of s.traps||[]){
    const [x,y]=xy(trap.x,trap.y)
    oval(c,x,y,43,23,'#68ecffd9','#fff')
    rect(c,x-22,y-17,44,26,10,'#ff86ca','#fff')
    for(let i=0;i<4;i++)oval(c,x+30*Math.cos(i*4),y-10-20*((t+i*.3)%1),6,6,'#ffffff91','white',2)
  }
  if(s.tick<lastTick)skids.length=0
  if(lastTick!==s.tick){
    lastTick=s.tick
    for(const p of s.cars)if(p.drift&&!p.jump)skids.push({x:p.x,y:p.y,a:p.a,t})
  }
  skids=skids.filter(k=>t-k.t<.38)
  for(const k of skids)for(const sign of [-1,1]){
    const [x,y]=xy(k.x+sign*.45*Math.cos(k.a),k.y-sign*.45*Math.sin(k.a))
    oval(c,x,y,6,4,'#52274d45')
    oval(c,x,y-55*(t-k.t),5+20*(t-k.t),5+16*(t-k.t),'#fff9')
  }
  for(const p of s.cars){
    const [x,y]=xy(p.x,p.y)
    if(p.boost)for(let i=-2;i<=2;i++){
      const a=p.a+.24*i
      const end=xy(p.x-1.9*Math.sin(a),p.y-1.9*Math.cos(a))
      c.beginPath();c.moveTo(x,y);c.lineTo(...end);c.strokeStyle=i%2?'#ffac23':'#ffffbd';c.lineWidth=7;c.stroke()
    }
    if(p.mega&&!p.jump){
      c.save();c.lineCap='round'
      const end=d=>xy(p.x+.55*Math.sin(p.a)+d*Math.cos(p.a),p.y+.55*Math.cos(p.a)-d*Math.sin(p.a))
      c.beginPath();c.moveTo(...end(-2.5));c.lineTo(...end(2.5))
      for(const [color,width] of [['white',19],[colors[p.id],13]]){
        c.strokeStyle=color;c.lineWidth=width;c.stroke()
      }
      c.restore()
    }
    if(p.magnet||p.tornado){
      const r=p.tornado?5:2.65
      for(let i=0;i<3;i++){
        const k=1-((t*1.8+i/3)%1)
        oval(c,x,y-20*(1-k),k*r*66,k*r*39,null,i===0?colors[p.id]:'#ffffffac',5)
      }
    }
  }
}
const splat=new Path2D('M-.89 -.35 C-1.63 -1.3 -.75 -.84 -.58 -.79 C-.18 -.63 -.47 -1.75 -.09 -1.53 C.18 -1.41 -.1 -.79 .43 -.97 C1.34 -1.46 .79 -.52 .94 -.39 C1.22 -.18 1.52 -.51 1.59 -.2 C1.63 .11 .95 -.04 .99 .26 C1.03 .62 1.47 1.41 .67 .97 C.12 .54 .7 1.68 .27 1.63 C-.09 1.63 .21 .8 -.33 .88 C-1.09 .98 -1.16 1.3 -.92 .64 C-.63 .14 -1.59 .79 -1.62 .37 C-1.67 -.04 -.52 .28 -.89 -.35Z')
export function overlay(c,s,xy,dt,me){
  if(s.done)shake=0
  if(shake>0&&!lowMotion.matches&&!s.done){
    shake=Math.max(0,shake-dt*5)
    field.style.transform=shake?'translate('+Math.sin(shake*24)*shake*6+'px,'+Math.cos(shake*32)*shake*4+'px)':''
  }
  for(const p of s.cars){
    const [x,y]=xy(p.x,p.y,.9)
    if(p.shield){
      const g=c.createRadialGradient(x,y,22,x,y,76)
      g.addColorStop(0,'#81eeff00');g.addColorStop(1,'#57eaff8c')
      oval(c,x,y,75,75,g,'#efffff',4);oval(c,x-41,y-41,10,7,'white')
    }
    if(p.tornado)for(let i=0;i<6;i++){
      c.beginPath();c.ellipse(x,y+40-i*23,49+i*14,14+i*4,0,s.tick*.44+i,s.tick*.44+i+4)
      c.strokeStyle='#fff9';c.lineWidth=6;c.stroke()
    }
    if(p.id===me&&p.bucket){
      c.save();c.globalAlpha=Math.min(.88,p.bucket/16)
      for(const [u,v,r] of [[119,338,91],[1495,458,104],[519,856,68],[1160,204,57]]){
        c.save();c.translate(u,v);c.rotate(u*.04);c.scale(r,r)
        c.fillStyle=colors[p.tint]
        c.fill(splat)
        oval(c,-.42,-.53,.19,.09,'#fff9')
        oval(c,-1.49,-.87,.13,.14,colors[p.tint])
        oval(c,1.18,1.35,.1,.13,colors[p.tint])
        c.restore()
      }
      c.restore()
    }
  }
  bursts=bursts.filter(e=>(e.age+=dt)<.58)
  for(const e of bursts){
    const k=e.age/.58,[x,y]=xy(e.x,e.y)
    c.save();c.globalAlpha=Math.min(1,2-2*k)
    if(e.type==='land'){
      for(let i=0;i<12;i++){
        const a=i*tau/12,r=34+67*Math.sqrt(k)
        oval(c,x+r*Math.cos(a),y+r*.57*Math.sin(a)-23*k,12*(1-k)+4,9*(1-k)+3,'#fffde7ce')
      }
      oval(c,x,y,42+76*k,27+43*k,null,'#fffef5',5*(1-k))
      c.restore();continue
    }
    if(e.type==='jump'){
      for(let i=0;i<12;i++){
        const angle=i*tau/12
        const ray=r=>[x+r*Math.cos(angle),y+r*.66*Math.sin(angle)-35*k]
        c.beginPath();c.moveTo(...ray(48+73*k));c.lineTo(...ray(79+51*k))
        c.lineWidth=7*(1-k);c.strokeStyle=i%2?'#fff697':'#fff';c.lineCap='round';c.stroke()
        sparkle(c,...ray(81+64*k),13*(1-k))
      }
    }
    const r=(e.type==='bomb'?226:e.type==='jump'?108:73)*Math.sqrt(k)
    if(e.type==='bomb'||e.type==='jump')oval(c,x,y,r,r*.65,null,'#fff',8)
    for(let i=0;i<10;i++){
      const u=x+Math.cos(i*2.4)*r,v=y+Math.sin(i*2.4)*r*.66-65*Math.sin(k*Math.PI)
      if(i%2)sparkle(c,u,v,13*(1-k))
      else oval(c,u,v,8,9,colors[e.id],'white',2)
    }
    if(items[e.type]||e.type==='pickup'){
      const text=e.type==='pickup'?'+ '+items[e.item][0]:items[e.type][0]+'!'
      c.textAlign='center';c.font='900 25px Arial';c.lineWidth=6;c.strokeStyle=ink[e.id];c.fillStyle='white'
      c.strokeText(text,x,y-76-72*k);c.fillText(text,x,y-76-72*k)
    }
    c.restore()
  }
}
