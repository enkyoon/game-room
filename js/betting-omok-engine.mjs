// 독자적인 3칸 경매 오목. 브라우저와 테스트가 동일한 순수 엔진을 사용한다.
export const SIZE=15, MAX_ROUNDS=45, BASE_POINTS=10, MIN_BID=1;
export const CHOOSE_MS=30000, BID_MS=45000;
// 후보 3칸은 반드시 한 줄로 이웃해야 한다. 가로·세로·양쪽 대각선 모두 가능.
// 다음 라운드 포인트: 새로 받는 10P + 남은 포인트의 절반(소수점 버림).
export const pointsAfter=left=>BASE_POINTS+Math.floor(left/2);
const directions=[[1,0],[0,1],[1,1],[1,-1]];
const fail=msg=>{throw new Error(msg);};
const player=name=>({name:String(name||'플레이어').trim().slice(0,16)||'플레이어',points:BASE_POINTS,bid:null});
const rc=i=>[Math.floor(i/SIZE),i%SIZE];
const inside=(r,c)=>r>=0&&r<SIZE&&c>=0&&c<SIZE;
const empty=(board,i)=>Number.isInteger(i)&&i>=0&&i<board.length&&board[i]===null;
const canonical=cells=>[...cells].sort((a,b)=>a-b);
const patterns=[];
for(let r=0;r<SIZE;r++)for(let c=0;c<SIZE;c++)for(const [dr,dc] of directions){
 if(inside(r+2*dr,c+2*dc))patterns.push(canonical([0,1,2].map(k=>(r+k*dr)*SIZE+c+k*dc)));
}
export function candidatePatterns(board,partial=[]){
 if(!Array.isArray(partial)||partial.length>3||new Set(partial).size!==partial.length||partial.some(i=>!empty(board,i)))return [];
 return patterns.filter(p=>partial.every(i=>p.includes(i))&&p.every(i=>empty(board,i)));
}
export function validateCells(board,cells){return Array.isArray(cells)&&cells.length===3&&candidatePatterns(board,cells).length>0;}
// 정확히 5개만 오목이다. 6개 이상 이어진 줄은 승리로 치지 않는다.
export function winningLines(board,side){
 const lines=[];
 for(let i=0;i<board.length;i++){if(board[i]!==side)continue;const [r,c]=rc(i);
  for(const [dr,dc] of directions){const pr=r-dr,pc=c-dc;if(inside(pr,pc)&&board[pr*SIZE+pc]===side)continue;const run=[];let rr=r,cc=c;
   while(inside(rr,cc)&&board[rr*SIZE+cc]===side){run.push(rr*SIZE+cc);rr+=dr;cc+=dc;}if(run.length===5)lines.push(run);
  }
 }return lines;
}
function reset(g,now=Date.now(),first=Math.random()<.5?0:1){
 g.board=Array(SIZE*SIZE).fill(null);g.round=1;g.chooser=first;g.phase='choose';g.deadline=now+CHOOSE_MS;g.cells=[];g.last=null;g.result=null;g.rematch=[false,false];g.log=[];g.players.forEach(p=>{p.points=BASE_POINTS;p.bid=null;});
}
export function createRoom(code,name){const g={code:String(code),players:[player(name)]};reset(g);g.phase='lobby';g.deadline=null;return g;}
export function joinRoom(g,name,now=Date.now()){if(g.players.length!==1||g.phase!=='lobby')fail('이미 두 명이 입장했습니다.');g.players.push(player(name));reset(g,now);return g;}
function log(g,item){g.log=[item,...g.log].slice(0,8);}
function choose(g,cells,now){if(!validateCells(g.board,cells))fail('한 줄로 나란히 이어진 빈 세 칸을 선택하세요.');g.cells=canonical(cells);g.phase='bid';g.deadline=now+BID_MS;g.players.forEach(p=>p.bid=null);}
function finish(g,winner,reason,lines=[[],[]]){g.phase='over';g.deadline=null;g.result={winner,reason,lines};}
function resolve(g,now){
 const bids=g.players.map(p=>[...p.bid]);
 // 동점인 칸은 모두 다음 턴 플레이어(이번에 위치를 고르지 않은 사람)가 가져간다.
 const next=1-g.chooser;
 const winners=g.cells.map((cell,i)=>{const s=bids[0][i]===bids[1][i]?next:bids[0][i]>bids[1][i]?0:1;g.board[cell]=s;return s;});
 const spent=bids.map(a=>a.reduce((x,y)=>x+y,0));g.players.forEach((p,i)=>p.points-=spent[i]);
 g.last={round:g.round,cells:[...g.cells],bids,winners};
 log(g,{round:g.round,wins:winners.filter(x=>x===0).length});
 const lines=[winningLines(g.board,0),winningLines(g.board,1)];
 if(lines[0].length||lines[1].length){finish(g,lines[0].length&&lines[1].length?null:lines[0].length?0:1,lines[0].length&&lines[1].length?'양쪽이 동시에 오목을 완성했습니다.':'오목 완성',lines);return;}
 if(g.round>=MAX_ROUNDS||candidatePatterns(g.board).length===0){finish(g,null,g.round>=MAX_ROUNDS?'최대 라운드 도달':'더 이상 선택할 수 있는 세 칸이 없습니다.');return;}
 g.players.forEach(p=>{p.points=pointsAfter(p.points);p.bid=null;});
 g.round++;g.chooser=1-g.chooser;g.cells=[];g.phase='choose';g.deadline=now+CHOOSE_MS;
}
export function checkTime(g,now=Date.now()){
 if(!g.deadline||now<g.deadline)return false;
 if(g.phase==='choose'){const available=candidatePatterns(g.board);if(!available.length)finish(g,null,'선택할 수 있는 빈 칸이 없습니다.');else choose(g,available[Math.floor(Math.random()*available.length)],now);}
 else if(g.phase==='bid'){const late=[0,1].filter(i=>g.players[i].bid===null);if(late.length===2)finish(g,null,'두 사람 모두 시간 안에 배팅하지 않았습니다.');else finish(g,1-late[0],g.players[late[0]].name+'님이 시간 안에 배팅하지 않았습니다.');}else return false;return true;
}
export function applyAction(g,side,action,data={},now=Date.now()){
 checkTime(g,now);if(![0,1].includes(side)||g.players.length!==2)fail('두 사람이 입장해야 합니다.');
 const p=g.players[side];
 if(action==='choose'){if(g.phase!=='choose'||side!==g.chooser)fail('현재 위치 선택 차례가 아닙니다.');if(data.round!==g.round)fail('이미 진행된 라운드입니다.');choose(g,data.cells,now);}
 else if(action==='bid'){if(g.phase!=='bid'||p.bid!==null)fail('지금은 포인트를 확정할 수 없습니다.');if(data.round!==g.round)fail('이미 진행된 라운드입니다.');const a=data.bid;if(!Array.isArray(a)||a.length!==3||a.some(n=>!Number.isInteger(n)||n<MIN_BID)||a.reduce((x,y)=>x+y,0)>p.points)fail('칸마다 최소 1P씩, 보유 포인트 이내에서 배분하세요.');p.bid=[...a];if(g.players.every(x=>x.bid!==null))resolve(g,now);}
 else if(action==='rematch'){if(g.phase!=='over')fail('게임 종료 후에만 재대전할 수 있습니다.');g.rematch[side]=true;if(g.rematch.every(Boolean))reset(g,now,1-g.chooser);}
 else fail('잘못된 명령입니다.');
 return view(g,side,now);
}
// 상대의 배팅 숫자와 보유 포인트는 라운드·게임이 끝난 뒤에도 넣지 않는다.
export function view(g,side,now=Date.now()){
 return {code:g.code,side,phase:g.phase,round:g.round,chooser:g.chooser,deadline:g.deadline,serverNow:now,board:[...g.board],cells:[...g.cells],players:g.players.map((p,i)=>({name:p.name,points:i===side?p.points:null,submitted:p.bid!==null,bid:i===side&&p.bid?[...p.bid]:null})),last:g.last?{round:g.last.round,cells:[...g.last.cells],winners:[...g.last.winners],bid:[...g.last.bids[side]]}:null,result:g.result?structuredClone(g.result):null,rematch:[...g.rematch],log:structuredClone(g.log)};
}
