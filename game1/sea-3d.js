import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { buildAvatarMesh, DEFAULT_AVATAR } from "./avatar-3d.js";
import { buildSwordMesh, getSunInfo } from "./sword-data.js";

export const PIER_BOUNDS = { minX: -10.5, maxX: 10.5, minZ: -3.7, maxZ: 4.4 };

function attachSword(mesh, lv, meta) {
  if (!mesh.userData.body) return;
  if (mesh.userData.sword) mesh.userData.body.remove(mesh.userData.sword);
  const sw = buildSwordMesh(THREE, lv || 0, meta || null);
  sw.position.set(0.04, 0.52, -0.28);
  sw.rotation.set(0.08, 0, -0.58);
  mesh.userData.body.add(sw);
  mesh.userData.sword = sw;
}

function makePlayerVisual(avatarCfg, swordLv, swordMeta) {
  const root = buildAvatarMesh(avatarCfg || DEFAULT_AVATAR, swordLv || 0);
  attachSword(root, swordLv, swordMeta);
  // 3D 낚싯대 + 찌 (캐스팅 시 표시)
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.04, 2.3, 5),
    new THREE.MeshStandardMaterial({ color: 0x78350f, flatShading: true })
  );
  rod.position.set(0.35, 1.35, 0.95);
  rod.rotation.x = 0.85;
  rod.visible = false;
  root.userData.body.add(rod);
  root.userData.rod = rod;
  return root;
}

