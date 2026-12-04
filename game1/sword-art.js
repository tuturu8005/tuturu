import { getSwordInfo, getSwordTier } from "./sword-data.js";

// 12종 무기 계열 기본 실루엣 (0강은 찌그러짐·이 빠짐 표현)
function baseWeapon(shape, lv, glow) {
  const sw = lv >= 6 ? 2.2 : lv >= 3 ? 1.6 : 1.1;
  const st = lv >= 10 ? "#ffffff" : lv >= 3 ? "#e2e8f0" : "#475569";
  const sh = lv === 0; // 볼품없는 0강 전용 모양
  const map = {
    club: sh
      ? `<path d="M95,186 L90,118 L104,96 L94,68 L106,66 L112,102 L104,186 Z" fill="url(#bG)" stroke="#3f2e21" stroke-width="2"/>`
      : `<path d="M90,188 L79,56 Q100,34 121,56 L110,188 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    knife: sh
      ? `<path d="M88,180 L88,88 L114,88 L110,112 L116,126 L108,144 L114,176 Z" fill="url(#bG)" stroke="#475569" stroke-width="1.6"/>`
      : `<path d="M80,180 L80,44 L126,44 L126,144 Q126,176 94,180 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/><circle cx="114" cy="60" r="5.5" fill="#0f172a"/>`,
    sword: sh
      ? `<polygon points="94,182 91,98 102,84 109,104 106,182" fill="url(#bG)" stroke="#475569" stroke-width="1.6"/>`
      : `<polygon points="100,18 118,52 114,182 86,182 82,52" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    katana: sh
      ? `<path d="M96,182 L94,82 L106,76 L104,182 Z" fill="url(#bG)" stroke="#475569" stroke-width="1.5"/>`
      : `<path d="M95,182 Q88,96 116,18 Q108,100 109,182 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    dagger: sh
      ? `<polygon points="100,98 109,132 105,182 95,182 91,132" fill="url(#bG)" stroke="#475569" stroke-width="1.5"/>`
      : `<polygon points="100,44 119,116 110,182 90,182 81,116" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    trident: sh
      ? `<rect x="97" y="88" width="6" height="96" fill="url(#bG)"/><path d="M86,62 L92,94 M100,56 L100,94 M118,68 L108,94" stroke="url(#bG)" stroke-width="4" stroke-linecap="round"/>`
      : `<rect x="95" y="42" width="10" height="145" fill="url(#bG)"/><polygon points="100,12 111,46 89,46" fill="url(#bG)" stroke="${st}" stroke-width="1.4"/>
         <path d="M97,112 Q64,106 64,44 L75,60 Q76,94 97,96 Z M103,112 Q136,106 136,44 L125,60 Q124,94 103,96 Z" fill="url(#bG)"/>`,
    scythe: sh
      ? `<rect x="97" y="86" width="6" height="118" fill="#57534e"/><path d="M99,86 Q130,86 128,112 Q115,98 99,98 Z" fill="url(#bG)" stroke="#475569" stroke-width="1.5"/>`
      : `<rect x="96" y="34" width="8" height="198" fill="${lv >= 10 ? "#facc15" : "#334155"}"/><path d="M98,34 Q172,22 166,112 Q138,68 98,66 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    saber: sh
      ? `<rect x="95" y="92" width="10" height="90" rx="5" fill="#64748b" opacity="0.55"/>`
      : `<rect x="88" y="18" width="24" height="164" rx="12" fill="${glow}" opacity="${lv >= 15 ? 0.68 : 0.44}"/><rect x="95" y="22" width="10" height="160" rx="5" fill="#fff"/>`,
    axe: sh
      ? `<rect x="97" y="76" width="6" height="114" fill="#78350f"/><path d="M101,84 Q124,80 122,112 L101,106 Z" fill="url(#bG)" stroke="#475569" stroke-width="1.5"/>`
      : `<rect x="95" y="34" width="10" height="154" fill="${lv >= 10 ? "#f59e0b" : "#78350f"}"/><path d="M95,46 Q56,42 54,104 Q76,96 95,94 Z M105,46 Q144,42 146,104 Q124,96 105,94 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    umbrella: sh
      ? `<rect x="98" y="68" width="4" height="122" fill="#94a3b8"/><path d="M68,104 Q100,66 132,110 L114,96 L100,104 L84,96 Z" fill="url(#bG)" opacity="0.7" stroke="#64748b" stroke-width="1.5"/>`
      : `<rect x="97" y="24" width="6" height="166" fill="${lv >= 10 ? "#facc15" : "#cbd5e1"}"/><path d="M44,104 Q100,16 156,104 Q136,88 118,104 Q100,88 82,104 Q64,88 44,104 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    leek: sh
      ? `<path d="M95,184 L94,116 Q88,92 78,86 L88,112 L104,112 L116,92 Q108,112 105,184 Z" fill="#84cc16" opacity="0.7" stroke="#4d7c0f" stroke-width="1.5"/>`
      : `<rect x="91" y="106" width="18" height="78" rx="7" fill="#f8fafc" stroke="${st}" stroke-width="1.5"/><path d="M91,112 L74,26 L98,74 L100,16 L106,74 L126,28 L109,112 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    fish: sh
      ? `<ellipse cx="100" cy="128" rx="11" ry="42" fill="url(#bG)" stroke="#475569" stroke-width="1.5"/><polygon points="100,168 88,186 112,186" fill="url(#bG)"/><circle cx="96" cy="102" r="2.5" fill="#0f172a"/>`
      : `<path d="M100,18 Q132,68 116,158 L100,176 L84,158 Q68,68 100,18 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/><polygon points="100,172 78,196 122,196" fill="url(#bG)" stroke="${st}" stroke-width="1.5"/><circle cx="92" cy="60" r="4" fill="#0f172a"/><circle cx="91" cy="59" r="1.4" fill="#fff"/>`
  };
  return map[shape] || map.sword;
}

// 0~30강 매 레벨 누적 비주얼 파츠 (뒤 레이어)
function backLayers(lv, col, glow) {
  let s = "";
  if (lv >= 5) {
    const r = Math.min(104, 52 + lv * 1.9);
    const op = Math.min(0.75, 0.16 + lv * 0.02);
    s += `<circle cx="100" cy="112" r="${r}" fill="url(#auraG)" opacity="${op}"/>`;
  }
  if (lv >= 28) {
    const cnt = lv === 30 ? 16 : lv === 29 ? 12 : 8;
    for (let i = 0; i < cnt; i++) {
      const a = (i * 360) / cnt;
      s += `<line x1="100" y1="110" x2="100" y2="6" stroke="${i % 2 ? "#fef08a" : glow}" stroke-width="${lv === 30 ? 2.4 : 1.6}" opacity="0.5" transform="rotate(${a} 100 110)"/>`;
    }
  }
  if (lv >= 26) s += `<circle cx="100" cy="108" r="${lv >= 30 ? 44 : 34}" fill="#020617" stroke="${glow}" stroke-width="3.2" opacity="0.88"/>`;
  if (lv >= 20) {
    s += `<g opacity="0.85"><circle cx="100" cy="110" r="66" fill="none" stroke="${glow}" stroke-width="2" stroke-dasharray="8 5"/>
          <animateTransform attributeName="transform" type="rotate" from="0 100 110" to="360 100 110" dur="14s" repeatCount="indefinite"/></g>`;
  }
  if (lv >= 21) {
    s += `<g opacity="0.8"><polygon points="100,56 146,136 54,136" fill="none" stroke="${col}" stroke-width="1.6"/>
          <polygon points="100,164 146,84 54,84" fill="none" stroke="${glow}" stroke-width="1.6"/>
          <animateTransform attributeName="transform" type="rotate" from="360 100 110" to="0 100 110" dur="18s" repeatCount="indefinite"/></g>`;
  }
  if (lv >= 25) s += `<ellipse cx="100" cy="110" rx="82" ry="20" fill="none" stroke="#fef08a" stroke-width="2" transform="rotate(-24 100 110)" opacity="0.75"/>
                      <ellipse cx="100" cy="110" rx="82" ry="20" fill="none" stroke="${glow}" stroke-width="2" transform="rotate(24 100 110)" opacity="0.75"/>`;
  if (lv >= 15) {
    const w = lv >= 25 ? 24 : 12;
    s += `<path d="M94,162 Q${46 - w},116 ${34 - w},154 Q66,166 94,178 Z M106,162 Q${154 + w},116 ${166 + w},154 Q134,166 106,178 Z" fill="${glow}" opacity="0.82"/>`;
  }
  if (lv >= 19) s += `<circle cx="100" cy="34" r="${lv >= 27 ? 24 : 16}" fill="none" stroke="#fef08a" stroke-width="${lv >= 27 ? 2.6 : 1.6}" opacity="0.85"/>`;
  if (lv >= 27) s += `<circle cx="100" cy="34" r="32" fill="none" stroke="${glow}" stroke-width="1.5" stroke-dasharray="4 4"/>`;
  if (lv >= 22) {
    s += `<polygon points="40,68 46,96 40,148 34,96" fill="${col}" stroke="#fff" stroke-width="1.2" opacity="0.88"/>
          <polygon points="160,68 166,96 160,148 154,96" fill="${col}" stroke="#fff" stroke-width="1.2" opacity="0.88"/>`;
  }
  return s;
}

// 0~30강 매 레벨 누적 비주얼 파츠 (앞 레이어)
function frontLayers(lv, col, glow) {
  let s = "";
  if (lv === 0) {
    // 볼품없는 녹 얼룩 + 금 간 자국
    s += `<path d="M96,118 L104,126 L98,136" fill="none" stroke="#1e293b" stroke-width="1.8"/>
          <circle cx="97" cy="144" r="3.5" fill="#7c2d12" opacity="0.75"/><circle cx="104" cy="108" r="3" fill="#7c2d12" opacity="0.7"/>`;
  }
  if (lv === 1) s += `<rect x="90" y="122" width="20" height="9" rx="2" fill="#fef3c7" stroke="#b45309" stroke-width="1.2" transform="rotate(-12 100 126)"/>`;
  if (lv === 2) s += `<circle cx="102" cy="138" r="2.5" fill="#7c2d12" opacity="0.45"/>`;
  if (lv >= 3) s += `<line x1="100" y1="42" x2="100" y2="168" stroke="#fff" stroke-width="${lv >= 16 ? 3 : 1.5}" opacity="${lv >= 16 ? 0.9 : 0.45}"/>`;
  if (lv >= 6) s += `<path d="M92,58 L108,42" stroke="#fff" stroke-width="2.2" opacity="0.75"/>`;
  if (lv >= 8) s += `<polygon points="100,66 106,78 100,90 94,78" fill="#fff" opacity="0.85"/>`;
  if (lv >= 11) s += `<polygon points="100,108 106,120 100,132 94,120" fill="${glow}" stroke="#fff" stroke-width="1.2"/>`;
  if (lv >= 9) s += `<polygon points="82,92 72,88 82,82" fill="#f8fafc"/><polygon points="118,108 128,104 118,98" fill="#f8fafc"/>`;
  if (lv >= 13) s += `<path d="M84,142 Q68,118 82,94 M116,136 Q132,110 118,86" fill="none" stroke="${glow}" stroke-width="2.5" stroke-linecap="round" opacity="0.85"/>`;
  if (lv >= 14) {
    const pts = lv >= 17 ? [[54, 72], [146, 72], [58, 134], [142, 134]] : [[58, 86], [142, 86]];
    pts.forEach(([x, y]) => { s += `<polygon points="${x},${y - 8} ${x + 5},${y} ${x},${y + 8} ${x - 5},${y}" fill="${col}" stroke="#fff" stroke-width="1.2"/>`; });
  }
  if (lv >= 18) s += `<path d="M80,168 L100,152 L120,168" fill="none" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>`;
  if (lv >= 23) s += `<path d="M100,152 L100,204 M74,178 L126,178" stroke="#fff" stroke-width="2" opacity="0.85"/>`;
  if (lv >= 24) s += `<polyline points="82,158 72,126 88,106 76,72 94,42" fill="none" stroke="#fef08a" stroke-width="2.2" opacity="0.9"/>`;
  if (lv >= 29) s += `<polygon points="84,22 90,8 100,18 110,8 116,22" fill="#facc15" stroke="#fff" stroke-width="1.5"/>`;

  // 스파크 입자 (7강부터 레벨에 따라 2개→16개까지 증가)
  const spCnt = lv >= 30 ? 16 : lv >= 25 ? 12 : lv >= 19 ? 8 : lv >= 12 ? 6 : lv >= 9 ? 4 : lv >= 7 ? 2 : 0;
  for (let i = 0; i < spCnt; i++) {
    const cx = 30 + ((i * 41 + lv * 7) % 140), cy = 22 + ((i * 53 + lv * 11) % 176);
    s += `<circle cx="${cx}" cy="${cy}" r="${lv >= 25 ? 3.2 : 2.2}" fill="${i % 2 ? "#fff" : glow}" opacity="0.9"/>`;
  }
  return s;
}

export function renderSwordStage(el, lv, meta) {
  const sw = getSwordInfo(lv, meta);
  const tier = getSwordTier(lv);
  const glow = sw.glow || "#64748b";
  const scale = +(0.74 + lv * 0.0115).toFixed(3);
  const tilt = lv === 0 ? -9 : 0;
  const bladeTop = lv === 0 ? "#9ca3af" : "#ffffff";
  const bladeMid = lv === 0 ? "#78716c" : sw.col;
  const bladeBot = lv <= 2 ? "#57534e" : glow;
  const hasHilt = sw.shape !== "scythe" && sw.shape !== "fish";

  el.innerHTML = `
    <span class="sword-fam-tag">${sw.elEmoji} ${sw.familyName} · ${sw.visualTag}</span>
    <span class="sword-tier-tag" style="color:${sw.col}">${tier.label} · +${sw.lv}</span>
    <svg class="sword-svg" viewBox="0 0 200 260">
      <defs>
        <linearGradient id="bG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bladeTop}"/>
          <stop offset="45%" stop-color="${bladeMid}"/>
          <stop offset="100%" stop-color="${bladeBot}"/>
        </linearGradient>
        <radialGradient id="auraG" cx="50%" cy="46%" r="50%">
          <stop offset="0%" stop-color="${glow}" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      ${backLayers(lv, sw.col, glow)}
      <g transform="translate(100,130) scale(${scale}) rotate(${tilt}) translate(-100,-130)">
        ${baseWeapon(sw.shape, lv, glow)}
        ${hasHilt ? `
          ${lv >= 5 ? `<rect x="${lv >= 7 ? 60 : 72}" y="176" width="${lv >= 7 ? 80 : 56}" height="12" rx="6" fill="${lv >= 10 ? "#facc15" : "#475569"}" stroke="#0f172a" stroke-width="2"/>` : ""}
          ${lv >= 12 ? `<circle cx="100" cy="182" r="6" fill="${glow}" stroke="#fff" stroke-width="1.6"/>` : ""}
          <rect x="93" y="186" width="14" height="42" rx="4" fill="${lv >= 10 ? "#b45309" : "#78350f"}" stroke="#451a03" stroke-width="2"/>
          ${lv >= 4 ? `<path d="M93,196 L107,202 M93,208 L107,214 M93,220 L107,224" stroke="${lv >= 10 ? "#fde047" : "#d6d3d1"}" stroke-width="2"/>` : ""}
          <circle cx="100" cy="234" r="${lv >= 5 ? 9 : 6.5}" fill="${lv >= 5 ? glow : "#64748b"}" stroke="#0f172a" stroke-width="2"/>
        ` : ""}
        ${frontLayers(lv, sw.col, glow)}
      </g>
    </svg>
  `;
}

export function flashSwordStage(el, type) {
  el.classList.remove("fx-ok", "fx-fail");
  void el.offsetWidth;
  el.classList.add(type === "ok" ? "fx-ok" : "fx-fail");
}
