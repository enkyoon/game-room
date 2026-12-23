import {connectOmok} from './betting-omok-peer.mjs?v=2';
import {SIZE,MIN_BID,CHOOSE_MS,BID_MS,candidatePatterns,validateCells,pointsAfter} from './betting-omok-engine.mjs?v=2';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const pos=i=>String.fromCharCode(65+i%SIZE)+(Math.floor(i/SIZE)+1);
const letters=['A','B','C'];
const emptyBid=()=>[MIN_BID,MIN_BID,MIN_BID];
let state=null,session=null,busy=false,selected=[],draft=emptyBid(),key='',clockOffset=0,timer;
function status(text,ok=true){$('connection').classList.toggle('off',!ok);$('connection').innerHTML='<i></i> '+esc(text);}
function notice(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4000);}
function homeButtons(v){$('create').disabled=v;$('join').disabled=v;}
function home(){const prev=session;session=null;prev?.close();state=null;selected=[];draft=emptyBid();key='';$('home').hidden=false;$('arena').hidden=true;homeButtons(!window.Peer);status('연결 준비');}
nickname.require();
const codeParam=new URLSearchParams(location.search).get('room');if(codeParam)$('code').value=codeParam;
async function enter(mode){if(busy||session)return;const name=nickname.get()||'플레이어',code=$('code').value.trim();if(mode==='join'&&!/^\d{6}$/.test(code))return notice('6자리 방 코드를 입력하세요.');busy=true;homeButtons(true);$('error').hidden=true;status('방 연결 중');
 try{session=await connectOmok({mode,name,code,onState:accept,onStatus:s=>status(s==='connected'?'상대 연결됨':'상대 대기 중'),onDisconnect:msg=>{home();status('연결 종료',false);notice(msg);}});accept(session.getState());}
 catch(e){home();status('연결 실패',false);$('error').textContent=e.message;$('error').hidden=false;}
 finally{busy=false;if(!session)homeButtons(!window.Peer);}
}
$('create').onclick=()=>enter('create');$('join').onclick=()=>enter('join');$('code').addEventListener('keydown',e=>{if(e.key==='Enter')enter('join');});
$('leave').onclick=()=>{if(confirm('대전방에서 나가시겠습니까?'))home();};
async function copy(str){try{await navigator.clipboard.writeText(str);notice('복사했습니다.');}catch{prompt('복사할 내용',str);}}
$('copy').onclick=()=>copy(state.code);$('invite').onclick=()=>copy(new URL('?room='+state.code,location.href).href);
async function act(action,data={}){if(!session||busy)return;const current=session;busy=true;try{const s=await current.act(action,data);if(session===current)accept(s);}catch(e){notice(e.message);}finally{busy=false;}}
function accept(s){if(!s)return;clockOffset=s.serverNow-Date.now();const next=s.phase+':'+s.round;if(next!==key){selected=[];draft=emptyBid();key=next;}state=s;render();}
function stone(side){return '<span class="stone-symbol '+(side===1?'white':'')+'"></span>';}
function updateBids(){const s=state;if(!s||s.phase!=='bid')return;const p=s.players[s.side];const sum=draft.reduce((a,b)=>a+b,0);$('remaining').textContent=(p.points-sum)+'P';$('nextPoints').textContent='다음 라운드 예상 '+pointsAfter(p.points-sum)+'P · 남은 포인트는 절반만 이월됩니다.';
 for(let i=0;i<3;i++){const input=$('bid'+i);if(input&&document.activeElement!==input)input.value=draft[i];const minus=$('minus'+i),plus=$('plus'+i);if(minus)minus.disabled=p.submitted||draft[i]<=MIN_BID;if(plus)plus.disabled=p.submitted||sum>=p.points;}
}
function changeBid(i,value){if(!state||state.phase!=='bid'||state.players[state.side].submitted)return;const points=state.players[state.side].points;const max=points-draft.reduce((a,b,j)=>a+(i===j?0:b),0);draft[i]=Math.min(max,Math.max(MIN_BID,Math.floor(Number(value)||0)));updateBids();}
function render(){
 const s=state;if(!s)return;$('home').hidden=true;$('arena').hidden=false;$('roomCode').textContent=s.code;$('waiting').hidden=s.phase!=='lobby';$('match').hidden=s.phase==='lobby';if(s.phase==='lobby')return;
 const me=s.players[s.side],choosing=s.phase==='choose'&&s.chooser===s.side,bidding=s.phase==='bid',canBid=bidding&&!me.submitted;
 $('players').innerHTML=s.players.map((p,i)=>'<div class="player '+(s.phase==='choose'&&s.chooser===i?'active':'')+'">'+stone(i)+'<div class="player-name"><strong>'+esc(p.name)+(i===s.side?' (나)':'')+'</strong><small>'+(i===0?'흑돌':'백돌')+' · '+(bidding?(p.submitted?'배팅 확정':'배팅 중'):s.phase==='choose'?(s.chooser===i?'위치 선택자':'대기'):'종료')+'</small></div>'+(p.points===null?'<span class="points secret">비공개</span>':'<span class="points">'+p.points+'P</span>')+'</div>').join('');
 $('round').textContent='ROUND '+String(s.round).padStart(2,'0')+' / 45';$('phase').textContent=s.phase==='over'?'대전 종료':s.phase==='choose'?(choosing?'내 차례 · 위치 선택':'상대가 위치 선택 중'):'비공개 포인트 배분';
 const cells=bidding?s.cells:choosing?[...selected].sort((a,b)=>a-b):[];const allowed=new Set(choosing?candidatePatterns(s.board,selected).flat():[]);const recent=new Set(s.last?.cells||[]);const wins=new Set(s.result?.lines?.flat(2)||[]);
 $('board').innerHTML=s.board.map((v,i)=>{const j=cells.indexOf(i);const selectable=choosing&&v===null&&(allowed.has(i)||selected.includes(i));return '<button type="button" class="cell '+(selectable?'allowed ':'')+(j>=0?'chosen ':'')+(recent.has(i)?'recent ':'')+(wins.has(i)?'win':'')+'" data-cell="'+i+'" data-row="'+Math.floor(i/SIZE)+'" data-col="'+i%SIZE+'" aria-label="'+pos(i)+(v===null?' 빈 칸':v===0?' 흑돌':' 백돌')+(j>=0?' 선택 '+letters[j]:'')+'" '+(selectable?'':'disabled')+'>'+(v!==null?'<span class="stone '+(v===1?'white':'')+'"></span>':j>=0?'<span class="letter">'+letters[j]+'</span>':'')+'</button>';}).join('');
 $('board').onclick=e=>{const b=e.target.closest('[data-cell]');if(!b||!choosing||busy)return;const i=Number(b.dataset.cell);if(selected.includes(i))selected=selected.filter(x=>x!==i);else if(selected.length<3&&allowed.has(i))selected.push(i);render();};
 $('boardHint').textContent=choosing?'가로·세로·대각선 중 한 줄로 나란한 빈 3칸을 지정하세요.':bidding?'A·B·C가 이번 라운드의 경쟁 위치입니다.':'직전 라운드에 놓인 돌은 테두리로 표시합니다.';
 $('actionTitle').textContent=choosing?'후보 위치 지정':canBid?'포인트 배팅':bidding?'상대 배팅 대기':s.phase==='over'?'게임 종료':'상대 선택 대기';
 $('actionSub').textContent=choosing?selected.length+'/3':bidding?(me.submitted?'확정 완료':'비공개'):'';
 $('instruction').textContent=choosing?'위치 세 곳을 탭한 뒤 확정하세요.':canBid?'칸마다 최소 1P를 내야 합니다. 같은 숫자를 낸 칸은 '+(s.chooser===s.side?'상대가':'내가')+' 가져갑니다. 배팅 숫자는 끝까지 공개되지 않습니다.':bidding?'상대방이 확정하면 세 돌이 동시에 배치됩니다.':s.phase==='over'?'결과를 확인하거나 다시 대전하세요.':'상대방이 경쟁 위치를 지정하고 있습니다.';
 $('options').innerHTML=choosing?'<div class="choice-list">'+cells.map((p,i)=>'<span class="choice-chip">'+letters[i]+' · '+pos(p)+'</span>').join('')+'</div>':'';
 $('bids').hidden=!bidding;
 if(bidding){if(me.submitted&&me.bid)draft=[...me.bid];$('bidRows').innerHTML=s.cells.map((p,i)=>'<div class="bid-row"><div class="bid-label"><strong>'+letters[i]+' · '+pos(p)+'</strong><span>동점 시 '+(s.chooser===s.side?'상대':'나')+' 획득</span></div><div class="controls"><button id="minus'+i+'" aria-label="'+letters[i]+' 포인트 빼기" '+(!canBid?'disabled':'')+'>−</button><input id="bid'+i+'" aria-label="'+letters[i]+' 배팅 포인트" type="number" inputmode="numeric" min="'+MIN_BID+'" max="'+me.points+'" value="'+draft[i]+'" '+(!canBid?'disabled':'')+'><button id="plus'+i+'" aria-label="'+letters[i]+' 포인트 더하기" '+(!canBid?'disabled':'')+'>+</button></div></div>').join('');
 for(let i=0;i<3;i++){const input=$('bid'+i);input.oninput=()=>changeBid(i,input.value);input.onblur=()=>{input.value=draft[i]};$('minus'+i).onclick=()=>{changeBid(i,draft[i]-1);input.value=draft[i]};$('plus'+i).onclick=()=>{changeBid(i,draft[i]+1);input.value=draft[i]};}updateBids();}
 $('confirm').hidden=!(choosing||canBid);$('confirm').disabled=choosing&&!validateCells(s.board,selected);$('confirm').textContent=choosing?'위치 선택 확정':'배팅 확정';$('confirm').onclick=()=>choosing?act('choose',{round:s.round,cells:selected}):act('bid',{round:s.round,bid:[...draft]});
 $('clear').hidden=!(choosing||canBid);$('clear').textContent=choosing?'위치 초기화':'배팅 초기화';$('clear').onclick=()=>{if(choosing)selected=[];else draft=emptyBid();render();};
 $('lastPanel').hidden=!s.last;if(s.last){$('lastRound').textContent='ROUND '+s.last.round;$('lastResults').innerHTML=s.last.cells.map((p,i)=>'<div class="result-row"><span>'+letters[i]+' '+pos(p)+'</span><span>내 배팅 '+s.last.bid[i]+'P</span><span class="last-winner">'+stone(s.last.winners[i])+(s.last.winners[i]===0?'흑':'백')+' 획득</span></div>').join('');}
 $('result').hidden=s.phase!=='over';if(s.phase==='over'){$('result').innerHTML='<h2>'+(s.result.winner===null?'무승부':s.result.winner===s.side?'승리했습니다':'패배했습니다')+'</h2><p>'+esc(s.result.reason)+'</p><button id="rematch" class="primary" '+(s.rematch[s.side]?'disabled':'')+'>'+(s.rematch[s.side]?'상대 수락 대기 중':'다시 대전')+'</button>';$('rematch').onclick=()=>act('rematch');}
 tick();
}
function tick(){
 const s=state,running=Boolean(s?.deadline),ms=running?Math.max(0,s.deadline-Date.now()-clockOffset):0,left=Math.ceil(ms/1000);
 const mine=running&&(s.phase==='choose'?s.chooser===s.side:!s.players[s.side].submitted),hurry=running&&left<=10;
 $('timer').classList.toggle('mine',mine);$('timer').classList.toggle('hurry',hurry);
 // 내 시간이 10초 남으면 화면 가장자리도 붉게 깜빡인다.
 document.body.classList.toggle('time-alert',mine&&hurry);
 $('timerBar').style.width=(running?Math.min(100,ms/(s.phase==='choose'?CHOOSE_MS:BID_MS)*100):0)+'%';
 $('clock').textContent=running?left+'초':'';
 $('timerLabel').textContent=!running?(s?.phase==='over'?'대전 종료':''):hurry?(mine?(s.phase==='bid'?'서두르세요! 배팅을 확정하지 않으면 패배합니다':'서두르세요! 내 시간이 얼마 안 남았어요'):'상대 시간이 얼마 안 남았어요'):mine?(s.phase==='choose'?'내 남은 시간 · 위치 선택':'내 남은 시간 · 포인트 배팅'):'상대 남은 시간';
}
$('hero').innerHTML=Array.from({length:81},(_,i)=>'<i>'+([29,30,31,39,47].includes(i)?'<span></span>':[33,40,41,49].includes(i)?'<span class="white"></span>':[42,43,44].includes(i)?'<span class="mark">'+({42:'A',43:'B',44:'C'}[i])+'</span>':'')+'</i>').join('');
homeButtons(!window.Peer);status(window.Peer?'연결 준비':'라이브러리 오류',Boolean(window.Peer));if(!window.Peer){$('error').textContent='연결 라이브러리를 불러오지 못했습니다. 새로고침하세요.';$('error').hidden=false;}
setInterval(tick,200);window.addEventListener('pagehide',()=>session?.close());window.addEventListener('pageshow',e=>{if(e.persisted)home();});
