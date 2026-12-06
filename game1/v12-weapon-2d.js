// v1.2 2D 사이드뷰 아바타 · 12종×8속성×30강 무기 진화 · 피 흘리는 복수 물고기 캔버스 렌더러
import { getSwordInfo } from "./sword-data.js";
import { DEFAULT_AVATAR } from "./avatar-3d.js";

// 12종 무기 전투 스펙 (리치, 쿨타임 배율, 데미지 배율, 패링 창 보너스, 이동속도 배율)
export const WEAPON_COMBAT_TRAITS = {
  club:     { reach: 1.02, cdM: 1.12, dmgM: 1.16, parryBonus: 0.00, spdM: 0.96, desc: "묵직한 한 방 (+16% 피해)" },
  knife:    { reach: 0.90, cdM: 0.84, dmgM: 0.98, parryBonus: 0.02, spdM: 1.05, desc: "쾌속 연격 (쿨 -16%)" },
  sword:    { reach: 1.08, cdM: 1.00, dmgM: 1.05, parryBonus: 0.03, spdM: 1.00, desc: "완벽 밸런스 (긴 리치)" },
  katana:   { reach: 1.12, cdM: 0.92, dmgM: 1.06, parryBonus: 0.02, spdM: 1.04, desc: "날카로운 발도 (리치·속도)" },
  dagger:   { reach: 0.84, cdM: 0.76, dmgM: 0.94, parryBonus: 0.00, spdM: 1.12, desc: "초고속 기동 (이속+12%·쿨-24%)" },
  trident:  { reach: 1.24, cdM: 1.10, dmgM: 1.06, parryBonus: -0.01, spdM: 0.98, desc: "최장 리치 (+24% 사거리)" },
  scythe:   { reach: 1.18, cdM: 1.16, dmgM: 1.18, parryBonus: -0.02, spdM: 0.96, desc: "사신의 낫 (고피해·긴 사거리)" },
  saber:    { reach: 1.10, cdM: 0.88, dmgM: 1.08, parryBonus: 0.02, spdM: 1.04, desc: "광선검 (빠르고 강력)" },
  axe:      { reach: 1.00, cdM: 1.18, dmgM: 1.22, parryBonus: 0.00, spdM: 0.94, desc: "파괴력 최강 (+22% 피해)" },
  umbrella: { reach: 1.04, cdM: 1.02, dmgM: 0.96, parryBonus: 0.09, spdM: 1.00, desc: "철벽 우산 (패링 판정 대폭↑)" },
  leek:     { reach: 1.16, cdM: 0.94, dmgM: 1.02, parryBonus: 0.04, spdM: 1.05, desc: "탄력 대파 (긴 리치·경쾌함)" },
  fish:     { reach: 1.06, cdM: 0.95, dmgM: 1.04, parryBonus: 0.03, spdM: 1.08, desc: "미끄러운 생선 (회피 스텝↑)" }
};

export function getWeaponCombatTrait(family) {
  return WEAPON_COMBAT_TRAITS[family] || WEAPON_COMBAT_TRAITS.sword;
}

