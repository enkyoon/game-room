const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await b.newPage({viewport:{width:372,height:658},isMobile:true,hasTouch:true})
 p.setDefaultTimeout(8000)
 p.on('pageerror',console.error)
 await p.addInitScript(()=>{
  window.locks=[]
  screen.orientation.lock=async mode=>{window.locks.push(mode);throw new Error('locked by device')}
  Element.prototype.requestFullscreen=async()=>{throw new Error('no fullscreen')}
 })
 await p.goto(process.argv[2]||'https://enkyoon.github.io/room-battle/')
 const check=async()=>assert(await p.evaluate(()=>main.clientWidth>main.clientHeight&&!document.querySelector('#rotate')))
 await check()
 await p.tap('text=같이하기')
 await p.waitForSelector('text=방 만들기')
 assert.deepEqual(await p.evaluate(()=>window.locks),['landscape','landscape'])
 await p.tap('text=돌아가기')
 await p.tap('text=혼자 연습')
 await p.tap('text=카메라 연습')
 await p.evaluate(async()=>{
  const img=new Image()
  img.src='data:image/svg+xml,'+encodeURIComponent(new AR.Dictionary('ARUCO').generateSVG(42))
  await img.decode()
  const frame=document.createElement('canvas')
  frame.width=372;frame.height=658
  setInterval(()=>frame.getContext('2d').drawImage(img,75,218,222,222),80)
  navigator.mediaDevices.getUserMedia=async()=>frame.captureStream(15)
 })
 await p.tap('text=카메라 점검')
 await p.tap('text=준비 완료')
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
