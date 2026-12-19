// Static hosting uses the same HUD and controls without a WebSocket.
let practiceClock
function practice(type, data = {}) {
  const now = performance.now()
  if (type === 'leave') {
    clearInterval(practiceClock)
    return
  }
  if (type === 'ready') {
    clearInterval(practiceClock)
    const player = () => ({hp:100, ammo:12, shots:0, hits:0, reload:0})
    s = {turn:data.turn, first:data.first, solo:true, i:0, p:[player(),player()], now, start:now+3000,
         phase:'play', round:(s?.round || 0)+1, pause:0}
    locked=false
    practiceClock=setInterval(()=>practice('tick'), 60)
  }
  if (!s || s.phase !== 'play') return
  const [me,target]=s.p
  if (type==='away' && !s.pause) {
    s.pause=now
    me.away=true
  }
  if (type==='back' && s.pause) {
    s.start+=now-s.pause
    if(me.reload)me.reload+=now-s.pause
    s.pause=0
    me.away=false
  }
  if(s.pause)return render()
  s.now=last=now
  if(me.reload && me.reload<=now){
    me.ammo=12
    me.reload=0
  }
  if(now>=s.start && now<s.start+180000 && !me.reload){
    if(type==='reload' && me.ammo<12)me.reload=now+1500
    if(type==='fire' && me.ammo){
      me.ammo--
      me.shots++
      if(data.hit){
        me.hits++
        target.hp-=20
      }
      showImpact(data.hit?'명중!':'빗나감',data.hit)
    }
  }
  if(!target.hp || now>=s.start+180000){
    s.phase='end'
    clearInterval(practiceClock)
  }
  render()
}

function startTurn(turn) {
  if(window.AudioContext) audio ||= new AudioContext()
  practice('ready', {turn, first:turn===2 ? s.first : null})
}

function finishTurn() {
  const {shots,hits}=s.p[0]
  const time=Math.min(18000,Math.round((s.now-s.start)/10))
  const score={shots,hits,time}
  const line=(n,x)=>`<p>${n}P　명중 ${x.hits}회 · 발사 ${x.shots}발 · ${(x.time/100).toFixed(2)}초</p>`
  const done=button('메인으로','leave()')
  feedback(720)
  if(s.turn===1){
    s.first=score
    panel('<h2>2P에게 넘겨주세요</h2>'+line(1,score)+button('2P 시작','startTurn(2)','primary')+done)
    return
  }
  const a=s.first
  const result=a.hits-hits || shots-a.shots || time-a.time
  const title=result===0?'무승부':result>0?'1P 승리':'2P 승리'
  panel('<h2>'+title+'</h2>'+line(1,a)+line(2,score)+button('재대결','startTurn(1)','primary')+done)
}
