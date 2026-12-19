const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const duel=!!process.env.RTC_BRIDGE
 const pages=[]
 let code
 for(let i=0;i<(duel?2:1);i++){
 const p=await b.newPage({viewport:{width:844,height:390}})
 pages.push(p)
 p.setDefaultTimeout(22000)
 p.on('pageerror',e=>console.error(e.message))
 if(duel)await require(process.env.RTC_BRIDGE)(p)
 await p.goto(process.argv[2]||'http://localhost:8656/')
 await require('./fixture.cjs')(p)
 await p.click('.clayBtn')
 if(!duel)await p.click('text=혼자 도전')
 else if(!i){
 await p.click('text=방 만들기')
 code=await p.innerText('.roomCode')
 }else{
 await p.click('text=방 참여')
 await p.fill('input',code)
 await p.click('text=입장')
 }
 await p.click('#ready')
 await p.waitForFunction(()=>v.srcObject&&document.querySelector('#ready').textContent!=='카메라 켜기')
 if(!i)await p.evaluate(()=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:0,gamma:0})))
 }
 for(const p of pages)await p.click('#ready')
 const a=pages[0]
 await a.waitForSelector('#disc:visible')
 await a.screenshot({path:'/tmp/clay-screen.png'})
 await a.click('#fire')
 await a.waitForFunction(()=>s.p[0].shots===1&&s.p[0].hits===0)
 await a.evaluate(()=>{
 const {x,y}=clayState
 const d=180/Math.PI
 window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:(screen.orientation.angle===270?1:-1)*d*Math.atan(x),gamma:(screen.orientation.angle===270?-1:1)*d*Math.atan(y/Math.hypot(1,x))}))
 })
 await a.waitForFunction(()=>clayHit())
 await a.click('#fire')
 for(const p of pages)await p.waitForFunction(()=>s.p[0].hits===1&&s.p[1].hp===100)
 await a.click('#load')
 await a.waitForFunction(()=>s.p[0].ammo===12)
 const {x,y}=await a.evaluate(()=>clayState)
 await a.mouse.move(300,184)
 await a.mouse.down()
 await a.mouse.move(300-x*390,184-y*390,{steps:6})
 await a.mouse.up()
 await a.click('#fire')
 await a.waitForFunction(()=>s.p[0].hits===2)
 console.log('miss, sensor, score, reload, drag passed',duel)
 for(const p of pages){
 await p.waitForSelector('.result',{timeout:66000})
 console.log(await p.innerText('.result'))
 assert.match(await p.innerText('.result'),/20점/)
 assert(await p.evaluate(()=>!v.srcObject))
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
