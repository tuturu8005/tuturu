export const DEFAULT_KART_ID = 'scrap_box';

// 0.50x 컴팩트 카트 기준 4개 바퀴 정밀 히트박스 오프셋 (로컬 X, Z)
// 앞/뒤 좌우 바퀴 끝단까지 포함해 벽/카트 충돌 시 바퀴가 닿아도 쿵쿵 넉백 반응!
export const KART_WHEEL_OFFSETS = [
  { lx: -5.8, lz:  4.6, isFront: true },   // 앞왼 바퀴
  { lx:  5.8, lz:  4.6, isFront: true },   // 앞오른 바퀴
  { lx: -6.1, lz: -4.4, isFront: false },  // 뒤왼 바퀴
  { lx:  6.1, lz: -4.4, isFront: false }   // 뒤오른 바퀴
];

// F1 스타일 밸런스 + 상향 가격표 (0 / 2,000 / 5,500 / 12,000 / 25,000)
// 꼬불꼬불 빌리지 손가락 서킷에 맞춰 조향 응답성과 코너 그립을 쫀득하게 조율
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
    accel: 0.033,
    brake: 0.075,
    turnRate: 0.042,
    cornerDrag: 0.017,  // 코너링 감속 계수
    grip: 0.76,         // 고속 언더스티어 저항
    mass: 0.92,         // 충돌 시 넉백 저항 (무게감)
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
    accel: 0.045,
    brake: 0.095,
    turnRate: 0.046,
    cornerDrag: 0.012,
    grip: 0.84,
    mass: 1.0,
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
    accel: 0.051,
    brake: 0.110,
    turnRate: 0.050,
    cornerDrag: 0.0085,
    grip: 0.91,
    mass: 1.06,
    statSpeed: 78,
    statAccel: 74,
    statHandle: 86,
    desc: '리어 윙 다운포스로 연속 헤어핀 그립과 제동력이 뛰어난 테크니컬 머신.'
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
    accel: 0.059,
    brake: 0.118,
    turnRate: 0.052,
    cornerDrag: 0.0065,
    grip: 0.94,
    mass: 1.14,
    statSpeed: 89,
    statAccel: 92,
    statHandle: 88,
    desc: '묵직한 차체와 폭발적인 코너 탈출 가속이 강점인 GT 머신.'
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
    accel: 0.065,
    brake: 0.130,
    turnRate: 0.055,
    cornerDrag: 0.0042,
    grip: 0.98,
    mass: 1.20,
    statSpeed: 100,
    statAccel: 96,
    statHandle: 100,
    desc: '최소 코너 감속과 최강 브레이킹을 갖춘 서킷 최상위 포뮬러 카트.'
  }
];

export function getKartById(id) {
  return KART_CATALOG.find(k => k.id === id) || KART_CATALOG[0];
}

// 4개 바퀴의 월드 좌표 계산 (Three.js rotation.y = angle 정확 일치)
export function getKartWheelWorldPoints(x, z, angle) {
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  return KART_WHEEL_OFFSETS.map(w => ({
    x: x + w.lx * cosA + w.lz * sinA,
    z: z - w.lx * sinA + w.lz * cosA,
    lx: w.lx,
    lz: w.lz,
    isFront: w.isFront
  }));
}

