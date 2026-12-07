export const fmtKRW = (n) => "₩" + Math.max(0, Math.round(n)).toLocaleString("ko-KR");
export const fmtSignedKRW = (n) => (n >= 0 ? "+" : "-") + "₩" + Math.abs(Math.round(n)).toLocaleString("ko-KR");

export const CATALOG = {
  robots: {
    rby1: {
      id: "rby1", name: "레인보우로보틱스 RB-Y1", price: 105300000,
      maxHp: 1100, baseAtk: 1.0, stability: 100, speed: 3.1,
      desc: "6축 Z자형 외다리 + 7축 양팔 협동로봇. 베이스/핸드 커스텀 지원."
    },
    g2: {
      id: "g2", name: "애지봇(AGIBOT) G2", price: 178000000,
      maxHp: 1650, baseAtk: 1.24, stability: 135, speed: 3.65,
      desc: "고토크 산업용 휴머노이드. 기본 4륜 전방향·열폭주 안전 섀시 탑재."
    }
  },
  bases: {
    stock: {
      id: "stock", name: "순정 기본형 베이스", price: 0,
      omni: false, thermalSafe: false, speedMul: 0.92,
      pros: "기본 지급 · 출고 순정 사양",
      cons: "내장 리튬배터리(대파 시 열폭주 전소) · 각도 종속 이동"
    },
    custom3416: {
      id: "custom3416", name: "3416호 4륜 커스텀 베이스", price: 28500000,
      omni: true, thermalSafe: true, speedMul: 1.22,
      pros: "내장 배터리 제거(열폭주 100% 면역) · 정사각형 4륜 전방향 축고정 무빙",
      cons: "일반 전기 화재는 발생 가능 (수리비만 청구)"
    }
  },
  hands: {
    gripper: {
      id: "gripper", name: "순정 2지 그리퍼", price: 0,
      dmg: 46, balDmg: 14, speed: 1.05, heatPerHit: 2, breakChance: 0.0, glitchChance: 0.0,
      pros: "발열 거의 없음 · 파손 없음 · 수리비 저렴",
      cons: "타격력과 균형 파괴력이 낮음"
    },
    wuji1: {
      id: "wuji1", name: "우지1 (Wuji Hand 1) 양손 세트", price: 39500000,
      dmg: 108, balDmg: 30, speed: 0.88, heatPerHit: 17, breakChance: 0.24, glitchChance: 0.0,
      pros: "압도적 타격력 & 균형 파괴 · 뻣뻣한 직구동 깡파워",
      cons: "역구동 불가(충격 시 손가락 대롱대롱 파손) · 발열 심함"
    },
    wuji2: {
      id: "wuji2", name: "우지2 (Wuji Hand 2) 양손 세트", price: 41200000,
      dmg: 68, balDmg: 19, speed: 1.28, heatPerHit: 5, breakChance: 0.02, glitchChance: 0.22,
      pros: "역구동 유연함(파손 내성 우수) · 빠른 연타 · 발열 양호",
      cons: "우지1 대비 화력 약함 · 간헐적 일부 손가락 먹통"
    }
  },
  matches: [
    {
      id: "t1", title: "Tier 1 · 연습 스파링", sub: "상대: RB-Y1 순정 (2지 그리퍼)",
      entryFee: 0, prize: 15000000,
      enemy: { model: "rby1", base: "stock", hand: "gripper", hp: 900, aiAggro: 0.48, name: "스파링 RB-Y1" }
    },
    {
      id: "t2", title: "Tier 2 · 언더그라운드 브롤러", sub: "상대: RB-Y1 + 우지1 강타형",
      entryFee: 5000000, prize: 35000000,
      enemy: { model: "rby1", base: "stock", hand: "wuji1", hp: 1150, aiAggro: 0.68, name: "브롤러 RB-Y1" }
    },
    {
      id: "t3", title: "Tier 3 · 3416 테크니션", sub: "상대: RB-Y1 4륜 커스텀 + 우지2",
      entryFee: 10000000, prize: 58000000,
      enemy: { model: "rby1", base: "custom3416", hand: "wuji2", hp: 1300, aiAggro: 0.78, name: "테크니션 RB-Y1" }
    },
    {
      id: "t4", title: "Tier 4 · 지하 챔피언십", sub: "상대: 애지봇(AGIBOT) G2 + 우지1",
      entryFee: 20000000, prize: 120000000,
      enemy: { model: "g2", base: "custom3416", hand: "wuji1", hp: 1750, aiAggro: 0.88, name: "챔피언 G2" }
    }
  ]
};

export const game = {
  mode: "opening", // "opening" | "workshop" | "arena"
  cash: 304980000,
  debt: 0,
  ownedRobots: [],
  ownedBases: ["stock"],
  ownedHands: ["gripper"],
  activeRobot: "rby1",
  activeBase: "stock",
  activeHand: "gripper",
  destroyed: false,
  damageState: {
    chassisPct: 100,
    brokenFingersL: 0,
    brokenFingersR: 0,
    fireDamaged: false,
    repairBill: 0
  },
  wsBright: true,
  wsCamPreset: "full"
};

export function makeCanvasTex(w, h, drawFn, rx = 1, ry = 1, isColor = true, aniso = 4) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  drawFn(c.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(c);
  if (rx !== 1 || ry !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
  }
  if (isColor) tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = aniso;
  return tex;
}

