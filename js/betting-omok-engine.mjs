// 독자적인 3칸 경매 오목. 브라우저와 테스트가 동일한 순수 엔진을 사용한다.
export const SIZE=15, MAX_ROUNDS=45, BASE_POINTS=12, CARRY_CAP=4;
export const CHOOSE_MS=30000, BID_MS=45000;
// 3칸이 2×2 구역 안에 들어가는 ㄱ자 형태. 직선 모드는 승인 후 선택 가능.
export const ALLOW_STRAIGHT=false;
const directions=[[1,0],[0,1],[1,1],[1,-1]];
const fail=msg=>{throw new Error(msg);};
const player=name=>({name:String(name||'플레이어').trim().slice(0,16)||'플레이어',points:BASE_POINTS,bid:null});
const rc=i=>[Math.floor(i/SIZE),i%SIZE];
const inside=(r,c)=>r>=0&&r<SIZE&&c>=0&&c<SIZE;
const empty=(board,i)=>Number.isInteger(i)&&i>=0&&i<board.length&&board[i]===null;
const canonical=cells=>[...cells].sort((a,b)=>a-b);
const patterns=[];
for(let r=0;r<SIZE-1;r++)for(let c=0;c<SIZE-1;c++){
 const square=[r*SIZE+c,r*SIZE+c+1,(r+1)*SIZE+c,(r+1)*SIZE+c+1];
 for(let skip=0;skip<4;skip++)patterns.push(square.filter((_,j)=>j!==skip));
}
if(ALLOW_STRAIGHT)for(let r=0;r<SIZE;r++)for(let c=0;c<SIZE;c++)for(const [dr,dc] of directions){
 if(inside(r+2*dr,c+2*dc))patterns.push(canonical([0,1,2].map(k=>(r+k*dr)*SIZE+c+k*dc)));
}
export function candidatePatterns(board,partial=[]){
 if(!Array.isArray(partial)||partial.length>3||new Set(partial).size!==partial.length||partial.some(i=>!empty(board,i)))return [];
 return patterns.filter(p=>partial.every(i=>p.includes(i))&&p.every(i=>empty(board,i)));
}
export function validateCells(board,cells){return Array.isArray(cells)&&cells.length===3&&candidatePatterns(board,cells).length>0;}
export function winningLines(board,side){
 const lines=[];
 for(let i=0;i<board.length;i++){if(board[i]!==side)continue;const [r,c]=rc(i);
  for(const [dr,dc] of directions){const pr=r-dr,pc=c-dc;if(inside(pr,pc)&&board[pr*SIZE+pc]===side)continue;const run=[];let rr=r,cc=c;
   while(inside(rr,cc)&&board[rr*SIZE+cc]===side){run.push(rr*SIZE+cc);rr+=dr;cc+=dc;}if(run.length>=5)lines.push(run);
  }
 }return lines;
}
function reset(g,now=Date.now(),first=Math.random()<.5?0:1){
 g.board=Array(SIZE*SIZE).fill(null);g.round=1;g.chooser=first;g.phase='choose';g.deadline=now+CHOOSE_MS;g.cells=[];g.last=null;g.result=null;g.rematch=[false,false];g.log=[];g.players.forEach(p=>{p.points=BASE_POINTS;p.bid=null;});
}
export function createRoom(code,name){const g={code:String(code),players:[player(name)]};reset(g);g.phase='lobby';g.deadline=null;return g;}
export function joinRoom(g,name,now=Date.now()){if(g.players.length!==1||g.phase!=='lobby')fail('이미 두 명이 입장했습니다.');g.players.push(player(name));reset(g,now);return g;}
function log(g,item){g.log=[item,...g.log].slice(0,8);}
function choose(g,cells,now){if(!validateCells(g.board,cells))fail('비어 있는 ㄱ자 모양 세 칸을 선택하세요.');g.cells=canonical(cells);g.phase='bid';g.deadline=now+BID_MS;g.players.forEach(p=>p.bid=null);}
function finish(g,winner,reason,lines=[[],[]]){g.phase='over';g.deadline=null;g.result={winner,reason,lines};}
function resolve(g,now){
 const bids=g.players.map(p=>[...p.bid]);
 // B 위치 동점은 선택자, A/C 위치 동점은 반대 플레이어. 0:0도 동일.
 const priority=[1-g.chooser,g.chooser,1-g.chooser];
 const winners=g.cells.map((cell,i)=>{const s=bids[0][i]===bids[1][i]?priority[i]:bids[0][i]>bids[1][i]?0:1;g.board[cell]=s;return s;});
 const spent=bids.map(a=>a.reduce((x,y)=>x+y,0));g.players.forEach((p,i)=>p.points-=spent[i]);
 g.last={round:g.round,cells:[...g.cells],bids,winners,spent,priority};
 log(g,{round:g.round,spent,wins:winners.filter(x=>x===0).length});
 const lines=[winningLines(g.board,0),winningLines(g.board,1)];
 if(lines[0].length||lines[1].length){finish(g,lines[0].length&&lines[1].length?null:lines[0].length?0:1,lines[0].length&&lines[1].length?'양쪽이 동시에 오목을 완성했습니다.':'오목 완성',lines);return;}
 if(g.round>=MAX_ROUNDS||candidatePatterns(g.board).length===0){finish(g,null,g.round>=MAX_ROUNDS?'최대 라운드 도달':'더 이상 선택할 수 있는 세 칸이 없습니다.');return;}
 g.players.forEach(p=>{p.points=BASE_POINTS+Math.min(CARRY_CAP,p.points);p.bid=null;});
 g.round++;g.chooser=1-g.chooser;g.cells=[];g.phase='choose';g.deadline=now+CHOOSE_MS;
}
export function checkTime(g,now=Date.now()){
 if(!g.deadline||now<g.deadline)return false;
 if(g.phase==='choose'){const available=candidatePatterns(g.board);if(!available.length)finish(g,null,'선택할 수 있는 빈 칸이 없습니다.');else choose(g,available[Math.floor(Math.random()*available.length)],now);}
 else if(g.phase==='bid'){g.players.forEach(p=>{if(p.bid===null)p.bid=[0,0,0];});resolve(g,now);}else return false;return true;
}
export function applyAction(g,side,action,data={},now=Date.now()){
 checkTime(g,now);if(![0,1].includes(side)||g.players.length!==2)fail('두 사람이 입장해야 합니다.');
 const p=g.players[side];
 if(action==='choose'){if(g.phase!=='choose'||side!==g.chooser)fail('현재 위치 선택 차례가 아닙니다.');if(data.round!==g.round)fail('이미 진행된 라운드입니다.');choose(g,data.cells,now);}
 else if(action==='bid'){if(g.phase!=='bid'||p.bid!==null)fail('지금은 포인트를 확정할 수 없습니다.');if(data.round!==g.round)fail('이미 진행된 라운드입니다.');const a=data.bid;if(!Array.isArray(a)||a.length!==3||a.some(n=>!Number.isInteger(n)||n<0)||a.reduce((x,y)=>x+y,0)>p.points)fail('보유 포인트 이내에서 정수로 배분하세요.');p.bid=[...a];if(g.players.every(x=>x.bid!==null))resolve(g,now);}
 else if(action==='rematch'){if(g.phase!=='over')fail('게임 종료 후에만 재대전할 수 있습니다.');g.rematch[side]=true;if(g.rematch.every(Boolean))reset(g,now,1-g.chooser);}
 else fail('잘못된 명령입니다.');
 return view(g,side,now);
}
export function view(g,side,now=Date.now()){
 return {code:g.code,side,phase:g.phase,round:g.round,chooser:g.chooser,deadline:g.deadline,serverNow:now,board:[...g.board],cells:[...g.cells],players:g.players.map((p,i)=>({name:p.name,points:p.points,submitted:p.bid!==null,bid:i===side&&p.bid?[...p.bid]:null})),last:g.last?structuredClone(g.last):null,result:g.result?structuredClone(g.result):null,rematch:[...g.rematch],log:structuredClone(g.log)};
}
