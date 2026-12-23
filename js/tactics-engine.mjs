// 전술 명령 규칙 엔진. 브라우저(방장), HTTP 서버, 테스트가 함께 사용한다.
export const COLS=5, ROWS=6, CELLS=COLS*ROWS, TURN_MS=90000;
// 첫 편성에서 고르는 카드 수(선공/후공). 이후 재배치부터는 두 사람 모두 FULL_CARDS장.
export const FULL_CARDS=5, FIRST_CARDS=5, SECOND_CARDS=4;
// 큰 말의 시작 칸. 0번 플레이어는 맨 아래 줄, 1번 플레이어는 맨 윗줄 가운데.
export const HOMES=[27,2];

const STRAIGHT=[[1,0],[-1,0],[0,1],[0,-1]], DIAGONAL=[[1,1],[-1,1],[1,-1],[-1,-1]];
const times=(list,n)=>list.map(([x,y])=>[x*n,y*n]);
// offsets의 칸에 바로 도착한다. 사이에 있는 말은 이동을 막지 않는다.
export const cards={
  mouse:{name:'쥐',icon:'🐁',desc:'상하좌우 한 칸',offsets:STRAIGHT},
  monkey:{name:'원숭이',icon:'🐒',desc:'상하좌우와 대각선 한 칸',offsets:[...STRAIGHT,...DIAGONAL]},
  elephant:{name:'코끼리',icon:'🐘',desc:'대각선 한 칸 또는 두 칸',offsets:[...DIAGONAL,...times(DIAGONAL,2)]},
  giraffe:{name:'기린',icon:'🦒',desc:'상하좌우로 정확히 두 칸',offsets:times(STRAIGHT,2)},
  horse:{name:'말',icon:'🐎',desc:'직선 두 칸 뒤 옆으로 한 칸',offsets:[[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[-1,2],[1,-2],[-1,-2]]}
};

const randomInt=n=>Math.floor(Math.random()*n);
function fail(msg,status=400){throw Object.assign(new Error(msg),{status});}
export function player(name){return {name:String(name||'플레이어').trim().slice(0,16)||'플레이어',plan:[],used:0,ready:false};}

// 키보드 방향키 모양: 큰 말이 ↓ 자리, 작은 말이 ← ↑ → 자리
export function makeBoard(){
  return HOMES.flatMap((home,side)=>{
    const front=side===0?-COLS:COLS;
    return [['king',home],['pawn',home-1],['pawn',home+front],['pawn',home+1]].map(([kind,pos],i)=>({id:side+'-'+i,side,kind,pos}));
  });
}

export function legal(board,piece,card){
  if(!piece||!Object.hasOwn(cards,card??''))return [];
  const row=Math.floor(piece.pos/COLS),col=piece.pos%COLS;
  return cards[card].offsets.flatMap(([dx,dy])=>{
    const x=col+dx,y=row+dy;
    if(x<0||x>=COLS||y<0||y>=ROWS)return [];
    const dest=y*COLS+x;
    return board.some(q=>q.pos===dest&&q.side===piece.side)?[]:[dest];
  });
}

const currentCard=(g,side)=>g.players[side].plan[g.players[side].used];
const planSize=(g,side)=>g.phase!=='setup'&&g.phase!=='lobby'?FULL_CARDS:side===g.first?FIRST_CARDS:SECOND_CARDS;
const allMoves=(g,side)=>g.board.filter(p=>p.side===side).flatMap(p=>legal(g.board,p,currentCard(g,side)).map(dest=>({piece:p.id,dest})));
function log(g,text){g.log=[text,...g.log].slice(0,12);}
function enter(g,phase){g.phase=phase;g.deadline=Date.now()+TURN_MS;}
function finish(g,winner,reason){g.phase='over';g.winner=winner;g.reason=reason;g.deadline=null;log(g,reason);}

// 카드 한 장을 다 쓴 뒤: 마지막 카드였다면 상대 차례가 되기 전에 바로 재배치한다.
function spendCard(g){
  const p=g.players[g.turn];p.used++;g.turns++;
  if(p.used>=p.plan.length)enter(g,'plan');
  else nextTurn(g);
}
function nextTurn(g){g.turn=1-g.turn;enter(g,'play');}

function movePiece(g,{piece:id,dest}){
  const side=g.turn,piece=g.board.find(p=>p.id===id&&p.side===side),card=currentCard(g,side);
  if(!legal(g.board,piece,card).includes(dest))fail('이동할 수 없는 위치입니다.');
  const victim=g.board.find(p=>p.pos===dest);
  if(victim)g.board=g.board.filter(p=>p!==victim);
  g.last={side,from:piece.pos,to:dest};piece.pos=dest;
  const forced=g.phase==='penalty'?' (시간 초과로 상대가 이동)':'';
  log(g,g.players[side].name+' · '+cards[card].name+' · '+(piece.kind==='king'?'큰 말':'작은 말')+' 이동'+(victim?' · 상대 말 잡음':'')+forced);
  if(victim?.kind==='king'){g.players[side].used++;finish(g,side,'상대 큰 말을 잡았습니다.');}
  else if(piece.kind==='king'&&dest===HOMES[1-side]){g.players[side].used++;finish(g,side,'큰 말이 상대 큰 말의 시작 칸에 도착했습니다.');}
  else spendCard(g);
}
function setPlan(g,side,plan){
  const p=g.players[side];p.plan=[...plan];p.used=0;p.ready=true;
  if(g.phase==='setup'){if(g.players.every(q=>q.ready)){g.turn=g.first;enter(g,'play');}}
  else nextTurn(g);
}

export function reset(g){
  g.board=makeBoard();g.first=randomInt(2);g.turn=g.first;g.phase='setup';g.deadline=null;g.turns=0;g.last=null;g.log=[];g.winner=null;g.reason='';g.rematch=[false,false];
  for(const p of g.players){p.plan=[];p.used=0;p.ready=false;}
}
export function createRoom(code,name){const g={code:String(code),players:[player(name)]};reset(g);g.phase='lobby';return g;}
export function joinRoom(g,name){if(g.players.length>=2)fail('이미 두 명이 입장했습니다.',409);g.players.push(player(name));reset(g);return g;}

export function checkTime(g){
  if(!g.deadline||Date.now()<g.deadline)return;
  const p=g.players[g.turn];
  if(g.phase==='plan'){
    const pool=Object.keys(cards);
    log(g,p.name+' · 시간 초과로 카드 자동 배치');
    setPlan(g,g.turn,Array.from({length:FULL_CARDS},()=>pool.splice(randomInt(pool.length),1)[0]));
    return;
  }
  const moves=allMoves(g,g.turn);
  if(!moves.length){log(g,p.name+' · 움직일 수 있는 말 없음');spendCard(g);}
  // 90초 안에 못 두면 상대가 그 카드로 대신 움직인다.
  else if(g.phase==='play'){log(g,p.name+' · 시간 초과');enter(g,'penalty');}
  else movePiece(g,moves[randomInt(moves.length)]);
}

// 상대 카드는 이미 쓴 카드와 지금 공개된 한 장만 보낸다.
export function view(g,side){
  checkTime(g);
  const open=(i,j)=>i===side||(!['lobby','setup'].includes(g.phase)&&j<=g.players[i].used);
  return {
    code:g.code,side,phase:g.phase,first:g.first,turn:g.turn,turns:g.turns,board:g.board.map(p=>({...p})),last:g.last&&{...g.last},
    deadline:g.deadline,serverNow:Date.now(),winner:g.winner,reason:g.reason,log:[...g.log],rematch:[...g.rematch],
    players:g.players.map((p,i)=>({name:p.name,ready:p.ready,need:planSize(g,i),used:p.used,plan:p.plan.map((c,j)=>open(i,j)?c:null)})),cards
  };
}

export function applyAction(g,s,action,b={}){
  checkTime(g);
  const p=g.players[s];
  if(!p||g.players.length!==2)fail('두 사람이 입장해야 합니다.');
  if(action==='plan'){
    if(!((g.phase==='setup'&&!p.ready)||(g.phase==='plan'&&g.turn===s)))fail('지금은 카드를 배치할 수 없습니다.');
    const need=planSize(g,s),plan=b.plan;
    if(!Array.isArray(plan)||plan.length!==need||new Set(plan).size!==need||plan.some(c=>typeof c!=='string'||!Object.hasOwn(cards,c)))fail('서로 다른 카드 '+need+'장을 순서대로 놓으세요.');
    setPlan(g,s,plan);
  }else if(action==='move'){
    const mover=g.phase==='play'?g.turn:g.phase==='penalty'?1-g.turn:null;
    if(mover!==s)fail('현재 이동할 차례가 아닙니다.');
    movePiece(g,b);
  }else if(action==='pass'){
    if(g.phase!=='play'||g.turn!==s)fail('현재 차례가 아닙니다.');
    if(allMoves(g,s).length)fail('이동할 수 있는 말이 있습니다.');
    log(g,p.name+' · 움직일 수 있는 말 없음');spendCard(g);
  }else if(action==='rematch'){
    if(g.phase!=='over')fail('종료된 게임에서만 가능합니다.');
    g.rematch[s]=true;if(g.rematch.every(Boolean))reset(g);
  }else fail('알 수 없는 명령입니다.',404);
  return view(g,s);
}
