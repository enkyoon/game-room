const {WebSocketServer}=require('ws'),{randomInt,randomUUID}=require('crypto')
const server=require('http').createServer((req,res)=>{
 const {readFileSync,createReadStream}=require('fs'),{extname}=require('path')
 const path=new URL(req.url,'http://localhost').pathname
 if(path==='/'||path==='/html/room-battle.html'){
   const html=readFileSync(__dirname+'/../html/room-battle.html','utf8')
   res.setHeader('Content-Type','text/html; charset=utf-8')
   return res.end(html.replace('<!--transport-->','<script>window.useServer=true</script>'))
 }
 if(path==='/index.html'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(readFileSync(__dirname+'/../index.html','utf8'))}
 const rel=path.slice(1)
 const types={'.task':'application/octet-stream','.wasm':'application/wasm','.mjs':'text/javascript','.webmanifest':'application/manifest+json','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.html':'text/html; charset=utf-8'}
 const mime=types[extname(rel)]
 if(!mime||! /^(html|css|js|img|public)\/[a-zA-Z0-9_/-]+\.[a-zA-Z0-9]+$/.test(rel))return res.writeHead(404).end()
 res.setHeader('Content-Type',mime)
 createReadStream(__dirname+'/../'+rel).on('error',()=>res.writeHead(404).end()).pipe(res)
})
const rooms=new Map(), wss=new WebSocketServer({server,maxPayload:1024})
const {cleanName,stats,sync,applyInput,check}=require('../js/room-battle/match.js')
function drop(r){
 rooms.delete(r.code)
 for(const p of r.p)p.ws?.close(4000,'closed')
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
 p={...stats(),name:cleanName(m.name),ws,key:randomUUID()}
 r.p.push(p)
 if(r.solo)r.p.push({...stats(),bot:true,ready:true})
 return sync(r)
 }
 if(p.ws!==ws||!rooms.has(r.code))return
 if(t==='leave')return drop(r)
 applyInput(r,p,m)
 })
})
setInterval(()=>{for(const r of rooms.values()){
 if((r.pause&&Date.now()-r.pause>20000)||Date.now()-r.born>3600000)drop(r)
 else sync(r)
}},150)
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive)ws.terminate();else{ws.alive=false;ws.ping()}}},4000)
server.listen(process.env.PORT||8080)
