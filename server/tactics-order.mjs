import {randomBytes,randomInt} from 'node:crypto';
import {cards,makeBoard,legal,reset,checkTime,view,player,applyAction} from '../js/tactics-engine.mjs';
export {cards,makeBoard,legal};
const rooms=new Map(), token=()=>randomBytes(24).toString('hex');
function fail(msg,status=400){throw Object.assign(new Error(msg),{status});}
function auth(body){let g=rooms.get(String(body.code||'').toUpperCase());if(!g)fail('방을 찾을 수 없습니다.',404);const side=g.players.findIndex(p=>p.token===body.token);if(side<0)fail('입장 정보가 유효하지 않습니다.',403);g.touched=Date.now();checkTime(g);return [g,side];}
async function bodyOf(req){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>10000)fail('요청이 너무 큽니다.',413);}try{return JSON.parse(raw||'{}');}catch{fail('잘못된 요청입니다.');}}
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
export async function handleTacticsOrder(req,res,action){try{
 const path='/api/'+action;
 if(req.method!=='POST')return json(res,405,{error:'POST 요청만 가능합니다.'});
 const b=await bodyOf(req);
 if(path==='/api/create'){if(rooms.size>=500)fail('서버가 가득 찼습니다.',503);let code;do{code=randomInt(100000,1000000).toString();}while(rooms.has(code));const p={...player(b.name),token:token()},g={code,players:[p],touched:Date.now()};reset(g);g.phase='lobby';rooms.set(code,g);return json(res,200,{token:p.token,state:view(g,0)});}
 if(path==='/api/join'){const g=rooms.get(String(b.code||'').trim());if(!g)fail('방을 찾을 수 없습니다.',404);if(g.players.length>=2)fail('이미 두 명이 입장했습니다.',409);const p={...player(b.name),token:token()};g.players.push(p);g.touched=Date.now();reset(g);return json(res,200,{token:p.token,state:view(g,1)});}
 const [g,s]=auth(b),p=g.players[s];
 if(path==='/api/state')return json(res,200,{state:view(g,s)});
 return json(res,200,{state:applyAction(g,s,action,b)});
 }catch(e){if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'서버 오류가 발생했습니다.'});if(!e.status)console.error(e);}
}
const cleanup=setInterval(()=>{for(const [k,g] of rooms){if(Date.now()-g.touched>7200000)rooms.delete(k);else checkTime(g);}},1000);cleanup.unref();