export function createSea3D(container, labelsEl) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffb07c, 0.0085);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 220);
  camera.position.set(0, 7.2, 11.4);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  // 조명 (태양 + 환경광)
  const hemi = new THREE.HemisphereLight(0xffe4c4, 0x1e3a5f, 0.9);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffd29d, 1.8);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -16; sunLight.shadow.camera.right = 16;
  sunLight.shadow.camera.top = 12; sunLight.shadow.camera.bottom = -12;
  scene.add(sunLight);

  // 태양 원반 & 글로우
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(6.8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff7cc, fog: false })
  );
  scene.add(sunDisc);
  const sunHalo = new THREE.Mesh(
    new THREE.CircleGeometry(14, 24),
    new THREE.MeshBasicMaterial({ color: 0xfdba74, transparent: true, opacity: 0.35, fog: false })
  );
  scene.add(sunHalo);

  // 로우폴리 구름
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfff1e6, flatShading: true, roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const cg = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), cloudMat);
    const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 0), cloudMat);
    b2.position.set(2.2, -0.3, 0); cg.add(b1, b2);
    cg.position.set(-34 + i * 14, 15 + (i % 3) * 3, -55 - (i % 2) * 14);
    scene.add(cg); clouds.push(cg);
  }

  // 로우폴리 각진 바다 (실시간 파도 출렁임 + 황금 윤슬 반사)
  const seaGeo = new THREE.PlaneGeometry(180, 120, 42, 30);
  seaGeo.rotateX(-Math.PI / 2);
  const seaPos = seaGeo.attributes.position;
  const baseSeaY = Float32Array.from({ length: seaPos.count }, (_, i) => seaPos.getY(i));
  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x0c6b96, roughness: 0.24, metalness: 0.38, flatShading: true
  });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.set(0, -0.95, -62);
  scene.add(seaMesh);

  // 방파제 광장 (나무 데크 + 난간 + 벤치 + 따뜻한 가로등)
  const pier = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(24, 1.3, 10.2),
    new THREE.MeshStandardMaterial({ color: 0xb47746, flatShading: true, roughness: 0.85 })
  );
  deck.position.set(0, -0.65, 0.4); deck.receiveShadow = true; pier.add(deck);

  // 나무 판자 줄무늬
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x9c6236, flatShading: true });
  for (let x = -11; x <= 11; x += 2) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 10.1), plankMat);
    line.position.set(x, 0.01, 0.4); line.receiveShadow = true; pier.add(line);
  }

  // 수평 난간
  const railMat = new THREE.MeshStandardMaterial({ color: 0x7c4620, flatShading: true });
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(24, 0.14, 0.16), railMat);
  topRail.position.set(0, 0.92, -4.5); topRail.castShadow = true; pier.add(topRail);
  const midRail = new THREE.Mesh(new THREE.BoxGeometry(24, 0.1, 0.12), railMat);
  midRail.position.set(0, 0.48, -4.5); pier.add(midRail);
  for (let x = -11.5; x <= 11.5; x += 2.3) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.18), railMat);
    post.position.set(x, 0.52, -4.5); post.castShadow = true; pier.add(post);
  }

  // 벤치 2개 & 따뜻한 등불 가로등 3개
  [-5.5, 5.5].forEach((bx) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.8), railMat);
    seat.position.set(bx, 0.48, 2.2); seat.castShadow = true; seat.receiveShadow = true; pier.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.12), railMat);
    back.position.set(bx, 0.82, 2.55); back.castShadow = true; pier.add(back);
  });
  [-9.2, 0, 9.2].forEach((lx) => {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 0.16), new THREE.MeshStandardMaterial({ color: 0x334155, flatShading: true }));
    pole.position.set(lx, 1.4, 3.8); pole.castShadow = true; pier.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.42), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    lamp.position.set(lx, 2.85, 3.8); pier.add(lamp);
  });
  scene.add(pier);

  // 내 찌 오브젝트
  const bobberMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.3, flatShading: true })
  );
  bobberMesh.visible = false; scene.add(bobberMesh);

  // 아바타 관리 (내 아바타 + 원격 유저들)
  const remoteMeshes = new Map();
  const labelEls = new Map();
  let myMesh = null, demoSunrise = false, demoT = 0;

  function ensureLabel(key, isMe) {
    if (labelEls.has(key)) return labelEls.get(key);
    const wrap = document.createElement("div");
    wrap.className = "p-tag";
    wrap.innerHTML = `<div class="p-bubble hidden"></div><div class="p-name ${isMe ? "me" : ""}"></div>`;
    labelsEl.appendChild(wrap);
    labelEls.set(key, wrap);
    return wrap;
  }

  function updateSky(dt) {
    let elev;
    if (demoSunrise) {
      demoT = (demoT + dt * 0.25) % 1;
      elev = -1 + Math.sin(demoT * Math.PI) * 14; // 지평선 너머로 천천히 해돋이!
    } else {
      elev = getSunInfo(new Date()).elevDeg;
    }
    const clamped = Math.max(-6, Math.min(48, elev));
    const rad = clamped * Math.PI / 180;
    const dist = 95;
    const sy = Math.sin(rad) * dist + 1.5;
    const sz = -Math.cos(rad) * dist;

    sunDisc.position.set(0, sy, sz);
    sunHalo.position.set(0, sy, sz - 0.5);
    sunDisc.visible = clamped > -4; sunHalo.visible = clamped > -4;
    sunLight.position.set(0, Math.max(4, sy * 0.35), -26);

    let skyHex, fogHex, sunCol, seaCol, amb;
    if (clamped < -2) {
      skyHex = 0x071126; fogHex = 0x0b1a36; sunCol = 0x93c5fd; seaCol = 0x082f49; amb = 0.55;
    } else if (clamped < 15) {
      skyHex = 0xfb9260; fogHex = 0xfdba8c; sunCol = 0xffc87c; seaCol = 0x0f5f8a; amb = 0.95;
    } else {
      skyHex = 0x38bdf8; fogHex = 0xbae6fd; sunCol = 0xfff8e1; seaCol = 0x0284c7; amb = 1.1;
    }
    scene.background = new THREE.Color(skyHex);
    scene.fog.color.setHex(fogHex);
    sunLight.color.setHex(sunCol);
    seaMat.color.setHex(seaCol);
    hemi.intensity = amb;
  }

  const resize = () => {
    const w = container.clientWidth || window.innerWidth, h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
  };
  window.addEventListener("resize", resize);
  resize();

  function animateAvatar(mesh, walk, casting, t) {
    const u = mesh.userData;
    const hop = walk > 0 ? Math.abs(Math.sin(walk)) * 0.24 : Math.sin(t * 2.5) * 0.025;
    u.body.position.y = hop;
    const swing = walk > 0 ? Math.sin(walk) * 0.5 : 0;
    u.leftLeg.rotation.x = swing; u.rightLeg.rotation.x = -swing;
    u.leftArm.rotation.x = -swing * 0.7; u.rightArm.rotation.x = casting ? -0.9 : swing * 0.7;
    if (u.rod) u.rod.visible = !!casting;
  }

  const projVec = new THREE.Vector3();
  function projectLabel(key, mesh, nick, swordLv, chatText, isMe) {
    const el = ensureLabel(key, isMe);
    projVec.set(mesh.position.x, mesh.position.y + 1.85, mesh.position.z).project(camera);
    if (projVec.z > 1) { el.style.display = "none"; return; }
    el.style.display = "flex";
    el.style.left = `${(projVec.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-projVec.y * 0.5 + 0.5) * window.innerHeight}px`;
    el.querySelector(".p-name").textContent = swordLv > 0 ? `+${swordLv} ${nick}` : nick;
    const bub = el.querySelector(".p-bubble");
    if (chatText) { bub.textContent = chatText; bub.classList.remove("hidden"); }
    else bub.classList.add("hidden");
  }

  return {
    setMyVisual(avatarCfg, swordLv, swordMeta) {
      if (myMesh) scene.remove(myMesh);
      myMesh = makePlayerVisual(avatarCfg, swordLv, swordMeta);
      scene.add(myMesh);
    },
    toggleSunriseDemo() { demoSunrise = !demoSunrise; demoT = 0.28; return demoSunrise; },
    isDemoSunrise: () => demoSunrise,
    resize,
    render(t, dt, me, bobber, remotes) {
      updateSky(dt);
      // 파도 애니메이션
      for (let i = 0; i < seaPos.count; i++) {
        const vx = seaPos.getX(i), vz = seaPos.getZ(i);
        seaPos.setY(i, baseSeaY[i] + Math.sin(vx * 0.22 + t * 2.1) * 0.22 + Math.cos(vz * 0.26 + t * 1.7) * 0.18);
      }
      seaPos.needsUpdate = true;
      clouds.forEach((c, i) => { c.position.x += dt * (0.45 + (i % 3) * 0.15); if (c.position.x > 46) c.position.x = -46; });

      if (myMesh) {
        myMesh.position.set(me.x, 0, me.z);
        myMesh.rotation.y = me.rot;
        animateAvatar(myMesh, me.walk, bobber.active, t);
        projectLabel("__me__", myMesh, me.nick, me.swordLv, me.chat, true);
      }

      // 찌 표시
      bobberMesh.visible = bobber.active;
      if (bobber.active) {
        bobberMesh.position.set(bobber.x, -0.75 + Math.sin(t * (bobber.golden ? 18 : 4)) * (bobber.golden ? 0.22 : 0.08), -7.4);
        bobberMesh.material.color.setHex(bobber.golden ? 0xfde047 : 0xef4444);
      }

      // 원격 유저 동기화 & 정리
      const alive = new Set();
      remotes.forEach((p, key) => {
        alive.add(key);
        const sig = `${p.av?.species}_${p.av?.color}_${p.av?.hat}_${p.lv}_${p.sw?.element}`;
        let rm = remoteMeshes.get(key);
        if (!rm || rm.userData.sig !== sig) {
          if (rm) scene.remove(rm);
          rm = makePlayerVisual(p.av, p.lv, p.sw);
          rm.userData.sig = sig;
          scene.add(rm); remoteMeshes.set(key, rm);
        }
        rm.position.set(p.x, 0, p.z);
        rm.rotation.y = p.rot || 0;
        animateAvatar(rm, p.walk || 0, p.cast, t);
        projectLabel(key, rm, p.n, p.lv || 0, p.chat, false);
      });
      remoteMeshes.forEach((rm, key) => {
        if (!alive.has(key)) { scene.remove(rm); remoteMeshes.delete(key); labelEls.get(key)?.remove(); labelEls.delete(key); }
      });

      // 부드러운 하이앵글 카메라 추적
      const targetCamX = Math.max(-5.5, Math.min(5.5, me.x * 0.55));
      camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 6);
      camera.lookAt(camera.position.x * 0.85, 2.3, -5.5);
      renderer.render(scene, camera);
    }
  };
}
