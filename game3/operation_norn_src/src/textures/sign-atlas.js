// OPERATION NORN — Stage 2 / Fictional Korean Neon Signboard & Civic Signage Atlas
// All shop/brand names are 100% fictional (real landmarks only used for geographic reference).
// Produces a 4x6 Korean shop sign atlas (Diffuse + Emissive) plus subway, bus BIT, road gantry & pedestrian signals.
import * as THREE from "three";

export const SIGN_COLS = 4;
export const SIGN_ROWS = 6;

const FONT_KO = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", sans-serif';

// 24 fictional Euljiro / Sogong-dong / Myeongdong shop signs (subtle Norn / Norse motifs blended naturally)
export const SIGN_CATALOG = [
  { title: "을지다방", sub: "HAND DRIP · 2F", bg: "#1a1310", fg: "#ffdfa8", accent: "#f59e0b", glow: "#ffae42", phone: "02-774-2081" },
  { title: "소공면옥", sub: "평양냉면 · 어복쟁반", bg: "#101c28", fg: "#f8fafc", accent: "#38bdf8", glow: "#60c5ff", phone: "02-752-4190" },
  { title: "북극성약국", sub: "처방조제 · 24시", bg: "#092a22", fg: "#d1fae5", accent: "#34d399", glow: "#2ee8a5", icon: "+" },
  { title: "노른서점", sub: "NORN BOOKS & ART", bg: "#1c192b", fg: "#ede9fe", accent: "#a78bfa", glow: "#b794f4", phone: "B1F" },
  { title: "미도숯불갈비", sub: "한우등심 · 생갈비", bg: "#2e0d0d", fg: "#fef2f2", accent: "#f87171", glow: "#ff5a52", phone: "02-778-9012" },
  { title: "황금안경원", sub: "정밀검안 · 콘택트", bg: "#0f172a", fg: "#fef08a", accent: "#eab308", glow: "#ffd43b", phone: "1F" },
  { title: "은하수제과", sub: "SOGONG BAKERY", bg: "#261a14", fg: "#fff7ed", accent: "#fb923c", glow: "#ffa94d", phone: "OPEN 07:00" },
  { title: "청계화랑", sub: "CONTEMPORARY ART", bg: "#141418", fg: "#f4f4f5", accent: "#d4d4d8", glow: "#e4e4e7", phone: "3F" },
  { title: "미미르 로스터스", sub: "SPECIALTY COFFEE", bg: "#12211e", fg: "#ecfdf5", accent: "#2dd4bf", glow: "#38e8d1", phone: "1F · 2F" },
  { title: "별빛호프", sub: "생맥주 · 노가리골목", bg: "#260f21", fg: "#fdf2f8", accent: "#f472b6", glow: "#ff66b2", phone: "02-771-8834" },
  { title: "한빛치과의원", sub: "임플란트 · 심미보철", bg: "#0b2239", fg: "#e0f2fe", accent: "#38bdf8", glow: "#5cc8ff", phone: "4F" },
  { title: "을지인쇄소", sub: "옵셋인쇄 · 기획디자인", bg: "#1e293b", fg: "#f8fafc", accent: "#fbbf24", glow: "#fcd34d", phone: "02-2273-4019" },
  { title: "소공테일러", sub: "BESPOKE SUIT", bg: "#171310", fg: "#f3e8d2", accent: "#c8a45d", glow: "#e0bb70", phone: "SINCE 1984" },
  { title: "우르드 시계방", sub: "명품시계 수리 · 감정", bg: "#0f1c2e", fg: "#e2e8f0", accent: "#93c5fd", glow: "#80bfff", phone: "2F" },
  { title: "명동필름현상", sub: "35mm · 디지털인화", bg: "#271c0c", fg: "#fef9c3", accent: "#facc15", glow: "#ffe047", phone: "02-756-3104" },
  { title: "발할라 바", sub: "WHISKY & COCKTAIL", bg: "#1b1024", fg: "#f5d0fe", accent: "#e879f9", glow: "#f065ff", phone: "B1 · 19:00" },
  { title: "베르단디 플라워", sub: "BOUQUET & PLANT", bg: "#13291b", fg: "#dcfce7", accent: "#86efac", glow: "#6ef09e", phone: "1F" },
  { title: "스쿨드 레코드", sub: "VINYL · LP BAR", bg: "#1f1215", fg: "#ffe4e6", accent: "#fb7185", glow: "#ff5c77", phone: "3F" },
  { title: "태양문구센터", sub: "사무용품 · 화방재료", bg: "#291808", fg: "#ffedd5", accent: "#f97316", glow: "#ff8533", phone: "02-776-5201" },
  { title: "도심라멘", sub: "돈코츠 · 츠케멘", bg: "#280f0c", fg: "#fef2f2", accent: "#ef4444", glow: "#ff4d4d", phone: "11:00-22:00" },
  { title: "푸른법률사무소", sub: "기업자문 · 부동산", bg: "#0c1a30", fg: "#e0e7ff", accent: "#60a5fa", glow: "#75b5ff", phone: "6F" },
  { title: "새벽우동", sub: "수타우동 · 오뎅바", bg: "#161d2e", fg: "#fef3c7", accent: "#fbbf24", glow: "#ffcf4d", phone: "24시 영업" },
  { title: "소공피부과", sub: "레이저 · 메디컬케어", bg: "#12242c", fg: "#ecfeff", accent: "#22d3ee", glow: "#3be3ff", phone: "5F" },
  { title: "아스가르드 카페", sub: "ESPRESSO · DESSERT", bg: "#1c1814", fg: "#fef3c7", accent: "#d97706", glow: "#f59e0b", phone: "ROOFTOP" },
];

