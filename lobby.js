// 오락실에 등록된 게임 목록 (새 게임 추가 시 여기에 객체만 추가)
const GAMES = [
  {
    id: 'game1',
    title: 'GAME 01 : 준비중',
    desc: '첫 번째 메인 게임 슬롯',
    badge: 'READY',
    path: './game1/',
    active: false
  },
  {
    id: 'game2',
    title: 'GAME 02 : 멀티플레이',
    desc: '두 번째 멀티 게임 슬롯',
    badge: 'SOON',
    path: './game2/',
    active: false
  }
];

const gameListEl = document.getElementById('game-list');

GAMES.forEach(game => {
  const card = document.createElement('div');
  card.className = 'game-card';

  card.innerHTML = `
    <div class="game-info">
      <h2>${game.title}</h2>
      <p>${game.desc}</p>
    </div>
    <span class="game-badge ${game.active ? '' : 'soon'}">${game.badge}</span>
  `;

  card.addEventListener('click', () => {
    if (game.active) {
      window.location.href = game.path;
    } else {
      alert('아직 제작 전인 게임 슬롯입니다! 곧 오픈됩니다.');
    }
  });

  gameListEl.appendChild(card);
});
