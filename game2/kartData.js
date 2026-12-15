export const DEFAULT_KART_ID = 'scrap_box';

// F1 스타일 밸런스 + 상향 가격표:
// - 최고속도 격차 압축 (95 ~ 144 km/h) -> 브레이킹·라인·슬립스트림·가속패드 실력 중심
// - 상위 카트일수록 코너 감속(cornerDrag)이 적고 그립(grip)·제동(brake)·탈출 가속 우수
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
    accel: 0.032,
    brake: 0.072,
    turnRate: 0.037,
    cornerDrag: 0.019,  // 코너링 감속 계수
    grip: 0.74,         // 고속 언더스티어 저항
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
    accel: 0.044,
    brake: 0.092,
    turnRate: 0.041,
    cornerDrag: 0.013,
    grip: 0.83,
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
    accel: 0.050,
    brake: 0.108,
    turnRate: 0.045,
    cornerDrag: 0.009,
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
    accel: 0.058,
    brake: 0.116,
    turnRate: 0.046,
    cornerDrag: 0.007,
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
    accel: 0.064,
    brake: 0.128,
    turnRate: 0.048,
    cornerDrag: 0.0045,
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
// 마이룸 · 3D 서킷 공용 F1 카트 물리 엔진
// - 회전 시 자연스러운 코너링 감속 + 고속 언더스티어
// - 정지 중 제자리 회전 방지
// - 오르막/내리막 경사 가감속 + 노면(아스팔트/연석/잔디) + 가속패드/슬립스트림
// - AI용 연속 아날로그 조향(input.steerAnalog) 지원 -> 지그재그 제거
// =========================================================
export function stepKartPhysics(state, spec, input, dt, options = {}) {
  const safeDt = Math.min(dt, 0.05);
  const step = safeDt * 60;
  const surface = options.surface || 'asphalt'; // 'asphalt' | 'curb' | 'grass'
  const slope = options.slope || 0;             // dy / ds (양수: 오르막, 음수: 내리막)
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
  const steerBlend = 1 - Math.exp(-13 * safeDt);
  state.steer = (state.steer || 0) + (steerTarget - (state.steer || 0)) * steerBlend;

  // 노면 · 경사 · 버프별 유효 최고속도
  const surfMult = surface === 'grass' ? 0.58 : (surface === 'curb' ? 0.97 : 1.0);
  const slopeMult = Math.max(0.90, Math.min(1.12, 1 - slope * 0.55));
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
        const boostMult = (turboActive ? 1.9 : (padActive ? 1.7 : (magnetActive ? 1.45 : 1.0))) * (1 + 0.28 * slipstream);
        const surfAccel = surface === 'grass' ? 0.65 : 1.0;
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

    // 내리막 가속 보조 / 오르막 중력 저항
    if (Math.abs(state.speed) > 0.1) {
      state.speed -= slope * 0.018 * step;
    }

    const coastDrag = surface === 'grass' ? 0.945 : 0.988;
    state.speed *= Math.pow(coastDrag, step);
  }

  // 회전 시 코너링 감속
  const speedNorm = Math.min(1.25, Math.abs(state.speed) / Math.max(0.5, spec.maxSpeed));
  const absSteer = Math.abs(state.steer);

  if (!spinning && absSteer > 0.05 && Math.abs(state.speed) > 0.14) {
    const cDrag = spec.cornerDrag ?? 0.013;
    const scrubLoss = cDrag * absSteer * (0.32 + speedNorm * speedNorm);
    state.speed *= Math.max(0.86, 1 - scrubLoss * step);
    state.scrubIntensity = Math.min(1, absSteer * speedNorm * (1.32 - (spec.grip ?? 0.82) * 0.42));
  } else if (!spinning) {
    state.scrubIntensity = 0;
  }

  if (state.speed < -spec.maxSpeed * 0.36) state.speed = -spec.maxSpeed * 0.36;
  if (Math.abs(state.speed) < 0.008 && !input.accel && !input.brake) state.speed = 0;

  // 정지 중 제자리 회전 방지 + 고속 언더스티어 반영 조향
  const moveFactor = Math.min(1, Math.abs(state.speed) / 0.34);
  const gripVal = spec.grip ?? 0.82;
  const highSpeedGrip = 1 - Math.max(0, speedNorm - 0.58) * (0.58 - gripVal * 0.32);
  const surfGrip = surface === 'grass' ? 0.74 : (surface === 'curb' ? 0.95 : 1.0);
  const turnPower = spec.turnRate * moveFactor * Math.max(0.46, highSpeedGrip) * surfGrip * step;
  const dirSign = state.speed < -0.05 ? -1 : 1;

  if (!spinning) {
    state.angle += state.steer * turnPower * dirSign;
  }

  state.x += Math.sin(state.angle) * state.speed * step;
  state.z += Math.cos(state.angle) * state.speed * step;

  const tiltBlend = 1 - Math.exp(-12 * safeDt);
  const targetRoll = spinning ? 0 : -state.steer * speedNorm * 0.08;
  const targetPitch = input.brake && state.speed > 0.2 ? 0.04 : (input.accel && state.speed < effMax * 0.9 ? -0.024 : 0);
  state.bodyRoll = (state.bodyRoll || 0) + (targetRoll - (state.bodyRoll || 0)) * tiltBlend;
  state.bodyPitch = (state.bodyPitch || 0) + (targetPitch - (state.bodyPitch || 0)) * tiltBlend;
}