export function createSignAtlas(width = 2048, height = 1536, aniso = 4) {
  const diffC = document.createElement("canvas");
  const emisC = document.createElement("canvas");
  diffC.width = emisC.width = width;
  diffC.height = emisC.height = height;
  const dCtx = diffC.getContext("2d");
  const eCtx = emisC.getContext("2d");

  dCtx.fillStyle = "#111318";
  dCtx.fillRect(0, 0, width, height);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, width, height);

  const cw = width / SIGN_COLS;
  const ch = height / SIGN_ROWS;

  SIGN_CATALOG.forEach((s, idx) => {
    const col = idx % SIGN_COLS;
    const row = Math.floor(idx / SIGN_COLS);
    const x = col * cw;
    const y = row * ch;
    const pad = Math.max(4, cw * 0.025);
    const rx = x + pad, ry = y + pad, rw = cw - pad * 2, rh = ch - pad * 2;

    // Sign housing + subtle interior illumination gradient
    const bgGrad = dCtx.createLinearGradient(rx, ry, rx, ry + rh);
    bgGrad.addColorStop(0, s.bg);
    bgGrad.addColorStop(1, "#090b10");
    dCtx.fillStyle = bgGrad;
    dCtx.fillRect(rx, ry, rw, rh);

    // Subtle glowing lightbox backdrop in emissive
    eCtx.fillStyle = s.bg;
    eCtx.fillRect(rx, ry, rw, rh);
    eCtx.fillStyle = "rgba(0,0,0,0.45)";
    eCtx.fillRect(rx, ry, rw, rh);

    // Neon border accent
    const bw = Math.max(2, rh * 0.032);
    dCtx.strokeStyle = s.accent;
    dCtx.lineWidth = bw;
    dCtx.strokeRect(rx + bw, ry + bw, rw - bw * 2, rh - bw * 2);

    eCtx.save();
    eCtx.strokeStyle = s.glow;
    eCtx.lineWidth = bw * 1.1;
    eCtx.shadowColor = s.glow;
    eCtx.shadowBlur = Math.max(6, rh * 0.08);
    eCtx.strokeRect(rx + bw, ry + bw, rw - bw * 2, rh - bw * 2);
    eCtx.restore();

    // Accent badge bar on left
    dCtx.fillStyle = s.accent;
    dCtx.fillRect(rx + bw * 2.4, ry + rh * 0.16, rw * 0.024, rh * 0.68);
    eCtx.fillStyle = s.glow;
    eCtx.fillRect(rx + bw * 2.4, ry + rh * 0.16, rw * 0.024, rh * 0.68);

    // Pharmacy green cross icon if present
    let textX = rx + rw * 0.085;
    if (s.icon === "+") {
      const ix = rx + rw * 0.145, iy = ry + rh * 0.5, ir = rh * 0.21;
      for (const ctx of [dCtx, eCtx]) {
        ctx.fillStyle = s.glow;
        ctx.fillRect(ix - ir * 0.3, iy - ir, ir * 0.6, ir * 2);
        ctx.fillRect(ix - ir, iy - ir * 0.3, ir * 2, ir * 0.6);
      }
      textX = rx + rw * 0.25;
    }

    // Crisp Korean title
    const titlePx = Math.round(rh * 0.35);
    const subPx = Math.round(rh * 0.155);
    const metaPx = Math.round(rh * 0.125);
    const titleMaxW = rx + rw - textX - rw * 0.06;
    const subMaxW = s.phone ? Math.min(titleMaxW, rw * 0.52) : titleMaxW;

    dCtx.save();
    dCtx.font = `900 ${titlePx}px ${FONT_KO}`;
    dCtx.textAlign = "left";
    dCtx.textBaseline = "middle";
    dCtx.fillStyle = s.fg;
    dCtx.fillText(s.title, textX, ry + rh * 0.41, titleMaxW);
    dCtx.font = `600 ${subPx}px ${FONT_KO}`;
    dCtx.fillStyle = s.accent;
    dCtx.fillText(s.sub, textX, ry + rh * 0.76, subMaxW);
    if (s.phone) {
      dCtx.font = `700 ${metaPx}px ${FONT_KO}`;
      dCtx.textAlign = "right";
      dCtx.fillStyle = "rgba(255,255,255,0.82)";
      dCtx.fillText(s.phone, rx + rw - rw * 0.05, ry + rh * 0.76, rw * 0.28);
    }
    dCtx.restore();

    eCtx.save();
    eCtx.textAlign = "left";
    eCtx.textBaseline = "middle";
    eCtx.font = `900 ${titlePx}px ${FONT_KO}`;
    eCtx.shadowColor = s.glow;
    eCtx.shadowBlur = Math.max(6, rh * 0.07);
    eCtx.fillStyle = s.fg;
    eCtx.fillText(s.title, textX, ry + rh * 0.41, titleMaxW);
    eCtx.shadowBlur = Math.max(3, rh * 0.03);
    eCtx.font = `600 ${subPx}px ${FONT_KO}`;
    eCtx.fillStyle = s.glow;
    eCtx.fillText(s.sub, textX, ry + rh * 0.76, subMaxW);
    if (s.phone) {
      eCtx.shadowBlur = 0;
      eCtx.font = `700 ${metaPx}px ${FONT_KO}`;
      eCtx.textAlign = "right";
      eCtx.fillStyle = "rgba(255,255,255,0.75)";
      eCtx.fillText(s.phone, rx + rw - rw * 0.05, ry + rh * 0.76, rw * 0.28);
    }
    eCtx.restore();
  });

  const wrap = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = aniso;
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return {
    map: wrap(diffC),
    emissiveMap: wrap(emisC),
    canvases: { diff: diffC, emis: emisC },
  };
}

