import sharp from 'sharp';

const ICONS = {
  safety: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  storm: '<path d="M7 16.5a4 4 0 0 1-.6-7.95A5.5 5.5 0 0 1 17 7.5a4 4 0 0 1 .5 8"/><path d="M12.5 12l-2.5 4.5h4L11.5 21"/>',
  flood: '<path d="M2 8c2 0 2-1.6 4-1.6S8 8 10 8s2-1.6 4-1.6S16 8 18 8s2-1.6 4-1.6"/><path d="M2 13c2 0 2-1.6 4-1.6S8 13 10 13s2-1.6 4-1.6S16 13 18 13s2-1.6 4-1.6"/><path d="M2 18c2 0 2-1.6 4-1.6S8 18 10 18s2-1.6 4-1.6S16 18 18 18s2-1.6 4-1.6"/>',
  radio: '<rect x="4" y="9" width="16" height="12" rx="2"/><path d="M8 9l9-5"/><circle cx="9" cy="15" r="2.5"/><path d="M14 13h3M14 16h3"/>',
  rescue: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M5.6 5.6l3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6"/>',
  firstaid: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 7.5v9M7.5 12h9"/>',
  reference: '<path d="M4 19.5V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14"/><path d="M8 7h8M8 11h6"/>',
  navigation: '<circle cx="12" cy="12" r="9.5"/><path d="M15.8 8.2l-2.1 5.5-5.5 2.1 2.1-5.5z"/>',
  equipment: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.4-3.4a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  contacts: '<path d="M5 3.5h3.5l2 5-2.5 1.6a11 11 0 0 0 5.9 5.9l1.6-2.5 5 2V19a2 2 0 0 1-2 2A17 17 0 0 1 3 5.5a2 2 0 0 1 2-2z"/>',
};

import fsSync from 'node:fs';

const TABLER = 'node_modules/@tabler/icons/icons/outline';
const CUSTOM = {
  chainsaw: '<rect x="2.5" y="9" width="8" height="7" rx="1.5"/><path d="M4.5 9V6.5A1.5 1.5 0 0 1 6 5h2.5A1.5 1.5 0 0 1 10 6.5V9"/><path d="M10.5 10.5h9.5a2 2 0 0 1 0 4h-9.5"/><path d="M12.5 12.5h6" stroke-dasharray="1 1.5"/><path d="M4.5 16v2.5h4V16"/>',
  shoring: '<path d="M6 3v18"/><path d="M6 7l13 14"/><path d="M6 13l6.5 8"/><path d="M3 21h18"/><path d="M9 3v4"/>',
  confined: '<path d="M2 7h5M17 7h5"/><path d="M7 7v14M17 7v14"/><path d="M10 4v17M14 4v17"/><path d="M10 9h4M10 13h4M10 17h4"/><path d="M7 21h10"/>',
  knot: '<path d="M12 12c5-2.5 5.5-8.5 0-9s-5 6.5 0 9 5.5 8.5 0 9-5-6.5 0-9z"/><path d="M8.4 4.5L3 2M15.6 19.5L21 22"/>',
  stretcher: '<circle cx="6.5" cy="10" r="2"/><path d="M9.5 11.5h9a1.5 1.5 0 0 1 0 3h-9"/><path d="M2 14.5h20"/><path d="M6 14.5v4M18 14.5v4"/><path d="M4.5 18.5h3M16.5 18.5h3"/>',
};
export function iconSvg(name) {
  if (CUSTOM[name]) return CUSTOM[name];
  const raw = fsSync.readFileSync(`${TABLER}/${name}.svg`, 'utf8');
  return raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<path stroke="none"[^>]*\/>/, '');
}

