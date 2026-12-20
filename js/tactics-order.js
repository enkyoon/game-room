import {API_BASE} from './config.js';
const API=API_BASE.replace(/\/+$/,'');
const SESSION_KEY='game-room:tactics-order:'+location.pathname;
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
let state=null,session=null,selected=null,draft=[],busy=false,polling=false,lastPlan='',toastTimer,epoch=0,clockOffset=0;
const urlCode=new URLSearchParams(location.search).get('room');if(urlCode)$('room').value=urlCode;
try{session=JSON.parse(sessionStorage.getItem(SESSION_KEY)||'null');$('name').value=localStorage.getItem('tactics-name')||'';}catch{}
function notice(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3000);}
function connected(ok){$('connection').classList.toggle('off',!ok);$('connection').innerHTML='<i></i> '+(ok?'서버 연결':'재연결 중');}
async function request(path,data={}){const r=await fetch(API+'/api/tactics-order/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});let j;try{j=await r.json();}catch{throw new Error('게임 서버에 연결할 수 없습니다. 백엔드 주소와 배포 상태를 확인하세요.');}if(!r.ok)throw Object.assign(new Error(j.error),{status:r.status});return j;}
function saveSession(){try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(session));localStorage.setItem('tactics-name',$('name').value);}catch{}}
function showHome(){state=null;session=null;selected=null;draft=[];lastPlan='';try{sessionStorage.removeItem(SESSION_KEY);}catch{}$('home').hidden=false;$('arena').hidden=true;}
async function enter(mode){if(busy)return;const name=$('name').value.trim();if(!name)return notice('닉네임을 입력하세요.');const code=$('room').value.trim();if(mode==='join'&&!/^\d{6}$/.test(code))return notice('6자리 방 코드를 입력하세요.');busy=true;try{const j=await request(mode,{name,code});session={code:j.state.code,token:j.token};saveSession();accept(j.state);}catch(e){notice(e.message);}finally{busy=false;}}
$('create').onclick=()=>enter('create');$('join').onclick=()=>enter('join');$('room').addEventListener('keydown',e=>{if(e.key==='Enter')enter('join')});
$('leave').onclick=()=>{if(confirm('이 화면에서 나가시겠습니까? 방은 서버에 잠시 유지됩니다.'))showHome();};
async function copy(v){try{await navigator.clipboard.writeText(v);notice('복사했습니다.');}catch{prompt('복사할 내용을 선택하세요.',v);}}
$('copy').onclick=()=>copy(state.code);$('invite').onclick=()=>copy(new URL('?room='+state.code,location.href).href);
async function act(path,data={}){if(!session||busy)return;busy=true;epoch++;try{const j=await request(path,{...session,...data});selected=null;accept(j.state);connected(true);}catch(e){notice(e.message);}finally{busy=false;}}
async function refresh(){if(!session||busy||polling)return;polling=true;const current=session,requestEpoch=epoch;try{const j=await request('state',current);if(session===current&&!busy&&requestEpoch===epoch)accept(j.state);connected(true);}catch(e){if(e.status===404||e.status===403){if(session===current){showHome();notice('방이 종료되었거나 입장 정보가 만료되었습니다.');}}else connected(false);}finally{polling=false;}}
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
async function checkBackend(){
 if(session)return;
 if(!API&&location.hostname.endsWith('.github.io')){connected(false);$('connection').lastChild.textContent=' 서버 설정 필요';$('serverMessage').textContent='GitHub Pages에서는 화면만 제공됩니다. js/config.js에 배포한 게임 서버의 HTTPS 주소를 입력하세요.';$('serverMessage').hidden=false;$('create').disabled=true;$('join').disabled=true;return;}
 try{const r=await fetch(API+'/api/health',{cache:'no-store'});const data=await r.json();if(!r.ok||data.ok!==true)throw Error();connected(true);$('serverMessage').hidden=true;$('create').disabled=false;$('join').disabled=false;}
 catch{connected(false);$('serverMessage').textContent='게임 서버에 연결할 수 없습니다. 백엔드 배포 상태 및 js/config.js의 주소를 확인하세요.';$('serverMessage').hidden=false;$('create').disabled=true;$('join').disabled=true;}
}
setInterval(refresh,650);setInterval(tick,200);setInterval(checkBackend,5000);if(session)refresh();else checkBackend();
