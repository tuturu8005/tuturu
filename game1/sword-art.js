import { getSwordInfo, getSwordTier } from "./sword-data.js";

// 12종 무기 기본 형태 (0강 폐품 vs 1강+ 진화형)
function baseWeapon(shape, lv, glow) {
  const sw = lv >= 8 ? 2.3 : lv >= 3 ? 1.6 : 1.1;
  const st = lv >= 12 ? "#ffffff" : lv >= 3 ? "#e2e8f0" : "#475569";
  const z = lv === 0;
  const map = {
    club: z
      ? `<path d="M95,186 L91,122 L105,98 L94,68 L106,66 L112,102 L104,186 Z" fill="url(#bG)" stroke="#3f2e21" stroke-width="2"/>`
      : `<path d="M90,188 L78,56 Q100,32 122,56 L110,188 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    knife: z
      ? `<path d="M88,180 L88,88 L114,88 L110,112 L116,126 L108,144 L114,176 Z" fill="url(#bG)" stroke="#475569" stroke-width="1.6"/>`
      : `<path d="M78,180 L78,44 L128,44 L128,144 Q128,176 92,180 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/><circle cx="115" cy="58" r="5.5" fill="#0f172a"/>`,
    sword: z
      ? `<polygon points="94,182 91,98 102,84 109,104 106,182" fill="url(#bG)" stroke="#475569" stroke-width="1.6"/>`
      : `<polygon points="100,16 118,50 114,182 86,182 82,50" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    katana: z
      ? `<path d="M96,182 L94,82 L106,76 L104,182 Z" fill="url(#bG)" stroke="#475569" stroke-width="1.5"/>`
      : `<path d="M95,182 Q88,96 116,16 Q108,100 109,182 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    dagger: z
      ? `<polygon points="100,98 109,132 105,182 95,182 91,132" fill="url(#bG)" stroke="#475569" stroke-width="1.5"/>`
      : `<polygon points="100,44 119,116 110,182 90,182 81,116" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    trident: z
      ? `<rect x="97" y="88" width="6" height="96" fill="url(#bG)"/><path d="M86,62 L92,94 M100,56 L100,94 M118,68 L108,94" stroke="url(#bG)" stroke-width="4" stroke-linecap="round"/>`
      : `<rect x="95" y="42" width="10" height="145" fill="url(#bG)"/><polygon points="100,10 111,46 89,46" fill="url(#bG)" stroke="${st}" stroke-width="1.4"/>
         <path d="M97,112 Q64,106 64,44 L75,60 Q76,94 97,96 Z M103,112 Q136,106 136,44 L125,60 Q124,94 103,96 Z" fill="url(#bG)"/>`,
    scythe: z
      ? `<rect x="97" y="86" width="6" height="118" fill="#57534e"/><path d="M99,86 Q130,86 128,112 Q115,98 99,98 Z" fill="url(#bG)" stroke="#475569" stroke-width="1.5"/>`
      : `<rect x="96" y="34" width="8" height="198" fill="${lv >= 12 ? "#facc15" : "#334155"}"/><path d="M98,34 Q172,22 166,112 Q138,68 98,66 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    saber: z
      ? `<rect x="95" y="96" width="10" height="86" rx="5" fill="#64748b" opacity="0.5"/>`
      : `<rect x="88" y="18" width="24" height="164" rx="12" fill="${glow}" opacity="${lv >= 12 ? 0.7 : 0.44}"/><rect x="95" y="22" width="10" height="160" rx="5" fill="#fff"/>`,
    axe: z
      ? `<rect x="97" y="76" width="6" height="114" fill="#78350f"/><path d="M101,84 Q124,80 122,112 L101,106 Z" fill="url(#bG)" stroke="#475569" stroke-width="1.5"/>`
      : `<rect x="95" y="34" width="10" height="154" fill="${lv >= 12 ? "#f59e0b" : "#78350f"}"/><path d="M95,46 Q56,42 54,104 Q76,96 95,94 Z M105,46 Q144,42 146,104 Q124,96 105,94 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    umbrella: z
      ? `<rect x="98" y="68" width="4" height="122" fill="#94a3b8"/><path d="M68,104 Q100,66 132,110 L114,96 L100,104 L84,96 Z" fill="url(#bG)" opacity="0.7" stroke="#64748b" stroke-width="1.5"/>`
      : `<rect x="97" y="24" width="6" height="166" fill="${lv >= 12 ? "#facc15" : "#cbd5e1"}"/><path d="M44,104 Q100,16 156,104 Q136,88 118,104 Q100,88 82,104 Q64,88 44,104 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    leek: z
      ? `<path d="M95,184 L94,116 Q88,92 78,86 L88,112 L104,112 L116,92 Q108,112 105,184 Z" fill="#84cc16" opacity="0.65" stroke="#4d7c0f" stroke-width="1.5"/>`
      : `<rect x="91" y="106" width="18" height="78" rx="7" fill="#f8fafc" stroke="${st}" stroke-width="1.5"/><path d="M91,112 L74,26 L98,74 L100,16 L106,74 L126,28 L109,112 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/>`,
    fish: z
      ? `<ellipse cx="100" cy="128" rx="11" ry="42" fill="url(#bG)" stroke="#475569" stroke-width="1.5"/><polygon points="100,168 88,186 112,186" fill="url(#bG)"/><circle cx="96" cy="102" r="2.5" fill="#0f172a"/>`
      : `<path d="M100,18 Q132,68 116,158 L100,176 L84,158 Q68,68 100,18 Z" fill="url(#bG)" stroke="${st}" stroke-width="${sw}"/><polygon points="100,172 78,196 122,196" fill="url(#bG)" stroke="${st}" stroke-width="1.5"/><circle cx="92" cy="60" r="4" fill="#0f172a"/><circle cx="91" cy="59" r="1.4" fill="#fff"/>`
  };
  return map[shape] || map.sword;
}

