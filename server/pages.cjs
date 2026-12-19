const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try {
 const p=await b.newPage({viewport:{width:390,height:844}})
 p.setDefaultTimeout(8000)
 p.on('pageerror',console.error)
 p.on('requestfailed',r=>console.error(r.url(),r.failure()))
 const response=await p.goto(process.argv[2]||'https://enkyoon.github.io/room-battle/')
 console.log(response?.status(),await p.title())
 await p.waitForSelector('text=혼자 연습')
 await p.setViewportSize({width:844,height:390})
 await p.click('text=혼자 연습')
 await p.click('text=카메라 연습')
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
},42)
 await p.click('text=카메라 점검')
 await p.click('text=준비 완료')
 await p.waitForSelector('text=조준 완료')
 for(let k=0;k<5;k++)await p.click('#fire')
 await p.waitForSelector('text=승리')
 await p.waitForFunction(()=>!document.querySelector('video').srcObject)
 console.log('camera drill and release OK')
 await p.click('text=메인으로')
 await p.click('text=혼자 연습')
 await p.click('text=움직이는 표적')
 async function win(){
 for(let i=0;i<5;i++){
   await p.waitForFunction(()=>s.now>=s.start && locked && Math.abs(parseFloat(document.querySelector('#dummy').style.marginLeft))<22)
   await p.click('#fire')
   if(!i)await p.waitForFunction(()=>document.querySelector('#impact').textContent==='명중!'&&s.p[1].hp===80)
 }
 }
 await win()
 await p.waitForSelector('text=승리')
 await p.click('text=재대결')
 await p.waitForFunction(()=>s.round===2&&s.p[1].hp===100)
 console.log('Practice win and rematch OK')
 await p.click("text=×")
 await p.click("text=같이하기")
 await p.click("text=방 만들기")
 await p.waitForFunction(()=>/^\d{6}$/.test(document.querySelector('h2')?.innerText))
 console.log('Room created')
 await p.click('text=나가기')
 }finally{await b.close()}
})()
