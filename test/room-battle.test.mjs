import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const {RULES,stats,sync,applyInput}=require('../js/room-battle/match.js')
const {bodyPart}=require('../js/room-battle/parts.js')

function battle(t,clay=false){
 t.mock.timers.enable({apis:['Date'],now:1_000_000})
 const player=()=>({...stats(clay),ws:{send(){}}})
 const room={clay,code:'123456',phase:'play',round:1,start:Date.now(),p:[player(),player()]}
 const send=(type,data={},i=0)=>applyInput(room,room.p[i],{type,round:1,seq:room.p[i].seq+1,...data})
 return {room,send,wait:ms=>{t.mock.timers.tick(ms);sync(room)}}
}

test('부위별 데미지: 머리 30, 몸통 20, 팔다리 10',t=>{
 const {room,send,wait}=battle(t)
 for(const [part,hp] of [['head',170],['body',150],['limb',140],['constructor',130]]){
  send('fire',{hit:true,part});assert.equal(room.p[1].hp,hp);wait(500)
 }
 send('fire',{hit:false,part:'head'})
 assert.equal(room.p[1].hp,130)
})

test('연타해도 0.5초에 한 발만 나가고 통신 지연은 허용한다',t=>{
 const {room,send,wait}=battle(t)
 for(let i=0;i<20;i++){send('fire');wait(50)}
 assert.ok(room.p[0].shots<=3,`1초에 ${room.p[0].shots}발`)
 const before=room.p[0].shots
 wait(1000);send('fire');wait(400);send('fire')
 assert.equal(room.p[0].shots,before+2)
})

test('탄창 7발, 재장전 1.5초',t=>{
 const {room,send,wait}=battle(t)
 for(let i=0;i<8;i++){send('fire');wait(500)}
 assert.equal(room.p[0].shots,7);assert.equal(room.p[0].ammo,0)
 send('reload');wait(1499);assert.equal(room.p[0].ammo,0)
 wait(1);assert.equal(room.p[0].ammo,7)
})

test('헤드샷 7발이면 체력이 음수가 되지 않고 바로 끝난다',t=>{
 const {room,send,wait}=battle(t)
 for(let i=0;i<7;i++){send('fire',{hit:true,part:'head'});wait(500)}
 assert.equal(room.p[1].hp,0);assert.equal(room.phase,'end')
})

test('클레이는 12발에 연사 제한이 없고 체력이 줄지 않는다',t=>{
 const {room,send}=battle(t,true)
 for(let i=0;i<12;i++)send('fire',{hit:true})
 assert.equal(room.p[0].shots,12);assert.equal(room.p[1].hp,RULES.clay.hp)
})

// A person facing the camera in a 480x270 frame, arms slightly out. Pixel coordinates.
const person={7:[250,50],8:[230,50],11:[270,85],12:[210,85],13:[290,120],14:[190,120],15:[300,155],16:[180,155],23:[258,160],24:[222,160],25:[262,205],26:[218,205],27:[264,250],28:[216,250]}
const aimAt=(x,y,pose=person)=>{
 const marks=Array.from({length:33},()=>({x:0,y:0}))
 for(const [i,[px,py]] of Object.entries(pose))marks[i]={x:(px-x+240)/480,y:(py-y+135)/270}
 return bodyPart(marks,480,270)
}
test('조준점 위치로 부위를 구분한다',()=>{
 for(const [x,y,part] of [[240,48,'head'],[240,35,'head'],[240,80,'body'],[240,120,'body'],[240,150,'body'],
  [290,120,'limb'],[182,150,'limb'],[263,215,'limb'],[216,245,'limb']])assert.equal(aimAt(x,y),part,`${x},${y}`)
})
test('머리 옆으로 든 팔은 머리가 아니고, 몸 앞의 팔은 몸통이다',()=>{
 const raised={...person,13:[285,55],15:[285,20]}
 assert.equal(aimAt(285,45,raised),'limb')
 const holding={...person,13:[285,120],15:[245,110],14:[195,120],16:[235,110]}
 assert.equal(aimAt(245,110,holding),'body')
})
