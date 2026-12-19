const {chromium}=require('playwright')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
let code;const pages=[]
for(let i=0;i<2;i++){
const p=await b.newPage({viewport:{width:844,height:390}})
pages.push(p);p.setDefaultTimeout(6500);p.on('pageerror',console.error)
if(process.env.RTC_BRIDGE)await require(process.env.RTC_BRIDGE)(p)
await p.goto(process.env.GAME_URL||`http://localhost:${process.env.PORT||8080}`)
if(!i&&!process.env.GAME_URL)await p.screenshot({path:'../docs/home.png'})
if(!i&&!process.env.GAME_URL)await p.goto(`http://localhost:${process.env.PORT||8080}/cards.html`).then(()=>p.pdf({path:'../docs/cards.pdf',format:'A4'})).then(()=>p.goto(`http://localhost:${process.env.PORT||8080}`))
await p.evaluate(async id=>{
const img=new Image();img.src='data:image/svg+xml,'+encodeURIComponent(new AR.Dictionary('ARUCO').generateSVG(id));await img.decode()
const a=document.createElement('canvas');a.width=844;a.height=390
window.offset=287
const draw=()=>{
 const ctx=a.getContext('2d')
 ctx.fillStyle='#303043'
 ctx.fillRect(0,0,844,390)
 ctx.drawImage(img,window.offset,60,270,270)
}
draw();setInterval(draw,100)
navigator.mediaDevices.getUserMedia=async()=>a.captureStream(15)
},i?17:42)
await p.click("text=같이하기")
if(!i)await p.click('text=방 만들기')
else{await p.click('text=방 참여');await p.fill('input',code);await p.click('text=입장')}
if(!i)code=await p.innerText('h2')
await p.click('text=카메라 점검')
}
for(const p of pages)await p.click('text=준비 완료')
const a=pages[0]
await a.waitForSelector('text=조준 완료')
await a.locator('#ads').hover()
await a.mouse.down()
await a.waitForFunction(()=>getComputedStyle(document.querySelector('video')).transform.includes('1.45'))
await a.mouse.up()
await a.evaluate(()=>window.offset=15)
await a.waitForSelector('text=표식 감지')
await a.click('#fire')
await a.waitForFunction(()=>s.p[1].hp===100&&s.p[0].ammo===11&&document.querySelector('#impact').textContent==='빗나감')
await a.evaluate(()=>{window.didResize=false;window.addEventListener("resize",()=>window.didResize=true,{once:true})})
await a.setViewportSize({width:390,height:844})
await a.waitForFunction(()=>window.didResize&&main.clientWidth>main.clientHeight && !s.pause)
await a.evaluate(()=>send('away'))
await pages[1].waitForFunction(()=>s.pause>0)
await a.evaluate(()=>send('back'))
await a.setViewportSize({width:844,height:390})
await a.evaluate(()=>window.offset=287)
await a.waitForSelector('text=조준 완료')
await a.click('#fire')
await a.waitForFunction(()=>s.p[1].hp===80&&document.querySelector('#impact').textContent.includes('명중'))
if(!process.env.GAME_URL)await a.screenshot({path:'../docs/play.png'})
await pages[1].click('#fire')
await a.waitForFunction(()=>s.p[0].hp===80)
console.log('zoom, miss, pause, resume, hit ok')
for(let i=0;i<4;i++)await a.click('#fire')
for(const p of pages)console.log(await p.innerText('h2'))
for(const p of pages)await p.click('text=재대결')
for(const p of pages)await p.click('text=준비 완료')
await a.waitForSelector('#fire');console.log('rematch ok')
await a.click('text=×');await a.click('text=혼자 연습');await a.click('text=움직이는 표적');await a.waitForFunction(()=>s&&s.now>s.start+400&&locked);await a.click('#fire');await a.waitForFunction(()=>s.p[1].hp===80);await a.click('text=재장전');await a.waitForSelector('#ammo:text("장전 중")');await a.waitForSelector('text=12 / ∞');console.log('solo reload ok')
}finally{await b.close()}
})()
