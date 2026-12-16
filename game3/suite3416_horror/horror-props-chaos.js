import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { PROP_CATALOG, createPropModel } from "./horror-entities.js?v=10";

function mulberry32(seed) {
  let a = (seed >>> 0) || 1337;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 전 구역(34F 스위트·복도·화물실·엘베홀 + 1F 엘베홀·그랜드 로비) 안전 랜덤 스폰 영역
const SPAWN_ZONES_34F = [
  { name: "main_room_s", x1: 0.65, x2: 4.90, z1: 3.40, z2: 7.70, weight: 8 },
  { name: "main_room_n", x1: 0.65, x2: 4.90, z1: 0.35, z2: 2.95, weight: 6 },
  { name: "bedroom",     x1: 0.65, x2: 4.95, z1: -4.10, z2: -0.55, weight: 8 },
  { name: "foyer",       x1: 5.85, x2: 7.95, z1: 4.45, z2: 5.55, weight: 4 },
  { name: "guest_bath",  x1: 5.85, x2: 6.70, z1: 6.00, z2: 7.05, weight: 2 },
  { name: "main_bath",   x1: 6.10, x2: 7.90, z1: -2.65, z2: 2.40, weight: 6 },
  { name: "corr_north",  x1: 8.88, x2: 10.10, z1: -23.60, z2: 2.60, weight: 10 },
  { name: "corr_mid",    x1: 8.88, x2: 10.10, z1: 6.00, z2: 15.60, weight: 6 },
  { name: "freight_3418",x1: 11.10, x2: 14.50, z1: 9.85, z2: 12.90, weight: 6 },
  { name: "hall_34f",    x1: 11.20, x2: 17.20, z1: 16.90, z2: 22.70, weight: 8 },
  { name: "corr_south",  x1: 8.88, x2: 10.10, z1: 24.40, z2: 51.50, weight: 9 }
];

const SPAWN_ZONES_1F = [
  { name: "hall_1f",      x1: 102.60, x2: 121.00, z1: -2.70, z2: 2.70, weight: 8 },
  { name: "lobby_north",  x1: 127.60, x2: 137.80, z1: -17.50, z2: -4.50, weight: 8 },
  { name: "lobby_center", x1: 124.20, x2: 138.60, z1: -3.20, z2: 4.20, weight: 9 },
  { name: "lobby_mid",    x1: 126.20, x2: 138.40, z1: 5.60, z2: 26.50, weight: 10 },
  { name: "lobby_south",  x1: 126.20, x2: 139.00, z1: 28.00, z2: 49.50, weight: 9 }
];

export function createChaosPropManager(scene, colliders) {
  const group34F = new THREE.Group();
  group34F.name = "CHAOS_DECOYS_34F";
  scene.add(group34F);

  const group1F = new THREE.Group();
  group1F.name = "CHAOS_DECOYS_1F";
  group1F.visible = false;
  scene.add(group1F);

  const decoys = [];
  const clutterSnapshots = [];

  function registerClutterGroups(groups) {
    groups.forEach((grp) => {
      if (!grp || !grp.children) return;
      grp.children.forEach((ch) => {
        if (!ch) return;
        clutterSnapshots.push({
          obj: ch,
          origX: ch.position.x,
          origY: ch.position.y,
          origZ: ch.position.z,
          origRotY: ch.rotation.y
        });
      });
    });
  }

  function isBlocked(x, z, r = 0.28) {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (b.disabled) continue;
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  function pickZone(zones, rnd) {
    const totalW = zones.reduce((s, z) => s + z.weight, 0);
    let r = rnd() * totalW;
    for (const z of zones) {
      r -= z.weight;
      if (r <= 0) return z;
    }
    return zones[0];
  }

  function clearDecoys() {
    decoys.forEach((d) => {
      if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
    });
    decoys.length = 0;
  }

  // ★ 매 라운드마다 오브젝트 완전 대혼돈 셔플! (멀티는 동일 roundSeed로 전원 100% 동일 배치!) ★
  function shuffleRound(seed = Date.now(), include1F = true) {
    const rnd = mulberry32(Number(seed) || Date.now());
    clearDecoys();

    // 1) 기존 방 소품(clutter) 랜덤 가시성·회전·위치 흔들기!
    clutterSnapshots.forEach((snap) => {
      const hideRoll = rnd();
      snap.obj.visible = hideRoll > 0.28; // 28% 랜덤 제거 -> 익숙한 방도 매판 달라 보임!
      snap.obj.rotation.y = snap.origRotY + (rnd() - 0.5) * Math.PI * 1.4;
      const jx = snap.origX + (rnd() - 0.5) * 0.42;
      const jz = snap.origZ + (rnd() - 0.5) * 0.42;
      if (!isBlocked(jx, jz, 0.18)) {
        snap.obj.position.set(jx, snap.origY, jz);
      } else {
        snap.obj.position.set(snap.origX, snap.origY, snap.origZ);
      }
    });

    // 2) 34F 전역에 랜덤 변신 소품 더미 46개 뿌리기 (군집 + 낱개 혼합!)
    const spawnBatch = (zones, parentGroup, count, floorNum) => {
      const placed = [];
      for (let i = 0; i < count; i++) {
        const propDef = PROP_CATALOG[Math.floor(rnd() * PROP_CATALOG.length)];
        let px = 0, pz = 0, ok = false;
        // 25% 확률로 직전 소품 근처에 "수상한 군집" 형성 (소화기 2개 나란히, 박스 무더기 등!)
        const doCluster = placed.length > 0 && rnd() < 0.25;
        for (let tries = 0; tries < 24; tries++) {
          if (doCluster && tries < 10) {
            const anchor = placed[Math.floor(rnd() * placed.length)];
            const ang = rnd() * Math.PI * 2;
            const dist = 0.45 + rnd() * 0.85;
            px = anchor.x + Math.cos(ang) * dist;
            pz = anchor.z + Math.sin(ang) * dist;
          } else {
            const zn = pickZone(zones, rnd);
            px = zn.x1 + rnd() * (zn.x2 - zn.x1);
            pz = zn.z1 + rnd() * (zn.z2 - zn.z1);
          }
          // ★ v9 시작 위치(숨는 사람 3.05, 3.70 / 술래 4.55, 4.95) & 엘베·문턱 반경 1.55m 완전 금지 -> 스폰 낑김 0%! ★
          const nearSpawn = Math.hypot(px - 3.05, pz - 3.70) < 1.60 || Math.hypot(px - 4.55, pz - 4.95) < 1.50;
          const nearElev34 = Math.hypot(px - 12.64, pz - 16.20) < 1.35 || Math.hypot(px - 8.35, pz - 5.00) < 1.25 || Math.hypot(px - 5.55, pz - 5.00) < 1.15;
          const nearElev1F = Math.hypot(px - 115.65, pz - 3.40) < 1.35;
          if (nearSpawn || nearElev34 || nearElev1F) continue;
          if (isBlocked(px, pz, propDef.radius + 0.14)) continue;
          const overlapOther = placed.some((o) => Math.hypot(o.x - px, o.z - pz) < 0.46);
          if (overlapOther) continue;
          ok = true;
          break;
        }
        if (!ok) continue;

        const mesh = createPropModel(propDef.id);
        const scl = 0.94 + rnd() * 0.13;
        mesh.scale.setScalar(scl);
        mesh.position.set(px, 0, pz);
        mesh.rotation.y = rnd() * Math.PI * 2;
        // 미세한 공포 정전 톤 맞춤
        mesh.traverse((o) => {
          if (o.isMesh && o.material && o.material.color && !o.material.wireframe) {
            if (o.material.emissiveIntensity > 0.3) o.material.emissiveIntensity = 0.28;
          }
        });
        parentGroup.add(mesh);
        placed.push({ x: px, z: pz });
        const half = Math.max(0.23, (propDef.radius || 0.22) * scl * 1.08);
        const topY = +((propDef.topY || 0.40) * scl).toFixed(2);
        decoys.push({ id: `decoy_${floorNum}_${i}`, propId: propDef.id, floor: floorNum, x: px, z: pz, minX: px - half, maxX: px + half, minZ: pz - half, maxZ: pz + half, topY, mesh });
      }
    };

    spawnBatch(SPAWN_ZONES_34F, group34F, 48, 34);
    if (include1F) {
      spawnBatch(SPAWN_ZONES_1F, group1F, 34, 1);
    }
    return decoys.length;
  }

  // 스캔 시 거짓 신호(False-Positive) 1~2개 미끼 오브젝트 살짝 글리치 시키기!
  function flickerFalsePositives(sx, sz, floorNum, range = 6.5, maxFake = 2) {
    const nearby = decoys.filter((d) => d.floor === floorNum && Math.hypot(d.x - sx, d.z - sz) <= range);
    const picked = nearby.sort(() => Math.random() - 0.5).slice(0, maxFake);
    picked.forEach((d) => {
      if (d.mesh.userData.scanWire) d.mesh.userData.scanWire.visible = true;
    });
    setTimeout(() => {
      picked.forEach((d) => {
        if (d.mesh.userData.scanWire) d.mesh.userData.scanWire.visible = false;
      });
    }, 1500);
    return picked.length;
  }

  function setFloorVisible(on1F) {
    group34F.visible = !on1F;
    group1F.visible = on1F;
  }

  return {
    registerClutterGroups,
    shuffleRound,
    flickerFalsePositives,
    setFloorVisible,
    getDecoys: () => decoys
  };
}
