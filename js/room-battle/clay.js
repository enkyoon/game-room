// Camera-only score mode. Sensor samples and target directions stay on the phone.
let clay=false, motionBasis, clayFrame, clayState
function clayMenu(){
 clay=true
 panel(`<small>◎　CLAY　 /　 60 SEC</small><h2>클레이 사격</h2>
 <p>휴대폰을 움직여 주황색 표적을 중앙에 맞추고 발사하세요.<br>60초 동안 명중할 때마다 <b>10점</b>을 얻어요.</p>
 ${button('혼자 도전',"connect('drill')",'primary')}${button('방 만들기',"connect('create')")}${button('방 참여','join()')}
 <p class="note">2인전은 같은 Wi-Fi에서 방 코드를 공유하세요.<br>제자리에서 플레이하세요. 화면을 드래그해도 조준할 수 있어요.</p>${back}`)
}
function bestClay(){
 try{return Number(localStorage.clayBest)||0}catch{return 0}
}
function clayResult(me,them){
 const score=me.hits*10
 if(!drill)return safe(myName()+' '+score+'점　·　'+rivalName(them)+' '+them.hits*10+'점')
 const best=Math.max(score,bestClay())
 try{localStorage.clayBest=best}catch{}
 return '내 점수 '+score+'점　·　최고 기록 '+best+'점'
}
// W3C Z-X-Y rotation. The rear camera looks down the device's negative Z.
function readClayOrientation({alpha,beta,gamma}){
 if(![alpha,beta,gamma].every(Number.isFinite))return
 const [a,b,g]=[alpha,beta,gamma].map(x=>x*Math.PI/180)
 const [A,B,G]=[a,b,g].map(Math.cos),[u,w,h]=[a,b,g].map(Math.sin)
 const x=[A*G-u*w*h,u*G+A*w*h,-B*h], y=[-u*B,A*B,w]
 const forward=[-A*h-u*w*G,-u*h+A*w*G,-B*G]
 const sign=innerWidth>innerHeight&&screen.orientation?.angle===270?-1:1
 motionBasis=[y.map(n=>-sign*n),x.map(n=>sign*n),forward]
}
async function enableMotion(){
 const link=socket
 try{
   if(window.DeviceOrientationEvent?.requestPermission &&
      await DeviceOrientationEvent.requestPermission()!=='granted')return
   if(link===socket)addEventListener('deviceorientation',readClayOrientation)
 }catch{} // Drag remains available.
}
function stopClayFrame(){
 cancelAnimationFrame(clayFrame)
 clayState=null
}
function stopClay(){
 stopClayFrame()
 removeEventListener('deviceorientation',readClayOrientation)
 motionBasis=null
}
function startClay(){
 main.insertAdjacentHTML('afterbegin','<div id="pan"></div><div id="disc" hidden></div>')
 const surface=$('#pan')
 let lastPoint
 surface.onpointerdown=e=>{
   surface.setPointerCapture(e.pointerId)
   lastPoint=e
 }
 surface.onpointermove=e=>{
   if(!surface.hasPointerCapture(e.pointerId)||!lastPoint||!clayState?.active)return
   const dx=(e.clientX-lastPoint.clientX)/main.clientHeight
   const dy=(e.clientY-lastPoint.clientY)/main.clientHeight
   lastPoint=e
   const portrait=innerHeight>innerWidth
   clayState.x+=portrait?dy:dx
   clayState.y+=portrait?-dx:dy
   clayState.anchor=null
 }
 drawClay()
}
// Both players get the same sequence of angular offsets, relative to their aim.
function spawnClay(index){
 let seed=(Number(s.code)+s.round*17389+index*7919)>>>0
 function random(){
   seed=Math.imul(seed^(seed>>>16),0x45d9f3b)
   return ((seed^(seed>>>16))>>>0)/4294967296
 }
 const x=(random()<.5?-1:1)*(.19+.14*random()),y=(random()-.5)*.32
 const anchor=motionBasis?.[2].map((n,i)=>n+x*motionBasis[0][i]-y*motionBasis[1][i])
 return {index,x,y,anchor,active:true}
}
function clayHit(){
 return !!clayState?.active&&Math.hypot(clayState.x,clayState.y)<=.076
}
function drawClay(){
 const index=s.p[s.i].hits, disc=$('#disc')
 if(!disc)return
 if(!clayState||index!==clayState.index){
   clayState={index,at:performance.now()+350,active:false}
   disc.hidden=true
 }
 if(!clayState.active&&s.now>=s.start&&performance.now()>=clayState.at){
   clayState=spawnClay(index)
   disc.hidden=false
   disc.animate([{scale:'.45',opacity:0},{scale:'1',opacity:1}],130)
 }
 const t=clayState
 if(t.active){
   if(t.anchor){
     const [right,up,z]=motionBasis.map(axis=>axis.reduce((sum,n,i)=>sum+n*t.anchor[i],0))
     t.x=right/Math.max(.05,z)
     t.y=-up/Math.max(.05,z)
   }
   const limitX=main.clientWidth/main.clientHeight*.5-.1
   const dx=Math.max(-limitX,Math.min(limitX,t.x)),dy=Math.max(-.38,Math.min(.38,t.y))
   const outside=dx!==t.x||dy!==t.y
   disc.classList.toggle('edge',outside)
   disc.style.transform='translate(-50%,-50%) translate('+dx*100+'dvmin,'+dy*100+'dvmin) rotate('+(outside?Math.atan2(t.y-dy,t.x-dx):0)+'rad)'
 }
 $('#aim').classList.toggle('target',clayHit())
 clayFrame=requestAnimationFrame(drawClay)
}
function clayHud(me,them,now,start){
 const seconds=Math.max(0,Math.min(60,Math.ceil((start+60000-now)/1000)))
 setText('#myScore',myName()+' '+me.hits*10+'점')
 setText('#rivalScore',drill?'최고 '+bestClay()+'점':rivalName(them)+' '+them.hits*10+'점')
 setText('#time',seconds===60?'01:00':'00:'+String(seconds).padStart(2,'0'))
 $('#time').classList.toggle('urgent',seconds<=10)
 updateAmmo(me,now,now<start)
 $('#status').classList.toggle('count',now<start)
 const message=now<start?Math.ceil((start-now)/1000):me.reload>now?'장전 중':!me.ammo?'재장전하세요':!motionBasis&&!me.hits?'화면을 드래그해 조준하세요':''
 $('#status').hidden=!message
 setText('#status',String(message))
}
