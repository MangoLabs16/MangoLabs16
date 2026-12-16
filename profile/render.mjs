import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const CONFIG_PATH = path.resolve('profile/config.json');
const DATA_PATH = path.resolve('profile/data/github.json');
const CARDS_DIR = path.resolve('profile/cards');
const README_PATH = path.resolve('README.md');
const PREVIEW_PATH = path.resolve('preview.html');

const FONT_REGULAR_PATH = path.resolve(
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const FONT_BOLD_PATH = path.resolve(
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
);

// 5x7 pixel font for header name (uppercase A-Z, 0-9, space, dash, dot)
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['10001', '10001', '10001', '11111', '00001', '00001', '00001'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

const LINE_ICONS = {
  globe:
    '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  mail:
    '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  code:
    '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
};

function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function lerpHex(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/** Build 7 avatar shades: index 0 is empty background square, 1..6 ramp across the theme's accent palette. */
function buildAvatarShades(palette, mode) {
  const sq = palette.squares;
  if (mode === 'light') {
    // Flip ramp for light mode: bright face areas read as crisp darker crimson ink on cream.
    return [
      sq[0],
      lerpHex(sq[0], sq[1], 0.7),
      sq[1],
      sq[2],
      lerpHex(sq[2], sq[3], 0.65),
      sq[3],
      sq[4],
    ];
  }
  return [
    sq[0],
    lerpHex(sq[0], sq[1], 0.6),
    sq[1],
    sq[2],
    sq[3],
    lerpHex(sq[3], sq[4], 0.5),
    sq[4],
  ];
}

function getSimpleIconPath(slug) {
  if (!slug) return null;
  const key = 'si' + slug[0].toUpperCase() + slug.slice(1);
  return simpleIcons[key]?.path ?? null;
}

function renderIconSvg(slug, size, x, y, color) {
  const siPath = getSimpleIconPath(slug);
  if (siPath) {
    const scale = size / 24;
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${siPath}" fill="${color}"/></g>`;
  }
  const line = LINE_ICONS[slug] || LINE_ICONS.code;
  const scale = size / 24;
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})" color="${color}">${line}</g>`;
}

function wrapLines(text, maxChars, maxLines = 2) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(0, maxChars - 3)) + '...';
  }
  return lines;
}

/** Quantize avatar image into a 40x40 grid of shade indices (0..6). */
async function loadAvatarGrid(config) {
  const avatarPath = path.resolve(config.avatar);
  const meta = await sharp(avatarPath).metadata();
  const crop = config.avatarCrop || { left: 0.2, top: 0.1, width: 0.6, height: 0.6 };
  const extractBox = {
    left: Math.max(0, Math.round(meta.width * crop.left)),
    top: Math.max(0, Math.round(meta.height * crop.top)),
    width: Math.max(40, Math.round(meta.width * crop.width)),
    height: Math.max(40, Math.round(meta.height * crop.height)),
  };
  extractBox.width = Math.min(extractBox.width, meta.width - extractBox.left);
  extractBox.height = Math.min(extractBox.height, meta.height - extractBox.top);

  const { data } = await sharp(avatarPath)
    .extract(extractBox)
    .resize(40, 40, { fit: 'cover' })
    .grayscale()
    .normalize()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const grid = [];
  for (let y = 0; y < 40; y++) {
    const row = [];
    for (let x = 0; x < 40; x++) {
      const lum = data[y * 40 + x];
      // Treat low luminance background/hoodie regions as empty squares (0).
      if (lum < 34) {
        row.push(0);
      } else {
        const level = Math.min(6, Math.max(1, Math.ceil(((lum - 34) / 221) * 6)));
        row.push(level);
      }
    }
    grid.push(row);
  }
  return grid;
}

/** Build deterministic fallback sample data when profile/data/github.json is absent. */
function buildSampleGithubData(username) {
  const rand = seededRand(20261216);
  const weeks = [];
  const end = new Date('2026-12-16T00:00:00Z');
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - start.getUTCDay());

  let totalContributions = 0;
  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start);
      cur.setUTCDate(start.getUTCDate() + w * 7 + d);
      if (cur > end) break;
      const inHighlightStreak = w >= 24 && w <= 27 && (w > 24 || d >= 2) && (w < 27 || d <= 5);
      const r = rand();
      let count = 0;
      if (inHighlightStreak) {
        count = 4 + Math.floor(rand() * 8);
      } else if (r > 0.35) {
        count = 1 + Math.floor(Math.pow(rand(), 1.6) * 9);
      }
      totalContributions += count;
      days.push({
        date: cur.toISOString().slice(0, 10),
        contributionCount: count,
      });
    }
    weeks.push({ contributionDays: days });
  }

  return {
    isSample: true,
    username,
    commits: 412,
    pullRequests: 38,
    issues: 19,
    stars: 64,
    repos: 14,
    followers: 42,
    totalContributions,
    weeks,
    languages: [
      { name: 'C++', size: 34000 },
      { name: 'JavaScript', size: 28000 },
      { name: 'TypeScript', size: 17000 },
      { name: 'Python', size: 13000 },
      { name: 'C', size: 8000 },
    ],
  };
}

