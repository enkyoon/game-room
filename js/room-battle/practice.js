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
    s = {solo:true, i:0, p:[stats(),stats()], now, start:now+3000,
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
    me.ammo=RULES.battle.ammo
    me.reload=0
  }
  if(now>=s.start && now<s.start+180000 && !me.reload){
    if(type==='reload' && me.ammo<RULES.battle.ammo)me.reload=now+RULES.battle.reload
    if(type==='fire' && me.ammo){
      me.ammo--
      me.shots++
      if(data.hit){
        me.hits++
        target.hp=Math.max(0,target.hp-damageOf(data.part))
      }
      showImpact(data.hit?hitLabel(data.part):'빗나감',data.hit)
    }
  }
  if(!target.hp || now>=s.start+180000){
    s.phase='end'
    clearInterval(practiceClock)
  }
  render()
}