// ========== WEB AUDIO PROCEDURAL SFX ENGINE ==========
let audioCtx = null;
let muted = false;
let rainGain = null, rainNode = null;
let taxiOsc = null, taxiGain = null;

export function initAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (muted) { setRainAudio(false); setTaxiAudio(false); }
  return muted;
}

function tone(f1, f2, dur, type = "triangle", vol = 0.12, delay = 0) {
  if (muted || !audioCtx) return;
  const t = audioCtx.currentTime + delay;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f1, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.1, freq = 1200, delay = 0) {
  if (muted || !audioCtx) return;
  const len = Math.floor(audioCtx.sampleRate * dur);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.48));
  const src = audioCtx.createBufferSource(); src.buffer = buf;
  const flt = audioCtx.createBiquadFilter(); flt.type = "bandpass"; flt.frequency.value = freq;
  const g = audioCtx.createGain(); g.gain.value = vol;
  src.connect(flt); flt.connect(g); g.connect(audioCtx.destination);
  src.start(audioCtx.currentTime + delay);
}

export function setRainAudio(on) {
  if (!audioCtx) return;
  if (!rainNode) {
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    rainNode = audioCtx.createBufferSource(); rainNode.buffer = buf; rainNode.loop = true;
    const flt = audioCtx.createBiquadFilter(); flt.type = "bandpass"; flt.frequency.value = 1150;
    rainGain = audioCtx.createGain(); rainGain.gain.value = 0.0001;
    rainNode.connect(flt); flt.connect(rainGain); rainGain.connect(audioCtx.destination);
    rainNode.start();
  }
  rainGain.gain.setTargetAtTime((on && !muted) ? 0.048 : 0.0001, audioCtx.currentTime, 0.16);
}

export function setTaxiAudio(on) {
  if (!audioCtx) return;
  if (!taxiOsc) {
    taxiOsc = audioCtx.createOscillator();
    taxiOsc.type = "sawtooth"; taxiOsc.frequency.value = 68;
    const flt = audioCtx.createBiquadFilter(); flt.type = "lowpass"; flt.frequency.value = 170;
    taxiGain = audioCtx.createGain(); taxiGain.gain.value = 0.0001;
    taxiOsc.connect(flt); flt.connect(taxiGain); taxiGain.connect(audioCtx.destination);
    taxiOsc.start();
  }
  taxiGain.gain.setTargetAtTime((on && !muted) ? 0.032 : 0.0001, audioCtx.currentTime, 0.15);
}

const BALL_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
export const SFX = {
  step: () => tone(108, 66, 0.055, "triangle", 0.045),
  ding: () => { tone(880, 1320, 0.13, "sine", 0.15); tone(1320, 1760, 0.15, "sine", 0.1, 0.06); },
  paper: () => { noise(0.14, 0.1, 2200, 0); noise(0.12, 0.08, 2800, 0.16); },
  ballDing: (idx) => { const f = BALL_NOTES[idx] || 1046.5; tone(f, f * 1.02, 0.22, "sine", 0.16); },
  fanfare: () => [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, f * 1.01, 0.24, "triangle", 0.14, i * 0.07)),
  bounce: () => tone(290, 540, 0.09, "sine", 0.075),
  taxiHappy: () => [392, 493.88, 587.33, 783.99].forEach((f, i) => tone(f, f, 0.12, "sine", 0.09, i * 0.13)),
  bankStamp: () => { noise(0.08, 0.14, 600, 0); tone(659.25, 659.25, 0.14, "sine", 0.1, 0.08); tone(523.25, 523.25, 0.2, "sine", 0.1, 0.22); },
  gloom: () => [311, 294, 277, 247].forEach((f, i) => tone(f, i === 3 ? 180 : f - 15, i === 3 ? 0.72 : 0.28, "sawtooth", 0.09, i * 0.26)),
  powerup: () => [262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, f * 1.03, 0.3, "sawtooth", 0.085, i * 0.06)),
  click: () => tone(540, 340, 0.06, "triangle", 0.08),
  cash: () => { tone(880, 1320, 0.09, "sine", 0.11); tone(1320, 1760, 0.14, "sine", 0.11, 0.07); },
  punch: (h) => { tone(h ? 140 : 210, 42, h ? 0.18 : 0.12, "sawtooth", h ? 0.2 : 0.13); noise(0.11, h ? 0.22 : 0.13, h ? 520 : 950); },
  guard: () => { tone(680, 320, 0.11, "square", 0.11); noise(0.08, 0.14, 1800); },
  snap: () => { tone(1100, 180, 0.14, "sawtooth", 0.16); noise(0.09, 0.2, 2400); },
  overheat: () => tone(920, 920, 0.12, "square", 0.08),
  knockdown: () => { tone(110, 28, 0.35, "sawtooth", 0.24); noise(0.3, 0.24, 340); },
  thermal: () => { noise(1.1, 0.35, 380); tone(160, 24, 0.9, "sawtooth", 0.3); tone(880, 620, 0.22, "square", 0.14, 0.18); tone(880, 620, 0.22, "square", 0.14, 0.48); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f * 1.02, 0.18, "triangle", 0.12, i * 0.095))
};
