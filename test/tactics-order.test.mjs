import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {server} from '../server/index.mjs';
import {legal,makeBoard} from '../server/tactics-order.mjs';
import {createRoom,joinRoom,applyAction,checkTime,view,cards,HOMES,CELLS,FULL_CARDS,FIRST_CARDS,SECOND_CARDS} from '../js/tactics-engine.mjs';
const ALL=['mouse','monkey','elephant','giraffe','horse'];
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
 const first=b.state.first,need=b.state.players.map(p=>p.need);
 assert.equal(need[first],FIRST_CARDS);assert.equal(need[1-first],SECOND_CARDS);
 assert.equal((await call('plan',{...authA,plan:['mouse','mouse','horse','giraffe','monkey'].slice(0,need[0])})).status,400);
 assert.equal((await call('plan',{...authA,plan:ALL.slice(0,3)})).status,400);
 await call('plan',{...authA,plan:ALL.slice(0,need[0])});
 const pre=await call('state',authB);assert.deepEqual(pre.state.players[0].plan,Array(need[0]).fill(null));
 const begin=await call('plan',{...authB,plan:ALL.slice(0,need[1])});
 assert.equal(begin.state.phase,'play');assert.equal(begin.state.turn,first);
 assert.deepEqual(begin.state.players[0].plan,['mouse',...Array(need[0]-1).fill(null)]);
 const side=first,current=side===0?authA:authB,other=side===0?authB:authA,up=side===0?-5:5;
 const piece=begin.state.board.find(p=>p.id===side+'-2'),dest=piece.pos+up;
 assert.equal((await call('move',{...other,piece:piece.id,dest})).status,400);
 assert.equal((await call('move',{...current,piece:piece.id,dest:dest+up})).status,400);
 assert.equal((await call('pass',current)).status,400);
 const moved=await call('move',{...current,piece:piece.id,dest});
 assert.equal(moved.status,200);assert.equal(moved.state.turn,1-side);
 const synced=await call('state',other);assert.equal(synced.state.board.find(p=>p.id===piece.id).pos,dest);
 assert.deepEqual(synced.state.players[side].plan.slice(0,3),['mouse','monkey',null]);
});
test('시작 배치: 5×6 판에 방향키 모양으로 각 4개',()=>{
 const at=side=>makeBoard().filter(p=>p.side===side).map(p=>p.pos).sort((a,b)=>a-b);
 assert.deepEqual(at(0),[22,26,27,28]);assert.deepEqual(at(1),[1,2,3,7]);
 assert.deepEqual(makeBoard().filter(p=>p.kind==='king').map(p=>p.pos),HOMES);
});
test('동물별 이동 칸, 판 경계, 뛰어넘기, 아군 칸 금지',()=>{
 const p={id:'a',side:0,pos:12},go=(card,...others)=>legal([p,...others],p,card).sort((a,b)=>a-b);
 assert.deepEqual(go('mouse'),[7,11,13,17]);
 assert.deepEqual(go('monkey'),[6,7,8,11,13,16,17,18]);
 assert.deepEqual(go('elephant'),[0,4,6,8,16,18,20,24]);
 assert.deepEqual(go('giraffe'),[2,10,14,22]);
 assert.deepEqual(go('horse'),[1,3,5,9,15,19,21,23]);
 assert.deepEqual(go('giraffe',{id:'b',side:0,pos:7},{id:'c',side:1,pos:2},{id:'d',side:0,pos:10}),[2,14,22]);
 const corner={id:'a',side:0,pos:0};assert.deepEqual(legal([corner],corner,'monkey').sort((a,b)=>a-b),[1,5,6]);
 assert.deepEqual(legal([p],p,null),[]);
});
const plans=['mouse','monkey','elephant','giraffe','horse'];
function start(){const g=joinRoom(createRoom('123456','A'),'B');for(const s of [0,1])applyAction(g,s,'plan',{plan:plans.slice(0,view(g,s).players[s].need)});return g;}
const moveAny=(g,s=g.turn)=>{const card=g.players[g.turn].plan[g.players[g.turn].used];for(const p of g.board.filter(q=>q.side===g.turn&&q.kind==='pawn'))for(const dest of legal(g.board,p,card))if(!g.board.some(q=>q.pos===dest))return applyAction(g,s,'move',{piece:p.id,dest});throw Error('no move');};
test('마지막 카드를 쓰면 상대 차례 전에 5장 재배치, 첫 장만 공개',()=>{
 const g=start();while(g.phase==='play')moveAny(g);
 const side=g.turn;assert.equal(g.phase,'plan');assert.equal(g.players[side].used,Math.min(FIRST_CARDS,SECOND_CARDS));
 assert.equal(view(g,side).players[side].need,FULL_CARDS);
 assert.throws(()=>applyAction(g,1-side,'plan',{plan:plans}),/지금은/);
 assert.throws(()=>applyAction(g,side,'plan',{plan:plans.slice(0,4)}),/5장/);
 applyAction(g,side,'plan',{plan:[...plans].reverse()});
 assert.equal(g.phase,'play');assert.equal(g.turn,1-side);
 assert.deepEqual(view(g,1-side).players[side].plan,['horse',null,null,null,null]);
});
test('승리: 큰 말 잡기, 큰 말이 상대 시작 칸 도착 / 작은 말 도착은 승리 아님',()=>{
 const set=(card,board)=>{const g=start();g.turn=0;g.players[0].plan=[card,...plans.filter(c=>c!==card)];g.players[0].used=0;g.board=board;return g;};
 const K=(side,pos)=>({id:side+'-0',side,kind:'king',pos}),P=(side,pos)=>({id:side+'-1',side,kind:'pawn',pos});
 let g=set('mouse',[K(0,27),P(0,15),K(1,10)]);applyAction(g,0,'move',{piece:'0-1',dest:10});assert.equal(g.phase,'over');assert.equal(g.winner,0);
 g=set('mouse',[K(0,7),K(1,29)]);applyAction(g,0,'move',{piece:'0-0',dest:2});assert.equal(g.winner,0);assert.match(g.reason,/시작 칸/);
 applyAction(g,0,'rematch');assert.equal(g.phase,'over');applyAction(g,1,'rematch');assert.equal(g.phase,'setup');assert.equal(g.board.length,8);
 g=set('mouse',[K(0,27),P(0,7),K(1,29)]);applyAction(g,0,'move',{piece:'0-1',dest:2});assert.equal(g.phase,'play');
});
test('90초 초과: 상대가 대신 이동, 재배치 초과는 자동 배치',()=>{
 const g=start(),side=g.turn;assert(g.deadline-Date.now()>89000);
 g.deadline=1;checkTime(g);assert.equal(g.phase,'penalty');assert.equal(g.turn,side);
 const mine=g.board.find(p=>p.id===side+'-2'),dest=mine.pos+(side?5:-5);
 assert.throws(()=>applyAction(g,side,'move',{piece:mine.id,dest}),/차례/);
 applyAction(g,1-side,'move',{piece:mine.id,dest});assert.equal(mine.pos,dest);assert.equal(g.phase,'play');assert.equal(g.turn,1-side);
 g.deadline=1;checkTime(g);g.deadline=1;checkTime(g);assert.notEqual(g.phase,'penalty');
 const h=start();while(h.phase==='play')moveAny(h);const s=h.turn;h.deadline=1;checkTime(h);
 assert.equal(h.phase,'play');assert.equal(h.turn,1-s);assert.equal(new Set(h.players[s].plan).size,5);
});
test('무작위 대전 500판: 말 겹침 없음, 판 밖 없음, 상대 카드 비공개, 정상 종료',()=>{
 const pick=a=>a[Math.floor(Math.random()*a.length)],shuffle=()=>[...plans].sort(()=>Math.random()-.5);let ended=0;
 for(let n=0;n<500;n++){const g=joinRoom(createRoom('123456','A'),'B');
  for(let k=0;k<2000&&g.phase!=='over';k++){
   if(g.phase==='setup'){for(const s of [0,1])applyAction(g,s,'plan',{plan:shuffle().slice(0,view(g,s).players[s].need)});}
   else if(g.phase==='plan')applyAction(g,g.turn,'plan',{plan:shuffle()});
   else{const card=g.players[g.turn].plan[g.players[g.turn].used];assert(card);const moves=g.board.filter(p=>p.side===g.turn).flatMap(p=>legal(g.board,p,card).map(dest=>({piece:p.id,dest})));
    if(moves.length)applyAction(g,g.turn,'move',pick(moves));else applyAction(g,g.turn,'pass');}
   assert.equal(new Set(g.board.map(p=>p.pos)).size,g.board.length);assert(g.board.every(p=>p.pos>=0&&p.pos<CELLS));
   if(g.phase!=='over')for(const s of [0,1]){const o=view(g,s).players[1-s];assert(o.plan.every((c,j)=>j<=o.used?c:c===null));}
  }
  if(g.phase==='over')ended++;
 }
 assert.equal(ended,500);assert.equal(Object.keys(cards).length,5);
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
