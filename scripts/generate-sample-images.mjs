// 生成示例占位图片（原创抽象氛围插画），用于开发与测试。
// 输出：
//   public/images/memories/<YYYY-MM-DD>/<name>.jpg
//   public/images/avatars/a.jpg, b.jpg
//   public/images/cover/cover.jpg
// 运行：node scripts/generate-sample-images.mjs
// 注意：这些只是占位图，正式使用时请替换为你们自己的照片。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '..', 'public', 'images');

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const svgWrap = (w, h, defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>${defs}</defs>${body}</svg>`;

function grainFilter(id) {
  return `<filter id="${id}" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/>
    <feColorMatrix type="saturate" values="0" in="n" result="g"/>
    <feComponentTransfer in="g"><feFuncA type="linear" slope="0.06"/></feComponentTransfer>
    <feBlend in="SourceGraphic" mode="overlay"/>
  </filter>`;
}

function stars(w, h, count, seed, maxY = 0.75) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = (r() * w).toFixed(1);
    const y = (r() * h * maxY).toFixed(1);
    const rad = (r() * 2 + 0.6).toFixed(2);
    const op = (0.35 + r() * 0.65).toFixed(2);
    out += `<circle cx="${x}" cy="${y}" r="${rad}" fill="#fff" opacity="${op}"/>`;
  }
  return out;
}

function hills(w, h, baseY, amp, color, seed, steps = 60) {
  const r = rng(seed);
  const p1 = r() * 6.28;
  const p2 = r() * 6.28;
  let d = `M0 ${h} L0 ${baseY}`;
  for (let i = 1; i <= steps; i++) {
    const x = (w * i) / steps;
    const y = baseY + Math.sin((i / steps) * Math.PI * 3 + p1) * amp + Math.sin((i / steps) * Math.PI * 7 + p2) * amp * 0.35;
    d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  d += ` L${w} ${h} Z`;
  return `<path d="${d}" fill="${color}"/>`;
}

// ---------- 场景 ----------

function sceneSunset(w, h, seed) {
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a2a4a"/><stop offset="0.5" stop-color="#e27884"/><stop offset="1" stop-color="#f6a278"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.62" cy="0.58" r="0.35">
      <stop offset="0" stop-color="#ffd696" stop-opacity="0.95"/><stop offset="1" stop-color="#ffd696" stop-opacity="0"/>
    </radialGradient>${grainFilter('grain')}`;
  const r = Math.min(w, h) * 0.07;
  const body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    <circle cx="${w * 0.62}" cy="${h * 0.58}" r="${r}" fill="#ffe2b0"/>
    ${hills(w, h, h * 0.82, h * 0.04, '#483046', seed)}
    ${hills(w, h, h * 0.92, h * 0.035, '#2c1e30', seed + 3)}
    <rect width="${w}" height="${h}" fill="#000" opacity="0" filter="url(#grain)"/>`;
  return svgWrap(w, h, defs, body);
}

function sceneSea(w, h, seed) {
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#243a60"/><stop offset="0.55" stop-color="#7896b0"/><stop offset="1" stop-color="#e2a480"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.58" r="0.3">
      <stop offset="0" stop-color="#ffdcae" stop-opacity="0.9"/><stop offset="1" stop-color="#ffdcae" stop-opacity="0"/>
    </radialGradient>${grainFilter('grain')}`;
  const horizon = h * 0.58;
  let glints = '';
  for (let i = 0; i < 34; i++) {
    const t = i / 34;
    const y = horizon + (h - horizon) * Math.pow(t, 1.7);
    const span = w * (0.03 + t * 0.16);
    const cx = w * 0.5 + Math.sin(i * 2.1 + seed) * w * 0.02;
    glints += `<rect x="${(cx - span / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${span.toFixed(1)}" height="${Math.max(1.5, h * 0.003).toFixed(1)}" fill="#ffdcb4" opacity="${(0.25 + t * 0.5).toFixed(2)}" rx="1"/>`;
  }
  const body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    <rect x="0" y="${horizon}" width="${w}" height="${h - horizon}" fill="#3a5676"/>
    ${glints}
    ${hills(w, h, horizon + 2, 4, '#283a52', seed, 30)}
    <rect width="${w}" height="${h}" fill="#000" opacity="0" filter="url(#grain)"/>`;
  return svgWrap(w, h, defs, body);
}

function sceneNight(w, h, seed) {
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#10122e"/><stop offset="0.55" stop-color="#222048"/><stop offset="1" stop-color="#423868"/>
    </linearGradient>
    <radialGradient id="moonGlow" cx="0.72" cy="0.24" r="0.28">
      <stop offset="0" stop-color="#dce2ff" stop-opacity="0.75"/><stop offset="1" stop-color="#dce2ff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="lampGlow" cx="0.3" cy="0.79" r="0.22">
      <stop offset="0" stop-color="#ffc478" stop-opacity="0.7"/><stop offset="1" stop-color="#ffc478" stop-opacity="0"/>
    </radialGradient>${grainFilter('grain')}`;
  const r = Math.min(w, h) * 0.055;
  const body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>
    ${stars(w, h, 220, seed, 0.75)}
    <rect width="${w}" height="${h}" fill="url(#moonGlow)"/>
    <circle cx="${w * 0.72}" cy="${h * 0.24}" r="${r}" fill="#eef0ff"/>
    <circle cx="${w * 0.72 - r * 0.9}" cy="${h * 0.24 - r * 0.8}" r="${r * 0.85}" fill="#16163a"/>
    ${hills(w, h, h * 0.86, h * 0.05, '#141226', seed)}
    <rect width="${w}" height="${h}" fill="url(#lampGlow)"/>
    <rect x="${w * 0.28}" y="${h * 0.78}" width="${w * 0.06}" height="${h * 0.06}" fill="#1e1a2c"/>
    <rect x="${w * 0.292}" y="${h * 0.798}" width="${w * 0.036}" height="${h * 0.03}" fill="#ffc478"/>
    <rect width="${w}" height="${h}" fill="#000" opacity="0" filter="url(#grain)"/>`;
  return svgWrap(w, h, defs, body);
}

function sceneSnow(w, h, seed) {
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#7888a8"/><stop offset="0.55" stop-color="#a8b2c8"/><stop offset="1" stop-color="#d6dae4"/>
    </linearGradient>${grainFilter('grain')}`;
  const r = rng(seed);
  let flakes = '';
  for (let i = 0; i < 320; i++) {
    const rad = r() * 3.2 + 0.8;
    flakes += `<circle cx="${(r() * w).toFixed(1)}" cy="${(r() * h).toFixed(1)}" r="${rad.toFixed(2)}" fill="#fff" opacity="${(0.4 + r() * 0.55).toFixed(2)}"/>`;
  }
  const cw = Math.min(w, h) * 0.16;
  const ch = Math.min(w, h) * 0.15;
  const cx = w * 0.5;
  const cy = h * 0.68;
  const body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>
    ${flakes}
    <rect x="${cx - cw}" y="${cy - ch}" width="${cw * 2}" height="${ch * 2}" rx="${cw * 0.5}" fill="#f4eee6"/>
    <ellipse cx="${cx}" cy="${cy - ch * 0.7}" rx="${cw * 0.78}" ry="${ch * 0.33}" fill="#604234"/>
    <rect x="${cx + cw * 0.85}" y="${cy - ch * 0.35}" width="${cw * 0.6}" height="${ch * 0.8}" rx="${cw * 0.25}" fill="none" stroke="#f4eee6" stroke-width="${cw * 0.16}"/>
    <path d="M${cx - cw * 0.45} ${cy - ch * 1.1} q${cw * 0.2} -${ch * 0.5} 0 -${ch * 0.8}" fill="none" stroke="#fff" stroke-width="${cw * 0.07}" stroke-linecap="round" opacity="0.8"/>
    <path d="M${cx + cw * 0.1} ${cy - ch * 1.1} q${cw * 0.2} -${ch * 0.5} 0 -${ch * 0.8}" fill="none" stroke="#fff" stroke-width="${cw * 0.07}" stroke-linecap="round" opacity="0.8"/>
    <rect width="${w}" height="${h}" fill="#000" opacity="0" filter="url(#grain)"/>`;
  return svgWrap(w, h, defs, body);
}

function sceneFireworks(w, h, seed) {
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#080a1e"/><stop offset="0.55" stop-color="#10102c"/><stop offset="1" stop-color="#221c40"/>
    </linearGradient>${grainFilter('grain')}`;
  const r = rng(seed);
  const bursts = [
    [w * 0.3, h * 0.3, Math.min(w, h) * 0.2, '#ffbe8c'],
    [w * 0.68, h * 0.24, Math.min(w, h) * 0.17, '#b4c8ff'],
    [w * 0.52, h * 0.52, Math.min(w, h) * 0.12, '#ffa0c8'],
  ];
  let body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>${stars(w, h, 130, seed, 0.8)}`;
  for (const [bx, by, baseR, col] of bursts) {
    body += `<circle cx="${bx}" cy="${by}" r="${baseR * 0.9}" fill="${col}" opacity="0.07"/>`;
    for (let i = 0; i < 80; i++) {
      const ang = r() * Math.PI * 2;
      const dist = baseR * (0.25 + r() * 0.75);
      const x = bx + Math.cos(ang) * dist;
      const y = by + Math.sin(ang) * dist + dist * 0.25;
      const rad = 1 + r() * 1.6;
      body += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(2)}" fill="${col}"/>`;
    }
  }
  body += `<rect x="0" y="${h * 0.82}" width="${w}" height="${h * 0.18}" fill="#0e0e26"/>`;
  for (let i = 0; i < 16; i++) {
    const y = h * 0.82 + i * h * 0.011;
    const x0 = w * (0.25 + r() * 0.12);
    body += `<rect x="${x0.toFixed(1)}" y="${y.toFixed(1)}" width="${(w * 0.35).toFixed(1)}" height="1.5" fill="#3c3870" opacity="0.6"/>`;
  }
  body += `<rect width="${w}" height="${h}" fill="#000" opacity="0" filter="url(#grain)"/>`;
  return svgWrap(w, h, defs, body);
}

