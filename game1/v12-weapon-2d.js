// v1.2 2D 펜싱 다이나믹 검사 · 12종×8속성×30강 무기 진화 렌더러 (리마스터)
import { getSwordInfo } from "./sword-data.js";
import { DEFAULT_AVATAR } from "./avatar-3d.js";

export const WEAPON_COMBAT_TRAITS = {
  club:     { reach: 1.02, cdM: 1.12, dmgM: 1.16, parryBonus: 0.00, spdM: 0.96, tag: "강타 +16%" },
  knife:    { reach: 0.90, cdM: 0.84, dmgM: 0.98, parryBonus: 0.02, spdM: 1.05, tag: "쾌속 쿨-16%" },
  sword:    { reach: 1.08, cdM: 1.00, dmgM: 1.05, parryBonus: 0.03, spdM: 1.00, tag: "밸런스" },
  katana:   { reach: 1.12, cdM: 0.92, dmgM: 1.06, parryBonus: 0.02, spdM: 1.04, tag: "발도 리치↑" },
  dagger:   { reach: 0.84, cdM: 0.76, dmgM: 0.94, parryBonus: 0.00, spdM: 1.12, tag: "초고속 쿨-24%" },
  trident:  { reach: 1.24, cdM: 1.10, dmgM: 1.06, parryBonus: -0.01, spdM: 0.98, tag: "최장 리치 +24%" },
  scythe:   { reach: 1.18, cdM: 1.16, dmgM: 1.18, parryBonus: -0.02, spdM: 0.96, tag: "고피해·긴사거리" },
  saber:    { reach: 1.10, cdM: 0.88, dmgM: 1.08, parryBonus: 0.02, spdM: 1.04, tag: "광선 쾌검" },
  axe:      { reach: 1.00, cdM: 1.18, dmgM: 1.22, parryBonus: 0.00, spdM: 0.94, tag: "파괴 +22%" },
  umbrella: { reach: 1.04, cdM: 1.02, dmgM: 0.96, parryBonus: 0.09, spdM: 1.00, tag: "철벽 패링↑↑" },
  leek:     { reach: 1.16, cdM: 0.94, dmgM: 1.02, parryBonus: 0.04, spdM: 1.05, tag: "긴 리치·경쾌" },
  fish:     { reach: 1.06, cdM: 0.95, dmgM: 1.04, parryBonus: 0.03, spdM: 1.08, tag: "스텝 이속↑" }
};

export function getWeaponCombatTrait(family) {
  return WEAPON_COMBAT_TRAITS[family] || WEAPON_COMBAT_TRAITS.sword;
}

