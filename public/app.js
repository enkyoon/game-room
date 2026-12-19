const $=s=>document.querySelector(s),main=$('main'),v=$('video'),c=$('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
const detector=window.AR&&new AR.Detector({dictionaryName:'ARUCO'})
let drill=false,retry=false,socket,s,screenId='',seq=0,seen=0,locked=false,err='',last=0,offline=false,audio
const button=(text,action,style='')=>`<button class="${style}" onclick="${action}">${text}</button>`
const exit=button('× 나가기','leave()','exit')
function panel(html){main.innerHTML='<section class="panel">'+html+'</section>'}
function home(msg=''){
 main.innerHTML=`<section class="home"><img src="arena.svg"><small>◈　1 V 1　 /　 AR DUEL</small><h1>ROOM<br><b>BATTLE</b></h1>
 ${button('같이하기','together()','primary')}${button('혼자 연습','training()')}<br>
 ${button('게임 방법','help()','link')}${button('설정','settings()','link')}<br>
 <a class="link" href="cards.html" target="_blank">표식 카드 인쇄 ↗</a></section>`
 if(msg)panel('<h2>연결 안내</h2><p></p>'+back)
 if(msg)main.querySelector('p').textContent=msg
}
const back=button('돌아가기','home()')
function together(){
 const network=window.useServer?'서버 연결 모드':'같은 Wi-Fi에서 두 기기를 연결하세요. 연결 설정에 PeerJS를 사용합니다.'
 panel(`<small>LIVE　/　1 VS 1</small><h2>카메라 대결</h2>
 <p>각자 A와 B 카드를 옷에 붙이고 상대 카드를 조준하세요.<br>방장이 6자리 코드를 알려주면 상대가 입력합니다.</p>
 ${button('＋ 방 만들기',"connect('create')",'primary')}${button('방 참여 →','join()')}
 <p class="note">${network}<br>영상과 음성은 전송하지 않습니다. 방 코드는 상대에게만 알려주세요.</p>
 ${back}<a class="link" href="cards.html" target="_blank">표식 카드 인쇄 ↗</a>`)
}
function training(){
 panel(`<small>TRAINING</small><h2>혼자 연습</h2>
 <p>B · 42 카드를 벽에 붙이거나 다른 화면에 띄우세요.<br>카메라로 카드를 조준해 5번 맞히면 성공입니다.</p>
 ${button('카메라 연습',"connect('drill')",'primary')}${button('움직이는 표적',"connect('solo')")}
 <br>${back}<a class="link" href="cards.html" target="_blank">표식 카드 보기 ↗</a>`)
}
function join(){panel(`<h2>방 참여</h2><form onsubmit="event.preventDefault();connect('join',this.code.value)"><input name="code" required pattern="[0-9]{6}" maxlength="6" inputmode="numeric" placeholder="6자리 코드"><button class="primary">입장</button></form>`+back)}
function help(){
 panel('<h2>게임 방법</h2><p>밝은 실내에서 장애물을 치우고 제자리에 서세요.<br>카드 두 장을 인쇄해 A와 B가 한 장씩 옷에 붙이세요.<br>코드를 공유하고 상대 카드를 비춘 뒤 준비를 누르세요.<br>중앙 조준점에 상대 표식이 들어오면 발사하세요.<br>AIM을 누르고 있으면 화면이 확대됩니다. FIRE로 발사하세요.<br>5회 명중 또는 3분 후 체력이 높은 쪽이 승리합니다.</p>'+back)}
function settings(){panel('<h2>설정</h2>'+['효과음','진동'].map((x,i)=>button(x+(localStorage[i]==='off'?' 꺼짐':' 켜짐'),`localStorage[${i}]=localStorage[${i}]==='off'?'on':'off';settings()`)).join('')+back)}
function feedback(freq){
 if(localStorage[1]!=='off')navigator.vibrate?.(25)
 if(localStorage[0]==='off'||!audio)return
 const o=audio.createOscillator(),g=audio.createGain()
 o.frequency.value=freq;g.gain.value=.08;o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.09)
}
function send(type,data={}){if(s?.solo&&!socket)return practice(type,data);if(socket?.readyState===1)socket.send(JSON.stringify({type,round:s?.round,...data}))}
function stop(){v.srcObject?.getTracks().forEach(t=>t.stop());v.srcObject=null;ctx.clearRect(0,0,c.width,c.height);seen=0;locked=false}
function leave(msg=''){
 send('leave');socket?.close();drill=false;retry=false;socket=null;s=null;stop();screenId=err='';offline=false;home(msg)
}
function connect(type,code){
 if(window.AudioContext)audio ||= new AudioContext()
 if(type==='solo')return practice('ready')
 drill=type==='drill'
 const direct=drill||!window.useServer
 if(!drill&&direct&&(!window.Peer||!window.RTCPeerConnection))return home('최신 Chrome에서 열어주세요.')
 panel('연결 중… '+exit)
 let w
 try{w=socket=direct?directRoom(type,code):new WebSocket(location.origin.replace(/^http/,'ws'))}
 catch{return leave('연결을 시작할 수 없습니다. Chrome에서 다시 열어주세요.')}
 w.onopen=()=>send(type,{code,key:s?.key})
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
   if(after.hits>before.hits) showImpact('명중!',true)
   else if(after.shots>before.shots) showImpact('빗나감',false)
 }
 }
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
let requesting=false
async function camera(){
 if(requesting)return
 requesting=true
 const old=socket
 try{
 const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:1280,height:720,frameRate:30},audio:false})
 if(old!==socket){stream.getTracks().forEach(t=>t.stop());return}
 v.srcObject=stream;await v.play()
 stream.getVideoTracks()[0].onended=()=>{stop();send('away')}
 err='';send('back')
 }catch{err='HTTPS와 카메라 권한을 확인한 뒤 다시 시도하세요.';stop()}
 finally{requesting=false}
 retry=s?.phase==='end';screenId=''
}
function scan(){
 if(!v.srcObject||v.readyState<2||!s||!v.videoWidth)return
 if(document.hidden||s.pause||offline)return
 const scaleDown=480/Math.max(innerWidth,innerHeight)
 const w=Math.round(innerWidth*scaleDown),h=Math.round(innerHeight*scaleDown)
 if(c.width!==w||c.height!==h){c.width=w;c.height=h}
 ctx.clearRect(0,0,w,h)
 const scale=Math.max(w/v.videoWidth,h/v.videoHeight),a=v.videoWidth*scale,b=v.videoHeight*scale
 ctx.drawImage(v,(w-a)/2,(h-b)/2,a,b)
 const marker=detector.detect(ctx.getImageData(0,0,w,h)).find(m=>m.id===(s.i?17:42))
 ctx.clearRect(0,0,w,h);locked=false
 if(!marker)return
 ctx.beginPath();for(const pt of marker.corners)ctx.lineTo(pt.x,pt.y)
 ctx.closePath();locked=ctx.isPointInPath(w/2,h/2);seen=performance.now()
 ctx.strokeStyle=locked?'#baff41':'white';ctx.lineWidth=2;ctx.stroke()
}
setInterval(scan,90)
function act(type){
 if(!s||offline||document.hidden||performance.now()-last>1200||s.pause||s.now<s.start||s.phase!=='play')return
 const me=s.p[s.i]
 if(me.reload||type==='fire'&&!me.ammo||type==='reload'&&me.ammo===12)return
 send(type,{seq:++seq,hit:locked&&performance.now()-seen<200})
 feedback(type==='fire'?170:500)
 if(type==='fire')$('#gun')?.animate([{filter:'brightness(4)',bottom:'-3dvmin'},{}],160)
}
function render(){
 const {i,p,solo,phase,now,start}=s,me=p[i],them=p[1-i]
 const view=s.pause?'pause':phase==='play'?'play':phase==='end'&&!me.ready&&!retry?'end':v.srcObject?'check':'room'
 const id=[view,me.ready,view==='room'&&them?.ready,s.round,err,me.away].join()
 if(id!==screenId){
 screenId=id;main.classList.remove('zoom')
 if(view==='pause')panel('일시 정지 · 20초 내 연결 복구'+exit+'<p>'+err+'</p>'+(me.away?button('다시 연결',solo||v.srcObject?"send('back')":"camera()"):'상대 복귀 대기 중'))
 if(view==='room'&&drill)panel('<small>CAMERA TEST</small><h2>B · 42 카드 조준</h2><p>'+(err||'후면 카메라를 허용하고 B 카드를 비추세요.')+'</p>'+button('카메라 점검','camera()','primary')+exit)
 if(view==='room'&&!drill)panel(`<small>ROOM CODE</small><h2>${s.code}</h2>내 카드 ${i?'B · 42':'A · 17'}　/　${them?them.ready?'상대 준비 완료':'상대 입장':'상대 입장 대기'}<p>${err||'상대 표식을 확인합니다. 영상은 기기에만 남습니다.'}</p>${button('카메라 점검','camera()','primary')}${exit}`)
 if(view==='check')main.innerHTML=exit+(drill?'':'<strong class="roomCode">방 '+s.code+'</strong>')+'<div id="aim">+</div><div class="check"><span></span> <button class="primary" disabled onclick="send(\'ready\')">준비 완료</button></div>'
 if(view==='end'){

 stop();feedback(720)
 panel(`<small>${solo||drill?'PRACTICE':'ROUND '+s.round}</small><h2>${me.hp===them.hp?'무승부':me.hp>them.hp?'승리':'패배'}</h2>내 체력 ${me.hp}　상대 ${them.hp}<p>발사 ${me.shots}　명중 ${me.hits}　명중률 ${Math.round(100*me.hits/(me.shots||1))}%</p>${button('재대결',solo?"send('ready')":'camera()','primary')}${button('메인으로','leave()')}`)
 }
 if(view==='play')main.innerHTML=`
 <div class="hud"><div>나 ${me.hp}<meter max=100 value=100></meter></div><div id="time"></div><div>상대<meter max=100 value=100></meter></div></div>
 ${solo?'<div id="dummy"></div>':''}<div id="aim">+</div><div id="status"></div><div id="impact"></div>
 <svg id="gun" viewBox="0 0 240 200">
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
 <div class="controls"><button id="ads" onpointerdown="this.setPointerCapture(event.pointerId);main.classList.add('zoom')" onlostpointercapture="main.classList.remove('zoom')">AIM</button><button id="load" onclick="act('reload')">↻ 재장전<i></i></button><button class="primary" id="fire" onpointerdown="act('fire')">FIRE</button></div><div id="ammo"></div><button style="position:absolute;left:6%;top:28%" onclick="leave()">×</button>`
 }
 const fresh=seen&&performance.now()-seen<200
 if(view==='check'){
 $('.check span').textContent=me.ready?'상대 준비 대기':!them?'상대 입장 대기':fresh?'표식 확인':drill?'B · 42 카드를 비추세요':i?'A · 17 카드를 비추세요':'B · 42 카드를 비추세요'
 $('.check button').disabled=me.ready||!them||!fresh
 }
 if(view!=='play')return
 const seconds=Math.ceil((start+180000-now)/1000)
 $('#time').textContent=[Math.floor(seconds/60),seconds%60].map(x=>String(x).padStart(2,'0')).join(':')
 ;[me,them].forEach((x,j)=>{const bar=document.querySelectorAll('meter')[j];bar.value=x.hp;bar.parentNode.firstChild.nodeValue=(j?(solo||drill?'표적 ':'상대 '):'나 ')+x.hp+' HP'})
 $('#ammo').textContent=me.reload?'장전 중':(me.ammo<=3?'LOW AMMO · ':'')+me.ammo+' / ∞'
 const loading=me.reload>now
 $('#load i').style.width=loading?100*(1-(me.reload-now)/1500)+'%':'0'
 $('#load').disabled=loading||me.ammo===12||now<start
 $('#fire').disabled=loading||!me.ammo||now<start
 $('#aim').classList.toggle('target',!!(locked&&fresh))
 $('#status').classList.toggle('count',now<start)
 $('#status').textContent=now<start?Math.ceil((start-now)/1000):loading?'장전 중 · '+((me.reload-now)/1000).toFixed(1)+'초':!me.ammo?'재장전하세요':locked&&(solo||fresh)?'조준 완료':solo?'원이 중앙에 오면 발사':fresh?'표식 감지':drill?'B 카드 탐색 중':'상대 표식 탐색 중'
}
function animate(){
 if(s?.solo&&$('#dummy')){
 const factor=main.classList.contains('zoom')?1.45:1
 $('#dummy').style.scale=factor
 $('#dummy').style.transform='translate('+(-50/factor)+'%,'+(-50/factor)+'%)'
 const dx=main.clientWidth*.23*Math.sin((s.now+performance.now()-last-s.start)/660)
 $('#dummy').style.marginLeft=dx*factor+'px';locked=Math.abs(dx)<main.clientHeight*.09;seen=performance.now()
 }
 requestAnimationFrame(animate)
}
function visibility(){
 main.classList.remove('zoom')
 locked=false
 seen=0
 if(!s)return
 const missing=!s.solo&&s.phase==='play'&&!v.srcObject
 if(s.phase==='wait'&&!v.srcObject)return
 send(document.hidden||missing?'away':'back')
}
window.onpageshow=visibility
document.onvisibilitychange=visibility;window.onresize=visibility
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
home();animate()