export async function cover(iconName, colour, file) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${colour}" stop-opacity=".78"/><stop offset="1" stop-color="${colour}"/></linearGradient></defs>
  <rect width="1200" height="800" fill="#0b1520"/><rect width="1200" height="800" fill="url(#g)"/>
  <g transform="translate(800 190) scale(10.8)" fill="none" stroke="#ffffff" opacity=".92" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICONS[iconName] || iconSvg(iconName)}</g>
  </svg>`;
  await sharp(Buffer.from(svg)).jpeg({ quality: 86 }).toFile(file);
}

const label = (x, y, text, opts = '') => {
  const base = { 'font-family': 'Liberation Sans', 'font-size': '26', fill: '#1f2937' };
  for (const [, k, v] of opts.matchAll(/([\w-]+)="([^"]*)"/g)) base[k] = v;
  return `<text x="${x}" y="${y}" ${Object.entries(base).map(([k, v]) => `${k}="${v}"`).join(' ')}>${text}</text>`;
};

export async function treeDiagram(file) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="760" viewBox="0 0 1200 760">
  <rect width="1200" height="760" fill="#ffffff"/>
  <text x="600" y="56" text-anchor="middle" font-family="Liberation Sans" font-weight="700" font-size="34" fill="#111827">Felling exclusion zone</text>
  <ellipse cx="600" cy="560" rx="520" ry="140" fill="#fde68a" fill-opacity=".45" stroke="#b45309" stroke-width="4" stroke-dasharray="18 12"/>
  <line x1="40" y1="560" x2="1160" y2="560" stroke="#6b7280" stroke-width="3"/>
  <rect x="588" y="330" width="24" height="230" fill="#7c4a1e"/>
  <circle cx="600" cy="280" r="95" fill="#3f7d3a"/><circle cx="545" cy="320" r="60" fill="#4b8f45"/><circle cx="655" cy="320" r="60" fill="#4b8f45"/>
  <line x1="700" y1="185" x2="700" y2="560" stroke="#111827" stroke-width="3" marker-start="url(#a)" marker-end="url(#a)"/>
  <defs><marker id="a" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#111827"/></marker></defs>
  ${label(715, 380, 'H = tree height')}
  <line x1="600" y1="600" x2="1120" y2="600" stroke="#b45309" stroke-width="3" marker-start="url(#a)" marker-end="url(#a)"/>
  ${label(860, 640, 'At least 2 × H', 'text-anchor="middle" font-weight="700" fill="#92400e"')}
  ${label(600, 730, 'Keep everyone not involved in the cut outside the zone', 'text-anchor="middle"')}
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file);
}

export async function roofDiagram(file) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="760" viewBox="0 0 1200 760">
  <defs><marker id="m" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" fill="#111827"/></marker></defs>
  <rect width="1200" height="760" fill="#ffffff"/>
  ${label(600, 60, 'Temporary roof cover', 'text-anchor="middle" font-weight="700" font-size="40" fill="#111827"')}
  <rect x="300" y="420" width="600" height="240" fill="#e5e7eb" stroke="#6b7280" stroke-width="3"/>
  <path d="M260 430 L600 210 L940 430 Z" fill="#9ca3af" stroke="#4b5563" stroke-width="3"/>
  <path d="M430 320 L600 210 L790 333 L790 370 L430 370 Z" fill="#2563eb" fill-opacity=".9" stroke="#1e3a8a" stroke-width="3"/>
  <path d="M430 370 L430 640 M790 370 L790 640" stroke="#92400e" stroke-width="5" stroke-dasharray="12 9"/>
  <rect x="398" y="636" width="64" height="32" rx="6" fill="#a16207"/><rect x="758" y="636" width="64" height="32" rx="6" fill="#a16207"/>
  <line x1="300" y1="160" x2="585" y2="214" stroke="#111827" stroke-width="2.5" marker-end="url(#m)"/>
  ${label(90, 150, 'Tarp runs over the ridge', 'font-size="34"')}
  <line x1="960" y1="260" x2="770" y2="320" stroke="#111827" stroke-width="2.5" marker-end="url(#m)"/>
  ${label(870, 220, 'Overlap past', 'font-size="34"')}${label(870, 258, 'the damage', 'font-size="34"')}
  ${label(600, 730, 'Ropes tied off to weights or anchor points', 'text-anchor="middle" font-size="34"')}
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file);
}

export async function gridDiagram(file) {
  const x0 = 140, y0 = 640, cell = 260;
  let lines = '';
  for (let i = 0; i <= 3; i++) {
    lines += `<line x1="${x0 + i * cell}" y1="${y0 - 2 * cell}" x2="${x0 + i * cell}" y2="${y0}" stroke="#2563eb" stroke-width="3"/>`;
    lines += `<text x="${x0 + i * cell}" y="${y0 + 40}" text-anchor="middle" font-family="Liberation Sans" font-size="28" fill="#1e3a8a">${34 + i}</text>`;
  }
  for (let j = 0; j <= 2; j++) {
    lines += `<line x1="${x0}" y1="${y0 - j * cell}" x2="${x0 + 3 * cell}" y2="${y0 - j * cell}" stroke="#2563eb" stroke-width="3"/>`;
    lines += `<text x="${x0 - 20}" y="${y0 - j * cell + 10}" text-anchor="end" font-family="Liberation Sans" font-size="28" fill="#1e3a8a">${61 + j}</text>`;
  }
  const px = x0 + 1.5 * cell, py = y0 - 0.8 * cell;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="760" viewBox="0 0 1100 760">
  <rect width="1100" height="760" fill="#ffffff"/>
  <text x="550" y="60" text-anchor="middle" font-family="Liberation Sans" font-weight="700" font-size="34" fill="#111827">Six-figure grid reference 355 618</text>
  ${lines}
  <line x1="${px}" y1="${y0}" x2="${px}" y2="${py}" stroke="#c2410c" stroke-width="3" stroke-dasharray="10 8"/>
  <line x1="${x0}" y1="${py}" x2="${px}" y2="${py}" stroke="#c2410c" stroke-width="3" stroke-dasharray="10 8"/>
  <circle cx="${px}" cy="${py}" r="14" fill="#c2410c"/>
  ${label(px + 24, py - 18, 'Incident location', 'font-weight="700"')}
  ${label(px + 8, y0 + 80, 'Easting 35 + 5 tenths = 355', 'text-anchor="middle"')}
  ${label(x0 + 10, py - 18, 'Northing 61 + 8 tenths = 618')}
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file);
}

export async function compassDiagram(file) {
  let ticks = '';
  for (let d = 0; d < 360; d += 10) {
    const r1 = d % 90 === 0 ? 250 : d % 30 === 0 ? 268 : 280, r2 = 300, a = (d - 90) * Math.PI / 180;
    ticks += `<line x1="${400 + r1 * Math.cos(a)}" y1="${400 + r1 * Math.sin(a)}" x2="${400 + r2 * Math.cos(a)}" y2="${400 + r2 * Math.sin(a)}" stroke="#334155" stroke-width="${d % 90 === 0 ? 5 : 2.5}"/>`;
    if (d % 30 === 0 && d % 90 !== 0) ticks += `<text x="${400 + 228 * Math.cos(a)}" y="${410 + 228 * Math.sin(a)}" text-anchor="middle" font-family="Liberation Sans" font-size="26" fill="#475569">${d}</text>`;
  }
  const card = [['N', 0], ['E', 90], ['S', 180], ['W', 270]].map(([t, d]) => { const a = (d - 90) * Math.PI / 180; return `<text x="${400 + 205 * Math.cos(a)}" y="${414 + 205 * Math.sin(a)}" text-anchor="middle" font-family="Liberation Sans" font-weight="700" font-size="40" fill="${t === 'N' ? '#c2410c' : '#111827'}">${t}</text>`; }).join('');
  const b = (45 - 90) * Math.PI / 180;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="860" viewBox="0 0 800 860">
  <rect width="800" height="860" fill="#ffffff"/>
  <circle cx="400" cy="400" r="300" fill="#f8fafc" stroke="#334155" stroke-width="4"/>${ticks}${card}
  <line x1="400" y1="400" x2="${400 + 290 * Math.cos(b)}" y2="${400 + 290 * Math.sin(b)}" stroke="#c2410c" stroke-width="6" stroke-linecap="round"/>
  <circle cx="400" cy="400" r="10" fill="#111827"/>
  <text x="400" y="790" text-anchor="middle" font-family="Liberation Sans" font-size="32" fill="#111827">Bearing 045°: measured clockwise from north</text>
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file);
}

export async function sandbagDiagram(file) {
  let bags = '';
  const w = 150, h = 56;
  for (let row = 0; row < 4; row++) {
    const count = 6 - row, offset = row * (w / 2) + 160;
    for (let i = 0; i < count; i++) bags += `<rect x="${offset + i * w}" y="${560 - (row + 1) * h}" width="${w - 6}" height="${h - 6}" rx="22" fill="#d6b77a" stroke="#8a6a2f" stroke-width="3"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700" viewBox="0 0 1200 700">
  <rect width="1200" height="700" fill="#ffffff"/>
  <text x="600" y="70" text-anchor="middle" font-family="Liberation Sans" font-weight="700" font-size="40" fill="#111827">Sandbag wall: overlap like brickwork</text>
  <rect x="0" y="560" width="1200" height="12" fill="#6b7280"/>
  <rect x="0" y="430" width="150" height="130" fill="#93c5fd" fill-opacity=".7"/><text x="75" y="510" text-anchor="middle" font-family="Liberation Sans" font-size="30" fill="#1e3a8a">Water</text>
  ${bags}
  <text x="600" y="640" text-anchor="middle" font-family="Liberation Sans" font-size="32" fill="#111827">Wider at the base. Folded ends face the water.</text>
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file);
}

