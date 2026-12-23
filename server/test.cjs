const {chromium}=require('playwright')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
let code;const pages=[]
for(let i=0;i<2;i++){
const p=await b.newPage({viewport:{width:844,height:390}})
pages.push(p);p.setDefaultTimeout(16000);p.on('pageerror',console.error)
if(process.env.RTC_BRIDGE)await require(process.env.RTC_BRIDGE)(p)
await p.goto(process.env.GAME_URL||`http://localhost:${process.env.PORT||8080}`)
await require('./fixture.cjs')(p)
await p.click("text=같이하기")
if(!i)await p.click('text=방 만들기')
else{await p.click('text=방 참여');await p.fill('input',code);await p.click('text=입장')}
if(!i)code=await p.innerText('h2')
await p.click('text=카메라 켜기')
}
for(const p of pages)await p.click('#ready:text-is("준비 완료")')
const a=pages[0]
await a.waitForSelector('text=조준 완료')
if(await a.locator("#ads").count() || !await a.locator("#aim").isVisible())throw Error("Expected fixed crosshair only")
await a.evaluate(()=>window.scene='left')
await a.waitForSelector('text=상대를 조준하세요')
await a.click('#fire')
await a.waitForFunction(()=>s.p[1].hp===200&&s.p[0].ammo===6&&document.querySelector('#impact').textContent==='빗나감')
await a.evaluate(()=>{window.didResize=false;window.addEventListener("resize",()=>window.didResize=true,{once:true})})
await a.setViewportSize({width:390,height:844})
await a.waitForFunction(()=>window.didResize&&main.clientWidth>main.clientHeight && !s.pause)
await a.evaluate(()=>send('away'))
await pages[1].waitForFunction(()=>s.pause>0)
await a.evaluate(()=>send('back'))
await a.setViewportSize({width:844,height:390})
await a.evaluate(()=>window.scene='center')
await a.waitForSelector('text=조준 완료')
await a.click('#fire')
await a.waitForFunction(()=>s.p[1].hp<200&&document.querySelector('#impact').textContent.includes(' -'))

await pages[1].click('#fire')
await a.waitForFunction(()=>s.p[0].hp<200)
console.log('fixed crosshair, miss, pause, resume, hit ok')
await a.evaluate(()=>new Promise(done=>{const timer=setInterval(()=>{
 if(s.phase==='end'){clearInterval(timer);return done()}
 act(s.p[s.i].ammo?'fire':'reload')
},520)}))
for(const p of pages)console.log(await p.innerText('h2'))
for(const p of pages)await p.click('text=재대결')
for(const p of pages)await p.click('#ready:text-is("준비 완료")')
await a.waitForSelector('#fire');console.log('rematch ok')
await a.click('text=×');await a.click('text=혼자 연습');await a.click('button:text-is("움직이는 표적")');await a.waitForFunction(()=>s&&s.now>s.start+400&&locked);await a.click('#fire');await a.waitForFunction(()=>s.p[1].hp<200);await a.click('text=재장전');await a.waitForSelector('#ammo:text("장전 중")');await a.waitForSelector('text=7 / 7');console.log('solo reload ok')
}finally{await b.close()}
})()
