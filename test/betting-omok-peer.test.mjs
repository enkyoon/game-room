import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {connectOmok} from '../js/betting-omok-peer.mjs';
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

test('배팅 오목 PeerJS 2인 접속, 비공개 배분, 동기화, 세 번째 참가 차단',async()=>{
 let h,g,hs,gs,disconnect;
 try{
 h=await connectOmok({mode:'create',name:'방장',PeerClass:FakePeer,onState:s=>hs=s,onDisconnect:m=>disconnect=m});
 assert.equal(hs.phase,'lobby');
 g=await connectOmok({mode:'join',name:'친구',code:h.code,PeerClass:FakePeer,onState:s=>gs=s});
 assert.equal(hs.phase,'choose');assert.equal(gs.side,1);
 await assert.rejects(connectOmok({mode:'join',name:'세번째',code:h.code,PeerClass:FakePeer}),/이미 두 명/);
 const chooser=hs.chooser===0?h:g,other=hs.chooser===0?g:h;
 await assert.rejects(other.act('choose',{round:1,cells:[0,1,2]}),/차례/);
 await chooser.act('choose',{round:1,cells:[0,1,2]});await flush();
 await h.act('bid',{round:1,bid:[1,7,2]});await flush();
 assert.equal(gs.players[0].bid,null);assert.equal(gs.players[0].submitted,true);assert.equal(gs.players[0].points,null);assert.equal(hs.players[1].points,null);assert.equal(gs.players[1].points,10);
 await assert.rejects(g.act('bid',{round:1,bid:[20,0,0]}),/보유/);
 await g.act('bid',{round:1,bid:[3,1,4]});await flush();
 assert.deepEqual(hs.board,gs.board);assert.deepEqual([hs.board[0],hs.board[1],hs.board[2]],[1,0,1]);assert.equal(hs.round,2);
 assert.deepEqual(hs.last.bid,[1,7,2]);assert.deepEqual(gs.last.bid,[3,1,4]);assert.equal(gs.last.bids,undefined);assert.equal(gs.players[1].points,11);
 g.close();await flush();assert.match(disconnect,/끊겼습니다/);
 }finally{h?.close();g?.close();}
});
test('존재하지 않는 배팅 오목 방은 연결 실패',async()=>{await assert.rejects(connectOmok({mode:'join',name:'친구',code:'123456',PeerClass:FakePeer}),/방을 찾을 수 없습니다/);assert.equal(peers.size,0);});