export async function roofTermsDiagram(file) {
  const L = (x, y, t, a = 'start') => `<text x="${x}" y="${y}" text-anchor="${a}" font-family="Liberation Sans" font-size="30" font-weight="700" fill="#111827">${t}</text>`;
  const arrow = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#c2410c" stroke-width="3" marker-end="url(#ar)"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="760" viewBox="0 0 1200 760">
  <defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#c2410c"/></marker></defs>
  <rect width="1200" height="760" fill="#fff"/>
  <text x="600" y="58" text-anchor="middle" font-family="Liberation Sans" font-size="38" font-weight="700" fill="#111827">Roof terms</text>
  <path d="M330 300 L600 150 L870 300 Z" fill="#e5e7eb" stroke="#4b5563" stroke-width="4"/>
  <path d="M290 322 L600 150 L910 322" fill="none" stroke="#7c2d12" stroke-width="10" stroke-linejoin="round"/>
  <rect x="270" y="322" width="660" height="22" fill="#9ca3af"/>
  <rect x="270" y="344" width="660" height="18" rx="6" fill="#64748b"/>
  <rect x="340" y="362" width="520" height="290" fill="#f3f4f6" stroke="#6b7280" stroke-width="3"/>
  <rect x="560" y="520" width="80" height="132" fill="#cbd5e1"/>
  ${L(640, 128, 'Ridge')}${arrow(635, 120, 606, 148)}
  ${L(80, 250, 'Barge board')}${arrow(250, 258, 395, 252)}
  ${L(470, 270, 'Gable', 'middle')}
  ${L(960, 330, 'Fascia')}${arrow(955, 323, 932, 333)}
  ${L(960, 400, 'Gutter')}${arrow(955, 392, 932, 356)}
  ${L(80, 420, 'Eave')}${arrow(160, 410, 268, 335)}
  ${L(600, 720, 'Rafters and purlins sit under the roof sheeting or tiles', 'middle').replace('font-weight="700"', 'font-weight="400"')}
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file);
}

export async function iconFile(name, file) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${iconSvg(name)}</svg>\n`;
  await fsSync.promises.writeFile(file, svg);
}