async function loadGithubData(username) {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...parsed, isSample: false };
  } catch {
    return buildSampleGithubData(username);
  }
}

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays || []);
  let longest = { length: 0, start: '', end: '' };
  let cur = { length: 0, start: '', end: '' };

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (cur.length === 0) cur.start = day.date;
      cur.length += 1;
      cur.end = day.date;
      if (cur.length > longest.length) {
        longest = { ...cur };
      }
    } else {
      cur = { length: 0, start: '', end: '' };
    }
  }

  // Current streak counts backwards from latest day (allowing today=0 if yesterday>0)
  let current = { length: 0, start: '', end: '' };
  for (let i = days.length - 1; i >= 0; i--) {
    const day = days[i];
    if (day.contributionCount > 0) {
      if (current.length === 0) current.end = day.date;
      current.start = day.date;
      current.length += 1;
    } else if (i === days.length - 1) {
      continue;
    } else {
      break;
    }
  }

  return { longest, current, days };
}

function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function allocatePercentages(languages) {
  const top = languages.slice(0, 5);
  const total = top.reduce((s, l) => s + (l.size || 0), 0);
  if (total === 0) {
    return [{ name: 'No public code yet', pct: 100 }];
  }
  const exact = top.map((l) => ({ name: l.name, exact: (l.size / total) * 100 }));
  const floored = exact.map((e) => ({ name: e.name, pct: Math.floor(e.exact), rem: e.exact % 1 }));
  let diff = 100 - floored.reduce((s, x) => s + x.pct, 0);
  const byRem = [...floored].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < byRem.length && diff > 0; i++, diff--) {
    byRem[i].pct += 1;
  }
  return floored.filter((x) => x.pct > 0);
}

/** Wrap SVG body with embedded subsetted JetBrains Mono fonts and reduced-motion rules. */
async function wrapSvg({ width, height, title, palette, styles, body, usedText, fontBuffers }) {
  const chars = [...new Set(`${usedText}0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .,:-_/()@+#!$&%`)].join('');
  const [regSub, boldSub] = await Promise.all([
    subsetFont(fontBuffers.regular, chars, { targetFormat: 'woff2' }),
    subsetFont(fontBuffers.bold, chars, { targetFormat: 'woff2' }),
  ]);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    @font-face {
      font-family: 'JetBrains Mono';
      font-weight: 400;
      font-style: normal;
      src: url(data:font/woff2;base64,${regSub.toString('base64')}) format('woff2');
    }
    @font-face {
      font-family: 'JetBrains Mono';
      font-weight: 700;
      font-style: normal;
      src: url(data:font/woff2;base64,${boldSub.toString('base64')}) format('woff2');
    }
    text {
      font-family: 'JetBrains Mono', monospace;
    }
    .sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: sqPop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes sqPop {
      0% { opacity: 0; transform: scale(0.35); }
      7% { opacity: 1; transform: scale(1.06); }
      10% { opacity: 1; transform: scale(1); }
      82% { opacity: 1; transform: scale(1); }
      88% { opacity: 0; transform: scale(0.45); }
      100% { opacity: 0; transform: scale(0.35); }
    }
    ${styles}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="14" fill="${palette.card}" stroke="${palette.border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}

function renderSampleBadge(x, y, palette) {
  return `
    <g transform="translate(${x}, ${y})">
      <rect x="0" y="0" width="96" height="22" rx="6" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
      <rect x="8" y="8" width="6" height="6" rx="1.5" fill="${palette.squares[3]}"/>
      <text x="19" y="15" font-size="10" font-weight="700" fill="${palette.secondary}">Sample data</text>
    </g>
  `;
}

async function renderHeaderCard(config, avatarGrid, palette, mode, fontBuffers) {
  const width = 1280;
  const height = 420;
  const shades = buildAvatarShades(palette, mode);

  // Left: 40x40 rounded squares
  const cell = 7;
  const gap = 1.5;
  const step = cell + gap;
  const originX = 42;
  const originY = 41;
  const avatarRects = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const shade = avatarGrid[y][x];
      const delay = ((x + y) * 0.018).toFixed(3);
      avatarRects.push(
        `<rect class="sq" x="${(originX + x * step).toFixed(1)}" y="${(originY + y * step).toFixed(1)}" width="${cell}" height="${cell}" rx="2" fill="${shades[shade]}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  // Right: 5x7 pixel font name on a 46x11 contribution grid
  const name = (config.headerName || config.username).toUpperCase().slice(0, 8);
  const cols = 46;
  const rows = 11;
  const nCell = 13.5;
  const nGap = 3;
  const nStep = nCell + nGap;
  const gridX = 432;
  const gridY = 68;

  const glyphWidth = 5;
  const letterGap = 2;
  const totalNameCols = name.length * glyphWidth + Math.max(0, name.length - 1) * letterGap;
  const padLeft = Math.max(1, Math.floor((cols - totalNameCols) / 2));
  const padTop = 2;

  const nameMask = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (let i = 0; i < name.length; i++) {
    const ch = name[i];
    const glyph = PIXEL_FONT[ch] || PIXEL_FONT[' '];
    const gx = padLeft + i * (glyphWidth + letterGap);
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] === '1' && gx + c < cols) {
          nameMask[padTop + r][gx + c] = true;
        }
      }
    }
  }

  const rand = seededRand(9917);
  const nameRects = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = (gridX + c * nStep).toFixed(1);
      const py = (gridY + r * nStep).toFixed(1);
      if (nameMask[r][c]) {
        const delay = (0.35 + c * 0.032 + r * 0.015).toFixed(3);
        const sweepDelay = (1.6 + c * 0.025).toFixed(3);
        nameRects.push(
          `<g class="name-cell" style="animation-delay:${delay}s"><rect class="name-sq" x="${px}" y="${py}" width="${nCell}" height="${nCell}" rx="3" fill="${palette.squares[3]}" style="animation-delay:${sweepDelay}s"/></g>`
        );
      } else {
        const bgLevel = rand() > 0.72 ? 1 : 0;
        const delay = ((c + r) * 0.016).toFixed(3);
        nameRects.push(
          `<rect class="bg-sq" x="${px}" y="${py}" width="${nCell}" height="${nCell}" rx="3" fill="${palette.squares[bgLevel]}" style="animation-delay:${delay}s"/>`
        );
      }
    }
  }

  const styles = `
    .bg-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: bgGrid 12s ease-in-out infinite both;
    }
    @keyframes bgGrid {
      0% { opacity: 0; transform: scale(0.4); }
      6% { opacity: 0.95; transform: scale(1); }
      14% { opacity: 0.45; }
      82% { opacity: 0.45; transform: scale(1); }
      88% { opacity: 0; transform: scale(0.4); }
      100% { opacity: 0; transform: scale(0.4); }
    }
    .name-cell {
      transform-box: fill-box;
      transform-origin: center;
      animation: sqPop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    .name-sq {
      animation: nameSweep 12s ease-in-out infinite both;
    }
    @keyframes nameSweep {
      0%, 16% { fill: ${palette.squares[3]}; }
      21% { fill: ${palette.squares[4]}; }
      27% { fill: ${palette.squares[3]}; }
      52% { fill: ${palette.squares[3]}; }
      57% { fill: ${palette.squares[4]}; }
      63%, 100% { fill: ${palette.squares[3]}; }
    }
    .fade-line {
      animation: fadeHold 12s ease-out infinite both;
    }
    @keyframes fadeHold {
      0% { opacity: 0; transform: translateY(8px); }
      12% { opacity: 1; transform: translateY(0); }
      82% { opacity: 1; transform: translateY(0); }
      88% { opacity: 0; transform: translateY(-4px); }
      100% { opacity: 0; transform: translateY(8px); }
    }
  `;

  const body = `
    ${avatarRects.join('\n    ')}
    <g class="fade-line" style="animation-delay:0.2s">
      <rect x="432" y="34" width="10" height="10" rx="2.5" fill="${palette.squares[3]}"/>
      <text x="450" y="43" font-size="13" font-weight="700" fill="${palette.secondary}">@${esc(config.username)}</text>
      <text x="1236" y="43" text-anchor="end" font-size="12" fill="${palette.secondary}">40x40 PIXEL MATRIX</text>
    </g>
    ${nameRects.join('\n    ')}
    <g class="fade-line" style="animation-delay:0.9s">
      <text x="434" y="294" font-size="22" font-weight="700" fill="${palette.text}">${esc(config.role)}</text>
    </g>
    <g class="fade-line" style="animation-delay:1.1s">
      <rect x="434" y="324" width="12" height="12" rx="3" fill="${palette.squares[2]}"/>
      <rect x="450" y="324" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
      <rect x="466" y="324" width="12" height="12" rx="3" fill="${palette.squares[4]}"/>
      <text x="490" y="335" font-size="16" fill="${palette.secondary}">${esc(config.location)}</text>
    </g>
    <g class="fade-line" style="animation-delay:1.25s">
      <text x="434" y="376" font-size="12" fill="${palette.secondary}">[01] HARDWARE  [02] REAL-TIME IOT  [03] WEB SYSTEMS</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    title: `${config.headerName} — GitHub Header`,
    palette,
    styles,
    body,
    usedText: `@${config.username}40x40 PIXEL MATRIX${config.role}${config.location}[01] HARDWARE [02] REAL-TIME IOT [03] WEB SYSTEMS`,
    fontBuffers,
  });
}

