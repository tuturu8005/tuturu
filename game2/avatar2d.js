// 3D 아바타 설정(style, species, color)을 2D 카툰 SD 일러스트(SVG)로 변환
export function renderAvatarSVG(cfg = {}, mood = 'idle') {
  const style = cfg.style || 'round';
  const species = cfg.species || 'bear';
  const color = cfg.color || '#ef4444';
  const isRound = style === 'round';
  const rHead = isRound ? 26 : 8;
  const rBody = isRound ? 14 : 4;

  let ears = '';
  let frontFeature = '';
  let topDeco = '';

  if (species === 'bear') {
    ears = isRound
      ? `<circle cx="24" cy="24" r="10" fill="${color}" stroke="#18181b" stroke-width="3.5"/>
         <circle cx="24" cy="24" r="5" fill="#fff7ed"/>
         <circle cx="76" cy="24" r="10" fill="${color}" stroke="#18181b" stroke-width="3.5"/>
         <circle cx="76" cy="24" r="5" fill="#fff7ed"/>`
      : `<rect x="16" y="15" width="16" height="16" rx="3" fill="${color}" stroke="#18181b" stroke-width="3.5"/>
         <rect x="68" y="15" width="16" height="16" rx="3" fill="${color}" stroke="#18181b" stroke-width="3.5"/>`;
    frontFeature = `<ellipse cx="50" cy="57" rx="11" ry="7.5" fill="#fff7ed" stroke="#18181b" stroke-width="2.5"/>
                    <ellipse cx="50" cy="54" rx="4.5" ry="3" fill="#18181b"/>`;
  } else if (species === 'rabbit') {
    const rx = isRound ? 7 : 3;
    ears = `<rect x="27" y="4" width="14" height="30" rx="${rx}" fill="${color}" stroke="#18181b" stroke-width="3.5"/>
            <rect x="31" y="10" width="6" height="18" rx="3" fill="#fda4af"/>
            <rect x="59" y="4" width="14" height="30" rx="${rx}" fill="${color}" stroke="#18181b" stroke-width="3.5"/>
            <rect x="63" y="10" width="6" height="18" rx="3" fill="#fda4af"/>`;
    frontFeature = `<ellipse cx="50" cy="55" rx="4" ry="3" fill="#fb7185"/>`;
  } else if (species === 'cat') {
    ears = `<polygon points="20,40 24,14 42,28" fill="${color}" stroke="#18181b" stroke-width="3.5" stroke-linejoin="round"/>
            <polygon points="80,40 76,14 58,28" fill="${color}" stroke="#18181b" stroke-width="3.5" stroke-linejoin="round"/>
            <polygon points="24,35 26,21 37,29" fill="#fda4af"/>
            <polygon points="76,35 74,21 63,29" fill="#fda4af"/>`;
    frontFeature = `<polygon points="46,53 54,53 50,57" fill="#fb7185"/>
                    <line x1="16" y1="53" x2="29" y2="55" stroke="#18181b" stroke-width="2.2"/>
                    <line x1="16" y1="59" x2="29" y2="58" stroke="#18181b" stroke-width="2.2"/>
                    <line x1="84" y1="53" x2="71" y2="55" stroke="#18181b" stroke-width="2.2"/>
                    <line x1="84" y1="59" x2="71" y2="58" stroke="#18181b" stroke-width="2.2"/>`;
  } else if (species === 'dino') {
    topDeco = `<polygon points="43,22 50,9 57,22" fill="#facc15" stroke="#18181b" stroke-width="3" stroke-linejoin="round"/>`;
    frontFeature = `<rect x="33" y="52" width="34" height="14" rx="6" fill="${color}" stroke="#18181b" stroke-width="2.8"/>
                    <polygon points="39,65 42,71 45,65" fill="#fff" stroke="#18181b" stroke-width="1.5"/>
                    <polygon points="55,65 58,71 61,65" fill="#fff" stroke="#18181b" stroke-width="1.5"/>`;
  } else if (species === 'whale') {
    topDeco = `<path d="M50 22 V11 M50 11 Q42 5 37 11 M50 11 Q58 5 63 11" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>`;
    frontFeature = `<path d="M22 56 Q50 70 78 56 L78 65 Q50 76 22 65 Z" fill="#fff7ed" stroke="#18181b" stroke-width="2"/>`;
  } else if (species === 'bird') {
    topDeco = `<path d="M46 22 Q43 10 49 14 Q53 7 56 22" fill="${color}" stroke="#18181b" stroke-width="3"/>`;
    frontFeature = `<polygon points="43,53 57,53 50,64" fill="#fb923c" stroke="#18181b" stroke-width="2.5" stroke-linejoin="round"/>`;
  }

  let eyes = '';
  if (mood === 'happy') {
    eyes = `<path d="M32 47 Q38 40 44 47" fill="none" stroke="#18181b" stroke-width="3.8" stroke-linecap="round"/>
            <path d="M56 47 Q62 40 68 47" fill="none" stroke="#18181b" stroke-width="3.8" stroke-linecap="round"/>`;
  } else if (mood === 'sad') {
    eyes = `<path d="M33 43 L43 51 M43 43 L33 51" stroke="#18181b" stroke-width="3.5" stroke-linecap="round"/>
            <path d="M57 43 L67 51 M67 43 L57 51" stroke="#18181b" stroke-width="3.5" stroke-linecap="round"/>`;
  } else {
    eyes = `<circle cx="38" cy="46" r="4.8" fill="#18181b"/>
            <circle cx="39.6" cy="44.2" r="1.7" fill="#ffffff"/>
            <circle cx="62" cy="46" r="4.8" fill="#18181b"/>
            <circle cx="63.6" cy="44.2" r="1.7" fill="#ffffff"/>`;
  }

  return `
    <svg viewBox="0 0 100 100" class="avatar-2d-svg" aria-hidden="true">
      ${ears}
      ${topDeco}
      <rect x="27" y="68" width="46" height="27" rx="${rBody}" fill="${color}" stroke="#18181b" stroke-width="3.5"/>
      <ellipse cx="50" cy="83" rx="13" ry="10" fill="#fff7ed"/>
      <rect x="19" y="21" width="62" height="51" rx="${rHead}" fill="${color}" stroke="#18181b" stroke-width="3.8"/>
      <ellipse cx="29" cy="54" rx="5.5" ry="3.2" fill="#fda4af" opacity="0.85"/>
      <ellipse cx="71" cy="54" rx="5.5" ry="3.2" fill="#fda4af" opacity="0.85"/>
      ${eyes}
      ${frontFeature}
    </svg>
  `;
}