// Seoul Metro Line 2 green exit pole texture
export function createSubwayPoleTexture(exitNum = "8") {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#18202c";
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = "#00a84d"; // Seoul Metro Line 2 iconic green
  ctx.fillRect(0, 0, 256, 150);

  // Line 2 circle
  ctx.beginPath();
  ctx.arc(62, 75, 42, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.fillStyle = "#00a84d";
  ctx.font = `900 48px ${FONT_KO}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("2", 62, 77);

  ctx.fillStyle = "#ffffff";
  ctx.font = `800 34px ${FONT_KO}`;
  ctx.textAlign = "left";
  ctx.fillText("을지로입구", 114, 62, 134);
  ctx.font = `600 18px ${FONT_KO}`;
  ctx.fillStyle = "#d1fae5";
  ctx.fillText("Euljiro 1-ga", 114, 102, 134);

  // Exit number badge
  ctx.fillStyle = "#facc15";
  ctx.fillRect(28, 184, 200, 128);
  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "center";
  ctx.font = `900 72px ${FONT_KO}`;
  ctx.fillText(String(exitNum || "8"), 128, 244);
  ctx.font = `700 22px ${FONT_KO}`;
  ctx.fillText("번 출구 EXIT", 128, 294);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = `600 20px ${FONT_KO}`;
  ctx.fillText("롯데호텔 · 소공동", 128, 368);
  ctx.fillStyle = "#64748b";
  ctx.font = `500 16px ${FONT_KO}`;
  ctx.fillText("Seoul Metro 202", 128, 404);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Seoul Bus Information Terminal (BIT) digital screen texture
export function createBusBITTexture(stopName = "을지로입구 · 롯데호텔") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#081224";
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(0, 0, 512, 54);
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 24px ${FONT_KO}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`BUS  ${stopName.slice(0, 18)}`, 18, 28);

  const rows = [
    { num: "143", color: "#3b82f6", eta: "2분 전", pos: "시청앞 · 여유" },
    { num: "201", color: "#3b82f6", eta: "5분 후", pos: "광화문 · 보통" },
    { num: "7016", color: "#22c55e", eta: "곧 도착", pos: "을지로1가 · 여유" },
    { num: "M4101", color: "#ef4444", eta: "8분 후", pos: "서울역 · 보통" },
  ];
  rows.forEach((r, i) => {
    const y = 78 + i * 44;
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.08)";
    ctx.fillRect(10, y - 16, 492, 36);
    ctx.fillStyle = r.color;
    ctx.fillRect(18, y - 11, 86, 26);
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 20px ${FONT_KO}`;
    ctx.textAlign = "center";
    ctx.fillText(r.num, 61, y + 3);
    ctx.textAlign = "left";
    ctx.fillStyle = "#facc15";
    ctx.font = `700 20px ${FONT_KO}`;
    ctx.fillText(r.eta, 122, y + 3);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = `500 18px ${FONT_KO}`;
    ctx.fillText(r.pos, 236, y + 3);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Landmark media facade / grand hotel entrance crest (holiday & year-round elegance)
export function createMediaFacadeTexture(isHoliday = false) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  if (isHoliday) {
    grad.addColorStop(0, "#140b24");
    grad.addColorStop(0.5, "#3b1730");
    grad.addColorStop(1, "#18102c");
  } else {
    grad.addColorStop(0, "#0b1628");
    grad.addColorStop(0.5, "#192d4a");
    grad.addColorStop(1, "#0d1a30");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Ornamental gold frame & stars/sparkles
  ctx.strokeStyle = isHoliday ? "#fbbf24" : "#cbd5e1";
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.strokeStyle = isHoliday ? "rgba(253, 224, 71, 0.45)" : "rgba(148, 163, 184, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(22, 22, 468, 212);

  // Decorative bokeh lights
  for (let i = 0; i < 42; i++) {
    const px = 28 + ((i * 73) % 456);
    const py = 28 + ((i * 47) % 200);
    const pr = 2 + (i % 5) * 1.6;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fillStyle = isHoliday
      ? (i % 3 === 0 ? "rgba(255, 224, 130, 0.65)" : i % 3 === 1 ? "rgba(255, 160, 180, 0.45)" : "rgba(255, 255, 255, 0.5)")
      : "rgba(180, 216, 255, 0.35)";
    ctx.fill();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = isHoliday ? "#fef08a" : "#f8fafc";
  ctx.font = `900 42px ${FONT_KO}`;
  ctx.fillText(isHoliday ? "WINTER ILLUMINATION" : "SOGONG-DONG SEOUL", 256, 108);
  ctx.fillStyle = isHoliday ? "#fda4af" : "#93c5fd";
  ctx.font = `600 22px ${FONT_KO}`;
  ctx.fillText(isHoliday ? "소공동 연말 빛의 축제 · EULJIRO" : "OPERATION NORN · REAL-TIME KST", 256, 158);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Road overhead gantry sign (Korean blue highway/arterial sign)
export function createRoadGantryTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#0e4d92";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 1000, 232);

  // Divider
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(510, 24, 4, 208);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 54px ${FONT_KO}`;
  ctx.fillText("시청 · 광화문", 262, 86);
  ctx.font = `600 26px ${FONT_KO}`;
  ctx.fillStyle = "#dbeafe";
  ctx.fillText("City Hall · Gwanghwamun", 262, 144);
  ctx.fillStyle = "#facc15";
  ctx.font = `900 46px ${FONT_KO}`;
  ctx.fillText("↑   ↑", 262, 202);

  ctx.fillStyle = "#ffffff";
  ctx.font = `900 54px ${FONT_KO}`;
  ctx.fillText("명동 · 남대문로", 762, 86);
  ctx.font = `600 26px ${FONT_KO}`;
  ctx.fillStyle = "#dbeafe";
  ctx.fillText("Myeong-dong · Namdaemun-ro", 762, 144);
  ctx.fillStyle = "#facc15";
  ctx.font = `900 46px ${FONT_KO}`;
  ctx.fillText("→", 762, 202);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Foliage alpha leaf-cluster card (for realistic multi-card instanced street trees, never spheres!)
export function createFoliageTexture(size = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, size, size);

  let s = 9187;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

  // Draw crisp layered leaf clusters (white/gray tinted so instanceColor tints seasonally!)
  const cx = size / 2, cy = size / 2;
  for (let i = 0; i < 95; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * (size * 0.42);
    const lx = cx + Math.cos(a) * r;
    const ly = cy + Math.sin(a) * r;
    const rw = size * (0.045 + rand() * 0.045);
    const rh = rw * (0.55 + rand() * 0.35);
    const shade = Math.round(175 + rand() * 80);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return { map: tex, canvas: c };
}