// 12종 계열마다 완전히 다른 고유 진화 파츠/이펙트!
function uniqueConceptFx(shape, lv, col, glow) {
  let b = "", f = "";
  if (lv === 0) return { b, f: `<path d="M96,118 L104,126 L98,136" fill="none" stroke="#1e293b" stroke-width="1.8"/>` };

  if (shape === "club") {
    if (lv >= 1) f += `<rect x="86" y="132" width="28" height="10" fill="#2563eb" transform="rotate(-12 100 137)"/>`;
    if (lv >= 4) f += `<line x1="78" y1="74" x2="66" y2="68" stroke="#e2e8f0" stroke-width="3"/><line x1="122" y1="88" x2="134" y2="82" stroke="#e2e8f0" stroke-width="3"/>`;
    if (lv >= 8) f += `<path d="M84,104 L116,96 M84,116 L116,108" stroke="#94a3b8" stroke-width="2.2" stroke-dasharray="4 3"/>`;
    if (lv >= 14) f += `<polygon points="80,62 64,54 80,48" fill="#facc15"/><polygon points="120,62 136,54 120,48" fill="#facc15"/>`;
    if (lv >= 20) f += `<path d="M94,54 L102,86 L92,118 L106,152" fill="none" stroke="#f97316" stroke-width="3"/>`;
    if (lv >= 25) b += `<ellipse cx="100" cy="96" rx="76" ry="22" fill="none" stroke="#fb923c" stroke-width="2.5" transform="rotate(-18 100 96)"/>`;
  } else if (shape === "knife") {
    if (lv >= 1) f += `<path d="M84,64 L84,166" stroke="#fff" stroke-width="3" opacity="0.8"/>`;
    if (lv >= 4) f += `<rect x="91" y="192" width="18" height="32" rx="4" fill="#f8fafc" stroke="#cbd5e1"/>`;
    if (lv >= 8) f += `<text x="102" y="106" fill="#fde047" font-size="18" text-anchor="middle">${lv >= 16 ? "★★★" : lv >= 12 ? "★★" : "★"}</text>`;
    if (lv >= 12) b += `<path d="M62,152 Q52,96 86,58 Q74,104 92,132 Z M138,152 Q148,96 114,58 Q126,104 108,132 Z" fill="#f97316" opacity="0.72"/>`;
    if (lv >= 20) b += `<circle cx="100" cy="98" r="64" fill="none" stroke="#fde047" stroke-width="2.4" stroke-dasharray="10 6"/>`;
    if (lv >= 26) f += `<path d="M40,86 L160,62 M40,126 L160,102" stroke="#fff" stroke-width="2.5" opacity="0.85"/>`;
  } else if (shape === "leek") {
    if (lv >= 1) f += `<circle cx="76" cy="76" r="4" fill="#38bdf8"/><circle cx="126" cy="64" r="3.5" fill="#38bdf8"/>`;
    if (lv >= 5) f += `<path d="M90,184 Q80,206 72,202 M100,184 L100,210 M110,184 Q120,206 128,202" stroke="${lv >= 12 ? "#facc15" : "#d6d3d1"}" stroke-width="2.6" fill="none"/>`;
    if (lv >= 9) b += `<circle cx="100" cy="48" r="28" fill="#fef08a" opacity="0.45"/>`;
    if (lv >= 15) f += `<circle cx="72" cy="96" r="6" fill="#f472b6"/><circle cx="128" cy="88" r="6" fill="#fde047"/>`;
    if (lv >= 20) b += `<path d="M94,132 Q42,102 44,58 Q76,84 94,112 Z M106,132 Q158,102 156,58 Q124,84 106,112 Z" fill="#22c55e" opacity="0.78"/>`;
    if (lv >= 26) b += `<circle cx="100" cy="108" r="72" fill="none" stroke="#4ade80" stroke-width="2.4" stroke-dasharray="5 5"/>`;
  } else if (shape === "fish") {
    if (lv >= 1) f += `<polygon points="74,98 84,88 94,98 84,108" fill="#bae6fd" opacity="0.8"/><polygon points="108,128 118,118 128,128 118,138" fill="#bae6fd" opacity="0.8"/>`;
    if (lv >= 6) f += `<path d="M88,92 Q100,100 112,92 M86,112 Q100,120 114,112 M88,132 Q100,140 112,132" stroke="#fff" stroke-width="1.6" fill="none" opacity="0.7"/>`;
    if (lv >= 10) b += `<path d="M52,158 Q100,122 148,158" fill="none" stroke="#38bdf8" stroke-width="4" opacity="0.75"/>`;
    if (lv >= 14) b += `<polygon points="84,88 52,72 68,124" fill="#facc15"/><polygon points="116,88 148,72 132,124" fill="#facc15"/>`;
    if (lv >= 20) f += `<circle cx="100" cy="36" r="10" fill="#fde047" stroke="#fff" stroke-width="2"/>`;
    if (lv >= 26) b += `<ellipse cx="100" cy="108" rx="80" ry="26" fill="none" stroke="#818cf8" stroke-width="2.5" transform="rotate(-22 100 108)"/>`;
  } else if (shape === "saber") {
    if (lv >= 1) f += `<rect x="108" y="188" width="12" height="24" rx="2" fill="#facc15" stroke="#0f172a"/><rect x="108" y="188" width="12" height="7" fill="#1e293b"/>`;
    if (lv >= 6) b += `<rect x="82" y="14" width="36" height="172" rx="18" fill="${lv >= 10 ? "#a855f7" : "#22d3ee"}" opacity="0.32"/>`;
    if (lv >= 12) f += `<rect x="60" y="166" width="80" height="8" rx="4" fill="${glow}" stroke="#fff" stroke-width="1.2"/>`;
    if (lv >= 18) f += `<polyline points="84,158 70,122 86,98 72,64 90,32" fill="none" stroke="#fef08a" stroke-width="2.2"/>`;
    if (lv >= 24) b += `<ellipse cx="100" cy="96" rx="74" ry="18" fill="none" stroke="#38bdf8" stroke-width="2.2" transform="rotate(26 100 96)"/>
                      <ellipse cx="100" cy="96" rx="74" ry="18" fill="none" stroke="#f472b6" stroke-width="2.2" transform="rotate(-26 100 96)"/>`;
  } else if (shape === "umbrella") {
    if (lv >= 1 && lv < 8) f += `<rect x="74" y="64" width="22" height="9" fill="#3b82f6" transform="rotate(-20 85 68)"/>`;
    if (lv >= 4) f += `<circle cx="62" cy="126" r="3.5" fill="#38bdf8"/><circle cx="138" cy="122" r="3.5" fill="#38bdf8"/><circle cx="100" cy="140" r="3.5" fill="#38bdf8"/>`;
    if (lv >= 10) b += `<path d="M40,98 Q100,4 160,98" fill="none" stroke="#f43f5e" stroke-width="4" opacity="0.65"/>
                      <path d="M46,98 Q100,14 154,98" fill="none" stroke="#facc15" stroke-width="4" opacity="0.65"/>
                      <path d="M52,98 Q100,24 148,98" fill="none" stroke="#38bdf8" stroke-width="4" opacity="0.65"/>`;
    if (lv >= 16) b += `<ellipse cx="100" cy="144" rx="58" ry="14" fill="none" stroke="#bae6fd" stroke-width="2.5"/>`;
    if (lv >= 21) f += `<polyline points="100,6 92,24 106,24 98,42" fill="none" stroke="#fde047" stroke-width="3"/>`;
  } else if (shape === "katana") {
    if (lv >= 1) f += `<path d="M93,192 L107,200 M93,204 L107,212 M93,216 L107,224" stroke="#ef4444" stroke-width="2.4"/>`;
    if (lv >= 5) f += `<ellipse cx="66" cy="72" rx="6" ry="3.5" fill="#fbcfe8" transform="rotate(-25 66 72)"/><ellipse cx="134" cy="112" rx="6" ry="3.5" fill="#fbcfe8" transform="rotate(35 134 112)"/>`;
    if (lv >= 13) b += `<circle cx="100" cy="74" r="42" fill="#be123c" opacity="0.45"/>`;
    if (lv >= 20) f += `<path d="M36,144 Q100,82 164,46" fill="none" stroke="#fff" stroke-width="3.2" opacity="0.88"/>`;
  } else if (shape === "trident") {
    if (lv >= 1 && lv < 10) f += `<path d="M95,126 Q78,136 86,154 Q102,162 96,174" fill="none" stroke="#15803d" stroke-width="4"/>`;
    if (lv >= 6) f += `<circle cx="72" cy="82" r="5" fill="#38bdf8" opacity="0.8"/><circle cx="130" cy="108" r="6" fill="#7dd3fc" opacity="0.7"/>`;
    if (lv >= 14) b += `<ellipse cx="100" cy="162" rx="54" ry="15" fill="none" stroke="#0ea5e9" stroke-width="3"/>`;
    if (lv >= 18) f += `<polygon points="84,26 90,12 100,22 110,12 116,26" fill="#facc15"/>`;
  } else if (shape === "scythe") {
    if (lv >= 1 && lv < 8) f += `<rect x="90" y="96" width="20" height="8" fill="#eab308"/>`;
    if (lv >= 6) f += `<path d="M64,88 Q74,78 82,92 Z M142,132 Q152,122 160,136 Z" fill="#1e293b" stroke="#94a3b8"/>`;
    if (lv >= 12) f += `<circle cx="62" cy="116" r="7" fill="#38bdf8" opacity="0.8"/><circle cx="144" cy="76" r="7" fill="#c084fc" opacity="0.8"/>`;
    if (lv >= 18) b += `<circle cx="100" cy="82" r="46" fill="#9f1239" opacity="0.5"/>`;
    if (lv >= 24) b += `<circle cx="100" cy="98" r="34" fill="#020617" stroke="${glow}" stroke-width="3"/>`;
  } else if (shape === "dagger") {
    if (lv >= 1) f += `<rect x="92" y="192" width="16" height="24" fill="#0f172a"/>`;
    if (lv >= 5) f += `<circle cx="94" cy="118" r="4" fill="#4ade80"/><circle cx="108" cy="136" r="3.5" fill="#4ade80"/>`;
    if (lv >= 12) b += `<polygon points="62,72 72,120 62,164 52,120" fill="${col}" opacity="0.5"/><polygon points="138,72 148,120 138,164 128,120" fill="${col}" opacity="0.5"/>`;
    if (lv >= 20) b += `<circle cx="100" cy="116" r="64" fill="#581c87" opacity="0.4"/>`;
  } else if (shape === "axe") {
    if (lv >= 1) f += `<path d="M92,102 L108,112 M92,114 L108,124" stroke="#d97706" stroke-width="3"/>`;
    if (lv >= 9) f += `<text x="72" y="84" fill="#fef08a" font-size="14" font-weight="900">ᚦ</text><text x="122" y="84" fill="#fef08a" font-size="14" font-weight="900">ᛟ</text>`;
    if (lv >= 16) f += `<polyline points="56,64 46,96 62,102 48,136" fill="none" stroke="#fde047" stroke-width="2.5"/>`;
    if (lv >= 22) b += `<circle cx="100" cy="88" r="62" fill="none" stroke="#f59e0b" stroke-width="2.6" stroke-dasharray="9 5"/>`;
  } else {
    // sword (장검 정통 기사 진화)
    if (lv >= 1) f += `<rect x="86" y="104" width="28" height="14" fill="#94a3b8" stroke="#e2e8f0" stroke-width="1.2"/>`;
    if (lv >= 8) f += `<polygon points="100,66 106,80 100,94 94,80" fill="#fff" opacity="0.9"/>`;
    if (lv >= 15) b += `<path d="M94,162 Q42,114 32,154 Q66,166 94,178 Z M106,162 Q158,114 168,154 Q134,166 106,178 Z" fill="${glow}" opacity="0.84"/>`;
    if (lv >= 20) b += `<g opacity="0.85"><circle cx="100" cy="110" r="64" fill="none" stroke="${glow}" stroke-width="2" stroke-dasharray="8 5"/>
                        <animateTransform attributeName="transform" type="rotate" from="0 100 110" to="360 100 110" dur="14s" repeatCount="indefinite"/></g>`;
  }

  // 매 강화(1~30)마다 오라 반경 + 입자 수가 세밀하게 계속 증가
  if (lv >= 2) b = `<circle cx="100" cy="112" r="${Math.min(104, 42 + lv * 2.1)}" fill="url(#auraG)" opacity="${Math.min(0.85, 0.14 + lv * 0.023)}"/>` + b;
  const spCnt = Math.min(16, Math.floor(lv / 2));
  for (let i = 0; i < spCnt; i++) {
    const cx = 28 + ((i * 41 + lv * 13) % 144), cy = 22 + ((i * 53 + lv * 9) % 176);
    f += `<circle cx="${cx}" cy="${cy}" r="${lv >= 25 ? 3.2 : 2.1}" fill="${i % 2 ? "#fff" : glow}" opacity="0.9"/>`;
  }
  if (lv >= 28) {
    for (let i = 0; i < 8; i++) {
      b += `<line x1="100" y1="110" x2="100" y2="8" stroke="#fef08a" stroke-width="1.8" opacity="0.45" transform="rotate(${i * 45} 100 110)"/>`;
    }
  }
  return { b, f };
}

