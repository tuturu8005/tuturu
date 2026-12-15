export const DEFAULT_KART_ID = 'scrap_box';

// F1 스타일 밸런스 개편:
// - 최고속도 격차 압축 (95 ~ 144 km/h) -> 실력·브레이킹·라인·슬립스트림 중심
// - 상위 카트일수록 코너 감속(cornerDrag)이 적고, 그립(grip)과 브레이크(brake)·탈출 가속이 뛰어남
// - 가격 대폭 상승 (0 / 2,000 / 5,500 / 12,000 / 25,000 코인)
export const KART_CATALOG = [
  {
    id: 'scrap_box',
    name: '고물 연습카트',
    tier: '기본',
    visualTier: 'scrap',
    color: '#a16207',
    accent: '#78716c',
    price: 0,
    maxSpeed: 1.73,     // 약 95 km/h
    accel: 0.030,
    brake: 0.068,
    turnRate: 0.036,
    cornerDrag: 0.022,  // 코너링 시 감속 계수 (낮을수록 속도 유지 우수)
    grip: 0.72,         // 고속 언더스티어 저항 (높을수록 코너 안쪽 유지)
    statSpeed: 52,
    statAccel: 42,
    statHandle: 48,
    desc: '삐걱거리는 기본 연습 카트. 코너 감속이 크지만 레이스 입문엔 충분합니다.'
  },
  {
    id: 'classic_red',
    name: '클래식 레드',
    tier: '일반',
    visualTier: 'classic',
    color: '#ef4444',
    accent: '#ffffff',
    price: 2000,
    maxSpeed: 2.09,     // 약 115 km/h
    accel: 0.042,
    brake: 0.088,
    turnRate: 0.040,
    cornerDrag: 0.015,
    grip: 0.82,
    statSpeed: 68,
    statAccel: 62,
    statHandle: 66,
    desc: '균형 잡힌 본격 입문 레이싱 카트. 라인만 잘 타면 상위권도 충분히 위협합니다.'
  },
  {
    id: 'mint_cruiser',
    name: '민트 크루저',
    tier: '고급',
    visualTier: 'cruiser',
    color: '#06b6d4',
    accent: '#fef08a',
    price: 5500,
    maxSpeed: 2.29,     // 약 126 km/h
    accel: 0.048,
    brake: 0.104,
    turnRate: 0.044,
    cornerDrag: 0.010,
    grip: 0.90,
    statSpeed: 78,
    statAccel: 74,
    statHandle: 86,
    desc: '리어 윙 다운포스로 코너링 그립과 제동력이 뛰어난 테크니컬 머신.'
  },
  {
    id: 'thunder_gold',
    name: '썬더 골드 GT',
    tier: '희귀',
    visualTier: 'gt',
    color: '#f59e0b',
    accent: '#1e293b',
    price: 12000,
    maxSpeed: 2.45,     // 약 135 km/h
    accel: 0.056,
    brake: 0.112,
    turnRate: 0.045,
    cornerDrag: 0.008,
    grip: 0.93,
    statSpeed: 89,
    statAccel: 92,
    statHandle: 88,
    desc: '듀얼 머플러 기반의 폭발적인 코너 탈출 가속이 강점인 GT 머신.'
  },
  {
    id: 'phantom_pro',
    name: '팬텀 프로 X',
    tier: '전설',
    visualTier: 'pro',
    color: '#1e293b',
    accent: '#38bdf8',
    price: 25000,
    maxSpeed: 2.62,     // 약 144 km/h
    accel: 0.062,
    brake: 0.125,
    turnRate: 0.047,
    cornerDrag: 0.005,
    grip: 0.98,
    statSpeed: 100,
    statAccel: 96,
    statHandle: 100,
    desc: '최소 코너 감속과 최강 브레이킹을 갖춘 서킷 최상위 포뮬러 카트.'
  }
];

export function getKartById(id) {
  return KART_CATALOG.find(k => k.id === id) || KART_CATALOG[0];
}

