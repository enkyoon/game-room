// A data channel carries inputs and snapshots only. No media tracks are added.
function directRoom(mode, suppliedCode, clay=false) {
  const drill = mode === 'drill'
  const host = mode !== 'join'
  const code = host ? String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000) : suppliedCode
  const name = (clay?'room-clay-v1-':'room-battle-v5-') + code
  let peer, channel, tick, timer, heartbeat
  let lastPacket = Date.now()
  const room = {clay,code, phase:'wait', round:0, start:0, p:[]}
  const link = {
    readyState:1,
    send(raw) {
      if(link.readyState!==1)return
      if(!host) {
        if(channel?.open) channel.send(raw)
        return
      }
      const m=JSON.parse(raw)
      if(m.type!=='leave') applyInput(room,room.p[0],m)
    },
    close() {
      if(link.readyState!==1)return
      link.readyState=3
      clearInterval(tick)
      clearInterval(heartbeat)
      clearTimeout(timer)
      channel?.close()
      peer?.destroy()
    }
  }
  function fail(reason) {
    if(link.readyState!==1)return
    link.close()
    link.onclose?.({reason})
  }
  function deliver(data) {
    queueMicrotask(()=>{if(link.readyState===1)link.onmessage?.({data})})
  }
  function startHost() {
    clearTimeout(timer)
    room.p.push({...stats(clay),name:nickname.get(),ws:{send:deliver}})
    if(drill)room.p.push({...stats(clay),bot:true,ready:true})
    sync(room)
    tick=setInterval(()=>{
      if(room.pause && Date.now()-room.pause>20000)return fail('일시 정지 시간이 지나 방이 종료됐습니다.')
      sync(room)
    },120)
  }
  function incoming(raw) {
    if(typeof raw!=='string'||raw.length>2048)return
    lastPacket=Date.now()
    if(raw==='ping')return
    if(raw==='full')return fail('이미 두 명이 참여한 방입니다.')
    let m
    try{m=JSON.parse(raw)}catch{return}
    if(!m)return
    if(host) {
      if(m.type==='leave')return fail('상대가 나갔습니다.')
      if(m.type==='hello'){
        room.p[1].name=cleanName(m.name)
        return sync(room)
      }
      if(['fire','reload','ready','away','back'].includes(m.type))applyInput(room,room.p[1],m)
      return
    }
    // Only accept numeric game state, fixed enums and a short name from the other device.
    if(m.i!==1||m.code!==code||!['wait','play','end'].includes(m.phase)||
       ![m.now,m.round,m.start,m.pause??0].every(Number.isSafeInteger)||
       !Array.isArray(m.p)||m.p.length!==2)return
    const players=m.p.map(p=>{
      if(!p||![p.hp,p.ammo,p.shots,p.hits,p.seq,p.reload].every(Number.isSafeInteger))return null
      const {hp,ammo,shots,hits,seq,reload}=p
      return {name:cleanName(p.name),hp,ammo,shots,hits,seq,reload,ready:!!p.ready,away:!!p.away}
    })
    if(players.every(Boolean))deliver(JSON.stringify({i:1,code,now:m.now,round:m.round,
      phase:m.phase,start:m.start,pause:m.pause,p:players}))
  }
  function attach(conn) {
    conn.on('error',()=>{if(channel===conn)fail('통신 오류가 발생했습니다. 방을 다시 만들어 주세요.')})
    conn.on('close',()=>{if(channel===conn)fail('상대와 연결이 종료됐습니다.')})
    conn.on('open',()=>{
      if(channel){
        conn.send('full')
        setTimeout(()=>conn.close(),500)
        return
      }
      clearTimeout(timer)
      channel=conn
      lastPacket=Date.now()
      conn.on('data',incoming)
      if(host){
        room.p.push({...stats(clay),ws:{send:raw=>{if(conn.open)conn.send(raw)}}})
        sync(room)
      }else conn.send(JSON.stringify({type:'hello',name:nickname.get()}))
      heartbeat=setInterval(()=>{
        if(Date.now()-lastPacket>20000)return fail('연결 시간이 초과됐습니다. 방을 다시 만들어 주세요.')
        if(!host&&conn.open)conn.send('ping')
      },1500)
    })
  }
  if(drill){startHost();return link}
  timer=setTimeout(()=>fail('연결 실패 · 두 기기를 같은 Wi-Fi에 연결하고 다시 시도하세요.'),18000)
  const id=host?name:'rb-guest-'+crypto.randomUUID()
  peer=new Peer(id,{config:{iceServers:[]}})
  peer.on('error',e=>{
    if(channel?.open)return
    fail(e.type==='peer-unavailable'?'방 번호를 확인하세요.':e.type==='unavailable-id'?
      '코드가 중복됐습니다. 방을 다시 만들어 주세요.':'방 연결 실패 · 인터넷 연결을 확인하세요.')
  })
  peer.on('connection',c=>host?attach(c):c.close())
  peer.on('open',()=>{
    if(host)startHost()
    else attach(peer.connect(name,{reliable:true,serialization:'json'}))
  })
  return link
}
