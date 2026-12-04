import { getSwordInfo, getSwordTier } from "./sword-data.js";

// 검 종류별 칼날 SVG 형태
function bladePath(shape, col, glow) {
  const g = glow || col;
  const map = {
    club: `<path d="M90,192 L82,62 Q100,44 118,62 L110,192 Z" fill="url(#bG)" stroke="#451a03" stroke-width="3"/>
           <circle cx="93" cy="86" r="5" fill="#78350f"/><circle cx="108" cy="116" r="4" fill="#78350f"/>`,
    knife: `<path d="M84,180 L84,56 L124,56 L124,148 Q124,176 96,180 Z" fill="url(#bG)" stroke="#f8fafc" stroke-width="2"/>
            <circle cx="112" cy="70" r="5" fill="#0f172a"/>`,
    sashimi: `<path d="M93,182 L93,34 Q112,48 111,182 Z" fill="url(#bG)" stroke="#fff" stroke-width="2"/>`,
    dagger: `<polygon points="100,48 118,120 110,180 90,180 82,120" fill="url(#bG)" stroke="#e2e8f0" stroke-width="2"/>`,
    straight: `<polygon points="100,28 114,56 112,182 88,182 86,56" fill="url(#bG)" stroke="#f8fafc" stroke-width="2"/>`,
    rapier: `<polygon points="100,18 106,182 94,182" fill="url(#bG)" stroke="#fff" stroke-width="1.5"/>
             <path d="M74,182 Q100,158 126,182" fill="none" stroke="#facc15" stroke-width="4"/>`,
    scimitar: `<path d="M92,182 Q72,100 124,28 Q108,108 112,182 Z" fill="url(#bG)" stroke="#fff" stroke-width="2"/>`,
    dao: `<path d="M92,182 L88,92 Q86,42 130,30 Q124,96 112,182 Z" fill="url(#bG)" stroke="#fff" stroke-width="2"/>`,
    trident: `<rect x="95" y="42" width="10" height="145" fill="url(#bG)"/>
              <polygon points="100,14 110,46 90,46" fill="url(#bG)"/>
              <path d="M98,110 Q66,105 66,48 L75,62 Q76,94 98,96 Z" fill="url(#bG)"/>
              <path d="M102,110 Q134,105 134,48 L125,62 Q124,94 102,96 Z" fill="url(#bG)"/>`,
    broad: `<polygon points="100,18 124,52 120,182 80,182 76,52" fill="url(#bG)" stroke="#fff" stroke-width="2"/>`,
    flame: `<path d="M100,16 L116,44 L106,62 L124,90 L108,114 L122,146 L114,182 L86,182 L78,146 L92,114 L76,90 L94,62 L84,44 Z" fill="url(#bG)" stroke="#fef08a" stroke-width="2"/>`,
    lightning: `<polygon points="106,16 78,86 102,86 82,148 106,148 92,182 114,182 126,124 102,124 122,66 98,66" fill="url(#bG)" stroke="#fff" stroke-width="2"/>`,
    crystal: `<polygon points="100,16 122,64 110,104 120,148 110,182 90,182 80,148 90,104 78,64" fill="url(#bG)" stroke="#ecfeff" stroke-width="2"/>`,
    rune: `<polygon points="100,16 120,50 116,182 84,182 80,50" fill="url(#bG)" stroke="#f5d0fe" stroke-width="2"/>
           <path d="M100,56 L108,74 L100,92 L92,74 Z M100,110 L108,128 L100,146 L92,128 Z" fill="#fff" opacity="0.85"/>`,
    saber: `<rect x="91" y="18" width="18" height="164" rx="9" fill="${g}" opacity="0.5"/>
            <rect x="95" y="22" width="10" height="160" rx="5" fill="#ffffff"/>`,
    katana: `<path d="M96,182 Q92,98 114,18 Q106,102 108,182 Z" fill="url(#bG)" stroke="#fff" stroke-width="1.8"/>`,
    dragon: `<path d="M100,14 L126,56 L112,72 L132,118 L112,134 L120,182 L80,182 L88,134 L68,118 L88,72 L74,56 Z" fill="url(#bG)" stroke="#fff" stroke-width="2"/>`,
    scythe: `<rect x="96" y="34" width="8" height="200" fill="#334155"/>
             <path d="M98,34 Q168,26 164,108 Q138,68 98,66 Z" fill="url(#bG)" stroke="#fecdd3" stroke-width="2"/>`,
    holy: `<polygon points="100,12 118,48 114,182 86,182 82,48" fill="url(#bG)" stroke="#fff" stroke-width="2.2"/>
           <path d="M56,174 Q100,142 144,174 L132,188 Q100,166 68,188 Z" fill="#facc15"/>`,
    solar: `<circle cx="100" cy="176" r="24" fill="${g}" opacity="0.45"/>
            <polygon points="100,10 124,52 116,180 84,180 76,52" fill="url(#bG)" stroke="#fef08a" stroke-width="2.4"/>
            <circle cx="100" cy="176" r="10" fill="#fef08a"/>`,
    nebula: `<polygon points="100,12 122,56 112,182 88,182 78,56" fill="url(#bG)" stroke="#e0e7ff" stroke-width="2"/>
             <ellipse cx="100" cy="96" rx="44" ry="12" fill="none" stroke="${g}" stroke-width="3" transform="rotate(-24 100 96)"/>`,
    rift: `<polygon points="100,12 126,56 106,100 124,142 112,182 88,182 76,142 94,100 74,56" fill="url(#bG)" stroke="#fae8ff" stroke-width="2"/>`,
    void: `<circle cx="100" cy="96" r="34" fill="#020617" stroke="${g}" stroke-width="3.5"/>
           <polygon points="100,10 116,54 112,182 88,182 84,54" fill="url(#bG)" stroke="#f5d0fe" stroke-width="2"/>`,
    genesis: `<circle cx="100" cy="95" r="52" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="6 5" opacity="0.75"/>
              <path d="M46,162 Q100,120 154,162 L138,186 Q100,156 62,186 Z" fill="#fde047"/>
              <polygon points="100,6 126,48 118,180 82,180 74,48" fill="url(#bG)" stroke="#fff" stroke-width="2.6"/>`
  };
  return map[shape] || map.straight;
}