async function renderAboutCard(config, palette, fontBuffers) {
  const width = 1280;
  const commits = config.about || [];
  const rowH = 44;
  const startY = 86;
  const height = startY + commits.length * rowH + 28;
  const branchX = 56;
  const lineTop = startY + 6;
  const lineBottom = startY + (commits.length - 1) * rowH + 6;
  const lineLen = Math.max(10, lineBottom - lineTop);

  const styles = `
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch 12s ease-out infinite both;
    }
    @keyframes drawBranch {
      0% { stroke-dashoffset: ${lineLen}; opacity: 0; }
      4% { opacity: 1; }
      18% { stroke-dashoffset: 0; opacity: 1; }
      82% { stroke-dashoffset: 0; opacity: 1; }
      88% { stroke-dashoffset: ${lineLen}; opacity: 0; }
      100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
    }
    .commit-row {
      animation: rowReveal 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes rowReveal {
      0% { opacity: 0; transform: translateX(-10px); }
      8% { opacity: 1; transform: translateX(0); }
      82% { opacity: 1; transform: translateX(0); }
      88% { opacity: 0; transform: translateX(8px); }
      100% { opacity: 0; transform: translateX(-10px); }
    }
  `;

  let textCollector = 'ABOUTgit log --graph --oneline(HEAD -> main)';
  const rowsSvg = commits.map((item, idx) => {
    const y = startY + idx * rowH;
    const hash = crypto.createHash('sha256').update(item.message).digest('hex').slice(0, 7);
    const delay = (0.25 + idx * 0.28).toFixed(2);
    const nodeColor = idx === 0 ? palette.squares[4] : palette.squares[3];
    const headPill =
      idx === 0
        ? `<rect x="164" y="${y - 10}" width="128" height="22" rx="5" fill="${palette.squares[0]}" stroke="${palette.squares[3]}" stroke-width="1"/><text x="228" y="${y + 5}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${palette.squares[4]}">(HEAD -&gt; main)</text>`
        : '';
    const msgX = idx === 0 ? 306 : 164;
    textCollector += `${hash}${item.message}${item.date}`;
    return `
      <g class="commit-row" style="animation-delay:${delay}s">
        <rect class="sq" x="${branchX - 7}" y="${y - 6}" width="14" height="14" rx="3" fill="${nodeColor}" style="animation-delay:${delay}s"/>
        <text x="86" y="${y + 6}" font-size="14" font-weight="700" fill="${palette.squares[3]}">${hash}</text>
        ${headPill}
        <text x="${msgX}" y="${y + 6}" font-size="15" fill="${palette.text}">${esc(item.message)}</text>
        <text x="1236" y="${y + 6}" text-anchor="end" font-size="13" fill="${palette.secondary}">${esc(item.date)}</text>
      </g>
    `;
  });

  const body = `
    <rect x="42" y="28" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
    <text x="64" y="39" font-size="15" font-weight="700" fill="${palette.text}">ABOUT</text>
    <text x="1236" y="39" text-anchor="end" font-size="13" fill="${palette.secondary}">$ git log --graph --oneline</text>
    <line x1="42" y1="56" x2="1238" y2="56" stroke="${palette.border}" stroke-width="1"/>
    <line class="branch-line" x1="${branchX}" y1="${lineTop}" x2="${branchX}" y2="${lineBottom}" stroke="${palette.squares[2]}" stroke-width="3" stroke-linecap="round"/>
    ${rowsSvg.join('\n    ')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'About — Git Log',
    palette,
    styles,
    body,
    usedText: textCollector,
    fontBuffers,
  });
}

async function renderStackCard(config, palette, fontBuffers) {
  const width = 1280;
  const tools = (config.stack || []).slice(0, 16);
  const cols = 8;
  const tileW = 138;
  const tileH = 92;
  const gap = 14;
  const startX = 39;
  const startY = 76;
  const rows = Math.ceil(tools.length / cols);
  const height = startY + rows * tileH + Math.max(0, rows - 1) * gap + 32;

  const styles = `
    .tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: tileFlip 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes tileFlip {
      0% { opacity: 0; transform: scaleX(0.15) scaleY(0.85); }
      7% { opacity: 1; transform: scaleX(1.04) scaleY(1); }
      10% { opacity: 1; transform: scaleX(1) scaleY(1); }
      82% { opacity: 1; transform: scaleX(1) scaleY(1); }
      88% { opacity: 0; transform: scaleX(0.2) scaleY(0.85); }
      100% { opacity: 0; transform: scaleX(0.15) scaleY(0.85); }
    }
  `;

  let textCollector = `TECH STACK${tools.length} tools`;
  const tilesSvg = tools.map((tool, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (tileW + gap);
    const y = startY + row * (tileH + gap);
    const delay = (0.12 + idx * 0.08).toFixed(2);
    textCollector += tool.name;
    return `
      <g class="tile" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1.2"/>
        <rect x="${x + 10}" y="${y + 10}" width="6" height="6" rx="1.5" fill="${palette.squares[3]}"/>
        ${renderIconSvg(tool.icon, 28, x + tileW / 2 - 14, y + 18, palette.text)}
        <text x="${x + tileW / 2}" y="${y + 72}" text-anchor="middle" font-size="13" font-weight="700" fill="${palette.text}">${esc(tool.name)}</text>
      </g>
    `;
  });

  const body = `
    <rect x="42" y="28" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
    <text x="64" y="39" font-size="15" font-weight="700" fill="${palette.text}">TECH STACK</text>
    <text x="1236" y="39" text-anchor="end" font-size="13" fill="${palette.secondary}">${tools.length} tools</text>
    <line x1="42" y1="56" x2="1238" y2="56" stroke="${palette.border}" stroke-width="1"/>
    ${tilesSvg.join('\n    ')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Tech Stack',
    palette,
    styles,
    body,
    usedText: textCollector,
    fontBuffers,
  });
}

