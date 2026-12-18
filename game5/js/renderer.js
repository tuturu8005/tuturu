(function (global) {
  'use strict';

  const W = global.CoopPhysics.STAGE_W;
  const H = global.CoopPhysics.STAGE_H;
  const TRAY_HW = 112;
  const TRAY_CY = 264;
  const IMAGES = global.CoopAssets.images;

  function createRenderer(canvas) {
    const ctx = canvas.getContext('2d');
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function rrect(x, y, w, h, r) {
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
      ctx.beginPath(); ctx.rect(x, y, w, h);
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawBackground(scrollX, dist, event, nowMs) {
      // Bright lively street sky
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#74C0FC');
      sky.addColorStop(0.55, '#D0EBFF');
      sky.addColorStop(0.56, '#E9ECEF');
      sky.addColorStop(1, '#CED4DA');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Drifting clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 130 - scrollX * 0.18) % (W + 100) + (W + 100)) % (W + 100) - 50;
        const cy = 46 + (i % 2) * 28;
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.arc(cx + 18, cy - 6, 22, 0, Math.PI * 2);
        ctx.arc(cx + 38, cy, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pastel city buildings scrolling past
      const colors = ['#FFE3E3', '#FFF3BF', '#D3F9D8', '#E5DBFF'];
      for (let i = 0; i < 6; i++) {
        const bx = ((i * 92 - scrollX * 0.35) % (W + 140) + (W + 140)) % (W + 140) - 70;
        const bh = 86 + (i % 3) * 32;
        ctx.fillStyle = colors[i % colors.length];
        ctx.strokeStyle = '#868E96';
        ctx.lineWidth = 2;
        ctx.fillRect(bx, 275 - bh, 68, bh);
        ctx.strokeRect(bx, 275 - bh, 68, bh);
      }

      // Sidewalk & dashed asphalt road
      ctx.fillStyle = '#DEE2E6';
      ctx.fillRect(0, 275, W, 88);
      ctx.fillStyle = '#495057';
      ctx.fillRect(0, 362, W, H - 362);

      // Moving road dashes
      ctx.fillStyle = '#FFE066';
      const dashOff = scrollX % 54;
      for (let x = -dashOff; x < W + 54; x += 54) {
        ctx.fillRect(x, 412, 28, 6);
      }

      // Destination finish arch when near 90%+
      if (dist > 84) {
        const archX = W - (dist - 84) * 18;
        ctx.fillStyle = '#FF6B6B';
        ctx.fillRect(archX, 175, 16, 185);
        ctx.fillStyle = '#FFE066';
        ctx.font = '900 13px sans-serif';
        ctx.fillText('🏁 GOAL', archX - 18, 166);
      }

      // Wind streaks during wind event
      if (event && event.type === 'wind') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          const wy = 90 + i * 48;
          const wx = (((nowMs * 0.45 * event.dir + i * 70) % W) + W) % W;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + event.dir * 52, wy);
          ctx.stroke();
        }
      }
    }

    function drawCrewSide(members, side, handleX, handleY, myId, walkPhase, event) {
      const isLeft = side === 'L';
      const baseX = isLeft ? 54 : W - 54;
      const bodyY = 336;
      const primary = members[0];
      if (!primary) return;

      // Extra teammates stand slightly behind primary holder
      for (let idx = members.length - 1; idx >= 0; idx--) {
        const m = members[idx];
        const ox = baseX + (isLeft ? -idx * 20 : idx * 20);
        const bob = Math.abs(Math.sin(walkPhase + idx)) * 6;
        const isBanana = event && event.type === 'banana' && event.victimId === m.id;

        // Animated legs
        ctx.strokeStyle = '#2B2D42';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        const swing = Math.sin(walkPhase + idx) * 12;
        ctx.beginPath();
        ctx.moveTo(ox - 5, bodyY + 18);
        ctx.lineTo(ox - 5 + swing, bodyY + 46);
        ctx.moveTo(ox + 5, bodyY + 18);
        ctx.lineTo(ox + 5 - swing, bodyY + 46);
        ctx.stroke();

        // Torso shirt
        ctx.fillStyle = m.id === myId ? '#FFD43B' : (isLeft ? '#FF8787' : '#74C0FC');
        ctx.strokeStyle = '#2B2D42';
        ctx.lineWidth = 3.5;
        rrect(ox - 16, bodyY - 12 - bob, 32, 34, 10);
        ctx.fill();
        ctx.stroke();

        // Arm reaching right to the tray handle!
        ctx.strokeStyle = '#2B2D42';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(ox + (isLeft ? 8 : -8), bodyY - bob);
        ctx.lineTo(handleX, handleY);
        ctx.stroke();

        // Head avatar sprite
        const img = IMAGES['crew_' + (Math.abs(Number(m.avatar) || 0) % 4)];
        if (img && img.complete) {
          ctx.save();
          ctx.translate(ox, bodyY - 34 - bob);
          if (isBanana) ctx.rotate(Math.sin(walkPhase * 5) * 0.35);
          ctx.drawImage(img, -23, -23, 46, 46);
          ctx.restore();
        }

        // Nameplate & "나" highlight
        if (idx === 0 || m.id === myId) {
          const tagY = bodyY + 62 + idx * 16;
          ctx.font = '800 11px sans-serif';
          ctx.textAlign = 'center';
          const label = m.id === myId ? '⭐ 나 (' + (isLeft ? '좌' : '우') + ')' : m.name.slice(0, 7);
          ctx.fillStyle = m.id === myId ? '#FFE066' : '#FFFFFF';
          ctx.strokeStyle = '#1B2345';
          ctx.lineWidth = 3;
          ctx.strokeText(label, ox, tagY);
          ctx.fillText(label, ox, tagY);
        }

        // Speech bubble shout
        if (m.shout && m.shoutTimer > 0) {
          const sy = bodyY - 70 - bob - idx * 20;
          ctx.font = '900 12px sans-serif';
          const bw = ctx.measureText(m.shout).width + 18;
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#2B2D42';
          ctx.lineWidth = 2.5;
          rrect(ox - bw / 2, sy - 14, bw, 24, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#2B2D42';
          ctx.textAlign = 'center';
          ctx.fillText(m.shout, ox, sy + 2);
        }
      }
    }

    function drawTrayAndCargo(world, nowMs) {
      const cx = W / 2;
      const cy = TRAY_CY - (world.leftLift + world.rightLift) * 14;
      const cos = Math.cos(world.angle);
      const sin = Math.sin(world.angle);
      const leftHandle = { x: cx - cos * TRAY_HW, y: cy - sin * TRAY_HW };
      const rightHandle = { x: cx + cos * TRAY_HW, y: cy + sin * TRAY_HW };

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(world.angle);

      // Wooden tray board with danger tint when sharply tilted
      const danger = Math.abs(world.angle) > 0.34;
      ctx.fillStyle = danger ? '#FF8787' : '#D98A3C';
      ctx.strokeStyle = '#2B2D42';
      ctx.lineWidth = 4;
      rrect(-TRAY_HW, -8, TRAY_HW * 2, 16, 7);
      ctx.fill();
      ctx.stroke();

      // Center level marker
      ctx.fillStyle = Math.abs(world.angle) < 0.14 ? '#51CF66' : '#FFF3BF';
      ctx.fillRect(-14, -6, 28, 5);

      // Cargo items sitting on tray
      for (let i = 0; i < world.items.length; i++) {
        const it = world.items[i];
        if (!it.alive) continue;
        const img = IMAGES['cargo_' + it.id];
        const wobble = Math.sin(nowMs * 0.015 + i) * Math.abs(world.angle) * 0.3;
        ctx.save();
        ctx.translate(it.x, -8);
        ctx.rotate(wobble);
        if (img && img.complete) {
          ctx.drawImage(img, -it.size / 2, -it.size, it.size, it.size);
        }
        ctx.restore();
      }

      // Chubby cat sitting on tray during cat event!
      if (world.event && world.event.type === 'cat') {
        const catImg = IMAGES.cat;
        const catX = world.event.dir * (TRAY_HW - 26);
        if (catImg && catImg.complete) {
          ctx.drawImage(catImg, catX - 24, -52, 48, 48);
        }
      }

      ctx.restore();

      // Bee buzzing overhead during bee event
      if (world.event && world.event.type === 'bee') {
        const bx = cx + Math.sin(nowMs * 0.012) * 95;
        const by = cy - 72 + Math.cos(nowMs * 0.02) * 20;
        ctx.font = '28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🐝', bx, by);
      }

      return { leftHandle: leftHandle, rightHandle: rightHandle };
    }

    function render(world, participants, myId, myHolding, nowMs) {
      ctx.save();
      if (world.shakeTimer > 0) {
        const mag = world.shakeTimer * 24;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      drawBackground(world.scrollX, world.distance, world.event, nowMs);

      const handles = drawTrayAndCargo(world, nowMs);
      const walkPhase = world.scrollX * 0.08;
      const leftTeam = participants.filter(function (p) { return p.side === 'L'; });
      const rightTeam = participants.filter(function (p) { return p.side === 'R'; });

      drawCrewSide(leftTeam, 'L', handles.leftHandle.x, handles.leftHandle.y, myId, walkPhase, world.event);
      drawCrewSide(rightTeam, 'R', handles.rightHandle.x, handles.rightHandle.y, myId, walkPhase + 1.2, world.event);

      // Tumbling dropped cargo items
      for (let i = 0; i < world.falling.length; i++) {
        const f = world.falling[i];
        const img = IMAGES['cargo_' + f.id];
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        if (img && img.complete) ctx.drawImage(img, -f.size / 2, -f.size / 2, f.size, f.size);
        ctx.restore();
      }

      // Tactile bottom-center HOLD feedback pill
      ctx.save();
      ctx.fillStyle = myHolding ? 'rgba(255, 212, 59, 0.94)' : 'rgba(27, 35, 69, 0.78)';
      ctx.strokeStyle = myHolding ? '#2B2D42' : '#FFE066';
      ctx.lineWidth = 2.5;
      rrect(W / 2 - 96, H - 46, 192, 34, 17);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = myHolding ? '#1A1F36' : '#FFF9DB';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(myHolding ? '⬆️ 내 쪽 팔 드는 중!' : '👇 화면 꾹 눌러 내 쪽 들기', W / 2, H - 29);
      ctx.restore();

      ctx.restore();
    }

    resize();
    return { resize: resize, render: render };
  }

  global.CoopRenderer = { create: createRenderer };
})(window);