function sceneWarm(w, h, seed) {
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a262e"/><stop offset="0.55" stop-color="#583a3c"/><stop offset="1" stop-color="#8c6052"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.42" r="0.42">
      <stop offset="0" stop-color="#ffbe78" stop-opacity="0.85"/><stop offset="1" stop-color="#ffbe78" stop-opacity="0"/>
    </radialGradient>${grainFilter('grain')}`;
  const cw = Math.min(w, h) * 0.3;
  const ch = Math.min(w, h) * 0.14;
  let candles = '';
  for (const i of [-1, 0, 1]) {
    const x = w * 0.5 + i * cw * 0.45;
    candles += `<rect x="${x - 2}" y="${h * 0.66 - ch * 0.55}" width="4" height="${ch * 0.55}" fill="#fff0dc"/>
      <ellipse cx="${x}" cy="${h * 0.66 - ch * 0.62}" rx="5" ry="7" fill="#ffd68c"/>`;
  }
  const body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    <rect x="${w * 0.5 - cw}" y="${h * 0.66}" width="${cw * 2}" height="${ch}" rx="${ch * 0.35}" fill="#f8e4d6"/>
    <rect x="${w * 0.5 - cw}" y="${h * 0.66 + ch * 0.45}" width="${cw * 2}" height="${ch * 0.17}" fill="#d6968c"/>
    ${candles}
    <rect width="${w}" height="${h}" fill="#000" opacity="0" filter="url(#grain)"/>`;
  return svgWrap(w, h, defs, body);
}