async function renderStatsCard(githubData, palette, fontBuffers) {
  const width = 630;
  const height = 330;
  const metrics = [
    { label: 'Commits', value: githubData.commits ?? 0 },
    { label: 'PRs', value: githubData.pullRequests ?? 0 },
    { label: 'Issues', value: githubData.issues ?? 0 },
    { label: 'Stars', value: githubData.stars ?? 0 },
    { label: 'Repos', value: githubData.repos ?? 0 },
  ];

  const maxRef = Math.max(100, ...metrics.map((m) => m.value));
  const maxBlocks = 10;
  const blockW = 54;
  const blockH = 13;
  const blockGap = 4;
  const baseY = 272;
  const colSpacing = 110;
  const startX = 68;

  const styles = `
    .drop-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: dropIn 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes dropIn {
      0% { opacity: 0; transform: translateY(-28px) scale(0.75); }
      7% { opacity: 1; transform: translateY(2px) scale(1); }
      10% { opacity: 1; transform: translateY(0) scale(1); }
      82% { opacity: 1; transform: translateY(0) scale(1); }
      88% { opacity: 0; transform: translateY(12px) scale(0.8); }
      100% { opacity: 0; transform: translateY(-28px) scale(0.75); }
    }
  `;

  let textCollector = 'GITHUB STATSSample data';
  const towersSvg = metrics.map((m, colIdx) => {
    const x = startX + colIdx * colSpacing;
    const val = Math.max(0, m.value);
    const blocks =
      val === 0
        ? 0
        : Math.max(1, Math.min(maxBlocks, Math.round((Math.log10(val + 1) / Math.log10(maxRef + 1)) * maxBlocks)));

    const rects = [];
    for (let b = 0; b < maxBlocks; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      if (b < blocks) {
        const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
        const delay = (0.15 + colIdx * 0.14 + b * 0.06).toFixed(2);
        rects.push(
          `<rect class="drop-sq" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3" fill="${palette.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`
        );
      } else {
        rects.push(
          `<rect x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3" fill="${palette.squares[0]}" opacity="0.45"/>`
        );
      }
    }

    const labelY = baseY - Math.max(1, blocks) * (blockH + blockGap) - 10;
    const valDelay = (0.25 + colIdx * 0.14 + blocks * 0.06).toFixed(2);
    textCollector += `${m.label}${val}`;
    return `
      ${rects.join('\n      ')}
      <text class="drop-sq" x="${x + blockW / 2}" y="${labelY}" text-anchor="middle" font-size="14" font-weight="700" fill="${palette.text}" style="animation-delay:${valDelay}s">${val}</text>
      <text x="${x + blockW / 2}" y="298" text-anchor="middle" font-size="12.5" fill="${palette.secondary}">${esc(m.label)}</text>
    `;
  });

  const body = `
    <rect x="28" y="26" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
    <text x="48" y="37" font-size="15" font-weight="700" fill="${palette.text}">GITHUB STATS</text>
    ${githubData.isSample ? renderSampleBadge(506, 20, palette) : ''}
    <line x1="28" y1="54" x2="602" y2="54" stroke="${palette.border}" stroke-width="1"/>
    ${towersSvg.join('\n    ')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'GitHub Stats',
    palette,
    styles,
    body,
    usedText: textCollector,
    fontBuffers,
  });
}

async function renderLanguagesCard(githubData, palette, fontBuffers) {
  const width = 630;
  const height = 330;
  const langs = allocatePercentages(githubData.languages || []);
  const swatches = [
    palette.squares[4],
    palette.squares[3],
    palette.squares[2],
    palette.squares[1],
    palette.secondary,
  ];

  // Expand 100 cells
  const cells = [];
  langs.forEach((lang, idx) => {
    const color = swatches[idx % swatches.length];
    for (let k = 0; k < lang.pct && cells.length < 100; k++) {
      cells.push(color);
    }
  });
  while (cells.length < 100) cells.push(palette.squares[0]);

  const startX = 32;
  const startY = 82;
  const size = 18;
  const gap = 4;
  const gridRects = [];
  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = startX + col * (size + gap);
    const y = startY + row * (size + gap);
    const delay = (0.08 + i * 0.015).toFixed(3);
    gridRects.push(
      `<rect class="sq" x="${x}" y="${y}" width="${size}" height="${size}" rx="3.5" fill="${cells[i]}" style="animation-delay:${delay}s"/>`
    );
  }

  let textCollector = 'LANGUAGES10x10 = 100%Sample data';
  const legendX = 286;
  const legendY = 92;
  const legendSvg = langs.map((lang, idx) => {
    const y = legendY + idx * 40;
    const color = swatches[idx % swatches.length];
    const delay = (0.25 + idx * 0.14).toFixed(2);
    textCollector += `${lang.name}${lang.pct}%`;
    return `
      <g class="sq" style="animation-delay:${delay}s">
        <rect x="${legendX}" y="${y}" width="16" height="16" rx="3.5" fill="${color}"/>
        <text x="${legendX + 28}" y="${y + 13}" font-size="14" font-weight="700" fill="${palette.text}">${esc(lang.name)}</text>
        <text x="596" y="${y + 13}" text-anchor="end" font-size="14" fill="${palette.secondary}">${lang.pct}%</text>
        <rect x="${legendX}" y="${y + 24}" width="310" height="4" rx="2" fill="${palette.squares[0]}"/>
        <rect x="${legendX}" y="${y + 24}" width="${Math.max(4, Math.round((310 * lang.pct) / 100))}" height="4" rx="2" fill="${color}"/>
      </g>
    `;
  });

  const body = `
    <rect x="28" y="26" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
    <text x="48" y="37" font-size="15" font-weight="700" fill="${palette.text}">LANGUAGES</text>
    ${githubData.isSample ? renderSampleBadge(506, 20, palette) : '<text x="602" y="37" text-anchor="end" font-size="13" fill="' + palette.secondary + '">10x10 = 100%</text>'}
    <line x1="28" y1="54" x2="602" y2="54" stroke="${palette.border}" stroke-width="1"/>
    ${gridRects.join('\n    ')}
    ${legendSvg.join('\n    ')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Languages',
    palette,
    styles: '',
    body,
    usedText: textCollector,
    fontBuffers,
  });
}

