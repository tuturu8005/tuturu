// 오락실에 등록된 게임 목록
const GAMES = [
  {
    id: 'game1',
    title: '평범한 낚시꾼이 지구를 지키는 용사가 된 건에 대하여',
    desc: '',
    badge: 'DEMO',
    theme: 'river-theme',
    path: './game1/',
    active: true // game1 폴더 생성 후 true로 변경 예정
  },
  {
    id: 'game2',
    title: '퀴즈풀고 레이싱하자',
    desc: '두뇌 풀가동! 퀴즈 맞히고 질주하라',
    badge: 'PLAY',
    theme: 'racing-theme',
    path: './game2/',
    active: true // 입장 가능하도록 활성화
  },
  {
    id: 'game3',
    title: '리얼 스틸 온라인',
    desc: '로또 3억 · 억대 실존 로봇 리얼 격투',
    badge: 'NEW',
    theme: 'realsteel-theme',
    path: './game3/',
    active: true
  }
];

const gameListEl = document.getElementById('game-list');

GAMES.forEach(game => {
  const card = document.createElement('div');
  card.className = `game-card ${game.theme || ''}`;

  card.innerHTML = `
    <div class="game-info">
      <h2>${game.title}</h2>
      ${game.desc ? `<p>${game.desc}</p>` : ''}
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
