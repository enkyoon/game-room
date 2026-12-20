import {connectTactics} from './tactics-peer.mjs';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
let state=null,session=null,selected=null,draft=[],busy=false,lastPlan='',toastTimer,clockOffset=0;
const urlCode=new URLSearchParams(location.search).get('room');if(urlCode)$('room').value=urlCode;
try{$('name').value=localStorage.getItem('tactics-name')||'';}catch{}
function notice(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4000);}
function status(label,ok=true){$('connection').classList.toggle('off',!ok);$('connection').innerHTML='<i></i> '+label;}
function homeButtons(disabled){$('create').disabled=disabled;$('join').disabled=disabled;}
function showHome(){const current=session;session=null;current?.close();state=null;selected=null;draft=[];lastPlan='';$('home').hidden=false;$('arena').hidden=true;homeButtons(!window.Peer);status('연결 준비');}
async function enter(mode){if(busy||session)return;const name=$('name').value.trim();if(!name)return notice('닉네임을 입력하세요.');const code=$('room').value.trim();if(mode==='join'&&!/^\d{6}$/.test(code))return notice('6자리 방 코드를 입력하세요.');
 busy=true;homeButtons(true);status('방 연결 중');$('serverMessage').hidden=true;
 try{session=await connectTactics({mode,name,code,onState:accept,onStatus:s=>status(s==='connected'?'상대 연결됨':'상대 대기 중'),onDisconnect:msg=>{showHome();status('연결 종료',false);notice(msg);}});try{localStorage.setItem('tactics-name',name);}catch{}accept(session.getState());}
 catch(e){showHome();status('연결 실패',false);$('serverMessage').textContent=e.message;$('serverMessage').hidden=false;}
 finally{busy=false;if(!session)homeButtons(!window.Peer);}
}
$('create').onclick=()=>enter('create');$('join').onclick=()=>enter('join');$('room').addEventListener('keydown',e=>{if(e.key==='Enter')enter('join')});
$('leave').onclick=()=>{if(confirm('방에서 나가시겠습니까? 현재 대전이 종료됩니다.'))showHome();};
async function copy(v){try{await navigator.clipboard.writeText(v);notice('복사했습니다.');}catch{prompt('복사할 내용을 선택하세요.',v);}}
$('copy').onclick=()=>copy(state.code);$('invite').onclick=()=>copy(new URL('?room='+state.code,location.href).href);
async function act(path,data={}){if(!session||busy)return;busy=true;const current=session;try{const s=await current.act(path,data);if(session===current){selected=null;accept(s);}}catch(e){notice(e.message);}finally{busy=false;}}
function isPlanning(s){return s.phase==='setup'&&!s.players[s.side].ready||s.phase==='plan'&&s.turn===s.side;}
function accept(s){clockOffset=s.serverNow-Date.now();if(state&&JSON.stringify({...state,serverNow:0})===JSON.stringify({...s,serverNow:0}))return;const key=isPlanning(s)?s.phase+':'+s.turns:'';if(key!==lastPlan){draft=[];lastPlan=key;}if(state&&(state.turn!==s.turn||state.turns!==s.turns||state.phase!==s.phase))selected=null;state=s;render();}
function legal(piece,card){if(!piece||!card)return [];const row=Math.floor(piece.pos/7),col=piece.pos%7;return card.offsets.flatMap(([dx,dy])=>{const x=col+dx,y=row+dy;if(x<0||x>6||y<0||y>6)return [];const d=y*7+x;if(state.board.some(p=>p.pos===d&&p.side===piece.side))return [];if(card.slide){for(let i=1;i<Math.max(Math.abs(dx),Math.abs(dy));i++)if(state.board.some(p=>p.pos===(row+Math.sign(dy)*i)*7+col+Math.sign(dx)*i))return [];}return [d];});}
function pattern(card){const offsets=card.offsets;return '<span class="pattern" aria-hidden="true">'+Array.from({length:49},(_,i)=>{const x=i%7-3,y=Math.floor(i/7)-3;return '<i class="'+(x===0&&y===0?'origin':offsets.some(([a,b])=>a===x&&b===y)?'reach':'')+'"></i>';}).join('')+'</span>';}
function render(){const s=state;if(!s)return;$('home').hidden=true;$('arena').hidden=false;$('roomCode').textContent=s.code;$('waiting').hidden=s.phase!=='lobby';$('match').hidden=s.phase==='lobby';if(s.phase==='lobby')return;
 const me=s.players[s.side],enemy=s.players[1-s.side],planning=isPlanning(s),moving=s.phase==='play'&&s.turn===s.side;
 $('players').innerHTML=s.players.map((p,i)=>'<div class="player '+(s.turn===i&&['plan','play'].includes(s.phase)?'active':'')+'"><div class="avatar '+(i?'red':'')+'">◆</div><div><strong>'+esc(p.name)+(i===s.side?' <small style="display:inline">(나)</small>':'')+'</strong><small>'+(i===0?'청군':'홍군')+' · '+(s.phase==='setup'?(p.ready?'준비 완료':'편성 중'):s.turn===i&&['plan','play'].includes(s.phase)?'현재 차례':'대기')+'</small></div><div class="hold">거점 '+s.hold[i]+'/3</div></div>').join('');
 $('turnTitle').textContent=s.phase==='over'?'대전 종료':s.phase==='setup'?'초기 카드 편성':s.turn===s.side?(planning?'내 차례 · 카드 편성':'내 차례 · 말 이동'):'상대 차례';
 const card=s.cards[me.queue[0]],piece=s.board.find(p=>p.id===selected),targets=moving?legal(piece,card):[];
 $('board').innerHTML=Array.from({length:49},(_,i)=>{const pos=i,p=s.board.find(p=>p.pos===pos),isMine=moving&&p?.side===s.side;return '<button class="cell '+((Math.floor(i/7)+i%7)%2?'dark ':'')+(i===24?'center ':'')+(isMine?'selectable ':'')+(p?.id===selected?'selected ':'')+(targets.includes(i)?'destination':'')+'" data-pos="'+i+'" aria-label="'+String.fromCharCode(65+i%7)+(Math.floor(i/7)+1)+(p?' '+(p.side?'홍군':'청군')+' '+(p.kind==='king'?'지휘관':'병사'):'')+'"><span class="coord">'+(i%7===0?Math.floor(i/7)+1:'')+(i>=42?String.fromCharCode(65+i%7):'')+'</span>'+(p?'<span class="piece '+(p.side?'red':'blue')+' '+p.kind+'">'+(p.kind==='king'?'◆':'●')+'</span>':'')+'</button>';}).join('');
 $('board').onclick=e=>{const btn=e.target.closest('[data-pos]');if(!btn||!moving)return;const pos=+btn.dataset.pos,p=s.board.find(q=>q.pos===pos);if(targets.includes(pos))return act('move',{piece:selected,dest:pos});if(p?.side===s.side){selected=selected===p.id?null:p.id;render();}};
 $('orderTitle').textContent=planning?'작전 편성':moving?'현재 명령':'예약된 명령';$('instruction').textContent=planning?'사용할 순서대로 서로 다른 카드 3장을 선택하세요. 선택 취소는 위 슬롯을 눌러주세요.':moving?(card.name+' · '+card.desc+' / 아군 말을 선택하세요.'):s.phase==='setup'?'상대가 카드 순서를 확정하면 시작합니다.':s.phase==='over'?'다시 대전하거나 나갈 수 있습니다.':'상대의 행동을 기다리는 중입니다.';
 const queue=planning?draft:me.queue;$('queueCount').textContent=queue.length+'/3';$('queue').innerHTML=Array.from({length:3},(_,i)=>{const c=s.cards[queue[i]];return '<button class="slot '+(c?'filled ':'')+(i===0&&moving?'current':'')+'" data-slot="'+i+'" '+(!planning?'disabled':'')+'><span>'+String(i+1).padStart(2,'0')+'</span><strong>'+(c?c.name:'비어 있음')+'</strong></button>';}).join('');
 $('queue').onclick=e=>{const b=e.target.closest('[data-slot]');if(planning&&b){draft.splice(+b.dataset.slot,1);render();}};
 $('catalog').hidden=!planning;$('catalog').innerHTML=Object.entries(s.cards).map(([id,c])=>'<button class="card-choice '+(draft.includes(id)?'chosen':'')+'" data-card="'+id+'" title="'+esc(c.desc)+'" '+(draft.includes(id)||draft.length===3?'disabled':'')+'>'+pattern(c)+'<strong>'+c.name+'</strong></button>').join('');
 $('catalog').onclick=e=>{const b=e.target.closest('[data-card]');if(b&&planning&&draft.length<3&&!draft.includes(b.dataset.card)){draft.push(b.dataset.card);render();}};
 $('confirm').hidden=!planning;$('confirm').disabled=draft.length!==3;$('confirm').onclick=()=>act('plan',{queue:draft});
 $('pass').hidden=!moving||s.board.some(p=>p.side===s.side&&legal(p,card).length);$('pass').onclick=()=>act('pass');
 $('enemyQueue').textContent='상대 다음 카드: '+(s.cards[enemy.queue[0]]?.name||'비공개')+' · 남은 카드 '+enemy.queue.length+'장';
 $('logs').innerHTML=s.log.length?s.log.map(l=>'<div class="log-item">'+esc(l)+'</div>').join(''):'아직 전투 기록이 없습니다.';
 $('result').hidden=s.phase!=='over';if(s.phase==='over'){$('result').innerHTML='<h2>'+(s.winner===null?'무승부':s.winner===s.side?'승리했습니다':'패배했습니다')+'</h2><p>'+esc(s.reason)+'</p><button class="primary" id="rematch" '+(s.rematch[s.side]?'disabled':'')+'>'+(s.rematch[s.side]?'상대 수락 대기 중':'다시 대전')+'</button>';$('rematch').onclick=()=>act('rematch');}
 tick();
}
function tick(){if(!state?.deadline){$('clock').textContent='--:--';return;}const seconds=Math.max(0,Math.ceil((state.deadline-Date.now()-clockOffset)/1000));$('clock').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
$('hero').innerHTML=Array.from({length:49},(_,i)=>'<div>'+([2,4,44,46].includes(i)?'●':[3,45,24].includes(i)?'◆':'')+'</div>').join('');
setInterval(tick,200);
if(window.Peer){homeButtons(false);status('연결 준비');}
else{homeButtons(true);status('라이브러리 오류',false);$('serverMessage').textContent='연결 라이브러리를 불러오지 못했습니다. 페이지를 새로고침해 주세요.';$('serverMessage').hidden=false;}
window.addEventListener('pagehide',()=>session?.close());
window.addEventListener('pageshow',e=>{if(e.persisted)showHome();});
