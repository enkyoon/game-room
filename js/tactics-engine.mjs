const CENTER=24, TURN_MS=60000, MAX_TURNS=100;
function randomInt(n){return Math.floor(Math.random()*n);}
export const cards={
  step:{name:'전진',desc:'직선 한 칸',offsets:[[1,0],[-1,0],[0,1],[0,-1]]},
  diagonal:{name:'사선',desc:'대각선 한 칸',offsets:[[1,1],[-1,1],[1,-1],[-1,-1]]},
  dash:{name:'돌진',desc:'직선 최대 세 칸 · 장애물 통과 불가',offsets:[1,2,3].flatMap(n=>[[n,0],[-n,0],[0,n],[0,-n]]),slide:true},
  leap:{name:'도약',desc:'대각선 두 칸 · 말 뛰어넘기',offsets:[[2,2],[-2,2],[2,-2],[-2,-2]]},
  hook:{name:'갈고리',desc:'직선 두 칸 후 옆 한 칸 · 말 뛰어넘기',offsets:[[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[-1,2],[1,-2],[-1,-2]]},
  vault:{name:'장벽',desc:'직선 정확히 두 칸 · 말 뛰어넘기',offsets:[[2,0],[-2,0],[0,2],[0,-2]]}
};
function fail(msg,status=400){throw Object.assign(new Error(msg),{status});}
export function player(name){return {name:String(name||'플레이어').trim().slice(0,16)||'플레이어',queue:[],ready:false};}
export function makeBoard(){return [0,1].flatMap(side=>[1,2,3,4,5].map((col,i)=>({id:side+'-'+i,side,kind:i===2?'king':'soldier',pos:(side===0?6:0)*7+col}))); }
export function legal(board,p,card){if(!p||!cards[card])return [];const r=Math.floor(p.pos/7),c=p.pos%7;
 return cards[card].offsets.flatMap(([dx,dy])=>{const x=c+dx,y=r+dy;if(x<0||x>=7||y<0||y>=7)return [];const dest=y*7+x;if(board.some(q=>q.pos===dest&&q.side===p.side))return [];
 if(cards[card].slide){const dist=Math.max(Math.abs(dx),Math.abs(dy));for(let i=1;i<dist;i++)if(board.some(q=>q.pos===(r+Math.sign(dy)*i)*7+c+Math.sign(dx)*i))return [];}
 return [dest];});}
function log(g,s){g.log=[s,...g.log].slice(0,12);}
function startTurn(g){g.phase=g.players[g.turn].queue.length?'play':'plan';g.deadline=Date.now()+TURN_MS;}
function finish(g,winner,reason){g.phase='over';g.winner=winner;g.reason=reason;g.deadline=null;log(g,reason);}
function advance(g){const side=g.turn;
 const holder=g.board.find(p=>p.pos===CENTER);
 for(let i=0;i<2;i++){if(holder?.side!==i)g.hold[i]=0;else if(side===i)g.hold[i]++;}
 if(g.hold[side]>=3){finish(g,side,'중앙 거점 3턴 점령');return;}
 g.turns++;
 if(g.turns>=MAX_TURNS){const score=[0,1].map(s=>g.board.filter(p=>p.side===s).length*10+g.hold[s]);finish(g,score[0]===score[1]?null:score[0]>score[1]?0:1,'100턴 종료 · 잔여 말 및 거점 점수 판정');return;}
 g.turn=1-side;startTurn(g);
}
export function reset(g){g.board=makeBoard();g.turn=randomInt(2);g.phase='setup';g.deadline=null;g.hold=[0,0];g.turns=0;g.log=[];g.winner=null;g.reason='';g.rematch=[false,false];for(const p of g.players){p.queue=[];p.ready=false;}}
export function checkTime(g){if(!g.deadline||Date.now()<g.deadline)return;
 const p=g.players[g.turn];if(g.phase==='plan'){const pool=Object.keys(cards);p.queue=Array.from({length:3},()=>pool.splice(randomInt(pool.length),1)[0]);g.phase='play';g.deadline=Date.now()+TURN_MS;log(g,p.name+' · 시간 초과로 자동 카드 편성');}
 else if(g.phase==='play'){p.queue.shift();log(g,p.name+' · 시간 초과');advance(g);}}
export function view(g,side){checkTime(g);return {code:g.code,side,phase:g.phase,turn:g.turn,board:g.board.map(p=>({...p})),hold:[...g.hold],turns:g.turns,deadline:g.deadline,serverNow:Date.now(),winner:g.winner,reason:g.reason,log:[...g.log],rematch:[...g.rematch],players:g.players.map((p,i)=>({name:p.name,ready:p.ready,queue:i===side?[...p.queue]:p.queue.map((c,j)=>j===0&&g.phase!=='setup'?c:null)})),cards};}

export function applyAction(g,s,action,b={}){
 checkTime(g);const p=g.players[s];if(!p||g.players.length!==2)fail('두 사람이 입장해야 합니다.');
 if(action==='plan'){
  if(!((g.phase==='setup'&&!p.ready)||(g.phase==='plan'&&g.turn===s)))fail('지금은 카드를 편성할 수 없습니다.');
  if(!Array.isArray(b.queue)||b.queue.length!==3||new Set(b.queue).size!==3||b.queue.some(c=>!Object.hasOwn(cards,c)))fail('서로 다른 카드 세 장을 선택하세요.');
  p.queue=[...b.queue];p.ready=true;if(g.phase==='setup'){if(g.players.every(p=>p.ready))startTurn(g);}else startTurn(g);
 }else if(action==='move'){
  if(g.phase!=='play'||g.turn!==s)fail('현재 이동할 차례가 아닙니다.');
  const piece=g.board.find(q=>q.id===b.piece&&q.side===s);if(!legal(g.board,piece,p.queue[0]).includes(b.dest))fail('이동할 수 없는 위치입니다.');
  const victim=g.board.find(q=>q.pos===b.dest);if(victim)g.board=g.board.filter(q=>q.id!==victim.id);
  const prev=piece.pos;piece.pos=b.dest;log(g,p.name+' · '+cards[p.queue.shift()].name+' '+String.fromCharCode(65+prev%7)+(Math.floor(prev/7)+1)+' → '+String.fromCharCode(65+b.dest%7)+(Math.floor(b.dest/7)+1)+(victim?' · 포획':''));
  if(victim?.kind==='king')finish(g,s,'상대 지휘관 포획');else advance(g);
 }else if(action==='pass'){
  if(g.phase!=='play'||g.turn!==s)fail('현재 차례가 아닙니다.');
  if(g.board.some(q=>q.side===s&&legal(g.board,q,p.queue[0]).length))fail('이동할 수 있는 말이 있습니다.');
  log(g,p.name+' · 이동 불가');p.queue.shift();advance(g);
 }else if(action==='rematch'){
  if(g.phase!=='over')fail('종료된 게임에서만 가능합니다.');g.rematch[s]=true;if(g.rematch.every(Boolean))reset(g);
 }else fail('알 수 없는 명령입니다.',404);

 return view(g,s);
}

export function createRoom(code,name){const g={code:String(code),players:[player(name)]};reset(g);g.phase='lobby';return g;}
export function joinRoom(g,name){if(g.players.length>=2)fail('이미 두 명이 입장했습니다.',409);g.players.push(player(name));reset(g);return g;}
