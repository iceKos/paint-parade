import {sessionIdFromUrl,toPlatform} from './naka-kit.js'
import {protocol,createDecoder,encodeMove} from './wire.js'
import {Motion} from './motion.js'
import {size,applyPaint} from './grid.js'
import {receive,cue} from './fx.js'
import {draw,loaded} from './render.js'
import {colors,ink,hz,duration,playable,names,items,arenas} from './rules.js'
const $=id=>document.getElementById(id)
const show=(id,on)=>$(id).hidden=!on
const session=sessionIdFromUrl()
const platform=document.documentElement.classList.contains('naka')
let launchToken=window.takePaintLaunch?.()
delete window.takePaintLaunch
const resumeKey='paint-parade:seat:'+session
let resume,closed=false,notified=false
if(platform){
  try{resume=sessionStorage.getItem(resumeKey)}catch{}
  show('party',true)
  for(const b of document.querySelectorAll('.leave'))b.textContent='Back to Naka Lite'
}
function notifyReady(){
  if(notified)return
  notified=true
  toPlatform({type:'ready'})
}
function partyStatus(title,hint){
  show('party',true)
  $('partyTitle').textContent=title
  $('partyList').replaceChildren()
  $('partyHint').textContent=hint
}
function stopParty(reason){
  closed=true
  launchToken=null
  ws?.close()
  reset()
  notifyReady()
  partyStatus(reason,'Return to your party to start a new match.')
}
const logoColors=['#ff4666','#32baff','#ffda28','#43df96','#be77ff','#ff8531']
function word(str,y,size,spacing){
  return [...str].map((ch,i)=>'<text transform="translate('+(300+spacing*(i-(str.length-1)/2))+' '+(y+Math.abs(i-2)*3)+') rotate('+((i-2)*3)+')" font-size="'+size+'" fill="'+(y<180?'white':logoColors[i])+'">'+ch+'</text>').join('')
}
$('logo').innerHTML=`<svg viewBox="0 0 600 354" role="img" aria-label="Paint Parade">
<g transform="rotate(-6 300 180)" text-anchor="middle" font-family="Arial Rounded MT Bold,Arial Black,Arial,sans-serif" font-weight="1000" stroke-linejoin="round">
<path fill="#ff4972" stroke="white" stroke-width="6" d="M123 145Q-10 50 92 76Q44 -10 130 50Q177 -15 222 77L458 165L139 243Z"/>
<path fill="#34bdff" stroke="white" stroke-width="6" d="M422 172Q488 2 495 87Q610 21 539 129Q626 144 514 179L451 282Z"/>
<circle cx="58" cy="43" r="16" fill="#ffd628" stroke="white" stroke-width="6"/><circle cx="554" cy="54" r="11" fill="#38bfff" stroke="white" stroke-width="5"/>
<defs><g id="type">${word('PAINT',138,137,89)}${word('PARADE',248,116,87)}</g></defs>
<use href="#type" stroke="white" stroke-width="39" y="7"/><use href="#type" stroke="#302058" stroke-width="29" y="12"/><use href="#type" stroke="#302058" stroke-width="24"/><use href="#type"/>
<rect x="151" y="263" width="298" height="67" rx="33" fill="#302058" stroke="white" stroke-width="7"/>
<text x="300" y="308" font-size="34" fill="white" font-family="Arial Rounded MT Bold,Arial,sans-serif">2–6 PLAYERS</text></g></svg>`
let ws,room,state,toastTimer,ready=false,sound=true,audio,stick,lastTime,lastCd
const keys=new Set()
const send=(type,data={})=>{
  if(ws?.readyState===1)ws.send(JSON.stringify({type,...data}))
  else toast('Connecting… Try again in a moment.')
}
function toast(text){
  $('toast').textContent=text;show('toast',true)
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>show('toast',false),3000)
}
function tone(freq,secs=.11){
  if(!audio||!sound)return
  const osc=audio.createOscillator(),volume=audio.createGain()
  osc.frequency.value=freq;volume.gain.value=.06
  volume.gain.exponentialRampToValueAtTime(.001,audio.currentTime+secs)
  osc.connect(volume).connect(audio.destination);osc.start();osc.stop(audio.currentTime+secs)
}
let score,track,musicGain,ducked=false
function stopMusic(){
  if(!track)return
  const now=audio.currentTime
  musicGain.gain.cancelScheduledValues(now)
  musicGain.gain.setTargetAtTime(0,now,.02)
  track.stop(now+.1)
  track=null
}
function syncMusic(){
  if(!sound||!state||state.done||state.tick<0||document.hidden)return stopMusic()
  if(!score)return
  const finalSeconds=state.tick>=(duration-5)*hz
  if(track&&ducked===finalSeconds)return
  const now=audio.currentTime
  if(!track){
    track=audio.createBufferSource()
    track.buffer=score
    track.loop=true
    track.loopEnd=Math.min(30,score.duration)
    musicGain=audio.createGain()
    musicGain.gain.value=0
    track.connect(musicGain).connect(audio.destination)
    track.start(now,(state.tick/hz)%track.loopEnd)
  }
  ducked=finalSeconds
  musicGain.gain.setTargetAtTime(ducked?.084:.20,now,.065)
}
function enableAudio(){
  if(!window.AudioContext)return
  if(!audio){
    audio=new AudioContext()
    fetch('./entertainer.mp3').then(r=>{
      if(!r.ok)throw new Error('Music unavailable')
      return r.arrayBuffer()
    }).then(bytes=>audio.decodeAudioData(bytes)).then(buffer=>{
      score=buffer
      syncMusic()
    }).catch(console.warn)
  }
  if(audio.state==='suspended')audio.resume()
}
document.addEventListener('visibilitychange',syncMusic)
document.addEventListener('keydown',enableAudio)
document.addEventListener('pointerdown',()=>{
  enableAudio()
  if(!state)tone(740)
})
function icon(){
  $('mute').innerHTML=$('sound').innerHTML='<svg viewBox="0 0 24 24"><path d="M2 9H6L13 3V21L6 15H2Z"/><path stroke="currentColor" fill="none" stroke-width="2.4" stroke-linecap="round" d="'+(sound?'M16 8Q20 12 16 16M19 5Q25 12 19 19':'M16 9L22 15M22 9L16 15')+'"/></svg>'
}
icon()
$('mute').onclick=$('sound').onclick=()=>{sound=!sound;icon();syncMusic()}
$('help').onclick=()=>$('guide').showModal()
for(const el of document.querySelectorAll('.close'))el.onclick=()=>el.closest('dialog').close()
$('quit').onclick=()=>$('confirm').showModal()
const invite=!platform&&new URLSearchParams(location.search).get('room')
if(invite)$('pin').value=invite.slice(0,6)
let prefs={}
if(!platform)try{prefs=window.localStorage}catch{}
$('nick').value=prefs.paintName||''
let preferred=Object.hasOwn(arenas,prefs.paintArena)?prefs.paintArena:'square'
let pending=preferred
const picker=$('picker')
const currentArena=()=>room?.arena??preferred
const cardButtons=[]
function reflectArena(){
  const id=currentArena(),level=arenas[id]
  for(const button of document.querySelectorAll('.arenaSelect')){
    button.querySelector('img').src=level.image
    button.querySelector('b').textContent=level.name
    const canChoose=!room||host()
    button.querySelector('small').textContent=canChoose?'CHOOSE ARENA':'HOST’S ARENA'
    button.disabled=!canChoose
  }
  $('lobbyHint').textContent=level.rule
  show('homeArena',!room)
}
function selectCard(id){
  pending=id
  for(const button of cardButtons)button.setAttribute('aria-pressed',String(button.dataset.id===id))
  $('choose').textContent='Select '+arenas[id].name
}
for(const [id,level] of Object.entries(arenas)){
  const card=document.createElement('button')
  card.className='arenaCard'
  card.dataset.id=id
  card.innerHTML='<img alt=""><span class="check">✓</span><b></b><span class="detail"></span>'
  card.querySelector('img').src=level.image
  card.querySelector('b').textContent=level.name
  card.querySelector('.detail').textContent=level.rule
  card.onclick=()=>selectCard(id)
  cardButtons.push(card)
  $('cards').append(card)
}
for(const button of document.querySelectorAll('.arenaSelect')){
  button.innerHTML='<img alt=""><span><small></small><b></b></span><strong>›</strong>'
  button.onclick=()=>{
    selectCard(currentArena())
    picker.showModal()
    picker.querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
}
$('choose').onclick=()=>{
  if(room)send('arena',{arena:pending})
  preferred=pending
  prefs.paintArena=pending
  picker.close()
  reflectArena()
}
reflectArena()
function enter(join,quick=false){
  show("toast",false)
  prefs.paintName=$('nick').value.trim()
  send(join?'join':'create',{name:prefs.paintName,quick,arena:preferred,code:$('pin').value})
}
$('create').onclick=()=>enter(false)
$('quick').onclick=()=>enter(false,true)
function joinDialog(){
  $('guest').value=$('nick').value
  $('joinBox').showModal()
  if(!$('pin').value)$('pin').focus()
}
$('join').onclick=joinDialog
$('joinForm').onsubmit=e=>{e.preventDefault();$('nick').value=$('guest').value;$('joinBox').close();enter(true)}
$('start').onclick=$('again').onclick=()=>send('start')
$('back').onclick=()=>send('back')
$('fill').onchange=()=>send('fill',{fill:$('fill').checked})
$('share').onclick=async()=>{
  const url=$('url')
  url.select()
  try{await navigator.clipboard.writeText(url.value)}
  catch{if(!document.execCommand('copy'))return toast('Link selected. Copy it to invite your friends.')}
  toast('Invite link copied!')
}
function reset(){
  resetInput()
  room=state=null;stopMusic();reflectArena();keys.clear();stick=null
  for(const id of ['lobby','arena','results'])show(id,false)
  show('home',true);show('hero',true);document.querySelector('header').hidden=false
  document.querySelectorAll('dialog').forEach(d=>d.close())
  if(!platform)history.replaceState({},'',new URL('./',location.href))
}
for(const b of document.querySelectorAll('.leave'))b.onclick=()=>{
  if(!platform){send('leave');reset();return}
  if(ws?.readyState===WebSocket.OPEN)send('leave')
  stopParty('You left the match.')
  toPlatform({type:'leave'})
}
const pct=p=>(100*p.score/playable.length).toFixed(1)+'%'
function row(p,right){
  const line=document.createElement('div')
  line.className='row'
  line.style.setProperty('--team',colors[p.id])
  line.innerHTML='<i></i><b></b><span></span>'
  line.children[1].textContent=p.name+(room.id===p.id?' (You)':'')
  line.children[2].textContent=right
  return line
}
const host=()=>!platform&&room.id===room.list[0].id
function lobby(r){
  room=r
  if(platform){
    show('home',false)
    show('party',!r.playing)
    show('hero',!r.playing)
    show('arena',r.playing)
    if(!r.playing){
      const online=r.list.filter(p=>p.online).length
      partyStatus('Waiting for players · '+online+'/'+r.list.length,
        arenas[r.arena].name+' · The match starts automatically. Tap here to enable sound and controls.')
      $('partyList').replaceChildren(...r.list.map(p=>row(p,p.online?'Ready':'Joining…')))
    }
    return
  }
  reflectArena()
  show('home',false);show('hero',!r.playing);show('lobby',!r.playing)
  show('arena',r.playing);document.querySelector('header').hidden=r.playing
  if(r.playing){if(state?.done)results();return}
  state=null;stopMusic();show('results',false)
  $('code').textContent=r.code
  const origin=['localhost','127.0.0.1'].includes(location.hostname)&&r.base?r.base:location.origin
  $('url').value=origin+new URL('./',location.href).pathname+'?room='+r.code
  $('roster').replaceChildren(...r.list.map((p,i)=>row(p,(i?'':'★ ')+names[p.id])))
  $('fill').checked=r.fill;$('fill').disabled=!host()
  $('start').disabled=!host()
  $('start').textContent=host()?'Start Game  •  '+r.list.length+'/6':'Waiting for host…'
}
function results(){
  $('confirm').close()
  show('results',true)
  const rank=[...state.cars].sort((a,b)=>b.score-a.score)
  const winners=rank.filter(p=>p.score===rank[0].score)
  $('winnerTitle').textContent=winners.length>1?'🏆 Winners':'🏆 Winner'
  $('winner').textContent=winners.map(p=>p.name).join(' + ')
  $('ranking').replaceChildren(...rank.map(p=>row(p,(p.bot?'BOT  ·  ':'')+pct(p))))
  $('again').disabled=!host();$('again').textContent=host()?'Play Again':'Waiting for rematch…'
  show('back',host())
}
for(const [name,icon,description] of Object.values(items)){
  const line=document.createElement('p')
  line.textContent=icon+' '+name+' — '+description
  $('itemGuide').append(line)
}
function updateItem(p){
  const held=items[p.item]
  const disabled=!held||!!(p.spin||p.hit||p.press||p.jump)
  if($('use').disabled!==disabled)$('use').disabled=disabled
  if($('use').dataset.item!==String(p.item)){
    $('use').dataset.item=p.item
    $('use').title=held?.[2]||'Drive through a gift box'
    $('itemIcon').textContent=held?.[1]||'?'
    $('itemName').textContent=held?.[0]||'No Item'
  }
  const active=['spin','reverse','bucket','tornado','mega','shield','magnet'].filter(k=>p[k])
  const text=active.map(k=>(k==='spin'?'Spinning':items[k][0])+' '+Math.ceil(p[k]/hz)+'s').join('  ·  ')
  if($('status').textContent!==text)$('status').textContent=text
}
const motion=new Motion(hz)
function game(s){
  if(!room)return
  const resetPaint=s.clearPaint||!state||s.tick<state.tick
  s.board=resetPaint?new Uint8Array(size):state.board
  if(s.paint)applyPaint(s.board,s.paint)
  s.paintVersion=(resetPaint?0:state.paintVersion)+(s.paint?1:0)
  if(resetPaint){
    resetInput()
    show('results',false)
    picker.close()
    $('arena').style.setProperty('--scene','url("'+arenas[s.arena].image+'")')
    keys.clear();stick=null;lastCd=lastTime=undefined
    const pills=s.cars.map(p=>{
      const el=document.createElement('div');el.id='score'+p.id
      el.style.setProperty('--team',ink[p.id]);return el
    })
    const clock=document.createElement('div');clock.className='time';clock.id='clock'
    pills.splice(Math.ceil(pills.length/2),0,clock)
    $('hud').replaceChildren(...pills)
  }
  motion.accept(s,performance.now(),resetPaint)
  state=s
  if(!frameId)frameId=requestAnimationFrame(frame)
  syncMusic()
  receive(s,room.id,sound?audio:null)
  for(const e of s.events||[])if(e.type==='blocked'&&e.id===room.id)toast('Everyone is shielded. Try again soon.')
  const sec=Math.ceil(s.tick<0?-s.tick/hz:duration-s.tick/hz)
  if(lastTime!==sec){
    if(s.tick<0||sec<=5||sec===60)tone(sec===60?930:520)
    lastTime=sec
    $('clock').textContent=s.tick<=0?'1:00':'0:'+String(sec).padStart(2,'0')
    if(sec===60&&s.tick>0)$('clock').textContent='1:00'
    $('clock').style.background=s.tick>0&&sec<=10?'#e22a48':''
  }
  if(s.tick<=18||$('count').textContent)$('count').textContent=s.tick<0?sec:s.tick<18?'GO!':''
  for(const p of s.cars){
    const pill=$('score'+p.id)
    const score=(p.id===room.id?'You':'P'+(p.id+1))+' '+pct(p)
    if(pill.textContent!==score)pill.textContent=score
    if(p.id===room.id){
      updateItem(p)
      if(sound&&p.drift===6&&lastCd!==undefined&&!p.boost&&s.tick%4===0)cue(audio,'slip',.012)
      lastCd=p.cd
      const disabled=!!(p.cd||p.press||p.jump)
      if($('dash').disabled!==disabled)$('dash').disabled=disabled
      const bolt=p.cd?String(Math.ceil(p.cd/hz)):'⚡'
      if($('bolt').textContent!==bolt)$('bolt').textContent=bolt
    }
  }
  if(s.done){
    if(platform){
      closed=true
      try{sessionStorage.removeItem(resumeKey)}catch{}
      toPlatform({type:'ended'})
    }
    tone(960,.7)
    s.finishTime=performance.now()
    setTimeout(()=>{if(state===s)results()},1550)
  }
}
function connect(){
  if(closed)return
  if(platform&&(!session||(!launchToken&&!resume)))return stopParty('This launch link is incomplete.')
  const decode=createDecoder()
  const url=new URL(platform?'./ws/naka':'./',location.href)
  url.protocol=location.protocol==='https:'?'wss:':'ws:'
  const socket=ws=new WebSocket(url,protocol)
  socket.binaryType='arraybuffer'
  socket.onopen=async()=>{
    if(platform){
      await loaded
      if(socket!==ws||closed||socket.readyState!==WebSocket.OPEN)return
      notifyReady()
      send('launch',launchToken?{session,token:launchToken}:{session,resume})
    }else if(invite&&!ready){joinDialog();ready=true}
  }
  socket.onclose=e=>{
    if(closed||socket!==ws)return
    if(platform&&[4001,4003].includes(e.code))return stopParty('This seat is no longer available.')
    reset()
    if(platform)partyStatus('Reconnecting…','Trying to rejoin your seat.')
    else toast('Connection lost. Reconnecting…')
    setTimeout(connect,platform?850:1800)
  }
  socket.onmessage=e=>{
    if(closed||socket!==ws)return
    const m=typeof e.data==='string'?JSON.parse(e.data):decode(e.data)
    if(m.type==='nakaError')return stopParty(m.message)
    if(m.type==='seat'&&platform){
      launchToken=null
      resume=m.resume
      try{sessionStorage.setItem(resumeKey,resume)}catch{}
    }
    if(m.type==='room')lobby(m)
    if(m.type==='game')game(m)
    if(m.type==='error')toast(m.message)
  }
}
loaded.then(ok=>{if(!ok)toast('Couldn’t load 3D models. Switching to 2D.')})
let lastX=0,lastY=0,lastMove=-Infinity,pendingMove
function resetInput(){
  clearTimeout(pendingMove)
  pendingMove=undefined
  lastX=lastY=0
  lastMove=-Infinity
}
function move(dash=false,use=false,continuous=false){
  if(!state||state.done)return
  const down=(a,b)=>Number(keys.has(a)||keys.has(b))
  const x=stick?.x??down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')
  const y=stick?.y??down('KeyS','ArrowDown')-down('KeyW','ArrowUp')
  // Only coalesce continuous stick motion. Edges and buttons bypass the timer.
  clearTimeout(pendingMove)
  pendingMove=undefined
  if(!dash&&!use&&x===lastX&&y===lastY)return
  const now=performance.now()
  const wait=1000/(2*hz)-(now-lastMove)
  if(continuous&&(x||y)&&(lastX||lastY)&&wait>0){
    pendingMove=setTimeout(()=>move(),Math.ceil(wait))
    return
  }
  if(ws.readyState!==WebSocket.OPEN)return
  lastX=x;lastY=y;lastMove=now
  ws.send(encodeMove({x,y,dash,use}))
}
window.addEventListener('keydown',e=>{
  if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','KeyW','KeyS','KeyD','KeyA','KeyE','Space'].includes(e.code)||!state||state.done||e.repeat||document.querySelector('dialog[open]'))return
  e.preventDefault();keys.add(e.code);move(e.code==='Space',e.code==='KeyE')
})
window.addEventListener('keyup',e=>{if(keys.delete(e.code))move()})
$('use').onpointerdown=e=>{e.stopPropagation();move(false,true)}
$('dash').onpointerdown=e=>{e.stopPropagation();move(true)}
const arena=$('arena'),knob=$('stick').firstElementChild
arena.onpointerdown=e=>{
  if(e.target.closest('button')||stick||state?.done)return
  arena.setPointerCapture(e.pointerId)
  stick={id:e.pointerId,cx:e.clientX,cy:e.clientY,x:0,y:0}
  const rect=$('stick').getBoundingClientRect()
  if(rect.width&&Math.hypot(e.clientX-rect.x-rect.width/2,e.clientY-rect.y-rect.height/2)<rect.width/2){
    stick.cx=rect.x+rect.width/2;stick.cy=rect.y+rect.height/2;arena.onpointermove(e)
  }
}
arena.onpointermove=e=>{
  if(e.pointerId!==stick?.id)return
  const dx=e.clientX-stick.cx,dy=e.clientY-stick.cy,k=Math.max(26,Math.hypot(dx,dy))
  stick.x=dx/k;stick.y=dy/k;knob.style.transform='translate('+stick.x*60+'%,'+stick.y*60+'%)';move(false,false,true)
}
function release(){stick=null;knob.style.transform='';move()}
arena.onlostpointercapture=e=>{if(e.pointerId===stick?.id)release()}
window.onblur=()=>{keys.clear();release()}
let frameId
function frame(time){
  frameId=0
  if(!state||(state.done&&time-state.finishTime>=1600))return
  draw(motion.frame(time),room.id,time)
  frameId=requestAnimationFrame(frame)
}
connect()
