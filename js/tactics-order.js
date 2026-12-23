import {connectTactics} from './tactics-peer.mjs';
import {CELLS,COLS,FULL_CARDS,HOMES,TURN_MS,cards,legal,makeBoard} from './tactics-engine.mjs';

const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const CROWN='<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5l4.6 3.7L12 4l4.4 7.2L21 7.5 19.2 17H4.8zM4.8 18.6h14.4V21H4.8z"/></svg>';
let state=null,session=null,selected=null,draft=[],busy=false,lastPlan='',toastTimer,clockOffset=0;

const urlCode=new URLSearchParams(location.search).get('room');if(urlCode)$('room').value=urlCode;
nickname.require();
function notice(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4000);}
function status(label,ok=true){$('connection').classList.toggle('off',!ok);$('connection').innerHTML='<i></i> '+esc(label);}
function homeButtons(disabled){$('create').disabled=disabled;$('join').disabled=disabled;}
function showHome(){const current=session;session=null;current?.close();state=null;selected=null;draft=[];lastPlan='';$('home').hidden=false;$('arena').hidden=true;homeButtons(!window.Peer);status('연결 준비');}

async function enter(mode){
  if(busy||session)return;
  const name=nickname.get()||'플레이어';
  const code=$('room').value.trim();if(mode==='join'&&!/^\d{6}$/.test(code))return notice('6자리 방 코드를 입력하세요.');
  busy=true;homeButtons(true);status('방 연결 중');$('serverMessage').hidden=true;
  try{
    session=await connectTactics({mode,name,code,onState:accept,onStatus:s=>status(s==='connected'?'상대 연결됨':'상대 대기 중'),onDisconnect:msg=>{showHome();status('연결 종료',false);notice(msg);}});
    accept(session.getState());
  }catch(e){showHome();status('연결 실패',false);$('serverMessage').textContent=e.message;$('serverMessage').hidden=false;}
  finally{busy=false;if(!session)homeButtons(!window.Peer);}
}
$('create').onclick=()=>enter('create');
$('join').onclick=()=>enter('join');
$('room').addEventListener('keydown',e=>{if(e.key==='Enter')enter('join');});
$('leave').onclick=()=>{if(confirm('방에서 나가시겠습니까? 현재 대전이 종료됩니다.'))showHome();};
async function copy(v){try{await navigator.clipboard.writeText(v);notice('복사했습니다.');}catch{prompt('복사할 내용을 선택하세요.',v);}}
$('copy').onclick=()=>copy(state.code);
$('invite').onclick=()=>copy(new URL('?room='+state.code,location.href).href);

async function act(action,data={}){
  if(!session||busy)return;
  busy=true;const current=session;
  try{const s=await current.act(action,data);if(session===current){selected=null;accept(s);}}
  catch(e){notice(e.message);}
  finally{busy=false;}
}

const isPlanning=s=>s.phase==='setup'&&!s.players[s.side].ready||s.phase==='plan'&&s.turn===s.side;
// 시간 초과(penalty)일 때는 상대가 대신 움직인다.
const isMoving=s=>s.phase==='play'&&s.turn===s.side||s.phase==='penalty'&&s.turn!==s.side;
function accept(s){
  if(!s)return;
  clockOffset=s.serverNow-Date.now();
  if(state&&JSON.stringify({...state,serverNow:0})===JSON.stringify({...s,serverNow:0}))return;
  const key=isPlanning(s)?s.phase+':'+s.turns:'';
  if(key!==lastPlan){draft=[];lastPlan=key;}
  if(state&&(state.turn!==s.turn||state.turns!==s.turns||state.phase!==s.phase))selected=null;
  state=s;render();
}

function pattern(card){
  return '<span class="pattern" aria-hidden="true">'+Array.from({length:25},(_,i)=>{
    const x=i%5-2,y=Math.floor(i/5)-2;
    if(!x&&!y)return '<i class="origin"><b class="animal">'+card.icon+'</b></i>';
    return card.offsets.some(([a,b])=>a===x&&b===y)?'<i class="reach"></i>':'<i></i>';
  }).join('')+'</span>';
}
function slot(p,i,{plan,editing,live}){
  const id=plan[i],card=cards[id],filled=i<plan.length,current=live&&i===p.used,used=live&&i<p.used;
  const label=(i+1)+'번 카드 '+(card?card.name:filled?'뒷면':'비어 있음')+(current?' · 이번에 쓸 카드':used?' · 사용함':'');
  return '<button type="button" class="slot '+(card?'face ':filled?'back ':i>=p.need?'locked ':'')+(current?'current ':'')+(used?'used':'')+'" data-slot="'+i+'" aria-label="'+label+'" title="'+esc(card?card.name+' · '+card.desc:'')+'" '+(editing&&filled?'':'disabled')+'>'
    +(card?pattern(card):filled?CROWN:'')+'<span class="slot-label"><b>'+(i+1)+'</b>'+(card?card.name:'')+'</span></button>';
}
function strip(s,side,planning){
  const mine=side===s.side,p=s.players[side],plan=mine&&planning?draft:p.plan;
  const items=Array.from({length:FULL_CARDS},(_,i)=>slot(p,i,{plan,editing:mine&&planning,live:!['setup','over'].includes(s.phase)&&!(mine&&planning)}));
  // 상대는 맞은편에 앉아 있으므로 1번 카드가 오른쪽에 온다.
  return (mine?items:items.reverse()).join('');
}
function pieceHtml(s,p){
  const own=s.players[p.side],card=cards[own.plan[own.used]];
  return '<span class="piece '+(p.side===s.side?'blue':'red')+' '+p.kind+'">'+(p.kind==='king'?CROWN:card&&s.phase!=='setup'?'<b class="animal">'+card.icon+'</b>':'')+'</span>';
}

