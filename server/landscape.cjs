const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await b.newPage({viewport:{width:372,height:658},isMobile:true,hasTouch:true})
 p.setDefaultTimeout(20000)
 p.on('pageerror',console.error)
 await p.addInitScript(()=>{
  window.locks=[]
  screen.orientation.lock=async mode=>{window.locks.push(mode);throw new Error('locked by device')}
  Element.prototype.requestFullscreen=async()=>{throw new Error('no fullscreen')}
 })
 await p.goto(process.argv[2]||'http://localhost:3000/html/room-battle.html')
 const check=async()=>assert(await p.evaluate(()=>main.clientWidth>main.clientHeight&&!document.querySelector('#rotate')))
 await check()
 await p.tap('text=같이하기')
 await p.waitForSelector('text=방 만들기')
 assert.deepEqual(await p.evaluate(()=>window.locks),['landscape','landscape'])
 await p.tap('text=돌아가기')
 await p.tap('text=혼자 연습')
 await p.tap('button:text-is("카메라 연습")')
 await require('./fixture.cjs')(p)
 await p.tap('text=카메라 켜기')
 await p.tap('text=연습 시작')
 await p.waitForSelector('text=조준 완료')
 await p.tap('#fire')
 await p.waitForFunction(()=>s.p[1].hp===80)
 await p.tap('#load')
 await p.waitForFunction(()=>s.p[0].ammo===12)
 await p.setViewportSize({width:658,height:372})
 await check()
 await p.waitForSelector('text=조준 완료')
 await p.tap('#fire')
 await p.waitForFunction(()=>s.p[1].hp===60)
 console.log('landscape fallback, camera, touch, reload, resize OK')
 }finally{await b.close()}
})()