async function renderStreakCard(githubData, palette, fontBuffers) {
  const width = 1280;
  const height = 310;
  const weeks = (githubData.weeks || []).slice(-53);
  const { longest, current } = computeStreaks(weeks);
  const total = githubData.totalContributions ?? 0;

  const cell = 18.5;
  const gap = 3.8;
  const step = cell + gap;
  const gridX = 48;
  const gridY = 126;

  const streakDates = new Set();
  if (longest.length > 0) {
    const allDays = weeks.flatMap((w) => w.contributionDays || []);
    for (const d of allDays) {
      if (d.date >= longest.start && d.date <= longest.end) {
        streakDates.add(d.date);
      }
    }
  }

  let streakIdx = 0;
  const maxDayCount = Math.max(1, ...weeks.flatMap((w) => (w.contributionDays || []).map((d) => d.contributionCount || 0)));
  const dayRects = [];

  weeks.forEach((week, wIdx) => {
    (week.contributionDays || []).forEach((day, dIdx) => {
      const x = (gridX + wIdx * step).toFixed(1);
      const y = (gridY + dIdx * step).toFixed(1);
      const c = day.contributionCount || 0;
      const level = c === 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((c / maxDayCount) * 4)));
      const isStreak = streakDates.has(day.date);

      if (isStreak) {
        const delay = (0.9 + streakIdx * 0.045).toFixed(3);
        streakIdx += 1;
        dayRects.push(
          `<rect class="streak-sq" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.5" fill="${palette.squares[4]}" stroke="${palette.text}" stroke-width="1.2" style="animation-delay:${delay}s"/>`
        );
      } else {
        const delay = ((wIdx * 0.015) + dIdx * 0.02).toFixed(3);
        dayRects.push(
          `<rect class="sq" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.5" fill="${palette.squares[level]}" style="animation-delay:${delay}s"/>`
        );
      }
    });
  });

  const styles = `
    .streak-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: streakLight 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes streakLight {
      0% { opacity: 0; transform: scale(0.35); fill: ${palette.squares[1]}; }
      7% { opacity: 1; transform: scale(1.18); fill: ${palette.squares[4]}; }
      11% { opacity: 1; transform: scale(1); fill: ${palette.squares[4]}; }
      82% { opacity: 1; transform: scale(1); fill: ${palette.squares[4]}; }
      88% { opacity: 0; transform: scale(0.45); }
      100% { opacity: 0; transform: scale(0.35); }
    }
  `;

  const longestRange = longest.length ? `${formatShortDate(longest.start)} - ${formatShortDate(longest.end)}` : 'No streak yet';
  const currentRange = current.length ? `${formatShortDate(current.start)} - ${formatShortDate(current.end)}` : 'No active streak';
  const textCollector = `STREAK & CONTRIBUTIONSYear GraphSample data${total}Total Contributions${current.length}dCurrent Streak${currentRange}${longest.length}dLongest Streak${longestRange}`;

  const body = `
    <rect x="42" y="28" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
    <text x="64" y="39" font-size="15" font-weight="700" fill="${palette.text}">STREAK &amp; CONTRIBUTIONS</text>
    ${githubData.isSample ? renderSampleBadge(1140, 22, palette) : '<text x="1236" y="39" text-anchor="end" font-size="13" fill="' + palette.secondary + '">52-week contribution graph</text>'}
    <line x1="42" y1="56" x2="1238" y2="56" stroke="${palette.border}" stroke-width="1"/>

    <g class="sq" style="animation-delay:0.15s">
      <text x="48" y="84" font-size="12" fill="${palette.secondary}">TOTAL CONTRIBUTIONS</text>
      <text x="48" y="108" font-size="22" font-weight="700" fill="${palette.text}">${total}</text>
    </g>
    <g class="sq" style="animation-delay:0.3s">
      <text x="440" y="84" font-size="12" fill="${palette.secondary}">CURRENT STREAK</text>
      <text x="440" y="108" font-size="22" font-weight="700" fill="${palette.text}">${current.length} days</text>
      <text x="568" y="106" font-size="12" fill="${palette.secondary}">(${esc(currentRange)})</text>
    </g>
    <g class="sq" style="animation-delay:0.45s">
      <text x="860" y="84" font-size="12" fill="${palette.secondary}">LONGEST STREAK</text>
      <text x="860" y="108" font-size="22" font-weight="700" fill="${palette.squares[4]}">${longest.length} days</text>
      <text x="988" y="106" font-size="12" fill="${palette.secondary}">(${esc(longestRange)})</text>
    </g>

    ${dayRects.join('\n    ')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Contributions & Streak',
    palette,
    styles,
    body,
    usedText: textCollector,
    fontBuffers,
  });
}

async function renderProjectsHeadingCard(palette, fontBuffers) {
  const width = 1280;
  const height = 68;
  const squares = [0, 1, 2, 3, 4].map((lvl, idx) => {
    const x = 1140 + idx * 18;
    const delay = (0.1 + idx * 0.08).toFixed(2);
    return `<rect class="sq" x="${x}" y="27" width="14" height="14" rx="3" fill="${palette.squares[lvl]}" style="animation-delay:${delay}s"/>`;
  });

  const body = `
    <rect class="sq" x="42" y="28" width="12" height="12" rx="3" fill="${palette.squares[3]}"/>
    <text x="64" y="39" font-size="15" font-weight="700" fill="${palette.text}">PROJECTS</text>
    <text x="164" y="39" font-size="13" fill="${palette.secondary}">// selected hardware, IoT &amp; web builds (click any card)</text>
    ${squares.join('\n    ')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Projects',
    palette,
    styles: '',
    body,
    usedText: 'PROJECTS // selected hardware, IoT & web builds (click any card)',
    fontBuffers,
  });
}

