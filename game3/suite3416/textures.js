import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { ASSETS_DATA } from "./assets-data.js";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d") };
}

function finalizeCanvasTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildWallTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#d4c8b8";
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 2) {
    const a = 0.022 + ((x * 37) % 9) * 0.0035;
    ctx.fillStyle = x % 4 === 0 ? `rgba(255,250,242,${a})` : `rgba(90,74,60,${a})`;
    ctx.fillRect(x, 0, 1, 512);
  }
  for (let y = 0; y < 512; y += 6) {
    ctx.fillStyle = "rgba(116,100,84,0.02)";
    ctx.fillRect(0, y, 512, 2);
  }
  return finalizeCanvasTex(c, 4, 2, true);
}

function buildWalnutTexture() {
  // v7: 실사 사진(1000014535·4525) 기준 밝고 따뜻한 허니 체스넛 호텔 무늬목 톤으로 상향!
  const { c, ctx } = makeCanvas(512, 512);
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, "#a86936");
  g.addColorStop(0.5, "#c6854d");
  g.addColorStop(1, "#995c2d");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) {
    const x = (i * 29) % 512;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(74,38,14,0.18)" : "rgba(232,174,116,0.18)";
    ctx.lineWidth = 1.2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + Math.sin(i) * 18, 170, x - Math.cos(i) * 16, 340, x + Math.sin(i * 2) * 10, 512);
    ctx.stroke();
  }
  return finalizeCanvasTex(c, 1, 1, true);
}

function buildFrostedRoughnessTexture() {
  // v8: roughness(1.0) × map(0.90~1.00) = Three.js 최대치 밀키 에칭 블러 (안쪽 실루엣만 뿌옇게!)
  const { c, ctx } = makeCanvas(256, 256);
  const img = ctx.createImageData(256, 256);
  let seed = 34169;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(234 + (rand() - 0.5) * 32); // 218..250 -> 0.85..0.98
    const clamped = Math.max(218, Math.min(254, v));
    img.data[i] = img.data[i + 1] = img.data[i + 2] = clamped;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return finalizeCanvasTex(c, 5, 5, false);
}

function buildSheerCurtainTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = "#f4f7fb";
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? "rgba(175,190,208,0.20)" : "rgba(255,255,255,0.26)";
    ctx.fillRect(x, 0, 4, 256);
  }
  return finalizeCanvasTex(c, 3, 1, true);
}

function buildScreenTextures() {
  const { c: m2, ctx: m2ctx } = makeCanvas(512, 320);
  m2ctx.fillStyle = "#111622";
  m2ctx.fillRect(0, 0, 512, 320);
  m2ctx.fillStyle = "#1b2436";
  m2ctx.fillRect(0, 0, 108, 320);
  m2ctx.fillRect(0, 0, 512, 24);
  for (let i = 0; i < 16; i++) {
    m2ctx.fillStyle = i % 3 === 0 ? "#60a5fa" : i % 3 === 1 ? "#cbd5e1" : "#fbbf24";
    m2ctx.fillRect(124 + (i % 3) * 14, 38 + i * 16, 120 + (i * 37) % 190, 6);
  }

  const { c: tv0, ctx: tv0ctx } = makeCanvas(512, 288);
  const tg = tv0ctx.createLinearGradient(0, 0, 512, 288);
  tg.addColorStop(0, "#101217");
  tg.addColorStop(0.5, "#191d25");
  tg.addColorStop(1, "#090b0f");
  tv0ctx.fillStyle = tg;
  tv0ctx.fillRect(0, 0, 512, 288);
  tv0ctx.fillStyle = "rgba(255,255,255,0.035)";
  tv0ctx.beginPath();
  tv0ctx.moveTo(40, 0); tv0ctx.lineTo(185, 0); tv0ctx.lineTo(75, 288); tv0ctx.lineTo(0, 288);
  tv0ctx.fill();

  const { c: tv1, ctx: tv1ctx } = makeCanvas(512, 288);
  tv1ctx.fillStyle = "#0c1417";
  tv1ctx.fillRect(0, 0, 512, 288);
  tv1ctx.strokeStyle = "rgba(94,234,212,0.36)";
  tv1ctx.lineWidth = 2;
  tv1ctx.strokeRect(18, 18, 476, 252);
  tv1ctx.fillStyle = "rgba(38,56,62,0.58)";
  tv1ctx.fillRect(46, 150, 142, 92);
  tv1ctx.fillRect(222, 118, 86, 122);
  tv1ctx.fillStyle = "#5eead4";
  tv1ctx.font = "bold 15px monospace";
  tv1ctx.fillText("● REC  CAM-01 [SW LAMP HOMECAM]", 32, 46);
  tv1ctx.font = "13px monospace";
  tv1ctx.fillText("2026-12-10  16:56:14  SUITE 3416 MAIN", 32, 70);
  tv1ctx.fillStyle = "#fbbf24";
  tv1ctx.fillText("APRILTAG 7.5cm CAL OK · RB-Y1 [STANDBY]", 32, 250);
  for (let y = 0; y < 288; y += 4) {
    tv1ctx.fillStyle = "rgba(0,0,0,0.22)";
    tv1ctx.fillRect(0, y, 512, 2);
  }

  return {
    monitorCodeMap: finalizeCanvasTex(m2, 1, 1, true),
    tvStandbyMap: finalizeCanvasTex(tv0, 1, 1, true),
    tvCctvMap: finalizeCanvasTex(tv1, 1, 1, true)
  };
}