export function renderSwordStage(el, lv) {
  const sw = getSwordInfo(lv);
  const tier = getSwordTier(lv);
  const glow = sw.glow || "#64748b";
  const showGuard = sw.shape !== "club" && sw.shape !== "knife" && sw.shape !== "scythe";
  const sparks = lv >= 10
    ? Array.from({ length: lv >= 20 ? 10 : 6 }, (_, i) => {
        const cx = 36 + ((i * 37) % 128), cy = 28 + ((i * 53) % 165);
        return `<circle cx="${cx}" cy="${cy}" r="${lv >= 25 ? 3.2 : 2.2}" fill="${i % 2 ? "#fff" : glow}" opacity="0.85"/>`;
      }).join("")
    : "";

  el.innerHTML = `
    <span class="sword-tier-tag" style="color:${sw.glow || "#cbd5e1"}">${tier.label} · +${sw.lv}</span>
    <svg class="sword-svg" viewBox="0 0 200 260">
      <defs>
        <linearGradient id="bG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="45%" stop-color="${sw.col}"/>
          <stop offset="100%" stop-color="${glow}"/>
        </linearGradient>
        <radialGradient id="auraG" cx="50%" cy="46%" r="50%">
          <stop offset="0%" stop-color="${glow}" stop-opacity="${lv >= 20 ? 0.55 : lv >= 10 ? 0.35 : 0.14}"/>
          <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="100" cy="118" r="${lv >= 20 ? 94 : 76}" fill="url(#auraG)"/>
      ${sparks}
      ${bladePath(sw.shape, sw.col, sw.glow)}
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