function scenePortrait(w, h, seed) {
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2c2e56"/><stop offset="0.55" stop-color="#785c7c"/><stop offset="1" stop-color="#c48c8c"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffc4aa" stop-opacity="0.55"/><stop offset="1" stop-color="#ffc4aa" stop-opacity="0"/>
    </radialGradient>${grainFilter('grain')}`;
  const base = h * 0.8;
  let people = '';
  for (const [cx, scale] of [[w * 0.38, 1], [w * 0.62, 0.94]]) {
    const headR = w * 0.1 * scale;
    const bodyW = w * 0.17 * scale;
    people += `<ellipse cx="${cx}" cy="${base - h * 0.36 + headR}" rx="${headR}" ry="${headR}" fill="#282036"/>
      <rect x="${cx - bodyW}" y="${base - h * 0.2}" width="${bodyW * 2}" height="${h * 0.36}" rx="${bodyW * 0.8}" fill="#282036"/>`;
  }
  const body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    ${people}
    ${hills(w, h, h * 0.86, h * 0.03, '#221c30', seed, 30)}
    <rect width="${w}" height="${h}" fill="#000" opacity="0" filter="url(#grain)"/>`;
  return svgWrap(w, h, defs, body);
}

function sceneSkyline(w, h, seed) {
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#463c60"/><stop offset="0.55" stop-color="#be7074"/><stop offset="1" stop-color="#eea87a"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.55" cy="0.66" r="0.3">
      <stop offset="0" stop-color="#ffd696" stop-opacity="0.95"/><stop offset="1" stop-color="#ffd696" stop-opacity="0"/>
    </radialGradient>${grainFilter('grain')}`;
  const r = rng(seed);
  let buildings = '';
  let x = 0;
  const groundY = h * 0.86;
  while (x < w) {
    const bw = w * (0.05 + r() * 0.07);
    const bh = h * (0.18 + r() * 0.3);
    const top = groundY - bh;
    buildings += `<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${(bh + 2).toFixed(1)}" fill="#30263e"/>`;
    for (let wy = top + 8; wy < groundY - 8; wy += 18) {
      for (let wx = x + 8; wx < x + bw - 8; wx += 14) {
        if (r() < 0.42) buildings += `<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="5" height="8" fill="#ffd696" opacity="0.85"/>`;
      }
    }
    x += bw + 2 + r() * 8;
  }
  const r2 = Math.min(w, h) * 0.06;
  const body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    <circle cx="${w * 0.55}" cy="${h * 0.66}" r="${r2}" fill="#ffe8be"/>
    ${buildings}
    <rect x="0" y="${groundY}" width="${w}" height="${h - groundY}" fill="#221c30"/>
    <rect width="${w}" height="${h}" fill="#000" opacity="0" filter="url(#grain)"/>`;
  return svgWrap(w, h, defs, body);
}

function sceneFootprints(w, h, seed) {
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2c3e62"/><stop offset="0.55" stop-color="#a8b0be"/><stop offset="1" stop-color="#d6a88c"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.3" cy="0.52" r="0.3">
      <stop offset="0" stop-color="#ffdcb4" stop-opacity="0.8"/><stop offset="1" stop-color="#ffdcb4" stop-opacity="0"/>
    </radialGradient>${grainFilter('grain')}`;
  const r = Math.min(w, h) * 0.035;
  let prints = '';
  for (let i = 0; i < 8; i++) {
    const t = i / 8;
    const cx = w * (0.25 + t * 0.5);
    const cy = h * (0.95 - t * 0.34);
    const off = (i % 2 ? 1 : -1) * r * 1.6;
    prints += `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${r.toFixed(1)}" ry="${(r * 1.5).toFixed(1)}" fill="#a8988c"/>
      <ellipse cx="${(cx + off).toFixed(1)}" cy="${(cy - r * 0.5).toFixed(1)}" rx="${(r * 0.7).toFixed(1)}" ry="${(r * 0.8).toFixed(1)}" fill="#a8988c"/>`;
  }
  const body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    <rect x="0" y="${h * 0.52}" width="${w}" height="${h * 0.48}" fill="#c4b8aa"/>
    ${prints}
    <rect width="${w}" height="${h}" fill="#000" opacity="0" filter="url(#grain)"/>`;
  return svgWrap(w, h, defs, body);
}

function sceneAvatar(w, h, hue, seed) {
  const [top, bottom, glow] = hue;
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.36" r="0.4">
      <stop offset="0" stop-color="${glow}" stop-opacity="0.9"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>${grainFilter('grain')}`;
  const r = Math.min(w, h) * 0.2;
  const bw = Math.min(w, h) * 0.34;
  const body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    <circle cx="${w * 0.5}" cy="${h * 0.3}" r="${r}" fill="#faece2"/>
    <rect x="${w * 0.5 - bw}" y="${h * 0.55}" width="${bw * 2}" height="${h * 0.5}" rx="${bw * 0.7}" fill="#faece2"/>
    <rect width="${w}" height="${h}" fill="#000" opacity="0" filter="url(#grain)"/>`;
  return svgWrap(w, h, defs, body);
}

function sceneCover(w, h) {
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#222a4e"/><stop offset="0.55" stop-color="#96627a"/><stop offset="1" stop-color="#f09c82"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.66" cy="0.62" r="0.3">
      <stop offset="0" stop-color="#ffce96" stop-opacity="0.95"/><stop offset="1" stop-color="#ffce96" stop-opacity="0"/>
    </radialGradient>${grainFilter('grain')}`;
  const r = Math.min(w, h) * 0.085;
  const body = `<rect width="${w}" height="${h}" fill="url(#bg)"/>
    ${stars(w, h, 100, 11, 0.6)}
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    <circle cx="${w * 0.66}" cy="${h * 0.62}" r="${r}" fill="#ffe6ba"/>
    ${hills(w, h, h * 0.84, h * 0.05, '#422e4a', 11)}
    ${hills(w, h, h * 0.94, h * 0.045, '#261c32', 14)}
    <rect width="${w}" height="${h}" fill="#000" opacity="0" filter="url(#grain)"/>`;
  return svgWrap(w, h, defs, body);
}

