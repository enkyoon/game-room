// Run from server/: node perf.cjs <seconds> <static site root or https URL> [...]
const {chromium}=require('playwright')
const path=require('node:path')
const assert=require('node:assert/strict')
const seconds=Number(process.argv[2]||15)
async function run(b,root){
 const p=await b.newPage({viewport:{width:844,height:390}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const remote=root.startsWith('http')
 if(!remote)await p.route('https://game.test/**',r=>r.fulfill({path:path.resolve(root,'.'+new URL(r.request().url()).pathname)}))
 await p.goto(remote?root:'https://game.test/html/room-battle.html')
 const client=await p.context().newCDPSession(p)
 await client.send('Performance.enable')
 async function sample(){
  await client.send('HeapProfiler.collectGarbage')
  const {metrics}=await client.send('Performance.getMetrics')
  return Object.fromEntries(metrics.map(x=>[x.name,x.value]))
 }
 await require('./fixture.cjs')(p)
 await p.evaluate(()=>connect('drill'))
 await p.click('#ready')
 await p.click('text=연습 시작')
 await p.waitForSelector('text=조준 완료')
 const before=await sample()
 const data=await p.evaluate(async seconds=>{
   const scans=[],frames=[],long=[]
   let mutations=0,detected=0,done=false
   vision.addEventListener('message',({data})=>{
     if(data.at&&!done){scans.push(performance.now()-data.at);if(data.hit)detected++}
   })
   const obs=new MutationObserver(records=>mutations+=records.length)
   obs.observe(main,{subtree:true,attributes:true,childList:true,characterData:true})
   const observer=new PerformanceObserver(records=>long.push(...records.getEntries().map(e=>e.duration)))
   observer.observe({type:'longtask'})
   let prev
   function tick(t){if(done)return;if(prev)frames.push(t-prev);prev=t;requestAnimationFrame(tick)}
   requestAnimationFrame(tick)
   const start=performance.now()
   if(seconds>=180)await new Promise(resolve=>{
     const timer=setInterval(()=>{if(s.phase==='end'||performance.now()-start>185000){clearInterval(timer);resolve()}},100)
   })
   else await new Promise(r=>setTimeout(r,seconds*1000))
   done=true
   const duration=(performance.now()-start)/1000
   obs.disconnect();observer.disconnect()
   const p95=x=>x.sort((a,b)=>a-b)[Math.ceil(.95*x.length)-1]
   return {duration,fps:frames.length/duration,frameP95:p95(frames),scanP95:p95(scans),scanMean:scans.reduce((a,b)=>a+b,0)/scans.length,scans:scans.length,detected,mutations,longTasks:long.length,phase:s.phase}
 },seconds)
 const after=await sample()
 await p.evaluate(()=>{clearInterval(window.timer);leave()})
 const clean=await sample()
 const mb=x=>x.JSHeapUsedSize/1048576
 const out={...data,taskMsPerSec:1000*(after.TaskDuration-before.TaskDuration)/data.duration,layouts:after.LayoutCount-before.LayoutCount,heapStart:mb(before),heapEnd:mb(after),heapExit:mb(clean),released:await p.evaluate(()=>!v.srcObject)}
 console.log(root,JSON.stringify(out,(_,v)=>typeof v==='number'?+v.toFixed(2):v))
 assert.deepEqual(errors,[])
 assert(out.released&&data.scans>seconds*2&&data.detected/data.scans>.98)
 if(seconds>=180)assert.equal(data.phase,'end')
 await p.close()
}
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{console.log(b.version());for(const root of process.argv.slice(3))await run(b,root)}finally{await b.close()}
})()