function buildMiscTextures() {
  const { c: cr, ctx: crctx } = makeCanvas(512, 512);
  crctx.fillStyle = "#b58e66";
  crctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    crctx.fillStyle = y % 6 === 0 ? "rgba(75,50,28,0.05)" : "rgba(255,235,205,0.04)";
    crctx.fillRect(0, y, 512, 2);
  }
  crctx.strokeStyle = "#8a6644";
  crctx.lineWidth = 18;
  crctx.strokeRect(14, 14, 484, 484);
  crctx.fillStyle = "#f1f5f9";
  crctx.fillRect(365, 68, 84, 34);
  crctx.fillStyle = "#1e293b";
  crctx.fillRect(374, 78, 66, 5);
  crctx.fillRect(374, 89, 48, 4);
  const crateWoodMap = finalizeCanvasTex(cr, 1, 1, true);

  const { c: sh, ctx: shctx } = makeCanvas(256, 256);
  const sg = shctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  sg.addColorStop(0, "rgba(8,6,5,0.40)");
  sg.addColorStop(0.55, "rgba(8,6,5,0.16)");
  sg.addColorStop(1, "rgba(8,6,5,0)");
  shctx.fillStyle = sg;
  shctx.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(sh);

  // v8: 실사 호텔 복층 통창 유리 반사 오버레이 (상단 우물천장 따뜻한 반사 + 대각선 유리 광택 밴드 + 유리 테두리 반사!)
  const { c: gr, ctx: gctx } = makeCanvas(512, 512);
  gctx.clearRect(0, 0, 512, 512);
  // 1) 상단 실내 우물천장 따뜻한 빛 반사 그라데이션
  const glow = gctx.createLinearGradient(0, 0, 0, 260);
  glow.addColorStop(0, "rgba(255,235,198,0.34)");
  glow.addColorStop(0.42, "rgba(255,224,175,0.16)");
  glow.addColorStop(1, "rgba(255,220,165,0)");
  gctx.fillStyle = glow;
  gctx.fillRect(0, 0, 512, 260);
  // 2) 우물천장 사각 라인 반사 (실제 16:56 창문 사진 상단 그대로!)
  gctx.strokeStyle = "rgba(255,246,222,0.42)";
  gctx.lineWidth = 15;
  gctx.beginPath();
  gctx.moveTo(82, 22); gctx.lineTo(430, 22);
  gctx.lineTo(378, 108); gctx.lineTo(134, 108);
  gctx.closePath();
  gctx.stroke();
  // 3) 유리 표면 특유의 은은한 대각선 스페큘러 광택 시트 (두 줄)
  const diag = gctx.createLinearGradient(0, 0, 512, 512);
  diag.addColorStop(0.00, "rgba(225,242,255,0.04)");
  diag.addColorStop(0.24, "rgba(235,246,255,0.20)");
  diag.addColorStop(0.32, "rgba(235,246,255,0.03)");
  diag.addColorStop(0.62, "rgba(255,242,218,0.13)");
  diag.addColorStop(0.70, "rgba(255,242,218,0.02)");
  diag.addColorStop(1.00, "rgba(210,232,248,0.08)");
  gctx.fillStyle = diag;
  gctx.fillRect(0, 0, 512, 512);
  // 4) 가장자리 유리 절단/복층 간봉 엣지 광택
  gctx.strokeStyle = "rgba(220,238,250,0.28)";
  gctx.lineWidth = 6;
  gctx.strokeRect(4, 4, 504, 504);
  const windowReflectMap = new THREE.CanvasTexture(gr);
  windowReflectMap.colorSpace = THREE.SRGBColorSpace;

  const { c: rl, ctx: rlctx } = makeCanvas(256, 96);
  rlctx.fillStyle = "#16191f";
  rlctx.fillRect(0, 0, 256, 96);
  rlctx.fillStyle = "#e2e8f0";
  rlctx.font = "900 34px sans-serif";
  rlctx.textAlign = "center";
  rlctx.fillText("RB-Y1", 128, 52);
  rlctx.fillStyle = "#38bdf8";
  rlctx.font = "700 14px monospace";
  rlctx.fillText("RAINBOW ROBOTICS", 128, 76);
  const rbyLogoMap = finalizeCanvasTex(rl, 1, 1, true);

  return { crateWoodMap, contactShadowMap, windowReflectMap, rbyLogoMap };
}

