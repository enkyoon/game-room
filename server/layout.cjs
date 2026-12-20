const {chromium}=require('playwright')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const p=await b.newPage()
await p.goto(process.argv[2]||'http://localhost:3000/html/room-battle.html')
const errors=[]
for(const [width,height] of [[640,294],[844,390],[568,320],[740,260],[360,780],[1024,768]]){
 await p.setViewportSize({width,height})
 for(const state of ['home','training','together','help','settings','join','wait','play','end']){
 await p.evaluate(state=>{
  if(state==='home'){s=null;screenId='';warm=null}
  if(!['wait','play','end'].includes(state))return window[state]()
  const player={hp:100,ammo:12,shots:0,hits:0}
  s={i:0,p:state==='wait'?[player]:[player,{...player,hp:0}],code:'123456',phase:state,now:10000,start:2000,round:1}
  render()
 },state)
 const result=await p.evaluate(()=>{
 const items=[...document.querySelectorAll('button,input,a,.roomCode,#ammo,#status,#aim')].filter(x=>x.offsetWidth)
 const issues=[]
 for(const [i,x] of items.entries()){
 const a=x.getBoundingClientRect()
 if(a.left<0||a.right>innerWidth+.5||a.top<0||a.bottom>innerHeight+.5)issues.push('off '+x.textContent)
 for(const y of items.slice(i+1)){
 const r=y.getBoundingClientRect()
 if(Math.min(a.right,r.right)-Math.max(a.left,r.left)>1&&Math.min(a.bottom,r.bottom)-Math.max(a.top,r.top)>1)issues.push(x.textContent+' / '+y.textContent)
 }
 }
 return issues
 })
 if(result.length)errors.push([width,state,result])
 if(width===640||width===1024)await p.screenshot({path:'/tmp/'+state+width+'.png'})
 }
}
console.log(JSON.stringify(errors))
if(errors.length)process.exitCode=1
}finally{await b.close()}
})()