// =========================================================
// 마이룸 · 레이스 서킷 공용 F1 스타일 카트 주행 물리
// - 회전(코너링) 시 자연스러운 감속 + 고속 언더스티어
// - 정지 상태에서 제자리 회전 금지
// - 아스팔트 / 연석 / 잔디 노면 감속 차이 + 슬립스트림/아이템 버프 지원
// =========================================================
export function stepKartPhysics(state, spec, input, dt, options = {}) {
  const step = Math.min(dt, 0.05) * 60;
  const surface = options.surface || 'asphalt'; // 'asphalt' | 'curb' | 'grass'
  const slipstream = Math.max(0, Math.min(1, state.slipstream || 0));
  const turboActive = (state.turboTimer || 0) > 0;
  const magnetActive = (state.magnetTimer || 0) > 0;
  const spinning = (state.spinTimer || 0) > 0;

  const steerInput = spinning ? 0 : ((input.left ? 1 : 0) - (input.right ? 1 : 0));
  state.steer = (state.steer || 0) + (steerInput - (state.steer || 0)) * Math.min(1, 0.18 * step);

  // 노면 및 버프별 유효 최고속도 계산
  const surfMult = surface === 'grass' ? 0.56 : (surface === 'curb' ? 0.97 : 1.0);
  let effMax = spec.maxSpeed * surfMult;
  if (slipstream > 0) effMax *= (1 + 0.14 * slipstream);
  if (turboActive) effMax *= 1.32;
  else if (magnetActive) effMax *= 1.24;

  // 가속 · 브레이크 · 스핀아웃 감속
  if (spinning) {
    state.speed *= Math.pow(0.92, step);
    state.scrubIntensity = 0.85;
  } else {
    if (input.accel) {
      if (state.speed < effMax) {
        const ratio = Math.max(0, state.speed / Math.max(0.5, effMax));
        const boostMult = (turboActive ? 1.85 : (magnetActive ? 1.45 : 1.0)) * (1 + 0.28 * slipstream);
        const surfAccel = surface === 'grass' ? 0.65 : 1.0;
        state.speed += spec.accel * boostMult * surfAccel * (1.18 - 0.54 * ratio) * step;
        if (state.speed > effMax) state.speed = effMax;
      } else {
        // 잔디 이탈·터보 종료 등으로 초과된 속도는 부드럽게 감쇠
        state.speed += (effMax - state.speed) * Math.min(1, 0.085 * step);
      }
    } else if (input.brake) {
      if (state.speed > 0.08) {
        state.speed = Math.max(0, state.speed - spec.brake * step);
      } else {
        state.speed -= spec.accel * 0.62 * step;
      }
    }

    // 자연 공기저항 / 노면 구름 저항
    const coastDrag = surface === 'grass' ? 0.942 : 0.986;
    state.speed *= Math.pow(coastDrag, step);
  }

  // 회전 시 코너링 감속 (속도와 조향각에 비례, 상위 카트일수록 손실 적음)
  const speedNorm = Math.min(1.25, Math.abs(state.speed) / Math.max(0.5, spec.maxSpeed));
  const absSteer = Math.abs(state.steer);

  if (!spinning && absSteer > 0.05 && Math.abs(state.speed) > 0.14) {
    const cDrag = spec.cornerDrag ?? 0.015;
    const scrubLoss = cDrag * absSteer * (0.35 + speedNorm * speedNorm);
    state.speed *= Math.max(0.84, 1 - scrubLoss * step);
    state.scrubIntensity = Math.min(1, absSteer * speedNorm * (1.35 - (spec.grip ?? 0.8) * 0.42));
  } else if (!spinning) {
    state.scrubIntensity = 0;
  }

  // 후진 최고속도 및 미세 정지 스냅
  if (state.speed < -spec.maxSpeed * 0.36) state.speed = -spec.maxSpeed * 0.36;
  if (Math.abs(state.speed) < 0.008 && !input.accel && !input.brake) state.speed = 0;

  // 정지 중 제자리 회전 방지 + 고속 언더스티어 반영 조향
  const moveFactor = Math.min(1, Math.abs(state.speed) / 0.36);
  const gripVal = spec.grip ?? 0.82;
  const highSpeedGrip = 1 - Math.max(0, speedNorm - 0.55) * (0.64 - gripVal * 0.34);
  const surfGrip = surface === 'grass' ? 0.72 : (surface === 'curb' ? 0.94 : 1.0);
  const turnPower = spec.turnRate * moveFactor * Math.max(0.42, highSpeedGrip) * surfGrip * step;
  const dirSign = state.speed < -0.05 ? -1 : 1;

  if (!spinning) {
    state.angle += state.steer * turnPower * dirSign;
  }

  // 이동 반영
  state.x += Math.sin(state.angle) * state.speed * step;
  state.z += Math.cos(state.angle) * state.speed * step;

  // 차체 시각적 롤(코너 기울기) / 피치(가감속 쏠림) 계산
  const targetRoll = spinning ? 0 : -state.steer * speedNorm * 0.085;
  const targetPitch = input.brake && state.speed > 0.2 ? 0.045 : (input.accel && state.speed < effMax * 0.9 ? -0.028 : 0);
  state.bodyRoll = (state.bodyRoll || 0) + (targetRoll - (state.bodyRoll || 0)) * Math.min(1, 0.2 * step);
  state.bodyPitch = (state.bodyPitch || 0) + (targetPitch - (state.bodyPitch || 0)) * Math.min(1, 0.2 * step);
}
