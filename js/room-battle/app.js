const $=s=>document.querySelector(s),main=$('main'),v=$('video'),c=$('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})

let drill=false,retry=false,socket,s,screenId='',seq=0,seen=0,locked=false,err='',last=0,offline=false,audio
const myName=()=>nickname.get()||'나',rivalName=p=>p?.name||'상대'
const safe=t=>t.replace(/[&<>"']/g,m=>'&#'+m.charCodeAt()+';')
const button=(text,action,style='')=>`<button class="${style}" onclick="${action}">${text}</button>`
const exit=button('× 나가기','leave()','exit')
function panel(html){main.innerHTML='<section class="panel">'+html+'</section>'}
function home(msg=''){
 clay=false
 main.innerHTML=`<section class="home"><img src="img/room-battle/arena.svg"><small>◈　1 VS 1　 /　 카메라 대결</small><h1>ROOM<br><b>BATTLE</b></h1>
 ${button('같이하기','together()','primary')}${button('혼자 연습','training()')}<br>
 ${button('◎ 클레이 사격','clayMenu()','clayBtn')} ${button('게임 방법','help()','link')}${button('설정','settings()','link')}<br>
 <a class="portal-back" href="index.html">← 게임 선택</a>
 </section>`
 if(msg)panel('<h2>연결 안내</h2><p></p>'+back)
 if(msg)main.querySelector('p').textContent=msg
}
const back=button('돌아가기','home()')
function together(){
 const network=window.useServer?'서버 연결 모드':'같은 Wi-Fi에서 접속하세요. 연결에는 PeerJS를 사용합니다.'
 panel(`<small>실시간　1 VS 1</small><h2>카메라 대결</h2>
 <p>6자리 방 코드로 친구와 연결하세요.<br>후면 카메라로 서로의 상반신을 비추면 준비할 수 있어요.</p>
 ${button('＋ 방 만들기',"connect('create')",'primary')}${button('방 참여 →','join()')}
 <p class="note">${network}<br>영상·음성은 전송되지 않습니다. 코드는 둘만 공유하세요.</p>
 ${back}`)
}
function training(){
 panel(`<small>연습 모드</small><h2>혼자 연습</h2>
 <p>상대가 없으면 움직이는 표적으로 연습하세요.<br>카메라 연습에서는 사람을 비춰 명중 판정을 확인할 수 있어요.</p>
 ${button('카메라 연습',"connect('drill')",'primary')}${button('움직이는 표적',"connect('solo')")}
 <br>${back}`)
}
function join(){panel(`<h2>${clay?'클레이 사격 · ':''}방 참여</h2><form onsubmit="event.preventDefault();connect('join',this.code.value)"><input name="code" aria-label="방 코드 6자리" autocomplete="off" oninput="this.value=this.value.replace(/[^0-9]/g,'')" required pattern="[0-9]{6}" maxlength="6" inputmode="numeric" placeholder="6자리 코드"><button class="primary">입장</button></form>`+(clay?button('돌아가기','clayMenu()'):back))}
function help(){
 panel(`<h2>게임 방법</h2><div class="rules">
 <p><b>01</b>　밝고 장애물 없는 곳에서 제자리를 지켜요.</p>
 <p><b>02</b>　방 코드로 연결하고 상대 한 명만 화면에 담으세요.</p>
 <p><b>03</b>　조준점 색이 바뀌면 발사! 머리 30 · 몸통 20 · 팔다리 10의 피해를 줘요.</p>
 <p><b>04</b>　탄창은 7발, 발사는 0.5초에 한 번, 재장전은 1.5초예요. 예비 탄약은 무제한!</p>
 <p><b>05</b>　체력 200을 먼저 없애면 승리! 3분이 지나면 남은 체력으로 승부해요.</p></div>`+back)
}
function settings(){panel('<h2>설정</h2>'+['효과음','진동'].map((x,i)=>button(x+(localStorage[i]==='off'?' 꺼짐':' 켜짐'),`localStorage[${i}]=localStorage[${i}]==='off'?'on':'off';settings()`)).join('')+back)}
function feedback(freq){
 if(localStorage[1]!=='off')navigator.vibrate?.(25)
 if(localStorage[0]==='off'||!audio)return
 const o=audio.createOscillator(),g=audio.createGain()
 o.frequency.value=freq;g.gain.value=.08;o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.09)
}
function send(type,data={}){if(s?.solo&&!socket)return practice(type,data);if(socket?.readyState===1)socket.send(JSON.stringify({type,round:s?.round,...data}))}
function stop(){stopClay();endVision();v.srcObject?.getTracks().forEach(t=>t.stop());v.srcObject=null;ctx.clearRect(0,0,c.width,c.height);seen=0;locked=false}
function leave(msg=''){
 warm=null;send('leave');socket?.close();drill=false;retry=false;socket=null;s=null;stop();screenId=err='';offline=false;home(msg)
}
function connect(type,code){
 if(window.AudioContext)audio ||= new AudioContext()
 if(type==='solo')return practice('ready')
 drill=type==='drill'
 const direct=clay||drill||!window.useServer
 if(!drill&&direct&&(!window.Peer||!window.RTCPeerConnection))return home('최신 Chrome에서 열어주세요.')
 panel('연결 중… '+exit)
 let w
 try{w=socket=direct?directRoom(type,code,clay):new WebSocket(location.origin.replace(/^http/,'ws'))}
 catch{return leave('연결을 시작할 수 없습니다. Chrome에서 다시 열어주세요.')}
 w.onopen=()=>send(type,{code,key:s?.key,name:nickname.get()})
 w.onclose=e=>{
 if(socket!==w)return
 if(direct)return leave(e.reason)
 if(s&&e.code===1006){offline=true;panel('연결 복구 중… '+exit);setTimeout(()=>{if(socket===w)connect('resume',s.code)},900);return}
 leave(({4001:'방 코드를 확인하세요',4002:'가득 찬 방',4000:'방이 종료됐습니다'})[e.code]||'연결 실패')
 }
 w.onmessage=e=>{
 if(w!==socket)return
 const n=JSON.parse(e.data)
 const previous=s
 if(offline){
   screenId=''
   offline=false
   seq=n.p[n.i].seq
   s=n
   visibility()
 }
 if(n.round!==s?.round){seq=0;retry=false}
 if(s&&n.p[n.i].hp<s.p[n.i].hp)main.animate([{boxShadow:'inset 0 0 90px #ff164f'},{}],350)
 if(n.pause)seq=n.p[n.i].seq
 s=n;last=performance.now();render()
 if(previous?.round===n.round && n.phase==='play'){
   const before=previous.p[n.i],after=n.p[n.i]
   if(after.hits>before.hits) showImpact(clay?'명중! +10점':hitLabel(partFor(previous.p[1-n.i].hp-n.p[1-n.i].hp)),true)
   else if(after.shots>before.shots) showImpact('빗나감',false)
 }
 }
}
const partFor=damage=>Object.keys(PARTS).find(k=>PARTS[k].damage===damage)
// The moving practice target has rings instead of body parts.
const partName=part=>s?.solo?{head:'중앙',body:'안쪽',limb:'바깥'}[part]:PARTS[part].name
function hitLabel(part){
 if(!part)return '명중!'
 return (part==='head'&&!s?.solo?'헤드샷!':partName(part)+' 명중!')+' -'+PARTS[part].damage
}
function showImpact(label,hit){
 const node=$('#impact')
 if(!node)return
 node.textContent=label
 node.classList.toggle('hit',hit)
 node.getAnimations().forEach(a=>a.cancel())
 node.animate([{opacity:1,translate:'0 8px'},{opacity:1,offset:.6},{opacity:0,translate:'0 -16px'}],600)
 if(hit)feedback(850)
}
let requesting=null
async function camera(){
 if(requesting===socket)return
 if(clay)enableMotion()
 requesting=socket
 const old=socket
 try{
 const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:1280,height:720,frameRate:30},audio:false})
 if(old!==socket){stream.getTracks().forEach(t=>t.stop());return}
 v.srcObject=stream;await v.play()
 if(old!==socket)return
 stream.getVideoTracks()[0].onended=()=>{if(v.srcObject===stream){stop();send('away')}}
 err='';if(!clay)startVision();send('back')
 }catch(e){
   if(old!==socket)return
   err=({NotAllowedError:'주소창의 사이트 설정에서 카메라를 허용하세요.',NotFoundError:'카메라를 찾을 수 없습니다.',NotReadableError:'카메라를 쓰는 다른 앱을 닫고 다시 시도하세요.'})[e.name]||'Chrome에서 카메라 권한을 확인하세요.'
   stop()
 } finally{if(requesting===old)requesting=null}
 retry=s?.phase==='end';screenId=''
}
// One worker per camera session. No images are sent to the peer.
let aimPart='limb',nextShot=0
let vision=null,loaded=false,busy=false,visionTimer,watchdog,people=0,epoch=0
function clearAim(){
 epoch++
 locked=false
 people=seen=0
}
function endVision(){
 clearTimeout(watchdog)
 clearInterval(visionTimer)
 vision?.terminate()
 vision=null
 loaded=busy=false
 clearAim()
}
function visionError(){
 endVision()
 err='인식 오류 · 인터넷과 Chrome 설정을 확인한 뒤 다시 시도하세요.'
 if(s?.phase==='play')send('away')
 stop()
 screenId=''
}
function startVision(){
 endVision()
 const worker=vision=new Worker(new URL('public/vision/person.js?v=2',document.baseURI))
 watchdog=setTimeout(visionError,45000)
 worker.onerror=()=>{if(vision===worker)visionError()}
 worker.onmessage=({data})=>{
   if(vision!==worker)return
   clearTimeout(watchdog)
   if(data.error)return visionError()
   if(data.ready){
     loaded=true
     visionTimer=setInterval(scan,85)
     scan()
     return
   }
   busy=false
   if(data.id!==epoch||s?.pause||document.hidden||offline)return
   people=data.count
   seen=data.count===1?data.at:0
   locked=data.hit
   aimPart=data.part
   if(s)render()
 }
}
function scan(){
 if(busy||!loaded||!v.srcObject||v.readyState<2||!s||!v.videoWidth||document.hidden||s.pause||offline)return
 const portrait=innerHeight>innerWidth
 const width=480,height=Math.round(480*Math.min(innerWidth,innerHeight)/Math.max(innerWidth,innerHeight))
 if(c.width!==width||c.height!==height){c.width=width;c.height=height}
 const scale=Math.max((portrait?height:width)/v.videoWidth,(portrait?width:height)/v.videoHeight)
 const w=v.videoWidth*scale,h=v.videoHeight*scale
 ctx.save()
 ctx.translate(width/2,height/2)
 if(portrait)ctx.rotate(-Math.PI/2)
 ctx.drawImage(v,-w/2,-h/2,w,h)
 ctx.restore()
 const at=performance.now(),id=epoch,worker=vision
 busy=true
 watchdog=setTimeout(visionError,10000)
 createImageBitmap(c).then(frame=>{
   if(vision!==worker){frame.close();return}
   worker.postMessage({frame,at,id},[frame])
 }).catch(()=>{if(vision===worker)visionError()})
}
function targetMessage(){
 if(!loaded)return '사람 인식 준비 중…'
 if(people>1)return '상대 한 명만 비추세요'
 return '상대의 상반신을 비추세요'
}
const weaponHUD=` <svg id="gun" viewBox="0 0 240 200">
 <defs><linearGradient id="metal"><stop stop-color="#12151e"/><stop offset=".4" stop-color="#555963"/><stop offset=".55" stop-color="#292e38"/><stop offset="1" stop-color="#10131c"/></linearGradient>
 <linearGradient id="leather" x2=".8" y2=".6"><stop stop-color="#868486"/><stop offset=".3" stop-color="#393940"/><stop offset="1" stop-color="#14141a"/></linearGradient></defs>
 <g stroke="#13141a" stroke-width="3" fill="url(#leather)">
 <path d="M46 210L51 144Q45 97 83 76L147 73Q181 74 192 119L222 210Z"/>
 <path d="M49 210L58 156Q33 118 75 97L96 93 132 166 112 210Z"/>
 <path d="M70 115Q59 84 84 77L134 99Q156 126 126 135Z"/>
 <path d="M108 119Q145 106 155 86Q175 79 188 116L195 164 138 190Z"/>
 <path d="M77 32L89 14H151L163 32V95L143 126H97L77 95Z" fill="url(#metal)"/>
 <path d="M77 32H163L153 99H87Z" fill="#262935"/>
 <path d="M84 39H156M83 46H157M86 54H154" stroke="#444954"/>
 <path d="M93 33V22H108V29H132V22H147V33Z"/>
 <path d="M105 90H135L141 118H99Z" fill="#da8a37"/>
 <path d="M110 95H130" stroke="#ffd890"/>
 <path d="M120 13V22M98 26H103M137 26H142" stroke="#dcff8b"/>
 <path d="M61 149L105 196M154 137L174 183M161 134L181 180" stroke="#65656a" stroke-width="1"/>
 </g></svg>
 <div class="controls"><button id="load" onclick="act('reload')">↻ 재장전<i></i></button><button class="primary" id="fire" onpointerdown="act('fire')"><svg viewBox="0 0 24 24"><path d="M6 18V8l3-5 3 5v10ZM15 18V9l2-4 2 4v9ZM5 21h15"/></svg>발사</button></div><div id="ammo"></div>`
