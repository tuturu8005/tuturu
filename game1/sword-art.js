import { getSwordInfo, getSwordTier } from "./sword-data.js";

function familyBlade(shape, lv, glow) {
  const high = lv >= 15, god = lv >= 25;
  const spikes = lv >= 5
    ? `<polygon points="82,78 68,72 82,66" fill="#f8fafc"/><polygon points="118,96 132,90 118,84" fill="#f8fafc"/>` : "";
  const wings = high
    ? `<path d="M52,172 Q100,136 148,172 L134,186 Q100,162 66,186 Z" fill="${glow}" opacity="0.88"/>` : "";

  const map = {
    club: `<path d="M89,192 L78,56 Q100,32 122,56 L111,192 Z" fill="url(#bG)" stroke="#f8fafc" stroke-width="${high ? 2.4 : 1.6}"/>
           <circle cx="94" cy="76" r="5" fill="#0f172a" opacity="0.35"/><circle cx="107" cy="112" r="4.5" fill="#0f172a" opacity="0.35"/>
           ${spikes}${god ? `<circle cx="100" cy="52" r="10" fill="#fef08a"/>` : ""}`,
    knife: `<path d="M80,180 L80,44 L126,44 L126,144 Q126,176 94,180 Z" fill="url(#bG)" stroke="#fff" stroke-width="${high ? 2.4 : 1.8}"/>
            <circle cx="114" cy="60" r="6" fill="#0f172a"/>
            ${lv >= 10 ? `<path d="M86,66 L86,162" stroke="#fff" stroke-width="3" opacity="0.7"/>` : ""}${wings}`,
    sword: `<polygon points="100,14 120,48 115,182 85,182 80,48" fill="url(#bG)" stroke="#fff" stroke-width="2"/>
            <line x1="100" y1="30" x2="100" y2="174" stroke="#fff" stroke-width="2" opacity="0.65"/>${wings}`,
    katana: `<path d="M95,182 Q88,96 116,14 Q108,100 109,182 Z" fill="url(#bG)" stroke="#fff" stroke-width="2"/>
             ${lv >= 10 ? `<path d="M96,174 Q92,98 113,22" fill="none" stroke="${glow}" stroke-width="3.5" opacity="0.8"/>` : ""}${wings}`,
    dagger: `<polygon points="100,42 120,116 110,182 90,182 80,116" fill="url(#bG)" stroke="#fff" stroke-width="2"/>
             ${lv >= 10 ? `<polygon points="100,66 108,116 100,152 92,116" fill="#fff" opacity="0.7"/>` : ""}${wings}`,
    trident: `<rect x="95" y="42" width="10" height="145" fill="url(#bG)"/>
              <polygon points="100,10 112,46 88,46" fill="url(#bG)" stroke="#fff" stroke-width="1.5"/>
              <path d="M97,112 Q64,106 64,44 L75,60 Q76,94 97,96 Z" fill="url(#bG)"/>
              <path d="M103,112 Q136,106 136,44 L125,60 Q124,94 103,96 Z" fill="url(#bG)"/>${wings}`,
    scythe: `<rect x="96" y="32" width="8" height="202" fill="#334155"/>
             <path d="M98,32 Q172,22 166,112 Q138,68 98,66 Z" fill="url(#bG)" stroke="#fff" stroke-width="2"/>
             ${high ? `<path d="M98,42 Q156,42 152,96" fill="none" stroke="${glow}" stroke-width="3"/>` : ""}`,
    saber: `<rect x="88" y="14" width="24" height="168" rx="12" fill="${glow}" opacity="${high ? 0.65 : 0.45}"/>
            <rect x="95" y="18" width="10" height="164" rx="5" fill="#ffffff"/>
            ${high ? `<rect x="64" y="168" width="72" height="7" rx="3.5" fill="${glow}"/>` : ""}`
  };
  return map[shape] || map.sword;
}

export function renderSwordStage(el, lv, meta) {
  const sw = getSwordInfo(lv, meta);
  const tier = getSwordTier(lv);
  const glow = sw.glow || "#64748b";
  const showGuard = sw.shape !== "club" && sw.shape !== "knife" && sw.shape !== "scythe";
  const ring = lv >= 20
    ? `<circle cx="100" cy="102" r="${lv >= 25 ? 64 : 50}" fill="none" stroke="${glow}" stroke-width="2.2" stroke-dasharray="7 5" opacity="0.8"/>` : "";
  const sparks = lv >= 5
    ? Array.from({ length: lv >= 20 ? 12 : lv >= 10 ? 7 : 4 }, (_, i) => {
        const cx = 34 + ((i * 39) % 132), cy = 24 + ((i * 53) % 170);
        return `<circle cx="${cx}" cy="${cy}" r="${lv >= 25 ? 3.4 : 2.3}" fill="${i % 2 ? "#fff" : glow}" opacity="0.88"/>`;
      }).join("") : "";

  el.innerHTML = `
    <span class="sword-fam-tag">${sw.elEmoji} ${sw.familyName} 계열</span>
    <span class="sword-tier-tag" style="color:${sw.col}">${tier.label} · +${sw.lv}</span>
    <svg class="sword-svg" viewBox="0 0 200 260">
      <defs>
        <linearGradient id="bG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="42%" stop-color="${sw.col}"/>
          <stop offset="100%" stop-color="${glow}"/>
        </linearGradient>
        <radialGradient id="auraG" cx="50%" cy="46%" r="50%">
          <stop offset="0%" stop-color="${glow}" stop-opacity="${lv >= 20 ? 0.6 : lv >= 10 ? 0.38 : 0.2}"/>
          <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="100" cy="116" r="${lv >= 20 ? 96 : 78}" fill="url(#auraG)"/>
      ${ring}${sparks}
      ${familyBlade(sw.shape, lv, glow)}
      ${sw.shape !== "scythe" ? `
        ${showGuard ? `<rect x="66" y="176" width="68" height="12" rx="6" fill="${lv >= 15 ? "#facc15" : "#475569"}" stroke="#0f172a" stroke-width="2"/>` : ""}
        <rect x="93" y="186" width="14" height="44" rx="4" fill="#78350f" stroke="#451a03" stroke-width="2"/>
        <circle cx="100" cy="235" r="9" fill="${lv >= 10 ? "#facc15" : "#94a3b8"}" stroke="#0f172a" stroke-width="2"/>
      ` : ""}
    </svg>
  `;
}

export function flashSwordStage(el, type) {
  el.classList.remove("fx-ok", "fx-fail");
  void el.offsetWidth;
  el.classList.add(type === "ok" ? "fx-ok" : "fx-fail");
}