export function buildIndoorEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x473e35);

  const warmPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff2dc, side: THREE.DoubleSide })
  );
  warmPanel.rotation.x = Math.PI / 2;
  warmPanel.position.set(0, 3.2, 0);
  envScene.add(warmPanel);

  const softWin = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 2.8),
    new THREE.MeshBasicMaterial({ color: 0x738596, side: THREE.DoubleSide })
  );
  softWin.rotation.y = Math.PI / 2;
  softWin.position.set(-4.2, 1.0, 0);
  envScene.add(softWin);

  const beigeWall = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 4),
    new THREE.MeshBasicMaterial({ color: 0xa6947e, side: THREE.DoubleSide })
  );
  beigeWall.rotation.y = -Math.PI / 2;
  beigeWall.position.set(4.0, 0.8, 0);
  envScene.add(beigeWall);

  const floorTone = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 12),
    new THREE.MeshBasicMaterial({ color: 0x3b332c, side: THREE.DoubleSide })
  );
  floorTone.rotation.x = -Math.PI / 2;
  floorTone.position.set(0, -2.0, 0);
  envScene.add(floorTone);

  const envRT = pmrem.fromScene(envScene, 0.055);
  pmrem.dispose();
  return envRT.texture;
}

const CORE_TEX_SPECS = [
  ["seoulSkylineMap", "seoul_view.jpg",        1,   1,   true,  false],
  ["carpetMap",       "carpet_real.jpg",       2.6, 4.0, true,  true],
  ["carpetBump",      "carpet_bump.jpg",       2.6, 4.0, false, true],
  ["silverArtMap",    "silver_art.jpg",        1.2, 1.8, true,  true],
  ["silverArtBump",   "silver_bump.jpg",       1.2, 1.8, false, true],
  ["bannerMap",       "banner_real.jpg",       1,   1,   true,  false],
  ["pillarArtMap",    "pillar_art_real.jpg",   1,   1,   true,  false],
  ["blackMarbleMap",  "black_marble_real.jpg", 2.2, 1,   true,  true],
  ["curtainBeigeMap", "curtain_real.jpg",      1.5, 1,   true,  true],
  ["rby1PanelMap",    "rby1_panel_real.jpg",   1,   1,   true,  false],
  ["monitorUbuntuMap","ubuntu_real.jpg",       1,   1,   true,  false],
  ["aprilTagSheetMap","apriltag_a4.jpg",       1,   1,   true,  false]
];

const EXTRA_TEX_SPECS = [
  ["foyerMarbleMap",     "foyer_marble_real.jpg",    2,   2,   true,  true],
  ["bathWallMarbleMap",  "bath_wall_marble.jpg",     2.4, 1.4, true,  true],
  ["bathFloorMarbleMap", "bath_floor_marble.jpg",    2.2, 3.2, true,  true],
  ["entryDoorMap",       "entry_door_real.jpg",      1,   1,   true,  false],
  ["foyerBannerVertMap", "foyer_banner_vert.jpg",    1,   1,   true,  false],
  ["corridorWallMap",    "corridor_wall.jpg",        2.0, 1.0, true,  true],
  ["corridorCarpetMap",  "corridor_carpet.jpg",      1.8, 8.0, true,  true],
  ["corridorRugMap",     "corridor_rug.jpg",         1,   1,   true,  false],
  ["elevatorDoorMap",    "elevator_door.jpg",        1,   1,   true,  false],
  ["hallRugMap",         "hall_rug.jpg",             1,   1,   true,  false],
  ["hallMarbleMap",      "hall_marble.jpg",          3.5, 3.2, true,  true],
  ["door3416ExtMap",     "door_3416_ext.jpg",        1,   1,   true,  false],
  ["zebrawoodHallMap",   "zebrawood_hall.jpg",       1.5, 1.0, true,  true],
  ["elevFloorMap",       "elev_floor_real.jpg",      1,   1,   true,  false],
  ["elevCeilMap",        "elev_ceil_real.jpg",       1,   1,   true,  true],
  ["elevWallMap",        "elev_wall_real.jpg",       1,   1,   true,  true],
  ["lobbyTeakMap",       "lobby_teak_real.jpg",      1,   1,   true,  true],
  ["lobbyStoneMap",      "lobby_stone_real.jpg",     1,   1,   true,  true],
  ["lobbyWaterfallMap",  "lobby_waterfall_real.jpg", 1,   1,   true,  false],
  ["cheyulWindowMap",    "cheyul_window_real.jpg",   1,   1,   true,  false],
  ["lobbyVaultMap",      "lobby_vault_real.jpg",     1,   1,   true,  false],
  ["lobbyBakeryMap",     "lobby_bakery_real.jpg",    1,   1,   true,  false],
  ["cheyulStoreMap",     "cheyul_store_real.jpg",    1,   1,   true,  false]
];