// Warm-up shots never enter the shared round or consume match ammunition.
let warm
function setText(selector,value){
 const node=$(selector)
 if(node.textContent!==value)node.textContent=value
}
function disable(selector,value){
 const node=$(selector)
 if(node.disabled!==value)node.disabled=value
}
function updateAmmo(player,now,blocked=false){
 const loading=player.reload>now,rule=rulesOf(clay)
 $('#ammo').classList.toggle('urgent',!loading&&player.ammo<=rule.low)
 setText('#ammo',loading?'재장전 중':player.ammo+' / '+rule.ammo)
 $('#load i').style.width=loading?100*(1-(player.reload-now)/rule.reload)+'%':'0'
 disable('#load',!!(loading||player.ammo===rule.ammo||blocked))
 disable('#fire',!!(loading||!player.ammo||blocked))
}
function showAim(ready){
 $('#aim').classList.toggle('target',!!ready)
 $('#aim').classList.toggle('head',!!ready&&aimPart==='head')
}
function act(type){
 if(!s||offline||document.hidden||s.pause)return
 const local=!!$('#warmup')
 if(!local&&(performance.now()-last>1200||s.now<s.start||s.phase!=='play'))return
 const me=local?warm:s.p[s.i],rule=rulesOf(clay)
 if(me.reload||type==='fire'&&!me.ammo||type==='reload'&&me.ammo===rule.ammo)return
 if(type==='fire'&&performance.now()<nextShot)return

 const hit=clay?clayHit():locked&&performance.now()-seen<300
 if(clay&&hit&&type==="fire"&&!local){
   if(clayState.pending)return
   clayState.pending=true
 }
 if(type==='fire'&&rule.gap){
   nextShot=performance.now()+rule.gap
   $('#fire').animate([{filter:'brightness(.45)'},{filter:'none'}],rule.gap)
 }
 if(local){
   if(type==='reload')me.reload=performance.now()+rule.reload
   else{
     me.ammo--
     showImpact(hit?hitLabel(aimPart):me.ammo?'연습 발사':'재장전하세요',hit)
   }
   updateAmmo(me,performance.now())
 }else send(type,{seq:++seq,hit,part:aimPart})
 feedback(type==='fire'?170:500)
 if(type==='fire')$('#gun')?.animate([{filter:'brightness(4)',bottom:'-3dvmin'},{}],160)
}
function warmupHUD(i,checking){
 return `${exit}
 <div id="warmup">
 <div><b></b><span></span></div>
 <button class="primary" id="ready" onclick="${checking?"send('ready')":"camera()"}">${checking?(drill?(clay?'시작':'연습 시작'):'준비 완료'):'카메라 켜기'}</button>
 </div>
 ${drill?'':'<h2 class="roomCode">'+s.code+'</h2>'}
 <div id="aim">+</div><div id="impact"></div>${weaponHUD}`
}
function render(){
 const {i,p,solo,phase,now,start}=s,me=p[i],them=p[1-i]
 const view=s.pause?'pause':phase==='play'?'play':phase==='end'&&!me.ready&&!retry?'end':v.srcObject?'check':'room'
 const id=[view,me.ready,view==='room'&&them?.ready,s.round,err,me.away].join()
 if(id!==screenId){
 cancelAnimationFrame(animationFrame)
 stopClayFrame()
 screenId=id
 if(view==='pause')panel((solo?'연습 일시 정지':'일시 정지 · 20초 내 연결 복구')+exit+'<p>'+err+'</p>'+(me.away?button('다시 연결',solo||v.srcObject?"send('back')":"camera()"):'상대 복귀 대기 중'))
 if(view==='room'||view==='check'){
   warm ||= stats(clay)
   main.innerHTML=warmupHUD(i,view==='check')
 }else if(view!=='pause')warm=null
 if(view==='end'){

 stop();feedback(720)
  const trainingRound=solo||drill
 const won=clay?drill||me.hits>them.hits:trainingRound?!them.hp:me.hp>them.hp
 const result=clay?(drill?'기록 도전 완료':won?'승리':me.hits===them.hits?'무승부':'패배'):won?'승리':trainingRound?'시간 종료':me.hp===them.hp?'무승부':'패배'
 const summary=clay?clayResult(me,them):trainingRound?`표적 남은 체력　${them.hp} / ${RULES.battle.hp}`:safe(`${myName()} ${me.hp} HP　·　${rivalName(them)} ${them.hp} HP`)
 panel(`<div class="result"><small>${clay?'클레이 사격':trainingRound?'연습 결과':s.round+'라운드'}</small>
 <h2 class="${won?'won':''}">${result}</h2>${summary}
 <div class="scores"><div>발사<strong>${me.shots}발</strong></div><div>명중<strong>${me.hits}회</strong></div><div>명중률<strong>${Math.round(100*me.hits/(me.shots||1))}%</strong></div></div>
 ${button(trainingRound?'다시 하기':'재대결',solo?"send('ready')":'camera()','primary')}${button('로비로','leave()')}</div>`)
 }
 if(view==='play')main.innerHTML=`
 <div class="hud"><div>나 ${me.hp}<meter max=${me.hp} value=${me.hp}></meter></div><div id="time"></div><div>상대<meter max=${me.hp} value=${me.hp}></meter></div></div>
 ${solo?'<div id="dummy"></div>':''}<div id="aim">+</div><div id="status"></div><div id="impact"></div>
 ${weaponHUD}<button class="quit" aria-label="게임 나가기" onclick="leave()">×</button>`
 if(clay&&view==='play'){
   $('.hud').innerHTML='<div id="myScore"></div><div id="time"></div><div id="rivalScore"></div>'
   startClay()
 }
 if(view==='play'&&solo)animate()
 }
 const fresh=seen&&performance.now()-seen<300
 if(view==='check'||view==='room'){
   const checking=view==='check'
   const time=performance.now()
   if(warm.reload&&time>=warm.reload){warm.reload=0;warm.ammo=rulesOf(clay).ammo}
   updateAmmo(warm,time)
   showAim(locked&&fresh)
   setText('#warmup b',drill?'카메라 연습':me.ready?rivalName(them)+' 준비 중':!them?'상대 입장 대기 중':them.ready?rivalName(them)+' 준비 완료':them.name?them.name+' 님과 대결 준비':'대결 준비')
   if(clay){
     if(drill)setText('#warmup b','클레이 사격')
     setText('#warmup span',err||(!checking?'카메라를 켜고 준비하세요':motionBasis?'휴대폰을 움직여 조준하세요':'화면을 드래그해 조준하세요'))
     disable('#ready',!!(checking&&(me.ready||!them)))
     return
   }
   setText('#warmup span',err||(!checking?'대기 중에도 자유롭게 발사할 수 있어요':fresh?'상대 인식 완료':targetMessage()))
   disable('#ready',!!(checking&&(me.ready||!them||!fresh)))
 }
 if(view!=='play')return
 if(clay)return clayHud(me,them,now,start)
 const seconds=Math.min(180,Math.ceil((start+180000-now)/1000))
 $('#time').classList.toggle('urgent',seconds<=15)
 setText('#time',[Math.floor(seconds/60),seconds%60].map(x=>String(x).padStart(2,'0')).join(':'))
 const meters=document.querySelectorAll('meter')
 ;[me,them].forEach((x,j)=>{
   const bar=meters[j],label=bar.parentNode.firstChild
   const text=(j?(solo||drill?'표적':rivalName(x)):myName())+' '+x.hp+' HP'
   if(bar.value!==x.hp)bar.value=x.hp
   if(label.nodeValue!==text)label.nodeValue=text
 })
 const loading=me.reload>now
 updateAmmo(me,now,now<start)
 showAim(locked&&fresh)
 $('#status').classList.toggle('count',now<start)
 setText('#status',now<start?Math.ceil((start-now)/1000):loading?'장전 중 · '+((me.reload-now)/1000).toFixed(1)+'초':!me.ammo?'재장전하세요':locked&&(solo||fresh)?'조준 완료 · '+partName(aimPart)+' '+PARTS[aimPart].damage:solo?'원이 중앙에 오면 발사':fresh?'상대를 조준하세요':targetMessage())
}
let animationFrame
function animate(){
 if(!s?.solo||!$('#dummy'))return
 const dx=main.clientWidth*.23*Math.sin((s.now+performance.now()-last-s.start)/660)
 $('#dummy').style.marginLeft=dx+'px';
 const off=Math.abs(dx)/main.clientHeight
 locked=off<.09;aimPart=off<.03?'head':off<.06?'body':'limb';seen=performance.now()
 animationFrame=requestAnimationFrame(animate)
}
function visibility(){
 clearAim()
 if(!s)return
 const missing=!s.solo&&s.phase==='play'&&!v.srcObject
 if(s.phase==='wait'&&!v.srcObject&&!s.p[s.i].away)return
 send(document.hidden||missing?'away':'back')
}
window.onpageshow=visibility
document.onvisibilitychange=visibility
window.onresize=()=>{
 clearAim()
 scan()
 if(s&&!offline)render()
}
window.onpagehide=()=>{stop();send('away')}
// Installed apps can lock immediately. Mobile tabs often require a user gesture.
async function landscape(fullscreen=false){
 if(fullscreen && !document.fullscreenElement && document.fullscreenEnabled){
   try{await document.documentElement.requestFullscreen()}catch{}
 }
 try{await screen.orientation?.lock?.('landscape')}catch{
   // Keep the landscape layout even if the browser denies orientation control.
 }
}
if(navigator.maxTouchPoints || matchMedia('(pointer:coarse)').matches){
 landscape()
 document.addEventListener('click',()=>landscape(true),{once:true,capture:true})
}
home()
