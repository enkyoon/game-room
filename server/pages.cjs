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
 await p.waitForSelector('text=혼자 연습 시작')
 await p.setViewportSize({width:844,height:390})
 await p.click('text=혼자 연습 시작')
 for(let i=0;i<5;i++){
   await p.waitForFunction(()=>s.now>=s.start && locked && Math.abs(parseFloat(document.querySelector('#dummy').style.marginLeft))<22)
   await p.click('#fire')
 }
 await p.waitForSelector('text=승리')
 await p.click('text=재대결')
 await p.waitForFunction(()=>s.round===2&&s.p[1].hp===100)
 console.log('Practice win and rematch OK')
 }finally{await b.close()}
})()