function decodeSpecList(loader, maxAniso, specs, tex, onProgress, batchSize = 4) {
  let done = 0;
  const total = specs.length;
  const loadOne = ([key, fileName, rx, ry, isColor, repeat]) =>
    new Promise((resolve) => {
      const dataUri = ASSETS_DATA[fileName];
      const fallback = () => {
        const { c, ctx } = makeCanvas(64, 64);
        ctx.fillStyle = "#7a7269";
        ctx.fillRect(0, 0, 64, 64);
        tex[key] = finalizeCanvasTex(c, rx, ry, isColor);
        done++;
        if (onProgress) onProgress(done / total, done, total);
        resolve();
      };
      if (!dataUri) return fallback();
      loader.load(
        dataUri,
        (t) => {
          if (repeat) {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(rx, ry);
          } else {
            t.wrapS = THREE.ClampToEdgeWrapping;
            t.wrapT = THREE.ClampToEdgeWrapping;
          }
          t.anisotropy = maxAniso;
          if (isColor) t.colorSpace = THREE.SRGBColorSpace;
          t.needsUpdate = true;
          tex[key] = t;
          done++;
          if (onProgress) onProgress(done / total, done, total);
          resolve();
        },
        undefined,
        fallback
      );
    });

  return (async () => {
    for (let i = 0; i < specs.length; i += batchSize) {
      const slice = specs.slice(i, i + batchSize);
      await Promise.all(slice.map(loadOne));
      await new Promise((r) => setTimeout(r, 8));
    }
    return tex;
  })();
}

// ★ v28 1단계: ZONE 1 핵심 텍스처 12종만 초고속 디코딩 (입장 버튼 즉시 활성화용!) ★
export async function loadCoreTexturesAsync(renderer, onProgress) {
  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min((window.innerWidth < 820 ? 1 : 2), renderer.capabilities.getMaxAnisotropy());
  const tex = {
    wallMap: buildWallTexture(),
    walnutMap: buildWalnutTexture(),
    frostedRoughnessMap: buildFrostedRoughnessTexture(),
    curtainSheerMap: buildSheerCurtainTexture(),
    ...buildScreenTextures(),
    ...buildMiscTextures()
  };
  await decodeSpecList(loader, maxAniso, CORE_TEX_SPECS, tex, onProgress, 4);
  return tex;
}

// ★ v32 2단계: ZONE 2~7 확장 텍스처 23종 고속 분할 디코딩 (8장 배치 -> yield 횟수 반감 + 신규 23종만 반환!) ★
export async function loadExtraTexturesAsync(renderer, tex, onProgress) {
  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min((window.innerWidth < 820 ? 1 : 2), renderer.capabilities.getMaxAnisotropy());
  await decodeSpecList(loader, maxAniso, EXTRA_TEX_SPECS, tex, onProgress, 8);
  return EXTRA_TEX_SPECS.map(([key]) => tex[key]).filter((t) => t && t.isTexture);
}

// 하위호환 전체 로더
export async function loadTexturesAsync(renderer, onProgress) {
  const tex = await loadCoreTexturesAsync(renderer, (r) => { if (onProgress) onProgress(r * 0.4); });
  await loadExtraTexturesAsync(renderer, tex, (r) => { if (onProgress) onProgress(0.4 + r * 0.6); });
  return tex;
}
