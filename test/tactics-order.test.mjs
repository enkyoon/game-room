import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {server} from '../server/index.mjs';
import {legal,makeBoard} from '../server/tactics-order.mjs';
let base;
before(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;});
after(async()=>{await new Promise(r=>server.close(r));});
async function call(path,body){const r=await fetch(base+'/api/tactics-order/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,...await r.json()};}
test('두 독립 접속자 입장, 방 제한, 카드 숨김, 서버 이동 검증, 턴 동기화',async()=>{
 const a=await call('create',{name:'A'});assert.equal(a.state.phase,'lobby');
 const b=await call('join',{name:'B',code:a.state.code});assert.equal(b.state.phase,'setup');
 const authA={code:a.state.code,token:a.token},authB={code:a.state.code,token:b.token};
 assert.equal((await call('join',{name:'C',code:a.state.code})).status,409);
 assert.equal((await call('state',{code:a.state.code,token:'invalid'})).status,403);
 assert.equal((await call('plan',{...authA,queue:['step','step','dash']})).status,400);
 await call('plan',{...authA,queue:['step','dash','hook']});
 const pre=await call('state',authB);assert.deepEqual(pre.state.players[0].queue,[null,null,null]);
 const begin=await call('plan',{...authB,queue:['step','diagonal','vault']});
 assert.equal(begin.state.phase,'play');assert.deepEqual(begin.state.players[0].queue,['step',null,null]);
 const side=begin.state.turn,current=side===0?authA:authB,other=side===0?authB:authA;
 const piece=begin.state.board.find(p=>p.side===side&&p.kind==='king');
 const dest=piece.pos+(side===0?-7:7);
 assert.equal((await call('move',{...other,piece:piece.id,dest})).status,400);
 assert.equal((await call('move',{...current,piece:piece.id,dest:24})).status,400);
 assert.equal((await call('pass',current)).status,400);
 const moved=await call('move',{...current,piece:piece.id,dest});
 assert.equal(moved.status,200);assert.equal(moved.state.turn,1-side);
 assert.equal(moved.state.board.find(p=>p.id===piece.id).pos,dest);
 const synced=await call('state',other);assert.equal(synced.state.board.find(p=>p.id===piece.id).pos,dest);
 assert.equal(synced.state.players[side].queue.length,2);assert.equal(synced.state.players[side].queue[1],null);
});
test('격자 이동과 장애물, 아군 충돌 검증',()=>{
 const p={id:'a',side:0,pos:24};
 const friend={id:'b',side:0,pos:17};
 const enemy={id:'c',side:1,pos:25};
 const board=[p,friend,enemy];
 assert(!legal(board,p,'dash').includes(10));assert(!legal(board,p,'dash').includes(26));assert(legal(board,p,'dash').includes(25));assert(!legal(board,p,'step').includes(17));assert(legal(board,p,'vault').includes(10));assert.equal(makeBoard().length,10);
});
test('정적 화면 제공',async()=>{const res=await fetch(base);assert.equal(res.status,200);assert.match(await res.text(),/GAME ROOM/);
 const game=await fetch(base+'/html/tactics-order.html');assert.equal(game.status,200);assert.match(await game.text(),/TACTICS ORDER/);});

test('GitHub Pages용 상대 경로 및 백엔드 CORS',async()=>{
 const files=['/css/main.css','/js/main.js','/css/tactics-order.css','/js/tactics-order.js','/js/config.js'];
 for(const file of files)assert.equal((await fetch(base+file)).status,200);
 const origin='https://example.github.io';
 const health=await fetch(base+'/api/health',{headers:{Origin:origin}});assert.equal((await health.json()).ok,true);assert.equal(health.headers.get('access-control-allow-origin'),'*');
 const preflight=await fetch(base+'/api/tactics-order/create',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}});
 assert.equal(preflight.status,204);assert.match(preflight.headers.get('access-control-allow-headers'),/Content-Type/);
 assert.equal((await fetch(base+'/server/index.mjs')).status,404);
 const html=await (await fetch(base+'/html/tactics-order.html')).text();assert.match(html,/\.\.\/index\.html/);assert.match(html,/\.\.\/css\/tactics-order\.css/);assert.match(html,/\.\.\/js\/tactics-order\.js/);
});

test('통합 포털에서 룸배틀 진입 및 이동된 정적 스크립트 확인',async()=>{
 const home=await (await fetch(base)).text();
 assert.match(home,/html\/room-battle\.html/);
 const html=await (await fetch(base+'/html/room-battle.html')).text();
 assert.match(html,/<base href="\.\.\/">/);
 assert.match(html,/js\/room-battle\/app\.js/);
 for(const f of ['/css/room-battle.css','/js/room-battle/app.js','/js/room-battle/match.js','/public/game.webmanifest'])assert.equal((await fetch(base+f)).status,200);
 const app=await (await fetch(base+'/js/room-battle/app.js')).text();
 assert.match(app,/public\/vision\/person\.js/);
 assert.match(app,/href="index\.html"/);
});
