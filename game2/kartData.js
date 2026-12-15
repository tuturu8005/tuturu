export const DEFAULT_KART_ID = 'scrap_box';
export const SPEED_TO_KMH = 42;

// 0.50x 컴팩트 카트 기준 4개 바퀴 정밀 히트박스 오프셋 (로컬 X, Z)
export const KART_WHEEL_OFFSETS = [
  { lx: -5.8, lz:  4.6, isFront: true },
  { lx:  5.8, lz:  4.6, isFront: true },
  { lx: -6.1, lz: -4.4, isFront: false },
  { lx:  6.1, lz: -4.4, isFront: false }
];

// F1 스타일 밸런스 + 실제 100~145 km/h 체감 속도 스케일(+36%) + 상향 가격표
export const KART_CATALOG = [
  {
    id: 'scrap_box',
    name: '고물 연습카트',
    tier: '기본',
    visualTier: 'scrap',
    color: '#a16207',
    accent: '#78716c',
    price: 0,
    maxSpeed: 2.38,     // 약 100 km/h
    accel: 0.048,
    brake: 0.108,
    turnRate: 0.054,
    cornerDrag: 0.016,
    grip: 0.77,
    mass: 0.92,
    statSpeed: 55,
    statAccel: 45,
    statHandle: 50,
    desc: '삐걱거리는 기본 연습 카트. 코너 감속이 크지만 100km/h 주행 입문엔 충분합니다.'
  },
  {
    id: 'classic_red',
    name: '클래식 레드',
    tier: '일반',
    visualTier: 'classic',
    color: '#ef4444',
    accent: '#ffffff',
    price: 2000,
    maxSpeed: 2.76,     // 약 116 km/h
    accel: 0.062,
    brake: 0.132,
    turnRate: 0.060,
    cornerDrag: 0.011,
    grip: 0.85,
    mass: 1.0,
    statSpeed: 70,
    statAccel: 64,
    statHandle: 68,
    desc: '균형 잡힌 본격 레이싱 카트. 지름길과 슬립스트림으로 상위권도 위협합니다.'
  },
  {
    id: 'mint_cruiser',
    name: '민트 크루저',
    tier: '고급',
    visualTier: 'cruiser',
    color: '#06b6d4',
    accent: '#fef08a',
    price: 5500,
    maxSpeed: 3.02,     // 약 127 km/h
    accel: 0.071,
    brake: 0.150,
    turnRate: 0.065,
    cornerDrag: 0.008,
    grip: 0.91,
    mass: 1.06,
    statSpeed: 80,
    statAccel: 76,
    statHandle: 88,
    desc: '리어 윙 다운포스로 연속 헤어핀과 좁은 지름길 제어가 뛰어난 테크니컬 머신.'
  },
  {
    id: 'thunder_gold',
    name: '썬더 골드 GT',
    tier: '희귀',
    visualTier: 'gt',
    color: '#f59e0b',
    accent: '#1e293b',
    price: 12000,
    maxSpeed: 3.24,     // 약 136 km/h
    accel: 0.080,
    brake: 0.164,
    turnRate: 0.068,
    cornerDrag: 0.006,
    grip: 0.94,
    mass: 1.14,
    statSpeed: 90,
    statAccel: 93,
    statHandle: 90,
    desc: '묵직한 차체와 폭발적인 코너 탈출·점프 가속이 강점인 GT 머신.'
  },
  {
    id: 'phantom_pro',
    name: '팬텀 프로 X',
    tier: '전설',
    visualTier: 'pro',
    color: '#1e293b',
    accent: '#38bdf8',
    price: 25000,
    maxSpeed: 3.46,     // 약 145 km/h (부스트 시 190 km/h 돌파!)
    accel: 0.088,
    brake: 0.178,
    turnRate: 0.072,
    cornerDrag: 0.0042,
    grip: 0.98,
    mass: 1.20,
    statSpeed: 100,
    statAccel: 98,
    statHandle: 100,
    desc: '최소 코너 감속과 최강 브레이킹을 갖춘 서킷 최상위 포뮬러 카트.'
  }
];