// =========================================================
// 마이룸 · 3D 서킷 공용 F1 카트 물리 엔진
// - 회전(코너링) 감속 + 고속 언더스티어 + 정지 중 제자리 회전 방지
// - 오르막/내리막 경사 + 노면(아스팔트/연석/잔디) + 가속패드/슬립스트림
// - 쿵쿵 충돌 넉백 임펄스(knockVx, knockVz) & 차체 충격 흔들림(hitRoll) 지원
// =========================================================
export function stepKartPhysics(state, spec, input, dt, options = {}) {
  const safeDt = Math.min(dt, 0.05);
  const step = safeDt * 60;
  const surface = options.surface || 'asphalt';
  const slope = options.slope || 0;
  const slipstream = Math.max(0, Math.min(1, state.slipstream || 0));
  const turboActive = (state.turboTimer || 0) > 0;
  const padActive = (state.padBoostTimer || 0) > 0;
  const magnetActive = (state.magnetTimer || 0) > 0;
  const spinning = (state.spinTimer || 0) > 0;

  let steerTarget = 0;
  if (!spinning) {
    if (typeof input.steerAnalog === 'number') {
      steerTarget = Math.max(-1, Math.min(1, input.steerAnalog));
    } else {
      steerTarget = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    }
  }
  const steerBlend = 1 - Math.exp(-15 * safeDt);
  state.steer = (state.steer || 0) + (steerTarget - (state.steer || 0)) * steerBlend;

  // 노면 · 경사 · 버프별 유효 최고속도
  const surfMult = surface === 'grass' ? 0.60 : (surface === 'curb' ? 0.97 : 1.0);
  const slopeMult = Math.max(0.92, Math.min(1.10, 1 - slope * 0.45));
  let effMax = spec.maxSpeed * surfMult * slopeMult;
  if (slipstream > 0) effMax *= (1 + 0.14 * slipstream);
  if (turboActive) effMax *= 1.32;
  else if (padActive) effMax *= 1.26;
  else if (magnetActive) effMax *= 1.22;

  if (spinning) {
    state.speed *= Math.pow(0.92, step);
    state.scrubIntensity = 0.85;
  } else {
    if (input.accel) {
      if (state.speed < effMax) {
        const ratio = Math.max(0, state.speed / Math.max(0.5, effMax));
        const boostMult = (turboActive ? 1.9 : (padActive ? 1.75 : (magnetActive ? 1.45 : 1.0))) * (1 + 0.28 * slipstream);
        const surfAccel = surface === 'grass' ? 0.68 : 1.0;
        state.speed += spec.accel * boostMult * surfAccel * (1.18 - 0.52 * ratio) * step;
        if (state.speed > effMax) state.speed = effMax;
      } else {
        const decayBlend = 1 - Math.exp(-4.5 * safeDt);
        state.speed += (effMax - state.speed) * decayBlend;
      }
    } else if (input.brake) {
      if (state.speed > 0.08) {
        state.speed = Math.max(0, state.speed - spec.brake * step);
      } else {
        state.speed -= spec.accel * 0.62 * step;
      }
    }

    if (Math.abs(state.speed) > 0.1) {
      state.speed -= slope * 0.015 * step;
    }

    const coastDrag = surface === 'grass' ? 0.945 : 0.988;
    state.speed *= Math.pow(coastDrag, step);
  }

  // 회전 시 코너링 감속
  const speedNorm = Math.min(1.25, Math.abs(state.speed) / Math.max(0.5, spec.maxSpeed));
  const absSteer = Math.abs(state.steer);

  if (!spinning && absSteer > 0.05 && Math.abs(state.speed) > 0.14) {
    const cDrag = spec.cornerDrag ?? 0.012;
    const scrubLoss = cDrag * absSteer * (0.30 + speedNorm * speedNorm);
    state.speed *= Math.max(0.86, 1 - scrubLoss * step);
    state.scrubIntensity = Math.min(1, absSteer * speedNorm * (1.30 - (spec.grip ?? 0.84) * 0.42));
  } else if (!spinning) {
    state.scrubIntensity = 0;
  }

  if (state.speed < -spec.maxSpeed * 0.36) state.speed = -spec.maxSpeed * 0.36;
  if (Math.abs(state.speed) < 0.008 && !input.accel && !input.brake) state.speed = 0;

  // 정지 중 제자리 회전 방지 + 고속 언더스티어 반영 조향
  const moveFactor = Math.min(1, Math.abs(state.speed) / 0.32);
  const gripVal = spec.grip ?? 0.84;
  const highSpeedGrip = 1 - Math.max(0, speedNorm - 0.62) * (0.50 - gripVal * 0.30);
  const surfGrip = surface === 'grass' ? 0.75 : (surface === 'curb' ? 0.95 : 1.0);
  const turnPower = spec.turnRate * moveFactor * Math.max(0.52, highSpeedGrip) * surfGrip * step;
  const dirSign = state.speed < -0.05 ? -1 : 1;

  if (!spinning) {
    state.angle += state.steer * turnPower * dirSign;
  }

  // 주행 속도 + 충돌 넉백 임펄스 이동 적용
  const kvx = state.knockVx || 0;
  const kvz = state.knockVz || 0;
  state.x += (Math.sin(state.angle) * state.speed + kvx) * step;
  state.z += (Math.cos(state.angle) * state.speed + kvz) * step;

  // 넉백 속도 부드러운 감쇠 (약 0.25초간 쿵! 튕김 후 접지 회복)
  const knockDecay = Math.exp(-8.5 * safeDt);
  state.knockVx = Math.abs(kvx) < 0.004 ? 0 : kvx * knockDecay;
  state.knockVz = Math.abs(kvz) < 0.004 ? 0 : kvz * knockDecay;

  // 차체 시각적 기울기 + 충돌 출렁임(hitRoll)
  const tiltBlend = 1 - Math.exp(-13 * safeDt);
  state.hitRoll = (state.hitRoll || 0) * Math.exp(-10 * safeDt);
  const targetRoll = (spinning ? 0 : -state.steer * speedNorm * 0.085) + state.hitRoll;
  const targetPitch = input.brake && state.speed > 0.2 ? 0.042 : (input.accel && state.speed < effMax * 0.9 ? -0.025 : 0);
  state.bodyRoll = (state.bodyRoll || 0) + (targetRoll - (state.bodyRoll || 0)) * tiltBlend;
  state.bodyPitch = (state.bodyPitch || 0) + (targetPitch - (state.bodyPitch || 0)) * tiltBlend;
}
