import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {connectTactics} from '../js/tactics-peer.mjs';
const peers=new Map();let id=0;
class Channel extends EventEmitter{
 open=false;paired=null;
 send(value){if(!this.open)throw Error('closed');const payload=structuredClone(value);queueMicrotask(()=>{if(this.paired?.open)this.paired.emit('data',payload);});}
 close(){if(!this.open)return;this.open=false;this.emit('close');if(this.paired?.open){this.paired.open=false;this.paired.emit('close');}}
}
class FakePeer extends EventEmitter{
 open=false;destroyed=false;channels=[];
 constructor(key){super();this.id=typeof key==='string'?key:'fake-'+(++id);
  queueMicrotask(()=>{if(peers.has(this.id)){this.emit('error',{type:'unavailable-id'});return;}peers.set(this.id,this);this.open=true;this.emit('open',this.id);});}
 connect(target){const c=new Channel(),other=new Channel();c.paired=other;other.paired=c;this.channels.push(c);const p=peers.get(target);
  queueMicrotask(()=>{if(!p){this.emit('error',{type:'peer-unavailable'});return;}p.channels.push(other);p.emit('connection',other);c.open=other.open=true;other.emit('open');c.emit('open');});return c;}
 destroy(){this.destroyed=true;this.open=false;if(peers.get(this.id)===this)peers.delete(this.id);for(const c of this.channels)c.close();}
}
const flush=()=>new Promise(r=>setImmediate(r));
test('PeerJS 대체 채널로 두 접속자 대전: 입장, 카드 비공개, 액션 동기화, 퇴장',async()=>{
 let hostState,guestState,disconnect;let h,g;
 try{
 h=await connectTactics({mode:'create',name:'방장',PeerClass:FakePeer,onState:s=>hostState=s,onDisconnect:m=>disconnect=m});
 assert.equal(hostState.phase,'lobby');assert.match(h.code,/^\d{6}$/);
 g=await connectTactics({mode:'join',name:'친구',code:h.code,PeerClass:FakePeer,onState:s=>guestState=s});
 assert.equal(hostState.phase,'setup');assert.equal(guestState.side,1);
 await assert.rejects(connectTactics({mode:'join',name:'세번째',code:h.code,PeerClass:FakePeer}),/이미 두 명/);
 const all=['mouse','monkey','elephant','giraffe','horse'],need=hostState.players.map(p=>p.need);
 await h.act('plan',{plan:all.slice(0,need[0])});await flush();assert.deepEqual(guestState.players[0].plan,Array(need[0]).fill(null));
 await assert.rejects(g.act('plan',{plan:Array(need[1]).fill('mouse')}),/서로 다른/);
 await g.act('plan',{plan:all.slice(0,need[1])});await flush();
 assert.equal(hostState.phase,'play');assert.deepEqual(guestState.players[0].plan,['mouse',...Array(need[0]-1).fill(null)]);
 const side=hostState.turn,acting=side===0?h:g,other=side===0?g:h;assert.equal(side,hostState.first);
 const piece=hostState.board.find(p=>p.id===side+'-2');const dest=piece.pos+(side===0?-5:5);
 await assert.rejects(other.act('move',{piece:piece.id,dest}),/차례/);
 await assert.rejects(acting.act('move',{piece:piece.id,dest:0}),/이동할 수 없는/);
 await acting.act('move',{piece:piece.id,dest});await flush();
 assert.equal(hostState.turn,1-side);assert.equal(guestState.turn,1-side);
 assert.equal(hostState.board.find(p=>p.id===piece.id).pos,dest);assert.equal(guestState.board.find(p=>p.id===piece.id).pos,dest);
 g.close();await flush();assert.match(disconnect,/끊겼습니다/);
 }finally{h?.close();g?.close();}
});
test('없는 방 코드는 연결 실패 후 정리',async()=>{
 await assert.rejects(connectTactics({mode:'join',name:'친구',code:'123456',PeerClass:FakePeer}),/방을 찾을 수 없습니다/);
 assert.equal(peers.size,0);
});
