const cleanName=v=>typeof v==='string'?v.trim().slice(0,12):''
// gap: minimum time between shots. low: ammo count that turns the counter red.
const RULES={
 battle:{hp:200,ammo:7,low:2,reload:1500,gap:500},
 clay:{hp:100,ammo:12,low:3,reload:1500,gap:0}
}
const PARTS={head:{name:'머리',damage:30},body:{name:'몸통',damage:20},limb:{name:'팔다리',damage:10}}
const damageOf=part=>(Object.hasOwn(PARTS,part)?PARTS[part]:PARTS.limb).damage
const rulesOf=clay=>clay?RULES.clay:RULES.battle
const stats=clay=>({hp:rulesOf(clay).hp,ammo:rulesOf(clay).ammo,shots:0,hits:0,reload:0,next:0,seq:0,ready:false})
function sync(r){
 const now=Date.now()
 if(!r.pause&&r.phase==='play'){
 if(now>=r.start+(r.clay?60000:180000)||r.p.some(p=>!p.hp)) r.phase='end'
 for(const p of r.p)if(p.reload&&now>=p.reload){p.reload=0;p.ammo=rulesOf(r.clay).ammo}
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
 const other=r.p.find(x=>x!==p),rule=rulesOf(r.clay)
 if(t==='ready'&&r.phase!=='play'&&other){
 p.ready=true
 if(other.ready){
 r.round++;r.phase='play';r.start=now+3000
 for(const x of r.p)Object.assign(x,stats(r.clay),{ready:!!x.bot})
 }
 }else if(r.phase==='play'&&now>=r.start&&now<r.start+(r.clay?60000:180000)&&m.seq===p.seq+1){
 p.seq++
 if(!p.reload){
 if(t==='reload'&&p.ammo<rule.ammo)p.reload=now+rule.reload
 // Phones pace their own shots. Allow 300ms of network jitter without raising the average rate.
 if(t==='fire'&&p.ammo&&now>=p.next-300){
 p.next=Math.max(now,p.next)+rule.gap
 p.ammo--;p.shots++
 if(m.hit===true){if(!r.clay)other.hp=Math.max(0,other.hp-damageOf(m.part));p.hits++}
 }
 }
 }
 sync(r)
}
if(typeof module!=='undefined')module.exports={RULES,PARTS,cleanName,stats,sync,check,applyInput}
