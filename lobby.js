/**
 * [로비 게임 등록 & 인수인계 규칙]
 * - 버튼 순번에 따라 폴더 경로를 순차적으로 부여합니다.
 *   (4번째: ./game4/, 5번째: ./game5/, 6번째: ./game6/ ...)
 * - active: false 로 등록하면 자동으로 X자 바리게이트가 덧씌워집니다.
 * - 신규 카드 CSS는 lobby.css를 건드리지 않고 lobby-cards.css(또는 추가 분할 CSS)에 작성합니다.
 */
const GAMES = [
  {
    id: 'game1',
    title: '평범한 낚시꾼이 지구를 지키는 용사가 된 건에 대하여',
    desc: '',
    badge: 'PLAY',
    theme: 'river-theme',
    path: './game1/',
    active: true
  },
  {
    id: 'game2',
    title: '퀴즈풀고 레이싱하자',
    desc: '두뇌 풀가동! 퀴즈 맞히고 질주하라',
    badge: 'PLAY',
    theme: 'racing-theme',
    path: './game2/',
    active: true
  },
  {
    id: 'game3',
    title: '리얼 스틸 온라인',
    desc: '로또 3억 · 억대 실존 로봇 리얼 격투',
    badge: 'NEW',
    theme: 'realsteel-theme',
    path: './game3/',
    active: true
  },
  {
    id: 'game4',
    title: '바우트',
    desc: '',
    badge: 'SOON',
    theme: 'bout-theme',
    path: './game4/',
    active: false
  },
  {
    id: 'game5',
    title: '다크폴',
    desc: '',
    badge: 'SOON',
    theme: 'darkfall-theme',
    path: './game5/',
    active: false
  }
];

const gameListEl = document.getElementById('game-list');

GAMES.forEach(game => {
  const card = document.createElement('div');
  card.className = `game-card ${game.theme || ''} ${game.active ? '' : 'is-soon'}`;

  card.innerHTML = `
    <div class="game-info">
      <h2>${game.title}</h2>
      ${game.desc ? `<p>${game.desc}</p>` : ''}
    </div>
    ${game.active ? '' : `
      <div class="soon-barricade" aria-hidden="true">
        <div class="barricade-tape tape-a"></div>
        <div class="barricade-tape tape-b"></div>
      </div>
    `}
    <span class="game-badge ${game.active ? '' : 'soon'}">${game.badge}</span>
  `;

  card.addEventListener('click', () => {
    if (game.active) {
      window.location.href = game.
