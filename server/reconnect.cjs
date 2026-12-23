const WebSocket=require('ws')
const assert=require('node:assert/strict')
const {once}=require('node:events')
const send=(w,type,data={})=>w.send(JSON.stringify({type,...data}))
async function state(w,match=()=>true){
 for(;;){
  const n=JSON.parse((await once(w,'message'))[0])
  if(match(n))return n
 }
}
async function open(type,data){
 const w=new WebSocket('ws://localhost:'+(process.env.PORT||8080))
 await once(w,'open')
 send(w,type,data)
 return w
}
async function test(){
 const a=await open('create')
 const {code,key}=await state(a)
 const b=await open('join',{code})
 await state(b)
 const extra=await open('join',{code})
 assert.equal((await once(extra,'close'))[0],4002)
 for(const w of [a,b])send(w,'ready',{round:0})
 const n=await state(b,s=>s.phase==='play'&&s.now>=s.start)
 const shot={round:n.round,seq:1,hit:true,part:'body'}
 send(a,'fire',shot)
 send(a,'fire',shot)
 await state(b,s=>s.p[1].hp===180)
 a.terminate()
 await state(b,s=>s.pause)
 await new Promise(resolve=>setTimeout(resolve,500))
 const restored=await open('resume',{code,key})
 const r=await state(restored)
 assert.equal(r.i,0)
 assert.equal(r.pause,0)
 assert.ok(r.start>=n.start+450)
 assert.equal(r.p[0].ammo,6)
 send(restored,'fire',{...shot,seq:2})
 const after=await state(b,s=>s.p[0].seq===2)
 assert.equal(after.p[1].hp,160)
 send(restored,'leave')
 console.log('capacity, duplicate rejection, socket recovery, timer and ammo ok')
}
const watchdog=setTimeout(()=>process.exit(1),10000)
test().then(()=>clearTimeout(watchdog))
