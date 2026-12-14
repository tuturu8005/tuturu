import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createSmoothRoundedBox } from "./furniture-core.js";

export function buildZone2Bedroom(scene, tex, shell, registerInteractable, colliders, callbacks) {
  const bedGroup = new THREE.Group();
  bedGroup.name = "ZONE2_BEDROOM";
  scene.add(bedGroup);

  const bedClutterGroup = new THREE.Group();
  bedClutterGroup.name = "ZONE2_CLUTTER";
  bedGroup.add(bedClutterGroup);

  const W = 5.50;
  const Z_START = -0.22; // 북쪽 아일랜드 가벽 침실측 면
  const Z_END = -4.60;   // 침실 북쪽 헤드보드 외벽 (깊이 4.38m + 가벽 0.22m = 4.60m)
  const BED_L = Z_START - Z_END;
  const Z_MID = (Z_START + Z_END) / 2;
  const H = 2.75;
  const H_COFF = 2.94;
  const SILL_H = 0.66;
  const PELMET_Y = 2.38;

  const { wallMat, ceilingMat, walnutMat, darkTrimMat, chromeMat, ventMat, glassMat } = shell.sharedMats;

  // 침실 카펫 (메인룸과 끊김 없이 동일한 덩굴 패턴 스케일)
  const bedCarpetTex = tex.carpetMap.clone();
  bedCarpetTex.repeat.set(2.6, 2.15);
  bedCarpetTex.needsUpdate = true;
  const bedCarpetBump = tex.carpetBump.clone();
  bedCarpetBump.repeat.set(2.6, 2.15);
  bedCarpetBump.needsUpdate = true;
  const bedCarpetMat = new THREE.MeshStandardMaterial({
    map: bedCarpetTex,
    bumpMap: bedCarpetBump,
    bumpScale: 0.014,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.22
  });

  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x201713, roughness: 0.44, metalness: 0.05, envMapIntensity: 0.35 });
  const blackMatteMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.46, metalness: 0.16, envMapIntensity: 0.4 });
  const silverArtMat = new THREE.MeshStandardMaterial({
    map: tex.silverArtMap,
    bumpMap: tex.silverArtBump,
    bumpScale: 0.016,
    color: 0xf4eee4,
    roughness: 0.36,
    metalness: 0.38,
    envMapIntensity: 0.95
  });
  const whiteLinenMat = new THREE.MeshStandardMaterial({ color: 0xf3f2ef, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.18 });
  const duvetMat = new THREE.MeshStandardMaterial({ color: 0xf8f8f6, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.20 });
  const creamFabricMat = new THREE.MeshStandardMaterial({ color: 0xdcd1bc, roughness: 0.85, metalness: 0.0, envMapIntensity: 0.22 });
  const whiteDeskMat = new THREE.MeshStandardMaterial({ color: 0xeaecef, roughness: 0.36, metalness: 0.06, envMapIntensity: 0.42 });
  const frostedGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfbf2dc,
    emissive: 0xffd28a,
    emissiveIntensity: 0.38,
    roughness: 0.48,
    metalness: 0.04,
    transparent: true,
    opacity: 0.84
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.64
  });

  function addBox(w, h, d, mat, x, y, z, parent = bedGroup, cast = false, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  function addRounded(w, h, d, r, mat, x, y, z, parent = bedGroup, cast = true, recv = true) {
    const m = new THREE.Mesh(createSmoothRoundedBox(w, h, d, r), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  function addShadow(x, z, w, d) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), shadowMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, 0.004, z);
    bedGroup.add(s);
  }

  // =========================================================================
  // 1. 침실 바닥(덩굴 카펫) · 걸레받이 · 우물천장 ③ (ROOM 버튼 연동!)
  // =========================================================================
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, 4.62), bedCarpetMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(W / 2, 0, -2.31);
  floor.receiveShadow = true;
  bedGroup.add(floor);

  addBox(2.70, 0.09, 0.02, darkTrimMat, 2.70, 0.045, -0.23);
  addBox(0.35, 0.09, 0.02, darkTrimMat, 0.175, 0.045, -0.23);
  addBox(0.45, 0.09, 0.02, darkTrimMat, 5.275, 0.045, -0.23);
  addBox(W, 0.09, 0.02, darkTrimMat, W / 2, 0.045, Z_END + 0.01);

  // 천장 & 우물천장 ③ (X: 0.72..4.88, Z: -3.95..-0.65)
  const cf = { x1: 0.72, x2: 4.88, z1: -3.95, z2: -0.65 };
  const addCeilRect = (x1, x2, z1, z2) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), ceilingMat);
    m.rotation.x = Math.PI / 2;
    m.position.set((x1 + x2) / 2, H, (z1 + z2) / 2);
    bedGroup.add(m);
  };
  addCeilRect(0, cf.x1, Z_END, 0);
  addCeilRect(cf.x2, W, Z_END, 0);
  addCeilRect(cf.x1, cf.x2, Z_END, cf.z1);
  addCeilRect(cf.x1, cf.x2, cf.z2, 0);

  const bedCoveMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: 0xffc978,
    emissiveIntensity: 1.45,
    roughness: 0.4
  });
  const bedCofferUpperMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e4,
    emissive: 0xffd18c,
    emissiveIntensity: 0.22,
    roughness: 0.85
  });

  const cw = cf.x2 - cf.x1, cl = cf.z2 - cf.z1;
  const cx = (cf.x1 + cf.x2) / 2, cz = (cf.z1 + cf.z2) / 2;
  const rise = H_COFF - H;
  const coffTop = new THREE.Mesh(new THREE.PlaneGeometry(cw, cl), bedCofferUpperMat);
  coffTop.rotation.x = Math.PI / 2;
  coffTop.position.set(cx, H_COFF, cz);
  bedGroup.add(coffTop);

  addBox(cw, rise, 0.04, ceilingMat, cx, H + rise / 2, cf.z1, bedGroup, false, false);
  addBox(cw, rise, 0.04, ceilingMat, cx, H + rise / 2, cf.z2, bedGroup, false, false);
  addBox(0.04, rise, cl, ceilingMat, cf.x1, H + rise / 2, cz, bedGroup, false, false);
  addBox(0.04, rise, cl, ceilingMat, cf.x2, H + rise / 2, cz, bedGroup, false, false);
  addBox(cw - 0.06, 0.042, 0.025, bedCoveMat, cx, H + 0.042, cf.z1 + 0.03, bedGroup, false, false);
  addBox(cw - 0.06, 0.042, 0.025, bedCoveMat, cx, H + 0.042, cf.z2 - 0.03, bedGroup, false, false);
  addBox(0.025, 0.042, cl - 0.06, bedCoveMat, cf.x1 + 0.03, H + 0.042, cz, bedGroup, false, false);
  addBox(0.025, 0.042, cl - 0.06, bedCoveMat, cf.x2 - 0.03, H + 0.042, cz, bedGroup, false, false);

  // 중앙 매입등 & 서쪽 천장 슬릿 에어컨
  const bedDownlightMat = new THREE.MeshStandardMaterial({ color: 0xfff4de, emissive: 0xffcf82, emissiveIntensity: 1.1 });
  const dlRim = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.014, 18), chromeMat);
  dlRim.position.set(2.80, H_COFF - 0.005, cz);
  bedGroup.add(dlRim);
  const dlBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.016, 18), bedDownlightMat);
  dlBulb.position.set(2.80, H_COFF - 0.008, cz);
  bedGroup.add(dlBulb);
  addBox(0.06, 0.012, 0.90, ventMat, 0.48, H - 0.004, -2.35, bedGroup, false, false);

  // =========================================================================
  // 2. 북쪽 헤드보드 벽 (Z = -4.60) — 3분할 은빛 아트월 (사진 535·536·537 완벽 재현!)
  // =========================================================================
  addBox(W, H, 0.14, wallMat, W / 2, H / 2, Z_END - 0.07);

  // 3분할 은빛 아트월 + 하단 검은 우드 헤드보드 렛지 (X: 0.78..5.28, 총폭 4.50m)
  const artW = new THREE.Group();
  artW.position.set(3.04, 1.32, Z_END + 0.03);
  bedGroup.add(artW);

  // 에스프레소 다크우드 외곽/헤드보드 백판
  addBox(4.46, 2.48, 0.05, darkWoodMat, 0, 0, 0, artW, false, true);
  // 하단 굵은 헤드보드 렛지 (높이 ~0.88m까지)
  addBox(4.46, 0.86, 0.10, darkWoodMat, 0, -0.84, 0.035, artW, false, true);
  // 상단 3분할 은빛 메탈 리프 패널 (좌 1.04m · 중 2.30m · 우 0.86m — 사진 536 비율 그대로!)
  addBox(1.02, 1.46, 0.022, silverArtMat, -1.64, 0.44, 0.032, artW, false, true);
  addBox(2.26, 1.46, 0.022, silverArtMat, 0.08, 0.44, 0.032, artW, false, true);
  addBox(0.84, 1.46, 0.022, silverArtMat, 1.72, 0.44, 0.032, artW, false, true);

  // 헤드보드 상단 따뜻한 간접등 스트립 (BEDSIDE 버튼 연동)
  const headboardGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffecc8,
    emissive: 0xffc668,
    emissiveIntensity: 1.2
  });
  addBox(4.30, 0.022, 0.022, headboardGlowMat, 0, -0.40, 0.075, artW, false, false);

  // 헤드보드 좌측 벽부 독서등 스콘스 (사진 536·537 스툴 위 벽면! READING 버튼 연동)
  const readingBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffcb78, emissiveIntensity: 1.2 });
  const sconceG = new THREE.Group();
  sconceG.position.set(1.86, 1.08, Z_END + 0.13);
  bedGroup.add(sconceG);
  addBox(0.06, 0.18, 0.025, chromeMat, 0, 0, 0, sconceG, false, false);
  const sconceHead = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.08, 12), chromeMat);
  sconceHead.rotation.x = Math.PI / 2;
  sconceHead.position.set(0, 0.04, 0.05);
  sconceG.add(sconceHead);
  const sconceBulb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), readingBulbMat);
  sconceBulb.position.set(0, 0.04, 0.088);
  sconceG.add(sconceBulb);

  // =========================================================================
  // 3. 서쪽 통창 ③ (Z = -3.85 .. -0.95) + 모서리 기둥 + 이중 커튼 (CH 3·4 연동!)
  // =========================================================================
  // 남서 모서리 돌출 기둥 (사진 537 좌측 벽면!)
  addBox(0.46, H, 0.73, wallMat, 0.23, H / 2, -0.585);
  addBox(0.48, 0.09, 0.75, darkTrimMat, 0.23, 0.045, -0.585);
  // 북서 모서리 돌출 기둥 (사진 537 우측 램프 뒤!)
  addBox(0.46, H, 0.75, wallMat, 0.23, H / 2, -4.225);
  addBox(0.48, 0.09, 0.77, darkTrimMat, 0.23, 0.045, -4.225);

  // 통창 ③ (Z: -3.85 .. -0.95, 폭 2.90m)
  const w3z1 = -3.85, w3z2 = -0.95;
  const w3w = w3z2 - w3z1, w3c = (w3z1 + w3z2) / 2, winH = PELMET_Y - SILL_H;
  addBox(0.18, SILL_H, w3w, wallMat, -0.09, SILL_H / 2, w3c);
  addBox(0.24, 0.045, w3w + 0.04, darkTrimMat, -0.02, SILL_H, w3c);
  addBox(0.24, H - PELMET_Y, w3w + 0.08, wallMat, 0.04, PELMET_Y + (H - PELMET_Y) / 2, w3c);
  addBox(0.06, winH, 0.05, darkTrimMat, -0.08, SILL_H + winH / 2, w3z1 + 0.025, bedGroup, false, false);
  addBox(0.06, winH, 0.05, darkTrimMat, -0.08, SILL_H + winH / 2, w3z2 - 0.025, bedGroup, false, false);
  addBox(0.06, 0.05, w3w, darkTrimMat, -0.08, PELMET_Y - 0.02, w3c, bedGroup, false, false);

  const w3Pane = new THREE.Mesh(new THREE.PlaneGeometry(w3w, winH), glassMat);
  w3Pane.rotation.y = Math.PI / 2;
  w3Pane.position.set(-0.08, SILL_H + winH / 2, w3c);
  bedGroup.add(w3Pane);

  const w3Refl = new THREE.Mesh(new THREE.PlaneGeometry(w3w, winH), shell.reflectOverlayMat);
  w3Refl.rotation.y = Math.PI / 2;
  w3Refl.position.set(-0.072, SILL_H + winH / 2, w3c);
  bedGroup.add(w3Refl);

  // 통창 ③ 우측 창틀 작은 나무 블록 (사진 540 실사 디테일!)
  addBox(0.055, 0.085, 0.065, new THREE.MeshStandardMaterial({ color: 0xc29b6c, roughness: 0.6 }), 0.02, SILL_H + 0.06, -3.28, bedGroup, true, true);

  // CH 3(침실 겉커튼) · CH 4(침실 속커튼) 연동 등록!
  shell.curtainSystem.registerWindowCurtains("bed", w3z1, w3z2, bedGroup);
  shell.curtainSystem.applyCurtainMeshes();

  // =========================================================================
  // 4. 동쪽 벽 (X = 5.50) — 북동 붙박이 옷장 + 온도조절기/2구 스위치 + ZONE 5 욕실 반투명 유리 양문!
  // =========================================================================
  addBox(0.16, H, 0.25, wallMat, W + 0.08, H / 2, -4.475);
  // 붙박이 옷장 알코브 (Z: -4.35 .. -3.15, 깊이 0.62m)
  const CLOSET_H = 2.24;
  addBox(0.16, H - CLOSET_H, 1.20, wallMat, W + 0.08, CLOSET_H + (H - CLOSET_H) / 2, -3.75);
  addBox(0.02, 0.14, 0.72, ventMat, W - 0.008, 2.48, -3.75, bedGroup, false, false); // 상단 에어컨 그릴
  addBox(0.08, CLOSET_H, 1.24, darkWoodMat, W + 0.62, CLOSET_H / 2, -3.75, bedGroup, false, true);
  addBox(0.62, CLOSET_H, 0.06, darkWoodMat, W + 0.31, CLOSET_H / 2, -4.35, bedGroup, false, true);
  addBox(0.62, CLOSET_H, 0.06, darkWoodMat, W + 0.31, CLOSET_H / 2, -3.15, bedGroup, false, true);
  addBox(0.62, 0.04, 1.20, darkWoodMat, W + 0.31, 1.72, -3.75, bedGroup, false, true); // 상단 선반
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.14, 10), chromeMat);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(W + 0.30, 1.56, -3.75);
  bedGroup.add(rail);

  // 옷장 양문 (실제 개폐 가능!)
  const closetDoors = [];
  [
    { id: "closet_l", hingeZ: -4.32, sign: +1, label: "침실 옷장 좌측 문" },
    { id: "closet_r", hingeZ: -3.18, sign: -1, label: "침실 옷장 우측 문" }
  ].forEach(({ id, hingeZ, sign, label }) => {
    const pv = new THREE.Group();
    pv.position.set(W - 0.01, CLOSET_H / 2, hingeZ);
    bedGroup.add(pv);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.036, CLOSET_H - 0.04, 0.56), walnutMat);
    leaf.position.z = sign * 0.28;
    leaf.castShadow = true;
    pv.add(leaf);
    const hnd = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.018), chromeMat);
    hnd.position.set(-0.024, -0.05, sign * 0.50);
    pv.add(hnd);

    const st = { pivot: pv, angle: 0, target: 0, maxAngle: -sign * 1.45 };
    closetDoors.push(st);
    registerInteractable(leaf, {
      id,
      getPrompt: () => st.target !== 0 ? `${label} 닫기` : `${label} 열기`,
      onInteract: () => {
        st.target = st.target === 0 ? st.maxAngle : 0;
        return { sfx: "click", toast: st.target !== 0 ? "👔 침실 붙박이 옷장 개방 (상단 선반 & 행거 봉 확인)" : "👔 옷장 문을 닫았습니다." };
      }
    });
  });

  // 옷장과 욕실 양문 사이 벽면 (Z: -3.15 .. -2.55) + 온도조절기 + 욕실 2구 스위치 (사진 536!)
  addBox(0.16, H, 0.60, wallMat, W + 0.08, H / 2, -2.85);
  addBox(0.022, 0.125, 0.082, whiteDeskMat, W - 0.01, 1.44, -2.86, bedGroup, false, false);
  addBox(0.026, 0.042, 0.052, new THREE.MeshStandardMaterial({ color: 0x1e3a5f, emissive: 0x38bdf8, emissiveIntensity: 0.4 }), W - 0.012, 1.46, -2.86, bedGroup, false, false);
  addBox(0.018, 0.11, 0.085, new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4 }), W - 0.01, 1.24, -2.86, bedGroup, false, false);
  const bathSwBtn = addBox(0.024, 0.08, 0.062, new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35 }), W - 0.014, 1.24, -2.86, bedGroup, false, false);

  // ZONE 5 메인 욕실 반투명 유리 양문 (Z: -2.55 .. -0.90, 폭 1.65m, 높이 2.28m — 사진 536·538!)
  const BATH_H = 2.28;
  addBox(0.16, H - BATH_H, 1.65, wallMat, W + 0.08, BATH_H + (H - BATH_H) / 2, -1.725);
  addBox(0.16, H, 0.68, wallMat, W + 0.08, H / 2, -0.56);
  // 월넛 양문 문틀
  addBox(0.16, BATH_H, 0.055, walnutMat, W + 0.02, BATH_H / 2, -2.55);
  addBox(0.16, BATH_H, 0.055, walnutMat, W + 0.02, BATH_H / 2, -0.90);
  addBox(0.16, 0.055, 1.71, walnutMat, W + 0.02, BATH_H + 0.02, -1.725);

  // 욕실 양문 너머 따뜻한 ZONE 5 대리석 욕실 미리보기 (반투명 유리 뒤로 노란 호텔 빛 은은하게 투과!)
  const bathPreview = new THREE.Group();
  bedGroup.add(bathPreview);
  const bathFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.8),
    new THREE.MeshStandardMaterial({ map: tex.foyerMarbleMap, roughness: 0.24, metalness: 0.1 })
  );
  bathFloor.rotation.x = -Math.PI / 2;
  bathFloor.position.set(W + 1.2, 0.002, -1.72);
  bathPreview.add(bathFloor);
  addBox(0.10, H, 2.8, new THREE.MeshStandardMaterial({ map: tex.foyerMarbleMap, roughness: 0.32 }), W + 2.35, H / 2, -1.72, bathPreview, false, false);
  addBox(2.4, H, 0.10, wallMat, W + 1.2, H / 2, -3.10, bathPreview, false, false);
  addBox(2.4, H, 0.10, wallMat, W + 1.2, H / 2, -0.35, bathPreview, false, false);
  addBox(2.4, 0.08, 2.8, ceilingMat, W + 1.2, H, -1.72, bathPreview, false, false);
  // 미리보기 대리석 세면대 실루엣
  addBox(0.55, 0.84, 1.75, new THREE.MeshStandardMaterial({ map: tex.blackMarbleMap, roughness: 0.2 }), W + 2.02, 0.42, -1.72, bathPreview, false, false);
  const bathPreviewLight = new THREE.PointLight(0xffcb78, 1.15, 4.8);
  bathPreviewLight.position.set(W + 1.15, 2.35, -1.72);
  bathPreview.add(bathPreviewLight);

  let bathLightOn = true;
  registerInteractable(bathSwBtn, {
    id: "bath_wall_switch",
    getPrompt: () => bathLightOn ? "ZONE 5 메인 욕실 조명 끄기" : "ZONE 5 메인 욕실 조명 켜기",
    onInteract: () => {
      bathLightOn = !bathLightOn;
      bathPreviewLight.intensity = bathLightOn ? 1.15 : 0.05;
      frostedGlassMat.emissiveIntensity = bathLightOn ? 0.38 : 0.03;
      return {
        sfx: "click",
        toast: bathLightOn ? "💡 메인 욕실(ZONE 5) 조명 ON: 반투명 유리 너머로 따뜻한 빛이 비칩니다." : "🌑 메인 욕실(ZONE 5) 조명 OFF"
      };
    }
  });

  // 반투명 유리 양문 (안쪽으로 끝까지 열림 — 마스터 설계도 규칙 준수!)
  const bathDoors = [];
  [
    { id: "bath_door_l", hingeZ: -2.51, sign: +1, label: "메인 욕실 반투명 유리문 (좌)" },
    { id: "bath_door_r", hingeZ: -0.94, sign: -1, label: "메인 욕실 반투명 유리문 (우)" }
  ].forEach(({ id, hingeZ, sign, label }) => {
    const pv = new THREE.Group();
    pv.position.set(W + 0.02, BATH_H / 2, hingeZ);
    bedGroup.add(pv);
    const dw = 0.77;
    // 월넛 테두리 프레임 + 중앙 반투명 유리판
    addBox(0.042, BATH_H - 0.04, 0.075, walnutMat, 0, 0, sign * 0.038, pv, false, true);
    addBox(0.042, BATH_H - 0.04, 0.075, walnutMat, 0, 0, sign * (dw - 0.038), pv, false, true);
    addBox(0.042, 0.09, dw, walnutMat, 0, BATH_H / 2 - 0.06, sign * (dw / 2), pv, false, true);
    addBox(0.042, 0.12, dw, walnutMat, 0, -BATH_H / 2 + 0.07, sign * (dw / 2), pv, false, true);
    const glassLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.016, BATH_H - 0.24, dw - 0.14), frostedGlassMat);
    glassLeaf.position.set(0, 0, sign * (dw / 2));
    pv.add(glassLeaf);
    // 크롬 레버 핸들
    const lev = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.11), chromeMat);
    lev.position.set(-0.04, -0.14, sign * (dw - 0.09));
    pv.add(lev);

    const st = { pivot: pv, angle: 0, target: 0, maxAngle: sign * 1.48 }; // 욕실 안쪽(+X)으로 끝까지 개방!
    bathDoors.push(st);
    registerInteractable(glassLeaf, {
      id,
      getPrompt: () => st.target !== 0 ? `${label} 닫기` : `${label} 안쪽으로 열기 (ZONE 5 엿보기)`,
      onInteract: () => {
        st.target = st.target === 0 ? st.maxAngle : 0;
        return {
          sfx: "click",
          toast: st.target !== 0
            ? "🚿 ZONE 5 메인 욕실 유리문 개방 (욕실 내부 풀 탐색은 다음 단계 확장 예정)"
            : "🚪 메인 욕실 유리문을 닫았습니다."
        };
      }
    });
  });

  // =========================================================================
  // 5. 침실 핵심 가구 (사진 535·536·537·538 실측 1:1 재현!)
  // =========================================================================
  // 5-1. 킹 사이즈 침대 — 북동쪽 코너 밀착 배치 (X: 3.24..5.24, Z: -4.42..-2.34)
  const kingBed = new THREE.Group();
  kingBed.position.set(4.24, 0, -3.38);
  bedGroup.add(kingBed);
  addShadow(4.24, -3.38, 2.25, 2.30);
  // 하단 베이지 파운데이션 베이스 + 두꺼운 호텔 매트리스 + 부드러운 화이트 이불 + 베개 2개
  addBox(1.96, 0.26, 2.04, creamFabricMat, 0, 0.13, 0, kingBed, true, true);
  addRounded(1.98, 0.24, 2.06, 0.055, whiteLinenMat, 0, 0.37, 0, kingBed);
  // 풍성하게 덮인 화이트 듀벳(이불) + 남쪽 끝 자연스럽게 늘어진 자락 (사진 536!)
  addRounded(2.02, 0.12, 1.56, 0.05, duvetMat, 0, 0.50, 0.24, kingBed);
  const drapeEnd = addRounded(0.55, 0.34, 0.07, 0.025, duvetMat, -0.58, 0.26, 1.04, kingBed);
  drapeEnd.rotation.x = 0.18;
  // 킹 베개 2개
  [-0.46, 0.46].forEach((px, idx) => {
    const pil = addRounded(0.74, 0.16, 0.44, 0.068, duvetMat, px, 0.56, -0.74, kingBed);
    pil.rotation.x = 0.14;
    pil.rotation.y = idx === 0 ? 0.06 : -0.08;
  });
  colliders.push({ minX: 3.18, maxX: 5.32, minZ: -4.48, maxZ: -2.28 });

  // 침대 좌측 머리맡 소형 화이트 스탠드 (사진 536 침대 옆!)
  const bedLampMat = new THREE.MeshStandardMaterial({ color: 0xfaf6ec, emissive: 0xffcc7a, emissiveIntensity: 0.95, roughness: 0.72, side: THREE.DoubleSide });
  const smLampG = new THREE.Group();
  smLampG.position.set(3.10, 0.84, -4.40);
  bedGroup.add(smLampG);
  const smShade = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.072, 0.19, 16, 1, true), bedLampMat);
  smShade.position.y = 0.16;
  smLampG.add(smShade);
  const smStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.036, 0.10, 12), chromeMat);
  smStem.position.y = 0.05;
  smLampG.add(smStem);

  // 5-2. 서쪽 검은 협탁 + ★좌상단 고정 1+6 터치 전화기★ (X: 1.15, Z: -4.22)
  const nsG = new THREE.Group();
  nsG.position.set(1.15, 0, -4.22);
  bedGroup.add(nsG);
  addShadow(1.15, -4.22, 0.72, 0.60);
  addBox(0.58, 0.52, 0.46, darkWoodMat, 0, 0.26, 0, nsG, true, true);
  // 3단 서랍 골드/크롬 손잡이 (사진 536!)
  [0.14, 0.27, 0.40].forEach((sy) => {
    addBox(0.038, 0.038, 0.02, chromeMat, 0, sy, 0.238, nsG, false, false);
  });
  // ★ 좌상단 고정 1+6 터치 전화기 본체 ★
  const phoneG = new THREE.Group();
  phoneG.position.set(-0.14, 0.535, -0.06);
  phoneG.rotation.y = 0.12;
  nsG.add(phoneG);
  const phoneBody = addBox(0.19, 0.036, 0.22, blackMatteMat, 0, 0.018, 0, phoneG, true, true);
  addBox(0.045, 0.034, 0.19, blackMatteMat, -0.062, 0.045, 0, phoneG, false, false); // 수화기
  // 1+6 터치 조명 패널 영역 표시
  const phoneLedMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.9 });
  addBox(0.095, 0.008, 0.13, new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 }), 0.032, 0.038, 0.01, phoneG, false, false);
  addBox(0.068, 0.009, 0.018, phoneLedMat, 0.032, 0.042, -0.035, phoneG, false, false);

  registerInteractable(phoneG, {
    id: "bed_touch_phone",
    getPrompt: () => "침실 협탁 1+6 터치 전화기 조작 (MASTER · DOOR · ROOM)",
    onInteract: () => {
      if (callbacks && callbacks.openPhoneModal) callbacks.openPhoneModal();
      return { sfx: "beep" };
    }
  });
  colliders.push({ minX: 0.80, maxX: 1.50, minZ: -4.52, maxZ: -3.92 });

  // 5-3. 북서 코너 크리스탈 플로어 램프 (사진 535·537!) + 크림 의자
  const nwLampG = new THREE.Group();
  nwLampG.position.set(0.56, 0, -4.16);
  bedGroup.add(nwLampG);
  const nwBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.04, 20), chromeMat);
  nwBase.position.y = 0.02;
  nwLampG.add(nwBase);
  const nwPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.54, 12), chromeMat);
  nwPole.position.y = 0.79;
  nwLampG.add(nwPole);
  const glassBlockMat = new THREE.MeshStandardMaterial({ color: 0xf2f7fc, roughness: 0.10, metalness: 0.15, envMapIntensity: 1.0, transparent: true, opacity: 0.76 });
  for (let b = 0; b < 6; b++) {
    const blk = new THREE.Mesh(createSmoothRoundedBox(0.095, 0.105, 0.095, 0.014, 3, 4), glassBlockMat);
    blk.position.y = 0.24 + b * 0.17;
    blk.rotation.y = b * 0.35;
    nwLampG.add(blk);
  }
  const nwLampShadeMat = new THREE.MeshStandardMaterial({ color: 0xfaf4e6, emissive: 0xffc875, emissiveIntensity: 0.95, roughness: 0.78, side: THREE.DoubleSide });
  const nwShade = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.32, 22, 1, true), nwLampShadeMat);
  nwShade.position.y = 1.54;
  nwLampG.add(nwShade);

  // 통창 ③ 북쪽 크림 의자 (사진 537!)
  const bedChairG = new THREE.Group();
  bedChairG.position.set(0.58, 0, -3.48);
  bedChairG.rotation.y = Math.PI * 0.35;
  bedGroup.add(bedChairG);
  addShadow(0.58, -3.48, 0.64, 0.64);
  addRounded(0.50, 0.085, 0.48, 0.030, creamFabricMat, 0, 0.44, 0, bedChairG);
  addRounded(0.50, 0.44, 0.075, 0.030, creamFabricMat, 0, 0.72, -0.22, bedChairG);
  addBox(0.038, 0.22, 0.44, darkWoodMat, -0.24, 0.56, 0, bedChairG, true, true);
  addBox(0.038, 0.22, 0.44, darkWoodMat, 0.24, 0.56, 0, bedChairG, true, true);
  [[-0.22, -0.20], [0.22, -0.20], [-0.22, 0.20], [0.22, 0.20]].forEach(([lx, lz]) => {
    addBox(0.036, 0.43, 0.036, darkWoodMat, lx, 0.215, lz, bedChairG, true, true);
  });
  colliders.push({ minX: 0.26, maxX: 0.90, minZ: -3.82, maxZ: -3.14 });

  // 5-4. 원형 스툴 (X: 1.88, Z: -4.16) & 접이식 러기지랙 (X: 2.58, Z: -4.34) — 사진 536·537!
  const bStool = new THREE.Group();
  bStool.position.set(1.88, 0, -4.16);
  bedGroup.add(bStool);
  const stTop = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 18), darkWoodMat);
  stTop.position.y = 0.43;
  stTop.castShadow = true;
  bStool.add(stTop);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addBox(0.036, 0.42, 0.036, darkWoodMat, Math.cos(a) * 0.14, 0.21, Math.sin(a) * 0.14, bStool, true, true);
  }
  // 접이식 러기지랙
  const rackG = new THREE.Group();
  rackG.position.set(2.58, 0, -4.34);
  bedGroup.add(rackG);
  addBox(0.68, 0.62, 0.05, creamFabricMat, 0, 0.34, 0, rackG, true, true);
  addBox(0.70, 0.035, 0.07, chromeMat, 0, 0.65, 0, rackG, false, false);
  addBox(0.03, 0.66, 0.06, chromeMat, -0.34, 0.33, 0, rackG, false, false);
  addBox(0.03, 0.66, 0.06, chromeMat, 0.34, 0.33, 0, rackG, false, false);

  // 5-5. 남동쪽 이동식 화이트 높이조절 테이블 (사진 536·538: X=3.45, Z=-0.76 — 문 ② 동선 확보!)
  const mDeskG = new THREE.Group();
  mDeskG.position.set(3.45, 0, -0.78);
  bedGroup.add(mDeskG);
  addShadow(3.45, -0.78, 0.95, 0.72);
  addRounded(0.84, 0.032, 0.58, 0.012, whiteDeskMat, 0, 0.74, 0, mDeskG);
  addBox(0.055, 0.72, 0.055, whiteDeskMat, 0, 0.36, 0.08, mDeskG, true, true);
  addBox(0.68, 0.032, 0.055, whiteDeskMat, 0, 0.025, 0.08, mDeskG, true, true);
  addBox(0.055, 0.032, 0.54, whiteDeskMat, -0.32, 0.025, 0, mDeskG, true, true);
  addBox(0.055, 0.032, 0.54, whiteDeskMat, 0.32, 0.025, 0, mDeskG, true, true);
  // 테이블 위 검은 충전기 어댑터
  addBox(0.055, 0.038, 0.065, blackMatteMat, -0.10, 0.775, 0.05, mDeskG, false, false);
  colliders.push({ minX: 2.98, maxX: 3.92, minZ: -1.12, maxZ: -0.44 });

  // =========================================================================
  // 6. 침실 실사 생활 짐 (CLUTTER 토글 연동: 사진 536·537 그대로!)
  // =========================================================================
  // 의자 위 수납 박스
  const boxPlasticMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.62, roughness: 0.25 });
  addBox(0.32, 0.14, 0.24, boxPlasticMat, 0.58, 0.55, -3.48, bedClutterGroup, true, true);
  // 스툴 위 흰색 겉옷 + 바닥 흰색 호텔 슬리퍼 한 켤레
  for (let i = 0; i < 3; i++) {
    const fold = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.18, 6, 10), duvetMat);
    fold.rotation.set(0.2 * i, 0.6 * i, Math.PI / 2 - 0.15);
    fold.position.set(1.88 + (i - 1) * 0.05, 0.52 + i * 0.035, -4.12);
    fold.castShadow = true;
    bedClutterGroup.add(fold);
  }
  [-0.08, 0.08].forEach((ox, idx) => {
    const slip = addRounded(0.095, 0.025, 0.24, 0.012, duvetMat, 1.98 + ox, 0.014, -3.82 + idx * 0.04, bedClutterGroup, false, true);
    slip.rotation.y = idx === 0 ? 0.35 : -0.15;
  });
  // 침대 북동쪽 투명 수납박스 & 가방
  addBox(0.42, 0.20, 0.30, boxPlasticMat, 4.72, 0.62, -3.76, bedClutterGroup, true, true);
  addBox(0.30, 0.12, 0.24, blackMatteMat, 4.78, 0.58, -3.30, bedClutterGroup, true, true);
  // 남쪽 바닥 흰색 멀티탭 2개 + 얇은 흰색 케이블 (사진 536·537!)
  addBox(0.07, 0.026, 0.28, whiteDeskMat, 3.05, 0.013, -0.52, bedClutterGroup, false, true);
  addBox(0.07, 0.026, 0.24, whiteDeskMat, 0.58, 0.013, -0.62, bedClutterGroup, false, true);
  const bedCable = new THREE.CatmullRomCurve3([
    new THREE.Vector3(3.05, 0.008, -0.52),
    new THREE.Vector3(2.82, 0.005, -0.42),
    new THREE.Vector3(3.25, 0.005, -0.35),
    new THREE.Vector3(3.55, 0.005, -0.62)
  ]);
  bedClutterGroup.add(new THREE.Mesh(new THREE.TubeGeometry(bedCable, 20, 0.004, 6, false), whiteDeskMat));

  // =========================================================================
  // 7. 침실 전용 웜화이트 조명 (1+6 터치 전화기 각 버튼과 1:1 매핑!)
  // =========================================================================
  const bedRoomLight = new THREE.PointLight(0xffcf88, 1.45, 8.8, 1.35); // ROOM (우물천장 ③)
  bedRoomLight.position.set(2.80, 2.52, -2.35);
  bedGroup.add(bedRoomLight);

  const bedSideLight = new THREE.PointLight(0xffc670, 0.85, 5.2, 1.45); // BEDSIDE (헤드보드 & 침대 스탠드)
  bedSideLight.position.set(3.10, 1.25, -4.10);
  bedGroup.add(bedSideLight);

  const bedNwLampLight = new THREE.PointLight(0xffc777, 0.85, 4.8, 1.45); // LAMP (북서 크리스탈 램프)
  bedNwLampLight.position.set(0.66, 1.56, -4.06);
  bedGroup.add(bedNwLampLight);

  const bedReadingLight = new THREE.PointLight(0xffd288, 0.55, 3.2, 1.5); // READING (벽부 독서등)
  bedReadingLight.position.set(1.86, 1.15, -4.25);
  bedGroup.add(bedReadingLight);

  const bedNightLight = new THREE.PointLight(0xffb85c, 0.28, 5.0, 1.5); // NIGHT (침대 하단 무드등)
  bedNightLight.position.set(2.80, 0.35, -3.50);
  bedGroup.add(bedNightLight);

  const windowBlue3 = new THREE.PointLight(0x88b0d4, 1.15, 7.6, 1.4); // 통창 ③ 블루아워 창빛 (CH 3·4 연동!)
  windowBlue3.position.set(0.45, 1.65, -2.40);
  bedGroup.add(windowBlue3);

  // 침실 외벽 충돌체 (북벽 · 서벽 · 동벽)
  colliders.push(
    { minX: -0.5, maxX: W + 0.5, minZ: Z_END - 0.5, maxZ: Z_END + 0.16 }, // 북쪽 헤드보드 벽
    { minX: -0.5, maxX: 0.16, minZ: Z_END - 0.5, maxZ: 0.0 },             // 서쪽 통창 ③ 외벽
    { minX: 0.0,  maxX: 0.48, minZ: -0.96, maxZ: -0.20 },                 // 남서 기둥
    { minX: 0.0,  maxX: 0.48, minZ: -4.60, maxZ: -3.84 },                 // 북서 기둥
    { minX: W - 0.12, maxX: W + 1.0, minZ: Z_END - 0.5, maxZ: 0.0 }       // 동벽 (옷장·욕실 양문)
  );

  return {
    bedGroup,
    bedClutterGroup,
    bedCoveMat,
    bedCofferUpperMat,
    bedDownlightMat,
    headboardGlowMat,
    bedLampMat,
    nwLampShadeMat,
    readingBulbMat,
    closetDoors,
    bathDoors,
    lights: {
      bedRoomLight,
      bedSideLight,
      bedNwLampLight,
      bedReadingLight,
      bedNightLight,
      windowBlue3
    }
  };
}
