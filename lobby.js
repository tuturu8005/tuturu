// 오락실에 등록된 게임 목록
const GAMES = [
  {
    id: 'game1',
    title: '평범한 낚시꾼이 지구를 지키는 용사가 된 건에 대하여',
    desc: '낚싯대 하나로 심해 괴수부터 우주 침략자까지 낚아 올리는 방치/액션 RPG (가제)',
    badge: 'DEMO',
    theme: 'river-theme',
    path: './game1/',
    active: false // game1 폴더 생성 후 true로 변경 예정
  },
  {
    id: 'game2',
    title: 'GAME 02 : 멀티플레이',
    desc: '두 번째 멀티 게임 슬롯',
    badge: 'SOON',
    theme: '',
    path: './game2/',
    active: false
  }
];

const gameListEl = document.getElementById('game-list');

GAMES.forEach(game => {
  const card = document.createElement('div');
  card.className = `game-card ${game.theme || ''}`;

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
      alert('🎣 [데모 준비중] 곧 출조합니다! game1 폴더를 만들면 바로 입장됩니다.');
    }
  });

  gameListEl.appendChild(card);
});