// 12종 무기 × 8속성 × 0~30강 누적 외형 (원점: 손잡이, +X: 칼날 끝)
export function drawSword2D(ctx, lv = 0, meta = null, time = 0, scale = 1) {
  const sw = getSwordInfo(lv, meta);
  const glow = sw.glow || "#64748b";
  const col = lv === 0 ? "#78716c" : sw.col;
  const len = (48 + Math.min(lv, 30) * 1.55) * scale;
  const thk = (["club", "knife", "axe", "fish"].includes(sw.shape) ? 10.5 : 6.6) * scale;

  ctx.save();

  // 5강+ 오라 광채
  if (lv >= 5) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.75, 0.2 + lv * 0.018);
    ctx.shadowColor = glow;
    ctx.shadowBlur = 12 + lv * 0.85;
    ctx.strokeStyle = glow;
    ctx.lineWidth = thk * (lv >= 15 ? 2.2 : 1.55);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(8 * scale, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.restore();
  }

  // 20강+ 회전 마법진
  if (lv >= 20) {
    ctx.save();
    ctx.translate(8 * scale, 0);
    ctx.rotate(time * 2.8);
    ctx.strokeStyle = lv >= 25 ? "#fef08a" : glow;
    ctx.lineWidth = 1.7 * scale;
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
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.moveTo(6 * scale, -4 * scale);
    ctx.quadraticCurveTo(-9 * scale, -19 * scale, 15 * scale, -16 * scale);
    ctx.lineTo(10 * scale, -4 * scale);
    ctx.moveTo(6 * scale, 4 * scale);
    ctx.quadraticCurveTo(-9 * scale, 19 * scale, 15 * scale, 16 * scale);
    ctx.lineTo(10 * scale, 4 * scale);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 손잡이
  ctx.fillStyle = lv >= 10 ? "#d97706" : "#78350f";
  ctx.fillRect(-10 * scale, -3 * scale, 16 * scale, 6 * scale);

  // 가드
  if (sw.shape !== "fish" && sw.shape !== "leek") {
    ctx.fillStyle = lv >= 10 ? "#facc15" : "#475569";
    const gh = (lv >= 7 ? 19 : lv >= 5 ? 15 : 11) * scale;
    ctx.fillRect(4 * scale, -gh / 2, 4.5 * scale, gh);
  }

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
    ctx.shadowColor = glow; ctx.shadowBlur = 18 * scale;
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
    ctx.moveTo(8 * scale, -4.5 * scale);
    ctx.lineTo(len * 0.84, -3.6 * scale);
    ctx.lineTo(len, 0);
    ctx.lineTo(len * 0.84, 3.6 * scale);
    ctx.lineTo(8 * scale, 4.5 * scale);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  if (lv >= 8) {
    ctx.strokeStyle = "#ffffff";
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath(); ctx.moveTo(14 * scale, 0); ctx.lineTo(len * 0.78, 0); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (lv >= 14) {
    const cnt = lv >= 17 ? 3 : 2;
    for (let i = 0; i < cnt; i++) {
      const ox = len * (0.35 + i * 0.24);
      const oy = Math.sin(time * 5.5 + i * 2.1) * 11 * scale;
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

// 관절형 다리/팔 유틸
function drawLimb(ctx, x1, y1, x2, y2, x3, y3, w, fillCol) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = w + 3.5;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
  ctx.strokeStyle = fillCol;
  ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
  ctx.restore();
}

// 2D 사이드뷰 펜싱 검사 (포즈·선딜·런지·페이크·패링·스턴·착지 스쿼시 풀 구현)
export function drawFighter2D(ctx, fighter, time = 0, ghostAlpha = 1) {
  const cfg = fighter.avatar || DEFAULT_AVATAR;
  const sp = cfg.species || "shiba";
  const mainCol = cfg.color || "#e59a4b";
  const dir = fighter.dir || 1;
  const x = fighter.x, y = fighter.y;
  const sw = getSwordInfo(fighter.swordLevel || 0, fighter.sword);

  // 모션 위상 계산
  const st = fighter.state || "idle";
  const t = fighter.stateT || 0;
  const airborne = (fighter.y || 248) < 246;
  const breath = Math.sin(time * 5.2 + (fighter.side || 0) * 2) * 2.2;
  const moveSpd = (fighter.vx || 0) * dir; // +면 전진, -면 후퇴

  // 포즈 파라미터 (몸체 낮춤, 기울기, 앞/뒷발 벌림, 오른팔 위치, 검 각도)
  let hipDrop = 0;
  let bodyLean = moveSpd * 0.0007;
  let lungeShift = 0;
  let frontFootX = 15, backFootX = -14;
  let handX = 24, handY = -37, swRot = -0.06;
  let backArmX = -20, backArmY = -44;
  let thrustPhase = 0; // 0: 없음, 1: 선딜(당김), 2: 폭발 런지, 3: 회수
  let flashTip = false;

  if (fighter.stun > 0) {
    // 패링 당해 뒤로 젖혀진 무방비 스턴
    bodyLean = -0.34;
    hipDrop = 3;
    lungeShift = -8;
    handX = 6; handY = -56; swRot = -2.25;
    backArmX = -22; backArmY = -30;
  } else if (st === "thrust") {
    if (t < 0.075) {
      // 1단계 선딜: 칼을 몸 뒤로 쫙 당겨 힘 모으기!
      const p = t / 0.075;
      thrustPhase = 1;
      hipDrop = 6 * p;
      bodyLean = -0.14 * p;
      lungeShift = -6 * p;
      frontFootX = 16; backFootX = -18;
      handX = 16 - 16 * p;
      handY = -35 + 3 * p;
      swRot = -0.04;
      backArmX = -18 - 6 * p; backArmY = -40;
      if (p > 0.45) flashTip = true;
    } else if (t < 0.21) {
      // 2단계 폭발 펜싱 런지! (앞다리 깊게 뻗고 몸 낮추며 풀 신장)
      const p = Math.min(1, (t - 0.075) / 0.065);
      thrustPhase = 2;
      hipDrop = 11 * p;
      bodyLean = 0.28 * p;
      lungeShift = 22 * p;
      frontFootX = 16 + 22 * p;
      backFootX = -18 - 10 * p;
      handX = 18 + 30 * p;
      handY = -33 + 5 * p;
      swRot = 0.01;
      backArmX = -28 * p - 14; backArmY = -34;
    } else {
      // 3단계 회수
      const p = Math.min(1, (t - 0.21) / 0.11);
      thrustPhase = 3;
      hipDrop = 11 * (1 - p);
      bodyLean = 0.28 * (1 - p);
      lungeShift = 22 * (1 - p);
      frontFootX = 38 - 22 * p;
      backFootX = -28 + 14 * p;
      handX = 48 - 24 * p;
      handY = -28 - 9 * p;
      swRot = -0.06 * p;
    }
  } else if (st === "fake") {
    // 페이크: 초반 0.08초는 진짜 찌르기 선딜과 똑같이 당기고 번쩍임 → 슥 회수!
    if (t < 0.085) {
      const p = t / 0.085;
      hipDrop = 6 * p;
      bodyLean = -0.14 * p;
      lungeShift = -5 * p;
      frontFootX = 17; backFootX = -18;
      handX = 16 - 14 * p;
      handY = -35 + 3 * p;
      swRot = -0.04;
      if (p > 0.4) flashTip = true;
    } else {
      const p = Math.min(1, (t - 0.085) / 0.135);
      const jab = Math.sin(p * Math.PI);
      hipDrop = 5 * (1 - p);
      bodyLean = 0.12 * jab;
      lungeShift = 8 * jab;
      handX = 18 + 12 * jab;
      handY = -36;
      swRot = -0.15 * p;
    }
  } else if (st === "parry") {
    // 패링: 검을 사선으로 세워 올려막는 철벽 가드
    const p = Math.min(1, t / 0.06);
    hipDrop = 5 * p;
    bodyLean = -0.18 * p;
    frontFootX = 18; backFootX = -16;
    handX = 22;
    handY = -44;
    swRot = -1.32 * p;
    backArmX = -16; backArmY = -34;
  } else if (st === "parryMiss") {
    // 헛패링 후딜: 칼끝이 바닥으로 툭 떨어지고 상체 무방비 노출
    hipDrop = 4;
    bodyLean = 0.22;
    handX = 16; handY = -24;
    swRot = 0.92;
    backArmX = -14; backArmY = -26;
  } else {
    // 기본 펜싱 앙가르드(En Garde) 스텝 자세
    const step = Math.sin(fighter.walk || 0);
    hipDrop = 3 + breath * 0.5;
    frontFootX = 15 + step * 7;
    backFootX = -14 - step * 7;
    handX = 23 + Math.cos(time * 5.2) * 1.6;
    handY = -37 + breath * 0.6;
    swRot = -0.07 + Math.sin(time * 4) * 0.03;
    backArmX = -21; backArmY = -45 + breath * 0.8;
  }

  // 공중 점프 자세
  if (airborne) {
    frontFootX = 10; backFootX = -12;
  }
  // 착지 스쿼시
  const landSq = fighter.landT > 0 ? Math.sin((fighter.landT / 0.12) * Math.PI) * 5 : 0;
  hipDrop += landSq;

  ctx.save();
  ctx.globalAlpha = ghostAlpha;
  ctx.translate(x, y);

  // 바닥 그림자 (공중일수록 작고 흐려짐)
  if (ghostAlpha > 0.8) {
    const heightGap = Math.max(0, 248 - y);
    const shScale = Math.max(0.45, 1 - heightGap / 180);
    ctx.fillStyle = `rgba(0,0,0,${0.48 * shScale})`;
    ctx.beginPath();
    ctx.ellipse(lungeShift * 0.4 * dir, 2 + heightGap, 28 * shScale, 6.5 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 상태 표식 (스턴 별 / 헛패링 붉은 ! / 화상 / 빙결)
  if (ghostAlpha > 0.8) {
    if (fighter.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = time * 8 + i * 2.09;
        ctx.fillStyle = "#fde047";
        ctx.font = "13px sans-serif";
        ctx.fillText("⚡", Math.cos(a) * 18 - 6, -84 + Math.sin(a) * 5);
      }
    } else if (st === "parryMiss") {
      ctx.fillStyle = "#ef4444";
      ctx.font = "900 18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", 0, -84);
    }
  }

  ctx.scale(dir, 1);

  if (fighter.hurt > 0) {
    ctx.translate(Math.sin(time * 75) * 5, 0);
  }

  const hipX = lungeShift * 0.45;
  const hipY = -22 + hipDrop;
  const legCol = sp === "panda" ? "#111827" : (sp === "chick" || sp === "duck" || sp === "penguin") ? "#f97316" : sp === "human" ? "#1e3a8a" : mainCol;

  // 뒷다리 (펜싱 지지발)
  const bFootY = airborne ? -6 : 0;
  const bKneeX = (hipX + backFootX) * 0.5 - 3;
  const bKneeY = (hipY + bFootY) * 0.5 - 2;
  drawLimb(ctx, hipX - 4, hipY, bKneeX, bKneeY, backFootX, bFootY, 7.5, legCol);

  // 앞다리 (펜싱 런지발)
  const fFootY = airborne ? -10 : 0;
  const fKneeX = (hipX + frontFootX) * 0.5 + 5;
  const fKneeY = (hipY + fFootY) * 0.5 - 3;
  drawLimb(ctx, hipX + 4, hipY, fKneeX, fKneeY, frontFootX, fFootY, 8, legCol);

  // 상체 그룹 (엉덩이 기준 회전)
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(bodyLean);

  // 펜싱 밸런스 뒷팔 (뒤로 우아하게 치켜듦)
  drawLimb(ctx, -6, -18, backArmX * 0.6, backArmY + 22, backArmX, backArmY + 18, 6, sp === "panda" ? "#111827" : mainCol);

  // 꼬리 (동물)
  if (["shiba", "cat", "fox", "rabbit"].includes(sp)) {
    ctx.fillStyle = sp === "fox" || sp === "rabbit" ? "#f8fafc" : mainCol;
    ctx.strokeStyle = "#090d16"; ctx.lineWidth = 2;
    ctx.fillRect(-19, -11, sp === "fox" ? 13 : 9, 7);
    ctx.strokeRect(-19, -11, sp === "fox" ? 13 : 9, 7);
  }

  // 몸통 (약간 날렵한 펜싱 튜닉 느낌)
  ctx.fillStyle = fighter.hurt > 0 ? "#fecaca" : (sp === "human" ? "#2563eb" : mainCol);
  ctx.strokeStyle = "#090d16"; ctx.lineWidth = 2.2;
  ctx.fillRect(-12, -26, 24, 27);
  ctx.strokeRect(-12, -26, 24, 27);
  if (["penguin", "shiba", "fox", "frog"].includes(sp)) {
    ctx.fillStyle = sp === "frog" ? "#bef264" : "#f8fafc";
    ctx.fillRect(2, -23, 9, 19);
  }

  // 머리
  ctx.fillStyle = fighter.hurt > 0 ? "#fecaca" : (sp === "human" ? "#fed7aa" : mainCol);
  ctx.fillRect(-13, -52, 27, 26);
  ctx.strokeRect(-13, -52, 27, 26);

  // 종족 디테일
  if (sp === "human") {
    ctx.fillStyle = mainCol; ctx.fillRect(-14, -54, 29, 9);
  } else if (["shiba", "cat", "fox"].includes(sp)) {
    ctx.fillStyle = sp === "fox" ? "#1e293b" : mainCol;
    ctx.fillRect(-8, -61, 8, 10); ctx.strokeRect(-8, -61, 8, 10);
    ctx.fillStyle = "#f8fafc"; ctx.fillRect(12, -37, 8, 7);
    ctx.fillStyle = "#0f172a"; ctx.fillRect(18, -37, 3, 3);
  } else if (["chick", "duck", "penguin"].includes(sp)) {
    ctx.fillStyle = "#f97316"; ctx.fillRect(13, -38, sp === "duck" ? 11 : 7, 5);
  } else if (sp === "rabbit") {
    ctx.fillStyle = mainCol; ctx.fillRect(-6, -70, 7, 19); ctx.strokeRect(-6, -70, 7, 19);
  } else if (sp === "bear" || sp === "panda") {
    ctx.fillStyle = sp === "panda" ? "#111827" : mainCol;
    ctx.fillRect(-10, -59, 9, 9); ctx.strokeRect(-10, -59, 9, 9);
  } else if (sp === "capybara") {
    ctx.fillStyle = "#78350f"; ctx.fillRect(12, -38, 7, 9);
    ctx.fillStyle = "#f97316"; ctx.fillRect(-2, -60, 10, 8);
    ctx.fillStyle = "#22c55e"; ctx.fillRect(2, -63, 3, 3);
  }

  // 눈 (집중한 날카로운 눈빛)
  ctx.fillStyle = "#090d16";
  if (fighter.hurt > 0 || fighter.stun > 0) {
    ctx.font = "900 12px sans-serif"; ctx.fillText("×", 4, -37);
  } else {
    ctx.fillRect(5, -43, 4.5, sp === "capybara" ? 2 : 5);
    // 찌르기/패링 시 눈빛 안광
    if (st === "thrust" || st === "parry") {
      ctx.fillStyle = st === "parry" ? "#38bdf8" : "#fde047";
      ctx.fillRect(6, -42, 3, 2);
    }
  }

  // 모자
  if (cfg.hat === "beanie") {
    ctx.fillStyle = "#e11d48"; ctx.fillRect(-14, -57, 29, 9);
    ctx.fillStyle = "#fff"; ctx.fillRect(-3, -63, 7, 7);
  } else if (cfg.hat === "straw") {
    ctx.fillStyle = "#eab308"; ctx.fillRect(-20, -54, 41, 4);
    ctx.fillStyle = "#facc15"; ctx.fillRect(-11, -62, 23, 8);
    ctx.fillStyle = "#dc2626"; ctx.fillRect(-11, -56, 23, 2.5);
  } else if (cfg.hat === "crown") {
    ctx.fillStyle = "#facc15"; ctx.fillRect(-10, -61, 21, 9);
    ctx.fillStyle = "#ef4444"; ctx.fillRect(-2, -59, 5, 5);
  } else if (cfg.hat === "glasses") {
    ctx.fillStyle = "#0f172a"; ctx.fillRect(1, -45, 14, 6);
  }

  // 앞팔 (검을 쥔 팔 — 어깨에서 손까지 관절 연결)
  const shX = 6, shY = -18;
  const locHandX = handX - hipX;
  const locHandY = handY - hipY;
  const elbX = (shX + locHandX) * 0.5 - (thrustPhase === 1 ? 6 : 2);
  const elbY = (shY + locHandY) * 0.5 + (thrustPhase === 2 ? 0 : 4);
  drawLimb(ctx, shX, shY, elbX, elbY, locHandX, locHandY, 6.5, sp === "panda" ? "#111827" : mainCol);

  // 검 본체
  ctx.save();
  ctx.translate(locHandX, locHandY);
  ctx.rotate(swRot);
  drawSword2D(ctx, fighter.swordLevel || 0, fighter.sword, time, 1.05);

  // 선딜/페이크 칼끝 찰나 안광 (십자 별빛)
  if (flashTip && ghostAlpha > 0.8) {
    ctx.save();
    ctx.translate(48 + Math.min(fighter.swordLevel || 0, 30) * 1.4, 0);
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#fef08a";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(0, -14); ctx.lineTo(3, -3); ctx.lineTo(14, 0); ctx.lineTo(3, 3);
    ctx.lineTo(0, 14); ctx.lineTo(-3, 3); ctx.lineTo(-14, 0); ctx.lineTo(-3, -3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 폭발 런지 검기 창살 이펙트
  if (thrustPhase === 2 && ghostAlpha > 0.8) {
    ctx.save();
    ctx.translate(locHandX + 14, locHandY);
    const reachPx = 88 * (fighter.trait ? fighter.trait.reach : 1) + Math.min(fighter.swordLevel || 0, 30) * 0.8;
    const beam = ctx.createLinearGradient(0, 0, reachPx, 0);
    beam.addColorStop(0, "rgba(255,255,255,0)");
    beam.addColorStop(0.35, sw.glow || "#f43f5e");
    beam.addColorStop(1, "#ffffff");
    ctx.fillStyle = beam;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(reachPx, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(18, 0);
    ctx.closePath();
    ctx.fill();
    // 날카로운 중심 속도선
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(reachPx + 12, 0); ctx.stroke();
    ctx.restore();
  }

  // 패링 에너지 아크 실드
  if (st === "parry" && ghostAlpha > 0.8) {
    ctx.save();
    ctx.translate(locHandX + 8, locHandY - 6);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 4.5;
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(0, 0, 34, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(4, 0, 29, -0.95, 0.95);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // 상체 끝
  ctx.restore();
}

// 호환성 유지용 export
export function drawRevengeFish2D() {}
