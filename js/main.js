// 게임 카드를 추가하면 게임 개수가 자동 갱신됩니다.
document.getElementById('game-count').textContent =
  document.querySelectorAll('#game-list .game-card').length + '개 게임';
