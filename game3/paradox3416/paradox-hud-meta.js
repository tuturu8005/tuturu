import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export const HUD_PIECES = {
  timer: { id: "timer", label: "⏱️ 타이머", color: "#38bdf8", hex: 0x38bdf8, sense: "invert",   desc: "시간 충격파 + 조작 역전" },
  hp:    { id: "hp",    label: "❤️ HP바",   color: "#f43f5e", hex: 0xf43f5e, sense: "vision",   desc: "강력 타격 + 시야 강탈!" },
  nick:  { id: "nick",  label: "🏷️ 닉네임", color: "#a855f7", hex: 0xa855f7, sense: "blackout", desc: "고속 관통 + 암전 강탈!" }
};

function makeHudSlabTexture(title, sub, borderColor) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#090d16";
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = borderColor;
  ctx.font = "900 30px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(title, 128, 46);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText(sub, 128, 76);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createHudSlabMesh(pieceId, textOverride = "", isPlatform = false) {
  const info = HUD_PIECES[pieceId] || HUD_PIECES.timer;
  const tex = makeHudSlabTexture(textOverride || info.label, isPlatform ? "HUD 발판 (밟기 가능)" : info.desc, info.color);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: info.hex,
    emissiveIntensity: 0.42,
    roughness: 0.25,
    metalness: 0.3
  });
  const geom = isPlatform
    ? new THREE.BoxGeometry(1.45, 0.14, 0.85)
    : new THREE.BoxGeometry(0.68, 0.26, 0.10);
  const mesh = new THREE.Mesh(geom, mat);
  return { mesh, tex, mat, info };
}

export function createHudMetaManager(scene) {
  const projectiles = [];
  const platforms = []; // Climbable physical 3D HUD slabs!

  // 1) 뜯어낸 HUD를 3D 공간에 투척!
  function spawnProjectile({ ownerId, ownerNick, isMine, pieceId, text, x, y, z, dx, dy, dz }) {
    const { mesh, tex, mat, info } = createHudSlabMesh(pieceId, text, false);
    mesh.position.set(x, y, z);
    mesh.lookAt(x + dx, y + dy, z + dz);
    scene.add(mesh);
    const speed = pieceId === "nick" ? 17.5 : 13.8;
    projectiles.push({
      ownerId, ownerNick, isMine, pieceId, info,
      mesh, tex, mat,
      x, y, z,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      floor: x > 80 ? 1 : 34,
      ttl: 2.2
    });
  }

  // 2) 뜯어낸 HUD를 허공에 밟을 수 있는 3D 발판으로 고정 설치!
  function spawnPlatform({ ownerId, pieceId, text, x, y, z, yaw }) {
    const { mesh, tex, mat, info } = createHudSlabMesh(pieceId, text, true);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    const topY = +(y + 0.08).toFixed(2);
    const plat = {
      ownerId, pieceId, info, mesh, tex, mat,
      x, y, z, topY,
      minX: x - 0.78, maxX: x + 0.78,
      minZ: z - 0.56, maxZ: z + 0.56,
      floor: x > 80 ? 1 : 34,
      ttl: 18.0
    };
    platforms.push(plat);
    if (platforms.length > 14) {
      const old = platforms.shift();
      scene.remove(old.mesh);
      old.mesh.geometry.dispose(); old.mat.dispose(); old.tex.dispose();
    }
    return plat;
  }

  function clearAll() {
    projectiles.forEach((p) => { scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mat.dispose(); p.tex.dispose(); });
    projectiles.length = 0;
    platforms.forEach((p) => { scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mat.dispose(); p.tex.dispose(); });
    platforms.length = 0;
  }

  function update(dt, camFloor1F, collidesWallFn, checkHitFn) {
    // 투사체 업데이트
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.ttl -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.z += dt * 7.5;
      p.mesh.visible = (p.floor === 1) === camFloor1F;

      const hitWall = p.y < 0.1 || p.y > 3.9 || (collidesWallFn && collidesWallFn(p.x, p.z, 0.12, p.y));
      const hitTarget = checkHitFn ? checkHitFn(p) : false;

      if (p.ttl <= 0 || hitWall || hitTarget) {
        scene.remove(p.mesh);
        p.mesh.geometry.dispose(); p.mat.dispose(); p.tex.dispose();
        projectiles.splice(i, 1);
      }
    }

    // 발판 수명 및 층 가시성 업데이트
    for (let i = platforms.length - 1; i >= 0; i--) {
      const pl = platforms[i];
      pl.ttl -= dt;
      pl.mesh.visible = (pl.floor === 1) === camFloor1F;
      if (pl.ttl <= 2.5) {
        pl.mesh.visible = pl.mesh.visible && (Math.floor(pl.ttl * 10) % 2 === 0);
      }
      if (pl.ttl <= 0) {
        scene.remove(pl.mesh);
        pl.mesh.geometry.dispose(); pl.mat.dispose(); pl.tex.dispose();
        platforms.splice(i, 1);
      }
    }
  }

  return {
    spawnProjectile,
    spawnPlatform,
    clearAll,
    update,
    getPlatforms: () => platforms
  };
}