export function getKartById(id) {
  return KART_CATALOG.find(k => k.id === id) || KART_CATALOG[0];
}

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
// =========================================================
export function stepKartPhysics(state, spec, input, dt, options = {}) {
  const safeDt = Math.min(dt, 0.05);
  const step = safeDt * 60;
  const surface = options.surface || 'asphalt';
  const slope = options.slope || 0;
  const airborne = !!options.airborne;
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

  const surfMult = airborne ? 1.04 : (surface === 'grass' ? 0.60 : (surface === 'curb' ? 0.97 : 1.0));
  const slopeMult = airborne ? 1.0 : Math.max(0.92, Math.min(1.10, 1 - slope * 0.45));
  let effMax = spec.maxSpeed * surfMult * slopeMult;
  if (slipstream > 0) effMax *= (1 + 0.14 * slipstream);
  if (turboActive) effMax *= 1.32;
  else if (padActive) effMax *= 1.28;
  else if (magnetActive) effMax *= 1.22;

  if (spinning) {
    state.speed *= Math.pow(0.92, step);
    state.scrubIntensity = 0.85;
  } else if (airborne) {
    // 공중 점프 중엔 속도를 거의 유지하고 미세 조향만 허용
    state.speed *= Math.pow(0.996, step);
    state.scrubIntensity = 0;
  } else {
    if (input.accel) {
      if (state.speed < effMax) {
        const ratio = Math.max(0, state.speed / Math.max(0.5, effMax));
        const boostMult = (turboActive ? 1.9 : (padActive ? 1.8 : (magnetActive ? 1.45 : 1.0))) * (1 + 0.28 * slipstream);
        const surfAccel = surface === 'grass' ? 0.68 : 1.0;
        state.speed += spec.accel * boostMult * surfAccel * (1.18 - 0.52 * ratio) * step;
        if (state.speed > effMax) state.speed = effMax;
      } else {
        const decayBlend = 1 - Math.exp(-4.5 * safeDt);
        state.speed += (effMax - state.speed) * decayBlend;
      }
    } else if (input.brake) {
      if (state.speed > 0.1) {
        state.speed = Math.max(0, state.speed - spec.brake * step);
      } else {
        state.speed -= spec.accel * 0.62 * step;
      }
    }

    if (Math.abs(state.speed) > 0.12) {
      state.speed -= slope * 0.02 * step;
    }

    const coastDrag = surface === 'grass' ? 0.945 : 0.988;
    state.speed *= Math.pow(coastDrag, step);
  }

  const speedNorm = Math.min(1.25, Math.abs(state.speed) / Math.max(0.5, spec.maxSpeed));
  const absSteer = Math.abs(state.steer);

  if (!spinning && !airborne && absSteer > 0.05 && Math.abs(state.speed) > 0.18) {
    const cDrag = spec.cornerDrag ?? 0.011;
    const scrubLoss = cDrag * absSteer * (0.30 + speedNorm * speedNorm);
    state.speed *= Math.max(0.86, 1 - scrubLoss * step);
    state.scrubIntensity = Math.min(1, absSteer * speedNorm * (1.30 - (spec.grip ?? 0.84) * 0.42));
  } else if (!spinning) {
    state.scrubIntensity = 0;
  }

  if (state.speed < -spec.maxSpeed * 0.36) state.speed = -spec.maxSpeed * 0.36;
  if (Math.abs(state.speed) < 0.008 && !input.accel && !input.brake) state.speed = 0;

  const moveFactor = Math.min(1, Math.abs(state.speed) / 0.42);
  const gripVal = spec.grip ?? 0.85;
  const highSpeedGrip = 1 - Math.max(0, speedNorm - 0.62) * (0.48 - gripVal * 0.30);
  const surfGrip = airborne ? 0.28 : (surface === 'grass' ? 0.75 : (surface === 'curb' ? 0.95 : 1.0));
  const turnPower = spec.turnRate * moveFactor * Math.max(0.54, highSpeedGrip) * surfGrip * step;
  const dirSign = state.speed < -0.05 ? -1 : 1;

  if (!spinning) {
    state.angle += state.steer * turnPower * dirSign;
  }

  const kvx = state.knockVx || 0;
  const kvz = state.knockVz || 0;
  state.x += (Math.sin(state.angle) * state.speed + kvx) * step;
  state.z += (Math.cos(state.angle) * state.speed + kvz) * step;

  const knockDecay = Math.exp(-8.5 * safeDt);
  state.knockVx = Math.abs(kvx) < 0.004 ? 0 : kvx * knockDecay;
  state.knockVz = Math.abs(kvz) < 0.004 ? 0 : kvz * knockDecay;

  const tiltBlend = 1 - Math.exp(-13 * safeDt);
  state.hitRoll = (state.hitRoll || 0) * Math.exp(-10 * safeDt);
  const targetRoll = (spinning ? 0 : -state.steer * speedNorm * 0.09) + state.hitRoll;
  const targetPitch = airborne ? -0.14 : (input.brake && state.speed > 0.25 ? 0.046 : (input.accel && state.speed < effMax * 0.9 ? -0.028 : 0));
  state.bodyRoll = (state.bodyRoll || 0) + (targetRoll - (state.bodyRoll || 0)) * tiltBlend;
  state.bodyPitch = (state.bodyPitch || 0) + (targetPitch - (state.bodyPitch || 0)) * tiltBlend;
}