function render(){
  const s=state;if(!s)return;
  $('home').hidden=true;$('arena').hidden=false;$('roomCode').textContent=s.code;
  $('waiting').hidden=s.phase!=='lobby';$('match').hidden=s.phase==='lobby';
  if(s.phase==='lobby')return;
  const foe=1-s.side,me=s.players[s.side],enemy=s.players[foe],planning=isPlanning(s),moving=isMoving(s),myTurn=s.turn===s.side;
  const order=i=>i===s.first?'선공':'후공';

  for(const [id,i] of [['foeBar',foe],['meBar',s.side]]){
    const p=s.players[i],mine=i===s.side,active=!['setup','over'].includes(s.phase)&&s.turn===i;
    const text=s.phase==='setup'?(p.ready?'배치 완료':'카드 배치 중'):s.phase==='over'?'':!active?'대기':s.phase==='plan'?'카드 재배치 중':s.phase==='penalty'?'시간 초과':'현재 차례';
    $(id).className='player '+(mine?'blue':'red')+(active?' active':'');
    $(id).innerHTML='<span class="order">'+order(i)+'</span><strong>'+esc(p.name)+(mine?' <small>(나)</small>':'')+'</strong><span class="player-state">'+text+'</span>';
  }
  $('foeCards').innerHTML=strip(s,foe,false);
  $('myCards').innerHTML=strip(s,s.side,planning);
  $('myCards').onclick=e=>{const b=e.target.closest('[data-slot]');if(planning&&b){draft.splice(+b.dataset.slot,1);render();}};

  // 내 말이 항상 아래에 오도록 1번 플레이어의 화면은 판을 180도 돌린다.
  const owner=s.players[s.turn],cardId=owner.plan[owner.used],card=cards[cardId];
  const piece=moving?s.board.find(p=>p.id===selected):null,targets=piece?legal(s.board,piece,cardId):[];
  $('board').innerHTML=Array.from({length:CELLS},(_,i)=>{
    const pos=s.side===0?i:CELLS-1-i,p=s.board.find(q=>q.pos===pos),home=HOMES.indexOf(pos);
    const selectable=moving&&p?.side===s.turn,target=targets.includes(pos);
    const name=(Math.floor(i/COLS)+1)+'행 '+(i%COLS+1)+'열'+(p?' '+(p.side===s.side?'내 ':'상대 ')+(p.kind==='king'?'큰 말':'작은 말'):'')+(home>=0?' · '+(home===s.side?'내':'상대')+' 큰 말 시작 칸':'')+(target?' · 이동 가능':'');
    return '<button type="button" class="cell '+(selectable?'selectable ':'')+(p&&p.id===selected&&moving?'selected ':'')+(target?'target ':'')+(s.last&&(s.last.from===pos||s.last.to===pos)?'last':'')+'" data-pos="'+pos+'" aria-label="'+name+'">'+(home>=0&&!p?'<span class="home-mark">'+CROWN+'</span>':'')+(p?pieceHtml(s,p):'')+'</button>';
  }).join('');
  $('board').onclick=e=>{
    const btn=e.target.closest('[data-pos]');if(!btn||!moving)return;
    const pos=+btn.dataset.pos,p=s.board.find(q=>q.pos===pos);
    if(targets.includes(pos))return act('move',{piece:selected,dest:pos});
    if(p?.side===s.turn){selected=selected===p.id?null:p.id;render();}
  };

  $('turnTitle').textContent=s.phase==='over'?'대전 종료':s.phase==='setup'?(planning?'첫 카드 배치':'상대 배치 대기'):s.phase==='plan'?(myTurn?'카드 재배치':'상대 카드 재배치'):s.phase==='penalty'?(myTurn?'시간 초과':'상대 말 대신 옮기기'):myTurn?'내 차례':'상대 차례';
  $('instruction').textContent=
    planning?(s.phase==='setup'?'나는 '+order(s.side)+'입니다. ':'카드를 모두 썼습니다. ')+'카드 '+me.need+'장을 쓸 순서대로 누르세요. 놓은 카드를 다시 누르면 빠집니다. 확정하면 1번 카드가 상대에게 공개됩니다.'
    :s.phase==='setup'?'상대가 카드 순서를 확정하면 '+(s.first===s.side?'내가':'상대가')+' 먼저 시작합니다.'
    :s.phase==='over'?'다시 대전하거나 나갈 수 있습니다.'
    :s.phase==='plan'?'상대가 카드를 다시 놓고 있습니다. 첫 카드가 공개되면 내 차례입니다.'
    :s.phase==='penalty'?(myTurn?'90초가 지나 상대가 '+card.name+' 카드로 내 말을 옮깁니다.':'상대가 90초를 넘겼습니다. '+card.name+' 카드로 상대의 빨간 말을 원하는 곳으로 옮기세요.')
    :myTurn?card.name+' 카드: '+card.desc+'. 움직일 말을 고르세요.':'상대가 '+card.name+' 카드로 움직일 차례입니다.';

  $('catalogTitle').textContent=planning?'놓을 카드 선택 '+draft.length+'/'+me.need:'동물별 이동';
  $('catalog').classList.toggle('picking',planning);
  $('catalog').innerHTML=Object.entries(cards).map(([id,c])=>'<button type="button" class="card-choice '+(planning&&draft.includes(id)?'chosen':'')+'" data-card="'+id+'" '+(!planning||draft.includes(id)||draft.length>=me.need?'disabled':'')+'>'+pattern(c)+'<span><strong>'+c.name+'</strong><small>'+c.desc+'</small></span></button>').join('');
  $('catalog').onclick=e=>{const b=e.target.closest('[data-card]');if(b&&planning&&draft.length<me.need&&!draft.includes(b.dataset.card)){draft.push(b.dataset.card);render();}};
  $('confirm').hidden=!planning;$('confirm').disabled=draft.length!==me.need;$('confirm').onclick=()=>act('plan',{plan:[...draft]});
  $('pass').hidden=!(s.phase==='play'&&myTurn)||s.board.some(p=>p.side===s.side&&legal(s.board,p,cardId).length);$('pass').onclick=()=>act('pass');

  $('logs').innerHTML=s.log.length?s.log.map(l=>'<div class="log-item">'+esc(l)+'</div>').join(''):'아직 기록이 없습니다.';
  $('result').hidden=s.phase!=='over';
  if(s.phase==='over'){
    $('result').innerHTML='<h2>'+(s.winner===s.side?'승리했습니다':'패배했습니다')+'</h2><p>'+esc((s.winner===s.side?me.name:enemy.name)+' · '+s.reason)+'</p><button class="primary" id="rematch" '+(s.rematch[s.side]?'disabled':'')+'>'+(s.rematch[s.side]?'상대 수락 대기 중':'다시 대전')+'</button>';
    $('rematch').onclick=()=>act('rematch');
  }
  tick();
}

