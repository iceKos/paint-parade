// Adaptation of the A strain from Scott Joplin, The Entertainer (Stark, 1902).
// https://www.loc.gov/item/2023864238/  No samples or recorded performances.
// Run with node tools/ragtime.js from the game directory.
import {execFileSync} from 'node:child_process'
const rate=44100, step=60/128/4
const frames=30*rate
const mix=new Float32Array(frames*2)
const tau=2*Math.PI
// Sixteenth-note slots, pickup carried in the last measure.
const first=[
  '76 84 - 76 84 - 76 84','- - - 84 86 87 88 84',
  '86 88 - 83 86 - 84 -','- - - - - - 74 75'
]
const melody=[
  ...first,
  ...first.slice(0,2),
  '86 84 - 81 86 84 - 81','86 84 - - - - 74 75',
  ...first.slice(0,3),
  '- - - 84 86 87 88 84',
  '86 88 - 84 86 84 - 81','86 84 - 81 86 84 - 81',
  '86 88 - 84 86 88 - 83','84 - - - - - 74 75'
]
const chords={C:[60,64,67],G:[59,62,65],F:[57,60,65],D:[60,62,66],A:[58,61,64]}
const bass=[
  '48 C 43 C','48 C 43 C','43 G 47 G','48 C 43 G',
  '48 C 43 C','48 C 46 C','41 F 45 F','41 F 43 G',
  '48 C 43 C','48 C 43 C','43 G 47 G','48 C 46 C',
  '45 F 45 A','38 D 42 D','43 G 47 G','48 C 43 G'
]
function note(slot,midi,length,voice,level,pan){
  const at=Math.round(slot*rate*step)
  const freq=440*2**((midi-69)/12)
  const end=length*step
  const left=level*Math.sqrt(1-pan),right=level*Math.sqrt(1+pan)
  for(let i=0;i<(end+.10)*rate;i++){
    const t=i/rate,p=tau*freq*t
    const env=Math.min(1,t/.005)*Math.min(1,(end+.1-t)/.1)**2
    let wave
    if(voice==='bass')wave=(Math.sin(p)+.33*Math.sin(2*p)+.12*Math.sin(3*p))*Math.exp(-7*t)
    if(voice==='keys')wave=(Math.sin(p+.65*Math.exp(-17*t)*Math.sin(2*p))+.28*Math.sin(2.002*p))*Math.exp(-6*t)
    if(voice==='wood')wave=Math.sin(p)*Math.exp(-8*t)+.42*Math.sin(3.99*p)*Math.exp(-38*t)
    const j=2*((at+i)%frames)
    mix[j]+=env*wave*left
    mix[j+1]+=env*wave*right
  }
}
for(let n=0;n<32;n++){
  const phrase=n%16,slot=n*8
  const line=melody[phrase].split(' ')
  line.forEach((pitch,i)=>{
    if(pitch==='-')return
    const duration=line[i+1]==='-'?1.8:1
    const velocity=i%2===0?.19:.16
    note(slot+i,Number(pitch),duration,n<16?'wood':'keys',velocity,.09)
    if(n>=16)note(slot+i,pitch-12,duration,'wood',.09,-.17)
  })
  bass[phrase].split(' ').forEach((key,i)=>{
    if(i%2===0)note(slot+i,+key,1.65,'bass',.22,-.04)
    else for(const pitch of chords[key])note(slot+i,pitch,1,'keys',.063,-.23)
  })
}
// Wrap the room reflections so the tail continues across the loop.
const dry=mix.slice()
for(const [seconds,gain] of [[.037,.10],[.059,.07],[.115,.06]]){
  const delay=Math.round(seconds*rate)*2
  for(let i=0;i<mix.length;i++)mix[i]+=gain*dry[((i+mix.length-delay)%mix.length)^1]
}
execFileSync('ffmpeg',['-loglevel','error','-y','-f','f32le','-ar',String(rate),'-ac','2','-i','-','-b:a','128k','web/entertainer.mp3'],{input:Buffer.from(mix.buffer)})
