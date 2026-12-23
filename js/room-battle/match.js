const cleanName=v=>typeof v==='string'?v.trim().slice(0,12):''
const stats=()=>({hp:100,ammo:12,shots:0,hits:0,reload:0,seq:0,ready:false})
function sync(r){
 const now=Date.now()
 if(!r.pause&&r.phase==='play'){
 if(now>=r.start+(r.clay?60000:180000)||r.p.some(p=>!p.hp)) r.phase='end'
 for(const p of r.p)if(p.reload&&now>=p.reload){p.reload=0;p.ammo=12}
 }
 r.p.forEach(({ws,key},i)=>ws?.send(JSON.stringify({i,key,code:r.code,now,phase:r.phase,start:r.start,round:r.round,pause:r.pause,solo:r.solo,p:r.p.map(({ws,key,...data})=>data)})))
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
function applyInput(r,p,m){
 const t=m.type, now=Date.now()
 if(t==='away'||t==='back'){p.away=t==='away';return check(r)}
 if(r.pause||m.round!==r.round)return
 const other=r.p.find(x=>x!==p)
 if(t==='ready'&&r.phase!=='play'&&other){
 p.ready=true
 if(other.ready){
 r.round++;r.phase='play';r.start=now+3000
 for(const x of r.p)Object.assign(x,stats(),{ready:!!x.bot})
 }
 }else if(r.phase==='play'&&now>=r.start&&now<r.start+(r.clay?60000:180000)&&m.seq===p.seq+1){
 p.seq++
 if(!p.reload){
 if(t==='reload'&&p.ammo<12)p.reload=now+1500
 if(t==='fire'&&p.ammo){
 p.ammo--;p.shots++
 if(m.hit===true){if(!r.clay)other.hp-=20;p.hits++}
 }
 }
 }
 sync(r)
}
if(typeof module!=='undefined')module.exports={cleanName,stats,sync,check,applyInput}