function tick(){
  const s=state,running=Boolean(s?.deadline),ms=running?Math.max(0,s.deadline-Date.now()-clockOffset):0,left=Math.ceil(ms/1000);
  const mine=running&&(isPlanning(s)||isMoving(s)),hurry=running&&left<=10;
  $('timer').classList.toggle('mine',mine);
  $('timer').classList.toggle('hurry',hurry);
  // 내 시간이 10초 남으면 화면 가장자리도 붉게 깜빡인다.
  document.body.classList.toggle('time-alert',mine&&hurry);
  $('timerBar').style.width=(running?Math.min(100,ms/TURN_MS*100):0)+'%';
  $('clock').textContent=running?left+'초':'';
  $('timerLabel').textContent=!s?'':s.phase==='over'?'대전 종료':!running?'첫 카드 배치는 시간 제한이 없어요':hurry?(mine?'서두르세요! 내 시간이 얼마 안 남았어요':'상대 시간이 얼마 안 남았어요'):mine?'내 남은 시간':'상대 남은 시간';
}
$('hero').innerHTML=Array.from({length:CELLS},(_,i)=>{const p=makeBoard().find(q=>q.pos===i);return '<div class="cell">'+(p?'<span class="piece '+(p.side?'red':'blue')+' '+p.kind+'">'+(p.kind==='king'?CROWN:'')+'</span>':'')+'</div>';}).join('');
$('heroCards').innerHTML=Object.values(cards).map(c=>'<div class="slot face">'+pattern(c)+'<span class="slot-label">'+c.name+'</span></div>').join('');
setInterval(tick,200);
if(window.Peer){homeButtons(false);status('연결 준비');}
else{homeButtons(true);status('라이브러리 오류',false);$('serverMessage').textContent='연결 라이브러리를 불러오지 못했습니다. 페이지를 새로고침해 주세요.';$('serverMessage').hidden=false;}
window.addEventListener('pagehide',()=>session?.close());
window.addEventListener('pageshow',e=>{if(e.persisted)showHome();});
