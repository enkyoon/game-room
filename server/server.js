const {WebSocketServer}=require('ws'),{randomInt,randomUUID}=require('crypto')
const server=require('http').createServer((req,res)=>{
 const name=req.url.split('?')[0].slice(1).replace(/^public\//,'')||'index.html'
 if(!['index.html','app.js','practice.js','style.css','arena.svg','cards.html','cv.js','aruco.js'].includes(name))return res.writeHead(404).end()
 if(name==='index.html'){
   const html=require('fs').readFileSync(__dirname+'/../index.html','utf8')
   res.setHeader('Content-Type','text/html; charset=utf-8')
   return res.end(html.replace('<!--camera-->','<script src="cv.js"></script><script src="aruco.js"></script>'))
 }
 const dir=['cv.js','aruco.js'].includes(name)?'node_modules/js-aruco2/src/':'../public/'
 res.setHeader('Content-Type',({js:'application/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml'})[name.split('.').pop()]+'; charset=utf-8')
 require('fs').createReadStream(__dirname+'/'+dir+name).on('error',()=>res.writeHead(404).end()).pipe(res)
})
const rooms=new Map(), wss=new WebSocketServer({server,maxPayload:1024})
const stats=()=>({hp:100,ammo:12,shots:0,hits:0,reload:0,seq:0,ready:false})
function sync(r){
 const now=Date.now()
 if(!r.pause&&r.phase==='play'){
 if(now>=r.start+180000||r.p.some(p=>!p.hp)) r.phase='end'
 for(const p of r.p)if(p.reload&&now>=p.reload){p.reload=0;p.ammo=12}
 }
 r.p.forEach(({ws,key},i)=>ws?.send(JSON.stringify({i,key,code:r.code,now,phase:r.phase,start:r.start,round:r.round,pause:r.pause,solo:r.solo,p:r.p.map(({ws,key,...data})=>data)})))
}
function drop(r){
 rooms.delete(r.code)
 for(const p of r.p)p.ws?.close(4000,'closed')
}
function check(r){
 if(r.p.some(p=>!p.bot&&(!p.ws||p.away)))r.pause ||= Date.now()
 else if(r.pause){
 const delay=Date.now()-r.pause
 r.start+=delay
 for(const p of r.p)if(p.reload)p.reload+=delay
 r.pause=0
 }
 sync(r)
}
wss.on('connection',ws=>{
 let r,p
 ws.alive=true
 ws.on('pong',()=>ws.alive=true)
 ws.on('close',()=>{if(p?.ws===ws&&rooms.has(r.code)){p.ws=null;check(r)}})
 ws.on('message',raw=>{
 let m
 try{m=JSON.parse(raw)}catch{return}
 if(!m)return
 const t=m.type,now=Date.now()
 if(!p){
 if(t==='create'||t==='solo'){
 let code
 do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
 r={code,solo:t==='solo',phase:'wait',round:0,start:0,p:[],born:now}
 rooms.set(code,r)
 }else{
 r=rooms.get(m.code)
 if(!r)return ws.close(4001,'missing')
 if(t==='resume'){
 p=r.p.find(x=>!x.bot&&x.key===m.key)
 if(!p)return ws.close(4001,'missing')
 p.ws?.close(4000);p.ws=ws;return check(r)
 }
 if(t!=='join'||r.p.length>=2)return ws.close(4002,'full')
 }
 p={...stats(),ws,key:randomUUID()}
 r.p.push(p)
 if(r.solo)r.p.push({...stats(),bot:true,ready:true})
 return sync(r)
 }
 if(p.ws!==ws||!rooms.has(r.code))return
 if(t==='leave')return drop(r)
 if(t==='away'||t==='back'){p.away=t==='away';return check(r)}
 if(r.pause||m.round!==r.round)return
 const other=r.p.find(x=>x!==p)
 if(t==='ready'&&r.phase!=='play'&&other){
 p.ready=true
 if(other.ready){
 r.round++;r.phase='play';r.start=now+3000
 for(const x of r.p)Object.assign(x,stats(),{ready:!!x.bot})
 }
 }else if(r.phase==='play'&&now>=r.start&&now<r.start+180000&&m.seq===p.seq+1){
 p.seq++
 if(!p.reload){
 if(t==='reload'&&p.ammo<12)p.reload=now+1500
 if(t==='fire'&&p.ammo){
 p.ammo--;p.shots++
 if(m.hit===true){other.hp-=20;p.hits++}
 }
 }
 }
 sync(r)
 })
})
setInterval(()=>{for(const r of rooms.values()){
 if((r.pause&&Date.now()-r.pause>20000)||Date.now()-r.born>3600000)drop(r)
 else sync(r)
}},150)
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive)ws.terminate();else{ws.alive=false;ws.ping()}}},4000)
server.listen(process.env.PORT||8080)
