// 모든 게임이 함께 쓰는 닉네임. index.html에서만 정하고, 게임에서는 읽기만 한다.
window.nickname = (() => {
  const KEY = 'game-room-nickname', MAX = 12;
  let memory = ''; // 저장소가 막힌 브라우저에서 이 페이지 동안만 쓰는 값
  const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX).trim();
  // 탭마다 따로 기억해서 한 PC에서 창 두 개로 대전해도 이름이 섞이지 않는다.
  function get() {
    try {
      const name = clean(sessionStorage.getItem(KEY) || localStorage.getItem(KEY));
      if (name) sessionStorage.setItem(KEY, name);
      return name || memory;
    } catch { return memory; }
  }
  function set(value) {
    memory = clean(value);
    if (memory) try {
      sessionStorage.setItem(KEY, memory);
      localStorage.setItem(KEY, memory);
    } catch {}
    return memory;
  }
  // 초대 링크로 바로 들어온 사람은 메인에서 닉네임을 정한 뒤 이 게임으로 돌아온다.
  function require() {
    if (get()) return;
    try { localStorage.getItem(KEY); } catch { return; }
    const room = new URLSearchParams(location.search).get('room');
    const next = location.pathname.split('/').pop() + (/^\d{6}$/.test(room) ? '?room=' + room : '');
    location.replace('../index.html?next=' + encodeURIComponent(next));
  }
  return { MAX, get, set, require };
})();