async function renderProjectCard(project, index, palette, fontBuffers) {
  const width = 630;
  const height = 200;
  const lines = wrapLines(project.description, 56, 2);
  const tags = (project.tags || []).slice(0, 3);
  const delayBase = 0.1 + index * 0.12;

  let tagX = 28;
  const tagsSvg = tags.map((tag, i) => {
    const w = tag.length * 8.2 + 22;
    const delay = (delayBase + 0.15 + i * 0.08).toFixed(2);
    const out = `
      <g class="sq" style="animation-delay:${delay}s">
        <rect x="${tagX}" y="146" width="${w.toFixed(0)}" height="26" rx="6" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
        <text x="${(tagX + w / 2).toFixed(1)}" y="163" text-anchor="middle" font-size="11.5" fill="${palette.secondary}">${esc(tag)}</text>
      </g>
    `;
    tagX += Math.round(w) + 10;
    return out;
  });

  const textCollector = `${project.name}${project.description}${project.language}${tags.join('')}->`;
  const body = `
    <g class="sq" style="animation-delay:${delayBase.toFixed(2)}s">
      <rect x="28" y="28" width="14" height="14" rx="3.5" fill="${palette.squares[3]}"/>
      <text x="52" y="40" font-size="18" font-weight="700" fill="${palette.text}">${esc(project.name)}</text>
      <text x="602" y="40" text-anchor="end" font-size="15" font-weight="700" fill="${palette.squares[3]}">-&gt;</text>
      <text x="28" y="76" font-size="13.5" fill="${palette.secondary}">${esc(lines[0] || '')}</text>
      <text x="28" y="98" font-size="13.5" fill="${palette.secondary}">${esc(lines[1] || '')}</text>
      <rect x="506" y="153" width="10" height="10" rx="3" fill="${palette.squares[4]}"/>
      <text x="524" y="162" font-size="12.5" font-weight="700" fill="${palette.text}">${esc(project.language)}</text>
    </g>
    ${tagsSvg.join('\n    ')}
  `;

  return wrapSvg({
    width,
    height,
    title: `${project.name} — Project`,
    palette,
    styles: '',
    body,
    usedText: textCollector,
    fontBuffers,
  });
}

