export const DEFAULT_KART_ID = 'scrap_box';

// maxSpeed / accel은 60fps 기준 단위 (기본 카트는 의도적으로 느리게 설정)
export const KART_CATALOG = [
  {
    id: 'scrap_box',
    name: '고물 연습카트',
    tier: '기본',
    visualTier: 'scrap',
    color: '#a16207',
    accent: '#78716c',
    price: 0,
    maxSpeed: 1.25,     // 약 70 km/h
    accel: 0.036,
    brake: 0.075,
    turnRate: 0.036,
    statSpeed: 22,
    statAccel: 20,
    statHandle: 45,
    desc: '삐걱거리는 기본 지급 고물 카트. 느리지만 굴러는 갑니다.'
  },
  {
    id: 'classic_red',
    name: '클래식 레드',
    tier: '일반',
    visualTier: 'classic',
    color: '#ef4444',
    accent: '#ffffff',
    price: 500,
    maxSpeed: 2.0,      // 약 110 km/h
    accel: 0.062,
    brake: 0.11,
    turnRate: 0.042,
    statSpeed: 48,
    statAccel: 45,
    statHandle: 60,
    desc: '균형 잡힌 입문용 클래식 레이싱 카트.'
  },
  {
    id: 'mint_cruiser',
    name: '민트 크루저',
    tier: '고급',
    visualTier: 'cruiser',
    color: '#06b6d4',
    accent: '#fef08a',
    price: 1200,
    maxSpeed: 2.65,     // 약 145 km/h
    accel: 0.088,
    brake: 0.14,
    turnRate: 0.048,
    statSpeed: 66,
    statAccel: 68,
    statHandle: 76,
    desc: '리어 윙이 장착되어 코너링과 직진 안정성이 뛰어납니다.'
  },
  {
    id: 'thunder_gold',
    name: '썬더 골드 GT',
    tier: '희귀',
    visualTier: 'gt',
    color: '#f59e0b',
    accent: '#1e293b',
    price: 2500,
    maxSpeed: 3.35,     // 약 185 km/h
    accel: 0.115,
    brake: 0.17,
    turnRate: 0.052,
    statSpeed: 84,
    statAccel: 85,
    statHandle: 84,
    desc: '듀얼 터보 머플러를 얹은 고출력 스포츠 카트.'
  },
  {
    id: 'phantom_pro',
    name: '팬텀 프로 X',
    tier: '전설',
    visualTier: 'pro',
    color: '#1e293b',
    accent: '#38bdf8',
    price: 5000,
    maxSpeed: 4.1,      // 약 225 km/h
    accel: 0.145,
    brake: 0.21,
    turnRate: 0.058,
    statSpeed: 100,
    statAccel: 98,
    statHandle: 96,
    desc: '네온 에어로 파츠가 적용된 최상위 프로 머신.'
  }
];

export function getKartById(id) {
  return KART_CATALOG.find(k => k.id === id) || KART_CATALOG[0];
}
