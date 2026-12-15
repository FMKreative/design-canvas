#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE_PATH = path.resolve(SCRIPT_DIR, '..', 'template.html');
const BOARD_PREFIX = 'window.board = ';
const MAX_GPU_DIM = 16384;
const WARN_BYTES = 4 * 1024 * 1024;

export function sanitizeSource(raw, prototype = false) {
  if (typeof raw !== 'string') return null;
  let value = raw.trim();
  if (!value || /[\x00-\x1f]/.test(value)) return null;
  if (prototype && /^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.username || url.password) return null;
      return url.href;
    } catch {
      return null;
    }
  }
  value = value.replace(/^(?:\.\/)+/, '');
  const split = prototype ? value.search(/[?#]/) : -1;
  const file = split < 0 ? value : value.slice(0, split);
  const tail = split < 0 ? '' : value.slice(split);
  if (!file || /^[./\\]|[:\\?#%]|(^|\/)\.\.(\/|$)/.test(file)) return null;
  const ok = prototype ? /\.html?$/i.test(file) : /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(file);
  return ok ? file + tail : null;
}

export function stripQueryAndHash(p) {
  const i = p.search(/[?#]/);
  return i < 0 ? p : p.slice(0, i);
}

export function parseDataJs(text) {
  const trimmed = text.trim();
  const match = trimmed.match(/^window\.board\s*=\s*([\s\S]*?);?\s*$/);
  if (!match) throw new Error('data.js must start with "window.board = " followed by strict JSON.');
  return JSON.parse(match[1]);
}

export function formatDataJs(board) {
  return BOARD_PREFIX + JSON.stringify(board, null, 2) + ';\n';
}

export function readImageDimensions(filePath) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const stat = fs.fstatSync(fd);
    const initialSize = Math.min(stat.size, 65536);
    const buf = Buffer.alloc(initialSize);
    fs.readSync(fd, buf, 0, initialSize, 0);
    const dims = parseImageBuffer(buf, path.extname(filePath).toLowerCase());
    if (dims || stat.size <= initialSize) return dims;
    const full = Buffer.alloc(stat.size);
    buf.copy(full, 0, 0, initialSize);
    fs.readSync(fd, full, initialSize, stat.size - initialSize, initialSize);
    return parseImageBuffer(full, path.extname(filePath).toLowerCase());
  } finally {
    fs.closeSync(fd);
  }
}

export function parseImageBuffer(buf, ext = '') {
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 10 && (buf.subarray(0, 6).toString('ascii') === 'GIF87a' || buf.subarray(0, 6).toString('ascii') === 'GIF89a')) {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 3 < buf.length) {
      while (i < buf.length && buf[i] !== 0xff) i++;
      while (i < buf.length && buf[i] === 0xff) i++;
      if (i >= buf.length) break;
      const marker = buf[i++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
      if (i + 1 >= buf.length) break;
      const len = buf.readUInt16BE(i);
      if (len < 2 || i + len > buf.length) break;
      const isSof = (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf);
      if (isSof && i + 7 < buf.length) {
        return { width: buf.readUInt16BE(i + 5), height: buf.readUInt16BE(i + 3) };
      }
      i += len;
    }
    return null;
  }
  if (buf.length >= 30 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    const chunk = buf.subarray(12, 16).toString('ascii');
    if (chunk === 'VP8 ' && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === 'VP8L' && buf[20] === 0x2f) {
      const bits = buf.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') {
      const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return { width, height };
    }
  }
  if (buf.length >= 16 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const idx = buf.indexOf(Buffer.from('ispe'));
    if (idx >= 4 && idx + 16 <= buf.length) {
      return { width: buf.readUInt32BE(idx + 8), height: buf.readUInt32BE(idx + 12) };
    }
  }
  if (ext === '.svg' || buf.subarray(0, 512).toString('utf8').includes('<svg')) {
    const head = buf.subarray(0, 4096).toString('utf8');
    const tag = head.match(/<svg\b[^>]*>/i)?.[0];
    if (!tag) return null;
    const vb = tag.match(/\bviewBox\s*=\s*["']\s*[\d.eE+-]+[\s,]+[\d.eE+-]+[\s,]+([\d.eE+-]+)[\s,]+([\d.eE+-]+)\s*["']/i);
    if (vb) return { width: Math.round(Number(vb[1])), height: Math.round(Number(vb[2])) };
    const w = tag.match(/\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
    const h = tag.match(/\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
    if (w && h) return { width: Math.round(Number(w[1])), height: Math.round(Number(h[1])) };
  }
  return null;
}

export function variantLetter(index) {
  let n = index, out = '';
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

export function validateBoard(board, boardDir) {
  const errors = [];
  const warnings = [];
  if (!board || typeof board !== 'object' || !Array.isArray(board.rounds)) {
    return { errors: ['Board must be an object with a "rounds" array.'], warnings };
  }
  if (typeof board.title !== 'string' || !board.title.trim()) {
    warnings.push('Board "title" is missing or empty.');
  }
  const seenIds = new Set();
  for (const [rIdx, round] of board.rounds.entries()) {
    const roundLabel = `round ${rIdx + 1}`;
    if (!round || typeof round !== 'object') {
      errors.push(`${roundLabel} must be an object.`);
      continue;
    }
    if (typeof round.title !== 'string' || !round.title.trim()) {
      errors.push(`${roundLabel} is missing a non-empty "title".`);
    }
    if (round.basedOn != null) {
      if (!Array.isArray(round.basedOn)) {
        errors.push(`${roundLabel} "basedOn" must be an array of variant IDs.`);
      } else {
        for (const ref of round.basedOn) {
          if (typeof ref !== 'string' || !seenIds.has(ref)) {
            warnings.push(`${roundLabel} "basedOn" references unknown earlier ID "${ref}".`);
          }
        }
      }
    }
    if (!Array.isArray(round.variants) || !round.variants.length) {
      errors.push(`${roundLabel} must have at least one variant.`);
      continue;
    }
    for (const [vIdx, variant] of round.variants.entries()) {
      const vLabel = `${roundLabel} variant ${vIdx + 1}`;
      if (!variant || typeof variant !== 'object') {
        errors.push(`${vLabel} must be an object.`);
        continue;
      }
      if (typeof variant.id !== 'string' || !variant.id.trim()) {
        errors.push(`${vLabel} is missing a non-empty "id".`);
      } else if (seenIds.has(variant.id)) {
        errors.push(`Duplicate variant ID "${variant.id}".`);
      } else {
        seenIds.add(variant.id);
      }
      if (variant.prototype != null) {
        checkPrototype(variant.prototype, `${variant.id || vLabel} prototype`, boardDir, errors);
      }
      if (!Array.isArray(variant.screens) || !variant.screens.length) {
        errors.push(`Variant "${variant.id || vLabel}" must have at least one screen.`);
        continue;
      }
      for (const [sIdx, screen] of variant.screens.entries()) {
        const sLabel = `${variant.id || vLabel} screen ${sIdx + 1}`;
        if (!screen || typeof screen !== 'object') {
          errors.push(`${sLabel} must be an object.`);
          continue;
        }
        const safeSrc = sanitizeSource(screen.src, false);
        if (!safeSrc) {
          errors.push(`${sLabel} has invalid image path "${screen.src}".`);
        } else if (boardDir) {
          const abs = path.join(boardDir, safeSrc);
          if (!fs.existsSync(abs)) {
            errors.push(`${sLabel} image file not found: ${safeSrc}`);
          } else {
            const size = fs.statSync(abs).size;
            if (size > WARN_BYTES) {
              warnings.push(`${sLabel} (${safeSrc}) is ${(size / 1048576).toFixed(1)} MB; consider WebP or JPEG for faster loading.`);
            }
            const dims = readImageDimensions(abs);
            if (dims) {
              if (dims.width > MAX_GPU_DIM || dims.height > MAX_GPU_DIM) {
                warnings.push(`${sLabel} (${safeSrc}) is ${dims.width}x${dims.height}px (>16384px may hit browser GPU texture limits).`);
              }
              if (Number.isFinite(screen.width) && screen.width > 0 && Number.isFinite(screen.height) && screen.height > 0) {
                const expectedRatio = screen.width / screen.height;
                const actualRatio = dims.width / dims.height;
                if (Math.abs(expectedRatio - actualRatio) / actualRatio > 0.03) {
                  warnings.push(`${sLabel} aspect ratio (${screen.width}x${screen.height}) differs from image (${dims.width}x${dims.height}px).`);
                }
              }
            }
          }
        }
        if (!Number.isFinite(screen.width) || screen.width <= 0 || !Number.isFinite(screen.height) || screen.height <= 0) {
          errors.push(`${sLabel} must have positive numeric width and height.`);
        }
        if (screen.prototype != null) {
          checkPrototype(screen.prototype, `${sLabel} prototype`, boardDir, errors);
        }
      }
    }
  }
  return { errors, warnings };
}

function checkPrototype(raw, label, boardDir, errors) {
  const safe = sanitizeSource(raw, true);
  if (!safe) {
    errors.push(`${label} has invalid URL/path "${raw}".`);
    return;
  }
  if (!/^https?:\/\//i.test(safe) && boardDir) {
    const file = stripQueryAndHash(safe);
    if (!fs.existsSync(path.join(boardDir, file))) {
      errors.push(`${label} file not found: ${file}`);
    }
  }
}

export function ensureGitExclude(targetDir, pattern = '.design/') {
  try {
    const excludePath = execFileSync('git', ['rev-parse', '--git-path', 'info/exclude'], {
      cwd: targetDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
    if (!excludePath) return null;
    const resolved = path.resolve(targetDir, excludePath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    const existing = fs.existsSync(resolved) ? fs.readFileSync(resolved, 'utf8') : '';
    const lines = existing.split(/\r?\n/).map(l => l.trim());
    if (!lines.includes(pattern) && !lines.includes(pattern.replace(/\/$/, ''))) {
      const prefix = existing.length && !existing.endsWith('\n') ? '\n' : '';
      fs.writeFileSync(resolved, existing + prefix + pattern + '\n');
    }
    return resolved;
  } catch {
    return null;
  }
}

function writeAtomic(filePath, content) {
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, filePath);
}

export function initBoard(boardDir, { title = 'Design Canvas', gitExclude = true } = {}) {
  const absDir = path.resolve(boardDir);
  const dataPath = path.join(absDir, 'data.js');
  if (fs.existsSync(dataPath)) {
    throw new Error(`Board already exists at ${dataPath}. Use "add-round" or "upgrade" instead.`);
  }
  fs.mkdirSync(path.join(absDir, 'screenshots'), { recursive: true });
  fs.copyFileSync(TEMPLATE_PATH, path.join(absDir, 'canvas.html'));
  writeAtomic(dataPath, formatDataJs({ title, rounds: [] }));
  const excludePath = gitExclude ? ensureGitExclude(absDir) : null;
  return { dir: absDir, canvas: path.join(absDir, 'canvas.html'), data: dataPath, excludePath };
}

export function upgradeBoard(boardDir) {
  const absDir = path.resolve(boardDir);
  if (!fs.existsSync(absDir)) throw new Error(`Board directory not found: ${absDir}`);
  const dest = path.join(absDir, 'canvas.html');
  fs.copyFileSync(TEMPLATE_PATH, dest);
  return { canvas: dest };
}

export function addRound(boardDir, roundInput, { dpr = 1 } = {}) {
  const absDir = path.resolve(boardDir);
  const dataPath = path.join(absDir, 'data.js');
  if (!fs.existsSync(dataPath)) throw new Error(`data.js not found in ${absDir}. Run "init" first.`);
  const board = parseDataJs(fs.readFileSync(dataPath, 'utf8'));
  if (!Array.isArray(board.rounds)) board.rounds = [];
  const roundNumber = board.rounds.length + 1;
  const roundPrefix = String(roundNumber).padStart(2, '0');
  const round = structuredClone(roundInput);
  if (!Array.isArray(round.variants) || !round.variants.length) {
    throw new Error('Round must contain a non-empty "variants" array.');
  }
  for (const [vIdx, variant] of round.variants.entries()) {
    if (!variant.id) variant.id = roundPrefix + variantLetter(vIdx);
    const vDpr = Number(variant.dpr) || dpr;
    delete variant.dpr;
    if (typeof variant.prototype === 'string') {
      const clean = sanitizeSource(variant.prototype, true);
      if (clean) variant.prototype = clean;
    }
    if (!Array.isArray(variant.screens)) continue;
    for (const screen of variant.screens) {
      const sDpr = Number(screen.dpr) || vDpr;
      delete screen.dpr;
      if (typeof screen.src === 'string') {
        const clean = sanitizeSource(screen.src, false);
        if (clean) screen.src = clean;
      }
      if (typeof screen.prototype === 'string') {
        const clean = sanitizeSource(screen.prototype, true);
        if (clean) screen.prototype = clean;
      }
      if ((!screen.width || !screen.height) && typeof screen.src === 'string') {
        const imgPath = path.join(absDir, screen.src);
        if (fs.existsSync(imgPath)) {
          const dims = readImageDimensions(imgPath);
          if (dims) {
            screen.width = screen.width || Math.round(dims.width / sDpr);
            screen.height = screen.height || Math.round(dims.height / sDpr);
          }
        }
      }
    }
  }
  board.rounds.push(round);
  const result = validateBoard(board, absDir);
  if (result.errors.length) {
    throw new Error('Validation failed:\n- ' + result.errors.join('\n- '));
  }
  writeAtomic(dataPath, formatDataJs(board));
  return {
    round: roundNumber,
    ids: round.variants.map(v => v.id),
    warnings: result.warnings,
    canvas: path.join(absDir, 'canvas.html')
  };
}

function parseFlags(argv) {
  const args = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) flags[key] = true;
      else { flags[key] = next; i++; }
    } else {
      args.push(token);
    }
  }
  return { args, flags };
}

function runCli() {
  const { args, flags } = parseFlags(process.argv.slice(2));
  const [cmd, target] = args;
  try {
    if (cmd === 'init' && target) {
      const res = initBoard(target, {
        title: typeof flags.title === 'string' ? flags.title : path.basename(path.resolve(target)),
        gitExclude: !flags['no-git-exclude']
      });
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    if (cmd === 'add-round' && target) {
      const raw = typeof flags.file === 'string'
        ? fs.readFileSync(flags.file, 'utf8')
        : fs.readFileSync(0, 'utf8');
      const dpr = flags.dpr ? Number(flags.dpr) : 1;
      if (!Number.isFinite(dpr) || dpr <= 0) throw new Error('--dpr must be a positive number.');
      const res = addRound(target, JSON.parse(raw), { dpr });
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    if (cmd === 'validate' && target) {
      const absDir = path.resolve(target);
      const board = parseDataJs(fs.readFileSync(path.join(absDir, 'data.js'), 'utf8'));
      const res = validateBoard(board, absDir);
      console.log(JSON.stringify({ ok: res.errors.length === 0, ...res }, null, 2));
      if (res.errors.length) process.exit(1);
      return;
    }
    if (cmd === 'upgrade' && target) {
      console.log(JSON.stringify(upgradeBoard(target), null, 2));
      return;
    }
    if (cmd === 'measure' && target) {
      const dpr = flags.dpr ? Number(flags.dpr) : 1;
      const dims = readImageDimensions(path.resolve(target));
      if (!dims) throw new Error(`Could not read image dimensions from ${target}`);
      console.log(JSON.stringify({
        pixelWidth: dims.width,
        pixelHeight: dims.height,
        width: Math.round(dims.width / dpr),
        height: Math.round(dims.height / dpr),
        dpr
      }, null, 2));
      return;
    }
    console.error(
      'Usage:\n' +
      '  canvas.mjs init <boardDir> --title "Name" [--no-git-exclude]\n' +
      '  canvas.mjs add-round <boardDir> [--file round.json] [--dpr 2]\n' +
      '  canvas.mjs validate <boardDir>\n' +
      '  canvas.mjs upgrade <boardDir>\n' +
      '  canvas.mjs measure <imagePath> [--dpr 2]'
    );
    process.exit(1);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