async function renderLinkCard(link, index, palette, fontBuffers) {
  const width = 305;
  const height = 96;
  const delay = (0.1 + index * 0.1).toFixed(2);
  const textCollector = `${link.label}${link.handle}->`;

  const body = `
    <g class="sq" style="animation-delay:${delay}s">
      <rect x="18" y="24" width="48" height="48" rx="10" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
      ${renderIconSvg(link.icon, 24, 30, 36, palette.squares[4])}
      <text x="80" y="43" font-size="15" font-weight="700" fill="${palette.text}">${esc(link.label)}</text>
      <text x="80" y="64" font-size="12.5" fill="${palette.secondary}">${esc(link.handle)}</text>
      <text x="284" y="53" text-anchor="end" font-size="14" font-weight="700" fill="${palette.squares[3]}">-&gt;</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    title: `${link.label} — ${link.handle}`,
    palette,
    styles: '',
    body,
    usedText: textCollector,
    fontBuffers,
  });
}

async function renderFooterCard(palette, fontBuffers) {
  const width = 1280;
  const height = 112;
  const totalSquares = 38;
  const startX = 290;
  const size = 14;
  const gap = 4;

  const barRects = [];
  for (let i = 0; i < totalSquares; i++) {
    const x = startX + i * (size + gap);
    const delay = (0.2 + i * 0.045).toFixed(3);
    const shade = i > totalSquares - 6 ? 4 : i % 3 === 0 ? 3 : 2;
    barRects.push(
      `<rect x="${x}" y="49" width="${size}" height="${size}" rx="3" fill="${palette.squares[0]}"/>` +
        `<rect class="sq" x="${x}" y="49" width="${size}" height="${size}" rx="3" fill="${palette.squares[shade]}" style="animation-delay:${delay}s"/>`
    );
  }

  const body = `
    <text x="42" y="61" font-size="14.5" font-weight="700" fill="${palette.text}">$ git push origin main</text>
    ${barRects.join('\n    ')}
    <text class="sq" x="1238" y="61" text-anchor="end" font-size="14" font-weight="700" fill="${palette.squares[4]}" style="animation-delay:2.0s">Everything up-to-date</text>
  `;

  return wrapSvg({
    width,
    height,
    title: 'Footer — git push origin main',
    palette,
    styles: '',
    body,
    usedText: '$ git push origin mainEverything up-to-date',
    fontBuffers,
  });
}

function pictureTag(name, alt, widthAttr) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg">
  <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${widthAttr}">
</picture>`;
}

function buildReadme(config) {
  const projectLinks = (config.projects || []).slice(0, 4).map(
    (p, idx) => `<a href="${esc(p.url)}">${pictureTag(`project-${idx}`, `${p.name} — ${p.description}`, '49%')}</a>`
  );
  const socialLinks = (config.links || []).slice(0, 4).map(
    (l, idx) => `<a href="${esc(l.url)}">${pictureTag(`link-${idx}`, `${l.label}: ${l.handle}`, '23%')}</a>`
  );

  return `<div align="center">

${pictureTag('header', `${config.headerName} — ${config.role}`, '100%')}

${pictureTag('about', 'About — Git Log', '100%')}

${pictureTag('stack', 'Tech Stack', '100%')}

<p>
${pictureTag('stats', 'GitHub Stats', '49%')}
${pictureTag('languages', 'Top Languages', '49%')}
</p>

${pictureTag('streak', 'Contributions & Streak', '100%')}

${pictureTag('projects-heading', 'Projects', '100%')}

<p>
${projectLinks[0] || ''}
${projectLinks[1] || ''}
</p>
<p>
${projectLinks[2] || ''}
${projectLinks[3] || ''}
</p>

<p>
${socialLinks.join('\n')}
</p>

${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}

</div>
`;
}