// 12종 무기 × 8속성 × 0~30강 누적 외형 2D 그리기 (원점: 손잡이, +X 방향이 칼날 끝)
export function drawSword2D(ctx, lv = 0, meta = null, time = 0, scale = 1) {
  const sw = getSwordInfo(lv, meta);
  const glow = sw.glow || "#64748b";
  const col = lv === 0 ? "#78716c" : sw.col;
  const len = (44 + Math.min(lv, 30) * 1.45) * scale;
  const thk = (["club", "knife", "axe", "fish"].includes(sw.shape) ? 10.5 : 6.8) * scale;

  ctx.save();

  // 5강+ 오라 광채
  if (lv >= 5) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.65, 0.16 + lv * 0.017);
    ctx.shadowColor = glow;
    ctx.shadowBlur = 10 + lv * 0.7;
    ctx.strokeStyle = glow;
    ctx.lineWidth = thk * (lv >= 15 ? 2.1 : 1.5);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(6 * scale, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.restore();
  }

  // 20강+ 회전 마법진(손잡이 뒤)
  if (lv >= 20) {
    ctx.save();
    ctx.translate(8 * scale, 0);
    ctx.rotate(time * 2.2);
    ctx.strokeStyle = lv >= 25 ? "#fef08a" : glow;
    ctx.lineWidth = 1.6 * scale;
    ctx.setLineDash([4 * scale, 3 * scale]);
    ctx.beginPath();
    ctx.arc(0, 0, (14 + (lv >= 25 ? 5 : 0)) * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 15강+ 영웅 날개 가드
  if (lv >= 15) {
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(6 * scale, -4 * scale);
    ctx.quadraticCurveTo(-8 * scale, -18 * scale, 14 * scale, -16 * scale);
    ctx.lineTo(10 * scale, -4 * scale);
    ctx.moveTo(6 * scale, 4 * scale);
    ctx.quadraticCurveTo(-8 * scale, 18 * scale, 14 * scale, 16 * scale);
    ctx.lineTo(10 * scale, 4 * scale);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 손잡이
  ctx.fillStyle = lv >= 10 ? "#d97706" : "#78350f";
  ctx.fillRect(-10 * scale, -3 * scale, 16 * scale, 6 * scale);

  // 가드 (5강+ 강화)
  if (sw.shape !== "fish" && sw.shape !== "leek") {
    ctx.fillStyle = lv >= 10 ? "#facc15" : "#475569";
    const gh = (lv >= 7 ? 18 : lv >= 5 ? 14 : 10) * scale;
    ctx.fillRect(4 * scale, -gh / 2, 4.5 * scale, gh);
  }

  // 무기 12종 실루엣
  const grad = ctx.createLinearGradient(8 * scale, 0, len, 0);
  grad.addColorStop(0, lv === 0 ? "#57534e" : glow);
  grad.addColorStop(0.55, col);
  grad.addColorStop(1, lv === 0 ? "#9ca3af" : "#ffffff");
  ctx.fillStyle = grad;
  ctx.strokeStyle = lv >= 10 ? "#ffffff" : "#0f172a";
  ctx.lineWidth = (lv >= 6 ? 1.5 : 1.0) * scale;

  ctx.beginPath();
  if (sw.shape === "club") {
    ctx.moveTo(8 * scale, -3 * scale);
    ctx.lineTo(len * 0.85, -thk * 0.9);
    ctx.quadraticCurveTo(len * 1.05, 0, len * 0.85, thk * 0.9);
    ctx.lineTo(8 * scale, 3 * scale);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (sw.shape === "knife") {
    ctx.rect(8 * scale, -thk * 0.85, len - 8 * scale, thk * 1.45);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.arc(len - 8 * scale, -thk * 0.3, 2.2 * scale, 0, Math.PI * 2); ctx.fill();
  } else if (sw.shape === "katana") {
    ctx.moveTo(8 * scale, -2.5 * scale);
    ctx.quadraticCurveTo(len * 0.6, -5.5 * scale, len, -1 * scale);
    ctx.lineTo(len - 5 * scale, 2.8 * scale);
    ctx.quadraticCurveTo(len * 0.5, 0.8 * scale, 8 * scale, 2.6 * scale);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (sw.shape === "dagger") {
    const dl = len * 0.78;
    ctx.moveTo(8 * scale, -4.5 * scale);
    ctx.lineTo(dl, 0);
    ctx.lineTo(8 * scale, 4.5 * scale);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (sw.shape === "trident") {
    ctx.fillStyle = lv >= 10 ? "#facc15" : "#64748b";
    ctx.fillRect(6 * scale, -2.2 * scale, len * 0.82, 4.4 * scale);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(len * 0.75, -10 * scale); ctx.lineTo(len * 1.02, -8 * scale); ctx.lineTo(len * 0.78, -3 * scale);
    ctx.moveTo(len * 0.78, -3 * scale); ctx.lineTo(len * 1.12, 0); ctx.lineTo(len * 0.78, 3 * scale);
    ctx.moveTo(len * 0.75, 10 * scale); ctx.lineTo(len * 1.02, 8 * scale); ctx.lineTo(len * 0.78, 3 * scale);
    ctx.fill();
  } else if (sw.shape === "scythe") {
    ctx.fillStyle = lv >= 10 ? "#facc15" : "#334155";
    ctx.fillRect(4 * scale, -2.4 * scale, len * 0.92, 4.8 * scale);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(len * 0.9, -2 * scale);
    ctx.quadraticCurveTo(len * 1.06, 20 * scale, len * 0.62, 24 * scale);
    ctx.quadraticCurveTo(len * 0.82, 12 * scale, len * 0.8, 2 * scale);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (sw.shape === "saber") {
    ctx.save();
    ctx.shadowColor = glow; ctx.shadowBlur = 16 * scale;
    ctx.fillStyle = glow;
    ctx.fillRect(8 * scale, -4.6 * scale, len - 6 * scale, 9.2 * scale);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(8 * scale, -2 * scale, len - 8 * scale, 4 * scale);
    ctx.restore();
  } else if (sw.shape === "axe") {
    ctx.fillStyle = "#78350f";
    ctx.fillRect(6 * scale, -2.5 * scale, len * 0.85, 5 * scale);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(len * 0.58, -3 * scale);
    ctx.quadraticCurveTo(len * 0.85, -18 * scale, len * 0.98, -11 * scale);
    ctx.lineTo(len * 0.92, 11 * scale);
    ctx.quadraticCurveTo(len * 0.85, 18 * scale, len * 0.58, 3 * scale);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (sw.shape === "umbrella") {
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(6 * scale, -1.8 * scale, len, 3.6 * scale);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(len * 0.98, 0);
    ctx.lineTo(len * 0.42, -13 * scale);
    ctx.quadraticCurveTo(len * 0.52, 0, len * 0.42, 13 * scale);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (sw.shape === "leek") {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(6 * scale, -4 * scale, len * 0.42, 8 * scale);
    ctx.fillStyle = lv >= 12 ? grad : "#22c55e";
    ctx.beginPath();
    ctx.moveTo(len * 0.45, -4.5 * scale);
    ctx.lineTo(len * 1.02, -7 * scale);
    ctx.lineTo(len * 0.82, 0);
    ctx.lineTo(len * 1.04, 6 * scale);
    ctx.lineTo(len * 0.45, 4.5 * scale);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (sw.shape === "fish") {
    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.quadraticCurveTo(len * 0.55, -10 * scale, 14 * scale, -4 * scale);
    ctx.lineTo(6 * scale, -9 * scale);
    ctx.lineTo(10 * scale, 0);
    ctx.lineTo(6 * scale, 9 * scale);
    ctx.lineTo(14 * scale, 4 * scale);
    ctx.quadraticCurveTo(len * 0.55, 10 * scale, len, 0);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.arc(len * 0.82, -2 * scale, 1.8 * scale, 0, Math.PI * 2); ctx.fill();
  } else {
    // 장검 기본
    ctx.moveTo(8 * scale, -4.5 * scale);
    ctx.lineTo(len * 0.84, -3.8 * scale);
    ctx.lineTo(len, 0);
    ctx.lineTo(len * 0.84, 3.8 * scale);
    ctx.lineTo(8 * scale, 4.5 * scale);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // 8강+ 룬 각인 / 14강+ 부유 수정 / 22강+ 호위검 / 29강+ 왕관
  if (lv >= 8) {
    ctx.strokeStyle = "#ffffff";
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath(); ctx.moveTo(14 * scale, 0); ctx.lineTo(len * 0.78, 0); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (lv >= 14) {
    const cnt = lv >= 17 ? 3 : 2;
    for (let i = 0; i < cnt; i++) {
      const ox = len * (0.35 + i * 0.24);
      const oy = Math.sin(time * 5 + i * 2.1) * 11 * scale;
      ctx.fillStyle = i % 2 ? "#fef08a" : col;
      ctx.beginPath();
      ctx.moveTo(ox, oy - 3.5 * scale); ctx.lineTo(ox + 3 * scale, oy);
      ctx.lineTo(ox, oy + 3.5 * scale); ctx.lineTo(ox - 3 * scale, oy);
      ctx.closePath(); ctx.fill();
    }
  }
  if (lv >= 24) {
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.moveTo(14 * scale, -7 * scale);
    ctx.lineTo(len * 0.45, 7 * scale);
    ctx.lineTo(len * 0.72, -6 * scale);
    ctx.lineTo(len * 0.96, 4 * scale);
    ctx.stroke();
  }

  ctx.restore();
}

// 2D 사이드뷰 로우폴리 피규어 아바타 + 손에 든 강화 검
export function drawFighter2D(ctx, fighter, time = 0) {
  const cfg = fighter.avatar || DEFAULT_AVATAR;
  const sp = cfg.species || "shiba";
  const mainCol = cfg.color || "#e59a4b";
  const dir = fighter.dir || 1; // 1: 오른쪽, -1: 왼쪽
  const x = fighter.x, y = fighter.y; // y: 발바닥 기준

  ctx.save();
  ctx.translate(x, y);

  // 바닥 그림자
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.beginPath();
  ctx.ellipse(0, 2, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 스턴 / 화상 / 빙결 / 맹독 상태 표시
  if (fighter.stun > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + i * 2.09;
      ctx.fillStyle = "#fde047";
      ctx.font = "13px sans-serif";
      ctx.fillText("⭐", Math.cos(a) * 18 - 6, -78 + Math.sin(a) * 5);
    }
  }

  ctx.scale(dir, 1);

  // 피격/경직 흔들림
  if (fighter.hurt > 0) {
    ctx.translate(Math.sin(time * 65) * 4, 0);
  }
  const lean = fighter.state === "thrust" ? 0.24 : fighter.state === "fake" ? 0.14 : fighter.state === "parry" ? -0.14 : fighter.stun > 0 ? -0.22 : 0;
  ctx.rotate(lean);

  const legSwing = Math.sin(fighter.walk || 0) * 8;
  const legCol = sp === "panda" ? "#111827" : (sp === "chick" || sp === "duck" || sp === "penguin") ? "#f97316" : sp === "human" ? "#1e3a8a" : mainCol;

  // 뒷다리 / 앞다리
  ctx.fillStyle = legCol;
  ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2;
  ctx.fillRect(-10 - legSwing * 0.5, -18, 9, 18); ctx.strokeRect(-10 - legSwing * 0.5, -18, 9, 18);
  ctx.fillRect(2 + legSwing * 0.5, -18, 9, 18); ctx.strokeRect(2 + legSwing * 0.5, -18, 9, 18);

  // 꼬리 (동물)
  if (["shiba", "cat", "fox", "rabbit"].includes(sp)) {
    ctx.fillStyle = sp === "fox" || sp === "rabbit" ? "#f8fafc" : mainCol;
    ctx.fillRect(-20, -32, sp === "fox" ? 14 : 9, 8);
    ctx.strokeRect(-20, -32, sp === "fox" ? 14 : 9, 8);
  }

  // 몸통
  ctx.fillStyle = sp === "human" ? "#2563eb" : mainCol;
  ctx.fillRect(-13, -44, 26, 27); ctx.strokeRect(-13, -44, 26, 27);
  if (["penguin", "shiba", "fox", "frog"].includes(sp)) {
    ctx.fillStyle = sp === "frog" ? "#bef264" : "#f8fafc";
    ctx.fillRect(2, -41, 10, 20);
  }

  // 머리
  ctx.fillStyle = sp === "human" ? "#fed7aa" : mainCol;
  ctx.fillRect(-14, -70, 29, 27); ctx.strokeRect(-14, -70, 29, 27);

  // 귀/부리/입/눈 (사이드뷰)
  if (sp === "human") {
    ctx.fillStyle = mainCol;
    ctx.fillRect(-15, -72, 31, 9);
  } else if (["shiba", "cat", "fox"].includes(sp)) {
    ctx.fillStyle = sp === "fox" ? "#1e293b" : mainCol;
    ctx.fillRect(-8, -79, 8, 10); ctx.strokeRect(-8, -79, 8, 10);
    ctx.fillStyle = "#f8fafc"; ctx.fillRect(13, -55, 8, 7);
    ctx.fillStyle = "#0f172a"; ctx.fillRect(19, -55, 3, 3);
  } else if (["chick", "duck", "penguin"].includes(sp)) {
    ctx.fillStyle = "#f97316";
    ctx.fillRect(14, -56, sp === "duck" ? 11 : 7, 5);
  } else if (sp === "rabbit") {
    ctx.fillStyle = mainCol;
    ctx.fillRect(-6, -88, 7, 19); ctx.strokeRect(-6, -88, 7, 19);
  } else if (sp === "bear" || sp === "panda") {
    ctx.fillStyle = sp === "panda" ? "#111827" : mainCol;
    ctx.fillRect(-10, -77, 9, 9); ctx.strokeRect(-10, -77, 9, 9);
  } else if (sp === "capybara") {
    ctx.fillStyle = "#78350f"; ctx.fillRect(13, -56, 7, 9);
    ctx.fillStyle = "#f97316"; ctx.fillRect(-2, -78, 10, 8); // 귤
    ctx.fillStyle = "#22c55e"; ctx.fillRect(2, -81, 3, 3);
  }

  // 눈
  ctx.fillStyle = "#0f172a";
  if (fighter.hurt > 0 || fighter.stun > 0) {
    ctx.font = "bold 11px sans-serif"; ctx.fillText("×", 4, -56);
  } else {
    ctx.fillRect(5, -61, 4, sp === "capybara" ? 2 : 5);
  }

  // 모자/선글라스
  if (cfg.hat === "beanie") {
    ctx.fillStyle = "#e11d48"; ctx.fillRect(-15, -75, 31, 9);
    ctx.fillStyle = "#fff"; ctx.fillRect(-3, -81, 7, 7);
  } else if (cfg.hat === "straw") {
    ctx.fillStyle = "#eab308"; ctx.fillRect(-21, -72, 43, 4);
    ctx.fillStyle = "#facc15"; ctx.fillRect(-12, -80, 25, 8);
    ctx.fillStyle = "#dc2626"; ctx.fillRect(-12, -74, 25, 2.5);
  } else if (cfg.hat === "crown") {
    ctx.fillStyle = "#facc15"; ctx.fillRect(-10, -79, 21, 9);
    ctx.fillStyle = "#ef4444"; ctx.fillRect(-2, -77, 5, 5);
  } else if (cfg.hat === "glasses") {
    ctx.fillStyle = "#0f172a"; ctx.fillRect(1, -63, 14, 6);
  }

  // 팔 + 검 자세 (기본 펜싱 가드 / 찌르기 돌진 / 페이크 움찔 / 패링 올려막기 / 헛패링 후딜)
  let armX = 11, armY = -34, swRot = -0.12;
  if (fighter.state === "thrust") {
    const p = Math.min(1, fighter.stateT / 0.14);
    armX = 11 + p * 26;
    armY = -35;
    swRot = 0;
  } else if (fighter.state === "fake") {
    const p = Math.sin(Math.min(1, fighter.stateT / 0.22) * Math.PI);
    armX = 11 + p * 12;
    armY = -36;
    swRot = -0.18 * (1 - p);
  } else if (fighter.state === "parry") {
    armX = 14;
    armY = -42;
    swRot = -1.25;
  } else if (fighter.state === "parryMiss") {
    armX = 4;
    armY = -28;
    swRot = 0.85;
  } else if (fighter.stun > 0) {
    armX = 2;
    armY = -24;
    swRot = 1.1;
  }

  // 팔
  ctx.fillStyle = sp === "panda" ? "#111827" : mainCol;
  ctx.fillRect(2, armY - 4, armX + 4, 8);
  ctx.strokeRect(2, armY - 4, armX + 4, 8);

  // 패링 방어막 반짝임
  if (fighter.state === "parry") {
    ctx.save();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 4;
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(armX + 8, armY - 4, 28, -1.1, 1.1);
    ctx.stroke();
    ctx.restore();
  }

  // 검 렌더링 (12종×8속성×30강 그대로!)
  ctx.save();
  ctx.translate(armX + 4, armY);
  ctx.rotate(swRot);
  drawSword2D(ctx, fighter.swordLevel || 0, fighter.sword, time, 1.0);
  ctx.restore();

  // 찌르기 잔상 이펙트
  if (fighter.state === "thrust" && fighter.stateT < 0.16) {
    const sw = getSwordInfo(fighter.swordLevel || 0, fighter.sword);
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = sw.glow || "#f8fafc";
    ctx.beginPath();
    ctx.moveTo(armX + 18, armY - 8);
    ctx.lineTo(armX + 95, armY);
    ctx.lineTo(armX + 18, armY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

// 모험 전용: 입에 미끼(지렁이+바늘)를 물고 피를 흘리며 복수하러 오는 로우폴리 물고기 렌더러
export function drawRevengeFish2D(ctx, x, y, r = 24, opts = {}, time = 0) {
  const {
    bodyCol = "#64748b",
    finCol = "#334155",
    eyeCol = "#ef4444",
    dir = -1,
    boss = false,
    hurt = 0,
    angry = true
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  if (hurt > 0) ctx.translate(Math.sin(time * 70) * 4, 0);

  const wag = Math.sin(time * (boss ? 7 : 12)) * r * 0.16;

  // 로우폴리 꼬리
  ctx.fillStyle = finCol;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = boss ? 3 : 2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.8, 0);
  ctx.lineTo(-r * 1.45, -r * 0.55 + wag);
  ctx.lineTo(-r * 1.45, r * 0.55 + wag);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 각진 로우폴리 몸통 (육각형 컷)
  ctx.fillStyle = hurt > 0 ? "#fecaca" : bodyCol;
  ctx.beginPath();
  ctx.moveTo(r * 1.05, 0);
  ctx.lineTo(r * 0.45, -r * 0.68);
  ctx.lineTo(-r * 0.45, -r * 0.58);
  ctx.lineTo(-r * 0.92, 0);
  ctx.lineTo(-r * 0.45, r * 0.58);
  ctx.lineTo(r * 0.45, r * 0.68);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 플랫 셰이딩 하이라이트 삼각형
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.moveTo(r * 1.0, 0);
  ctx.lineTo(r * 0.42, -r * 0.62);
  ctx.lineTo(-r * 0.35, -r * 0.08);
  ctx.closePath();
  ctx.fill();

  // 등지느러미
  ctx.fillStyle = finCol;
  ctx.beginPath();
  ctx.moveTo(r * 0.1, -r * 0.62);
  ctx.lineTo(-r * 0.2, -r * 1.05);
  ctx.lineTo(-r * 0.48, -r * 0.56);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 복수심 불타는 눈 + 찡그린 눈썹
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(r * 0.48, -r * 0.18, r * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = eyeCol;
  ctx.beginPath(); ctx.arc(r * 0.54, -r * 0.18, r * 0.1, 0, Math.PI * 2); ctx.fill();
  if (angry) {
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.beginPath();
    ctx.moveTo(r * 0.25, -r * 0.42);
    ctx.lineTo(r * 0.72, -r * 0.24);
    ctx.stroke();
  }

  // 입에 꽂힌 낚싯바늘 + 늘어진 낚싯줄 + 지렁이 미끼
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = Math.max(1.8, r * 0.07);
  ctx.beginPath();
  ctx.moveTo(r * 0.96, r * 0.06);
  ctx.quadraticCurveTo(r * 1.32, r * 0.24, r * 1.15, r * 0.42);
  ctx.stroke();
  // 끊어진 낚싯줄 위로 흔들림
  ctx.strokeStyle = "rgba(226, 232, 240, 0.7)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(r * 1.18, r * 0.2);
  ctx.quadraticCurveTo(r * 1.45, -r * 0.35 + wag, r * 1.28, -r * 0.85);
  ctx.stroke();
  // 미끼 지렁이
  ctx.strokeStyle = "#f472b6";
  ctx.lineWidth = Math.max(2.5, r * 0.11);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(r * 0.92, r * 0.14);
  ctx.quadraticCurveTo(r * 1.28, r * 0.32 + wag * 0.5, r * 1.12, r * 0.56);
  ctx.stroke();

  // 입에서 똑똑 흐르는 피 (복수 콘셉트)
  const drip = (time * 36) % (r * 0.75);
  ctx.fillStyle = "#dc2626";
  ctx.beginPath(); ctx.arc(r * 0.86, r * 0.18, r * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.9, r * 0.24 + drip, r * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.72, r * 0.28 + ((drip + r * 0.35) % (r * 0.65)), r * 0.06, 0, Math.PI * 2); ctx.fill();

  // 보스 왕관
  if (boss) {
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#92400e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, -r * 0.68);
    ctx.lineTo(-r * 0.25, -r * 1.05);
    ctx.lineTo(0, -r * 0.86);
    ctx.lineTo(r * 0.18, -r * 1.12);
    ctx.lineTo(r * 0.35, -r * 0.86);
    ctx.lineTo(r * 0.5, -r * 1.02);
    ctx.lineTo(r * 0.42, -r * 0.68);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  ctx.restore();
}
