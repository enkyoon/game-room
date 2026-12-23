// 게임 카드를 추가하면 게임 개수가 자동 갱신됩니다.
document.getElementById('game-count').textContent =
  document.querySelectorAll('#game-list .game-card').length + '개 게임';

// 닉네임은 이 화면에서만 정한다. 정하지 않고 게임을 고르면 먼저 물어본 뒤 이동한다.
const nickDialog = document.getElementById('nick-dialog');
const nickInput = document.getElementById('nick-input');
const nickOpen = document.getElementById('nick-open');
const nickError = document.getElementById('nick-error');
let destination = '';

function showNickname() {
  const name = nickname.get();
  nickOpen.textContent = name ? name + ' · 닉네임 변경' : '닉네임 정하기';
}
function askNickname(next = '') {
  destination = next;
  nickInput.value = nickname.get();
  nickError.textContent = '';
  nickDialog.showModal();
  nickInput.select();
}
nickOpen.onclick = () => askNickname();
document.getElementById('nick-form').onsubmit = e => {
  e.preventDefault();
  if (!nickname.set(nickInput.value)) {
    nickError.textContent = '닉네임을 한 글자 이상 입력해 주세요.';
    return;
  }
  showNickname();
  nickDialog.close();
  if (destination) location.href = destination;
};
document.getElementById('game-list').addEventListener('click', e => {
  const card = e.target.closest('.game-card');
  if (!card || nickname.get()) return;
  e.preventDefault();
  askNickname(card.href);
});

showNickname();
if (!nickname.get()) {
  // 초대 링크에서 넘어온 경우에만 원래 게임으로 되돌려 보낸다.
  const next = new URLSearchParams(location.search).get('next') || '';
  askNickname(/^[a-z-]+\.html(\?room=\d{6})?$/.test(next) ? 'html/' + next : '');
}
