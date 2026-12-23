import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,joinRoom,applyAction,checkTime,view,validateCells,winningLines,SIZE} from '../js/betting-omok-engine.mjs';
const shape=[0,1,2];
const newGame=()=>joinRoom(createRoom('123456','A'),'B',1000);
test('후보 위치 검증: 한 줄로 이웃한 빈 칸 3개만 허용',()=>{
 const g=newGame(),at=(r,c)=>r*SIZE+c;
 assert(validateCells(g.board,shape),'가로');
 assert(validateCells(g.board,[at(4,7),at(5,7),at(6,7)]),'세로');
 assert(validateCells(g.board,[at(4,4),at(5,5),at(6,6)]),'오른쪽 아래 대각선');
 assert(validateCells(g.board,[at(4,8),at(5,7),at(6,6)]),'왼쪽 아래 대각선');
 assert(validateCells(g.board,[2,0,1]),'고르는 순서는 상관없음');
 assert(!validateCells(g.board,[0,1,SIZE]),'ㄱ자');
 assert(!validateCells(g.board,[0,1,3]),'떨어진 칸');
 assert(!validateCells(g.board,[at(4,4),at(5,5),at(6,5)]),'꺾인 대각선');
 assert(!validateCells(g.board,[0,0,1]),'중복');
 assert(!validateCells(g.board,[13,14,15]),'가로 행 경계');
 assert(!validateCells(g.board,[at(0,13),at(1,14),at(3,0)]),'대각선 행 경계');
 g.board[0]=0;assert(!validateCells(g.board,shape),'이미 돌이 있는 칸');
});
test('세 칸 동시 배치: 차례, 배팅 한도, 비공개, 동점은 다음 플레이어, 절반 이월',()=>{
 const g=newGame(),c=g.chooser,o=1-c;
 assert.throws(()=>applyAction(g,o,'choose',{round:1,cells:shape},1001),/차례/);
 applyAction(g,c,'choose',{round:1,cells:shape},1001);
 assert.throws(()=>applyAction(g,c,'bid',{round:1,bid:[9,1,1]},1002),/보유/);
 assert.throws(()=>applyAction(g,c,'bid',{round:1,bid:[4,2,0]},1002),/최소 1P/);
 applyAction(g,c,'bid',{round:1,bid:[4,2,1]},1002);
 assert.equal(view(g,o).players[c].points,null);assert.equal(view(g,o).players[o].points,10);
 assert.equal(view(g,o).players[c].bid,null);assert.equal(view(g,o).players[c].submitted,true);
 assert.equal(g.board.filter(x=>x!==null).length,0);
 applyAction(g,o,'bid',{round:1,bid:[4,2,3]},1003);
 assert.deepEqual(shape.map(i=>g.board[i]),[o,o,o]);assert.equal(g.round,2);assert.equal(g.chooser,o);assert.equal(g.players[c].points,11);assert.equal(g.players[o].points,10);
 assert.equal(g.last.round,1);assert.deepEqual(g.last.winners,[o,o,o]);
 const seen=view(g,o);assert.deepEqual(seen.last,{round:1,cells:shape,winners:[o,o,o],bid:[4,2,3]});assert.equal(seen.players[c].points,null);assert(!JSON.stringify(seen).includes('spent'));
 assert.throws(()=>applyAction(g,o,'choose',{round:1,cells:[3,4,5]},1004),/라운드/);
});
test('동점이 아닌 칸은 선택자도 획득',()=>{
 const g=newGame(),c=g.chooser,o=1-c;applyAction(g,c,'choose',{round:1,cells:shape},1001);
 applyAction(g,c,'bid',{round:1,bid:[1,5,1]},1002);applyAction(g,o,'bid',{round:1,bid:[1,4,1]},1003);
 assert.deepEqual(g.last.winners,[o,c,o]);assert.equal(g.players[c].points,11);assert.equal(g.players[o].points,12);
});
test('위치 선택 시간 초과는 자동 선택, 배팅 시간 초과는 패배',()=>{
 const g=newGame();assert(checkTime(g,g.deadline));assert.equal(g.phase,'bid');assert.equal(g.cells.length,3);
 assert(checkTime(g,g.deadline));assert.equal(g.phase,'over');assert.equal(g.result.winner,null,'둘 다 미제출이면 무승부');
 for(const side of [0,1]){const h=newGame();applyAction(h,h.chooser,'choose',{round:1,cells:shape},1001);applyAction(h,side,'bid',{round:1,bid:[1,1,1]},1002);assert(checkTime(h,h.deadline));assert.equal(h.phase,'over');assert.equal(h.result.winner,side);}
});
test('동시에 놓인 돌로 오목 승리 및 재대전',()=>{
 const g=newGame();[0,1,2,3].forEach(i=>g.board[i]=0); const c=g.chooser;
 applyAction(g,c,'choose',{round:1,cells:[4,5,6]},1001);
 applyAction(g,0,'bid',{round:1,bid:[6,1,1]},1002);applyAction(g,1,'bid',{round:1,bid:[1,2,2]},1003);
 assert.equal(g.phase,'over');assert.equal(g.result.winner,0);assert.equal(winningLines(g.board,0).length,1);
 applyAction(g,0,'rematch',{},1004);assert.equal(g.phase,'over');applyAction(g,1,'rematch',{},1005);
 assert.equal(g.phase,'choose');assert.equal(g.round,1);assert(g.board.every(v=>v===null));
});
test('6개가 이어지면 승리하지 않고 계속 진행',()=>{
 const g=newGame();[0,1,2,3].forEach(i=>g.board[i]=0);applyAction(g,g.chooser,'choose',{round:1,cells:[4,5,6]},1001);
 applyAction(g,0,'bid',{round:1,bid:[4,4,1]},1002);applyAction(g,1,'bid',{round:1,bid:[1,1,2]},1003);
 assert.equal(g.phase,'choose');assert.equal(g.result,null);assert.equal(g.round,2);
});
test('정확히 5개만 감지: 6개 이상 제외, 대각선, 행 경계',()=>{const board=Array(SIZE*SIZE).fill(null);for(let i=0;i<5;i++)board[SIZE*i+i]=1;assert.equal(winningLines(board,1)[0].length,5);board[SIZE*5+5]=1;assert.equal(winningLines(board,1).length,0);board.fill(null);[13,14,15,16,17].forEach(i=>board[i]=0);assert.equal(winningLines(board,0).length,0);});
test('같은 라운드에 양쪽 오목 완성 시 무승부',()=>{
 const g=newGame();[0,1,2,3].forEach(i=>g.board[i]=0);[5,20,35,50].forEach(i=>g.board[i]=1);
 // A=4는 흑 행을 닫고, C=20은 이미 차있으므로 5열의 기존 돌을 1~4행으로 옮긴다.
 g.board[5]=null;g.board[65]=1;
 // 다섯 번째 백돌은 5 (첫 행). A=4, B=5, C=6의 가로 직선.
 applyAction(g,g.chooser,'choose',{round:1,cells:[4,5,6]},1001);
 applyAction(g,0,'bid',{round:1,bid:[6,1,1]},1002);applyAction(g,1,'bid',{round:1,bid:[1,6,2]},1003);
 assert.equal(g.phase,'over');assert.equal(g.result.winner,null);
 assert.equal(g.result.lines[0].length,1);assert.equal(g.result.lines[1].length,1);
});
