/**
 * [로비 게임 등록 & 인수인계 규칙]
 * - 버튼 순번에 따라 폴더 경로를 순차 부여 (4번째: ./game4/, 5번째: ./game5/ ...)
 * - active: false 면 자동으로 X자 바리게이트가 덧씌워짐
 * - 신규 카드 스타일은 lobby-cards.css 에 작성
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
    title: '토스트 머지',
    desc: '재료를 합쳐 주문 토스트를 완성하라',
    badge: 'NEW',
    theme: 'toast-theme',
    path: './game4/',
    active: true
  },
  {
    id: 'game5',
    title: '배달 대참사',
    desc: '친구와 협동해서 배달하다 대참사',
    badge: 'NEW',
    theme: 'delivery-theme',
    path: './game5/',
    active: true
  }
];

const gameListEl = document.getElementById('game-list');

GAMES.forEach(function (game) {
  const card = document.createElement('div');
  card.className = 'game-card ' + (game.theme || '') + (game.active ? '' : ' is-soon');

  const descHtml = game.desc ? '<p>' + game.desc + '</p>' : '';
  const barricadeHtml = game.active
    ? ''
    : '<div class="soon-barricade" aria-hidden="true"><div class="barricade-tape tape-a"></div><div class="barricade-tape tape-b"></div></div>';
  const badgeClass = game.active ? 'game-badge' : 'game-badge soon';

  card.innerHTML =
    '<div class="game-info"><h2>' + game.title + '</h2>' + descHtml + '</div>' +
    barricadeHtml +
    '<span class="' + badgeClass + '">' + game.badge + '</span>';

  card.addEventListener('click', function () {
    if (game.active) {
      window.location.href = game.path;
    } else {
      alert('🚧 [' + game.title + '] 준비 중입니다! 곧 오픈됩니다.');
    }
  });

  gameListEl.appendChild(card);
}); // END
