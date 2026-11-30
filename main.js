const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const actionBtn = document.getElementById('actionBtn');

let score = 0;
let ball = { x: 0, y: 0, radius: 24, color: '#60a5fa', vy: 0 };

function resizeCanvas() {
  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;
  ball.x = canvas.width / 2;
  if (ball.y === 0) ball.y = canvas.height / 2;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// 버튼 터치 시 점프 및 점수 증가 테스트
actionBtn.addEventListener('click', () => {
  score += 10;
  scoreEl.textContent = score;
  ball.vy = -8;
  ball.color = `hsl(${Math.random() * 360}, 80%, 60%)`;
});

function loop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 중력 및 바닥 튕김 테스트
  ball.vy += 0.4;
  ball.y += ball.vy;

  if (ball.y + ball.radius > canvas.height) {
    ball.y = canvas.height - ball.radius;
    ball.vy *= -0.7;
  }

  // 공 그리기
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.fillStyle = ball.color;
  ctx.fill();
  ctx.closePath();

  requestAnimationFrame(loop);
}

loop();
