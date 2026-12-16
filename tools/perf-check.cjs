// Optional local benchmark. Start npm start and use Node with Playwright and Chrome.
// Replay deterministic six-bot states. No benchmark hooks ship to players.
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright')
async function run(){
  let seed=781
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const {Match}=await import('../match.js')
  const {size,changes}=await import('../web/grid.js')
  const browser=await chromium.launch({channel:'chrome',headless:false})
  try{
    // Optionally compare to a directory holding the previous web modules.
    for(const version of process.env.BEFORE?['before','current']:['current']){
      seed=781
      const source=async(res,name)=>version==='before'?fs.readFileSync(path.join(process.env.BEFORE,name),'utf8'):res.text()
      const page=await browser.newPage({viewport:{width:1600,height:900}})
      page.on('pageerror',e=>console.error(e.stack))
      for(const name of ['fx.js','grid.js'])await page.route('**/'+name,async route=>{
        const res=await route.fetch()
        await route.fulfill({response:res,body:await source(res,name)})
      })
      await page.route('**/render.js',async route=>{
        const res=await route.fetch()
        const body=(await source(res,'render.js'))
          .replace('  selectMask(s.arena)','  const t0=performance.now();selectMask(s.arena)')
          .replace('  paint(s)','  paint(s);const t1=performance.now()')
          .replace('if(renderer)renderer.render(scene,camera)',`const t2=performance.now()
            if(renderer)renderer.render(scene,camera)
            window.samples?.push([time,t1-t0,t2-t1,performance.now()-t2,performance.now()-t0,renderer?.info.render.calls,renderer?.info.render.triangles])`)
        await route.fulfill({response:res,body})
      })
      await page.route('**/app.js',async route=>{
        const res=await route.fetch()
        await route.fulfill({response:res,body:await source(res,'app.js')+'\nwindow.replay={game,lobby,loaded}'})
      })
      await page.goto(process.env.URL||'http://localhost:5178/')
      await page.waitForFunction(()=>window.replay)
      if(!await page.evaluate(()=>window.replay.loaded))throw Error('WebGL unavailable')
      for(const arena of ['square','lava','candy']){
        const m=new Match([],true,arena),base=new Uint8Array(size),frames=[]
        for(let n=0;n<55*30;n++){
          m.advance(new Map())
          if(m.tick!==-1&&m.tick<45*30)continue
          frames.push(JSON.stringify({...m.snapshot(),clearPaint:!frames.length,paint:changes(m.board,base)}))
        }
        const result=await page.evaluate(async({arena,frames})=>{
          const {game,lobby}=window.replay
          lobby({playing:true,arena,id:0,code:'123456',list:[{id:0,name:'Poppy'}]})
          window.samples=[]
          const start=performance.now()
          for(let i=0;i<frames.length;i++){
            game(JSON.parse(frames[i]))
            await new Promise(r=>setTimeout(r,Math.max(0,start+(i+1)*1000/30-performance.now())))
          }
          const s=window.samples.filter(row=>row[0]>=start+1500)
          const intervals=s.slice(1).map((v,i)=>v[0]-s[i][0])
          const avg=a=>+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2)
          const times=i=>s.map(row=>row[i])
          const p95=a=>+a.sort((a,b)=>a-b)[Math.floor(.95*a.length)].toFixed(2)
          return {arena,fps:+(1000/avg(intervals)).toFixed(1),frame95:p95(intervals),slow:intervals.filter(x=>x>25).length,paint:avg(times(1)),other:avg(times(2)),three:avg(times(3)),cpu:avg(times(4)),cpu95:p95(times(4)),calls:avg(times(5)),triangles:avg(times(6))}
        },{arena,frames})
        console.log(JSON.stringify({version,...result}))
      }
      await page.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