// ---------- 输出 ----------

const specs = {
  '2026-12-20': [
    [sceneNight, 1600, 1000, 3],
    [scenePortrait, 1000, 1500, 7],
    [sceneNight, 1500, 1000, 13],
  ],
  '2026-12-05': [
    [sceneSnow, 1400, 1050, 4],
    [sceneSnow, 1000, 1250, 14],
  ],
  '2026-11-11': [
    [sceneSea, 1600, 1000, 2],
    [scenePortrait, 1000, 1500, 17],
    [sceneFootprints, 1400, 1050, 9],
    [sceneSea, 1200, 1600, 12],
  ],
  '2026-10-07': [
    [sceneWarm, 1400, 1050, 6],
    [sceneWarm, 1000, 1400, 16],
  ],
  '2026-09-15': [
    [sceneSkyline, 1600, 900, 8],
  ],
  '2026-07-04': [
    [sceneFireworks, 1400, 1050, 5],
    [sceneFireworks, 1000, 1300, 15],
  ],
};

async function save(svg, relPath) {
  const target = path.join(publicDir, relPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  await sharp(Buffer.from(svg)).jpeg({ quality: 88, mozjpeg: true }).toFile(target);
  console.log('wrote', relPath);
}

async function main() {
  for (const [date, items] of Object.entries(specs)) {
    let index = 1;
    for (const [fn, w, h, seed] of items) {
      await save(fn(w, h, seed), `memories/${date}/${String(index).padStart(2, '0')}.jpg`);
      index++;
    }
  }
  await save(sceneAvatar(600, 600, ['#604e78', '#c48282', '#ffc8aa'], 1), 'avatars/a.jpg');
  await save(sceneAvatar(600, 600, ['#466076', '#8caabe', '#dcdcff'], 2), 'avatars/b.jpg');
  await save(sceneCover(2200, 1400), 'cover/cover.jpg');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