export function renderSwordStage(el, lv, meta) {
  const sw = getSwordInfo(lv, meta);
  const tier = getSwordTier(lv);
  const glow = sw.glow || "#64748b";
  const scale = +(0.74 + lv * 0.0115).toFixed(3);
  const tilt = lv === 0 ? -9 : 0;
  const fx = uniqueConceptFx(sw.shape, lv, sw.col, glow);
  const hasHilt = !["scythe", "fish", "leek"].includes(sw.shape);

  el.innerHTML = `
    <span class="sword-fam-tag">${sw.elEmoji} ${sw.familyName} · ${sw.visualTag}</span>
    <span class="sword-tier-tag" style="color:${sw.col}">${tier.label} · +${sw.lv}</span>
    <svg class="sword-svg" viewBox="0 0 200 260">
      <defs>
        <linearGradient id="bG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${lv === 0 ? "#9ca3af" : "#ffffff"}"/>
          <stop offset="45%" stop-color="${lv === 0 ? "#78716c" : sw.col}"/>
          <stop offset="100%" stop-color="${lv <= 2 ? "#57534e" : glow}"/>
        </linearGradient>
        <radialGradient id="auraG" cx="50%" cy="46%" r="50%">
          <stop offset="0%" stop-color="${glow}" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      ${fx.b}
      <g transform="translate(100,130) scale(${scale}) rotate(${tilt}) translate(-100,-130)">
        ${baseWeapon(sw.shape, lv, glow)}
        ${hasHilt ? `
          ${lv >= 5 ? `<rect x="${lv >= 10 ? 60 : 72}" y="176" width="${lv >= 10 ? 80 : 56}" height="12" rx="6" fill="${lv >= 14 ? "#facc15" : "#475569"}" stroke="#0f172a" stroke-width="2"/>` : ""}
          <rect x="93" y="186" width="14" height="42" rx="4" fill="${lv >= 12 ? "#b45309" : "#78350f"}" stroke="#451a03" stroke-width="2"/>
          <circle cx="100" cy="234" r="${lv >= 5 ? 8.5 : 6.5}" fill="${lv >= 5 ? glow : "#64748b"}" stroke="#0f172a" stroke-width="2"/>
        ` : ""}
        ${fx.f}
      </g>
    </svg>
  `;
}

export function flashSwordStage(el, type) {
  el.classList.remove("fx-ok", "fx-fail");
  void el.offsetWidth;
  el.classList.add(type === "ok" ? "fx-ok" : "fx-fail");
}