function buildPreviewHtml(config) {
  const renderSet = (mode) => `
    <div class="col ${mode}">
      <div class="badge">${mode.toUpperCase()} MODE</div>
      <div class="readme-frame">
        <img src="profile/cards/header-${mode}.svg" alt="Header" style="width:100%">
        <img src="profile/cards/about-${mode}.svg" alt="About" style="width:100%">
        <img src="profile/cards/stack-${mode}.svg" alt="Stack" style="width:100%">
        <div class="pair">
          <img src="profile/cards/stats-${mode}.svg" alt="Stats" style="width:49%">
          <img src="profile/cards/languages-${mode}.svg" alt="Languages" style="width:49%">
        </div>
        <img src="profile/cards/streak-${mode}.svg" alt="Streak" style="width:100%">
        <img src="profile/cards/projects-heading-${mode}.svg" alt="Projects" style="width:100%">
        <div class="pair">
          <a href="${esc(config.projects[0]?.url || '#')}"><img src="profile/cards/project-0-${mode}.svg" alt="Project 1"></a>
          <a href="${esc(config.projects[1]?.url || '#')}"><img src="profile/cards/project-1-${mode}.svg" alt="Project 2"></a>
        </div>
        <div class="pair">
          <a href="${esc(config.projects[2]?.url || '#')}"><img src="profile/cards/project-2-${mode}.svg" alt="Project 3"></a>
          <a href="${esc(config.projects[3]?.url || '#')}"><img src="profile/cards/project-3-${mode}.svg" alt="Project 4"></a>
        </div>
        <div class="links">
          <a href="${esc(config.links[0]?.url || '#')}"><img src="profile/cards/link-0-${mode}.svg" alt="Link 1"></a>
          <a href="${esc(config.links[1]?.url || '#')}"><img src="profile/cards/link-1-${mode}.svg" alt="Link 2"></a>
          <a href="${esc(config.links[2]?.url || '#')}"><img src="profile/cards/link-2-${mode}.svg" alt="Link 3"></a>
          <a href="${esc(config.links[3]?.url || '#')}"><img src="profile/cards/link-3-${mode}.svg" alt="Link 4"></a>
        </div>
        <img src="profile/cards/footer-${mode}.svg" alt="Footer" style="width:100%">
      </div>
    </div>
  `;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${esc(config.username)} — GitHub Profile Preview</title>
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; background: #1c1c1f; color: #f4f4f5; }
    header { padding: 16px 24px; border-bottom: 1px solid #333; display: flex; justify-content: space-between; align-items: center; }
    .grid { display: grid; grid-template-columns: 1fr; gap: 28px; padding: 24px; max-width: 960px; margin: 0 auto; }
    .col { padding: 24px; border-radius: 14px; }
    .col.dark { background: #0d1117; border: 1px solid #30363d; }
    .col.light { background: #ffffff; border: 1px solid #d0d7de; color: #1f2328; }
    .badge { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; margin-bottom: 14px; opacity: 0.75; }
    .readme-frame { max-width: 896px; margin: 0 auto; display: flex; flex-direction: column; gap: 10px; }
    .pair { display: flex; justify-content: space-between; gap: 2%; }
    .pair a { width: 49%; display: block; }
    .pair a img { width: 100%; display: block; }
    .links { display: flex; justify-content: space-between; gap: 2%; }
    .links a { width: 23.5%; display: block; }
    .links a img { width: 100%; display: block; }
    img { display: block; }
  </style>
</head>
<body>
  <header>
    <strong>${esc(config.username)} — GitHub README Local Preview (896px GitHub width)</strong>
    <span>${esc(config.headerName)} • Dark &amp; Light</span>
  </header>
  <div class="grid">
    ${renderSet('dark')}
    ${renderSet('light')}
  </div>
</body>
</html>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const githubData = await loadGithubData(config.username);
  const avatarGrid = await loadAvatarGrid(config);

  const fontBuffers = {
    regular: await fs.readFile(FONT_REGULAR_PATH),
    bold: await fs.readFile(FONT_BOLD_PATH),
  };

  await fs.mkdir(CARDS_DIR, { recursive: true });

  for (const mode of ['light', 'dark']) {
    const palette = config.theme[mode];
    const outputs = [
      ['header', await renderHeaderCard(config, avatarGrid, palette, mode, fontBuffers)],
      ['about', await renderAboutCard(config, palette, fontBuffers)],
      ['stack', await renderStackCard(config, palette, fontBuffers)],
      ['stats', await renderStatsCard(githubData, palette, fontBuffers)],
      ['languages', await renderLanguagesCard(githubData, palette, fontBuffers)],
      ['streak', await renderStreakCard(githubData, palette, fontBuffers)],
      ['projects-heading', await renderProjectsHeadingCard(palette, fontBuffers)],
      ['footer', await renderFooterCard(palette, fontBuffers)],
    ];

    for (let i = 0; i < Math.min(4, (config.projects || []).length); i++) {
      outputs.push([`project-${i}`, await renderProjectCard(config.projects[i], i, palette, fontBuffers)]);
    }
    for (let i = 0; i < Math.min(4, (config.links || []).length); i++) {
      outputs.push([`link-${i}`, await renderLinkCard(config.links[i], i, palette, fontBuffers)]);
    }

    await Promise.all(
      outputs.map(([name, svg]) =>
        fs.writeFile(path.join(CARDS_DIR, `${name}-${mode}.svg`), svg, 'utf8')
      )
    );
  }

  await fs.writeFile(README_PATH, buildReadme(config), 'utf8');
  await fs.writeFile(PREVIEW_PATH, buildPreviewHtml(config), 'utf8');

  console.log(`Rendered light & dark SVG cards to ${CARDS_DIR}, updated README.md and preview.html.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
