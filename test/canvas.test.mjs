import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  sanitizeSource,
  parseDataJs,
  parseImageBuffer,
  readImageDimensions,
  initBoard,
  addRound,
  validateBoard,
  upgradeBoard,
  ensureGitExclude
} from '../design-canvas/scripts/canvas.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATE_PATH = path.join(REPO_ROOT, 'design-canvas', 'template.html');
const EXAMPLE_DIR = path.join(REPO_ROOT, 'example');

function makeTempDir(prefix = 'design-canvas-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makePngBuffer(width, height) {
  const buf = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

test('sanitizeSource handles images, local prototypes with hash/query, and rejects unsafe paths', () => {
  assert.equal(sanitizeSource('screenshots/01A.png'), 'screenshots/01A.png');
  assert.equal(sanitizeSource('  ./screenshots/01A.webp  '), 'screenshots/01A.webp');
  assert.equal(sanitizeSource('././a/b.svg'), 'a/b.svg');
  assert.equal(sanitizeSource('../secret.png'), null);
  assert.equal(sanitizeSource('./../secret.png'), null);
  assert.equal(sanitizeSource('screenshots/../secret.png'), null);
  assert.equal(sanitizeSource('/etc/passwd.png'), null);
  assert.equal(sanitizeSource('screenshots/01A.png#hash'), null);
  assert.equal(sanitizeSource('javascript:alert(1)'), null);

  assert.equal(sanitizeSource('prototypes/02B.html#full', true), 'prototypes/02B.html#full');
  assert.equal(sanitizeSource('./prototypes/02B.htm?theme=dark#s2', true), 'prototypes/02B.htm?theme=dark#s2');
  assert.equal(sanitizeSource('https://example.com/demo?a=1#b', true), 'https://example.com/demo?a=1#b');
  assert.equal(sanitizeSource('https://user:secret@example.com/', true), null);
  assert.equal(sanitizeSource('https://', true), null);
  assert.equal(sanitizeSource('//evil.com/x.html', true), null);
  assert.equal(sanitizeSource('prototypes/../x.html#a', true), null);
  assert.equal(sanitizeSource('prototypes/x.html\n<script>', true), null);
});

test('parseImageBuffer decodes PNG, GIF, WebP, AVIF, SVG and real example JPEGs', () => {
  assert.deepEqual(parseImageBuffer(makePngBuffer(1440, 2560), '.png'), { width: 1440, height: 2560 });

  const gif = Buffer.alloc(10);
  gif.write('GIF89a', 0, 'ascii');
  gif.writeUInt16LE(320, 6);
  gif.writeUInt16LE(240, 8);
  assert.deepEqual(parseImageBuffer(gif, '.gif'), { width: 320, height: 240 });

  const vp8x = Buffer.alloc(30);
  vp8x.write('RIFF', 0, 'ascii');
  vp8x.write('WEBPVP8X', 8, 'ascii');
  const wMinus1 = 799, hMinus1 = 599;
  vp8x[24] = wMinus1 & 0xff; vp8x[25] = (wMinus1 >> 8) & 0xff; vp8x[26] = (wMinus1 >> 16) & 0xff;
  vp8x[27] = hMinus1 & 0xff; vp8x[28] = (hMinus1 >> 8) & 0xff; vp8x[29] = (hMinus1 >> 16) & 0xff;
  assert.deepEqual(parseImageBuffer(vp8x, '.webp'), { width: 800, height: 600 });

  const avif = Buffer.alloc(32);
  avif.write('ftypavif', 4, 'ascii');
  avif.write('ispe', 12, 'ascii');
  avif.writeUInt32BE(1200, 20);
  avif.writeUInt32BE(900, 24);
  assert.deepEqual(parseImageBuffer(avif, '.avif'), { width: 1200, height: 900 });

  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844"></svg>');
  assert.deepEqual(parseImageBuffer(svg, '.svg'), { width: 390, height: 844 });

  assert.deepEqual(readImageDimensions(path.join(EXAMPLE_DIR, 'screenshots', '02A.jpg')), { width: 780, height: 1688 });
});

test('initBoard, addRound, validateBoard, and upgradeBoard work end-to-end', () => {
  const tmp = makeTempDir();
  try {
    const boardDir = path.join(tmp, '.design', 'checkout');
    const init = initBoard(boardDir, { title: 'Checkout', gitExclude: false });
    assert.ok(fs.existsSync(init.canvas));
    assert.ok(fs.existsSync(init.data));
    assert.throws(() => initBoard(boardDir, { title: 'Checkout', gitExclude: false }), /already exists/);

    fs.writeFileSync(path.join(boardDir, 'screenshots', '01A.png'), makePngBuffer(780, 1688));
    fs.writeFileSync(path.join(boardDir, 'screenshots', '01B.png'), makePngBuffer(2880, 1800));
    fs.mkdirSync(path.join(boardDir, 'prototypes'), { recursive: true });
    fs.writeFileSync(path.join(boardDir, 'prototypes', 'flow.html'), '<!doctype html>');

    const r1 = addRound(boardDir, {
      title: 'Initial',
      variants: [
        { name: 'Mobile', prototype: './prototypes/flow.html#a', screens: [{ src: './screenshots/01A.png' }] },
        { name: 'Desktop', screens: [{ src: 'screenshots/01B.png', prototype: 'prototypes/flow.html#b' }] }
      ]
    }, { dpr: 2 });

    assert.equal(r1.round, 1);
    assert.deepEqual(r1.ids, ['01A', '01B']);
    assert.deepEqual(r1.warnings, []);

    const saved = parseDataJs(fs.readFileSync(init.data, 'utf8'));
    assert.equal(saved.rounds[0].variants[0].screens[0].width, 390);
    assert.equal(saved.rounds[0].variants[0].screens[0].height, 844);
    assert.equal(saved.rounds[0].variants[0].prototype, 'prototypes/flow.html#a');
    assert.equal(saved.rounds[0].variants[1].screens[0].width, 1440);
    assert.equal(saved.rounds[0].variants[1].screens[0].height, 900);

    // Duplicate ID must fail without mutating data.js
    assert.throws(() => addRound(boardDir, {
      title: 'Bad',
      variants: [{ id: '01A', screens: [{ src: 'screenshots/01A.png', width: 390, height: 844 }] }]
    }), /Duplicate variant ID/);
    assert.equal(parseDataJs(fs.readFileSync(init.data, 'utf8')).rounds.length, 1);

    // Aspect ratio mismatch + huge GPU dimension warnings
    fs.writeFileSync(path.join(boardDir, 'screenshots', 'tall.png'), makePngBuffer(1440, 18000));
    const r2 = addRound(boardDir, {
      title: 'Stress',
      basedOn: ['01A'],
      variants: [{ screens: [{ src: 'screenshots/tall.png', width: 1440, height: 900 }] }]
    });
    assert.equal(r2.ids[0], '02A');
    assert.ok(r2.warnings.some(w => w.includes('16384px')));
    assert.ok(r2.warnings.some(w => w.includes('aspect ratio')));

    fs.writeFileSync(init.canvas, 'old');
    upgradeBoard(boardDir);
    assert.equal(fs.readFileSync(init.canvas, 'utf8'), fs.readFileSync(TEMPLATE_PATH, 'utf8'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('ensureGitExclude works in both normal git repos and git worktrees', () => {
  const tmp = makeTempDir('dc-git-');
  const mainRepo = path.join(tmp, 'main');
  const worktree = path.join(tmp, 'wt');
  try {
    fs.mkdirSync(mainRepo, { recursive: true });
    execFileSync('git', ['init'], { cwd: mainRepo, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: mainRepo, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: mainRepo, stdio: 'ignore' });
    fs.writeFileSync(path.join(mainRepo, 'a.txt'), 'hi');
    execFileSync('git', ['add', '.'], { cwd: mainRepo, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: mainRepo, stdio: 'ignore' });
    execFileSync('git', ['worktree', 'add', '-b', 'wt-branch', worktree], { cwd: mainRepo, stdio: 'ignore' });

    // Inside worktree, .git is a file, not a directory.
    assert.ok(fs.statSync(path.join(worktree, '.git')).isFile());
    const excludeFile = ensureGitExclude(worktree);
    assert.ok(excludeFile && fs.existsSync(excludeFile));
    assert.match(fs.readFileSync(excludeFile, 'utf8'), /^\.design\/$/m);

    // Idempotent second call does not duplicate entries.
    ensureGitExclude(mainRepo);
    const matches = fs.readFileSync(excludeFile, 'utf8').match(/^\.design\/$/gm);
    assert.equal(matches?.length, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('repo integrity: template.html matches example/canvas.html, JS parses, and example validates cleanly', () => {
  const tpl = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  const exHtml = fs.readFileSync(path.join(EXAMPLE_DIR, 'canvas.html'), 'utf8');
  assert.equal(tpl, exHtml, 'example/canvas.html must stay byte-for-byte in sync with design-canvas/template.html');

  // Verify every inline <script> in template.html has valid JS syntax.
  for (const m of tpl.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    assert.doesNotThrow(() => new Function(m[1]));
  }

  const exampleBoard = parseDataJs(fs.readFileSync(path.join(EXAMPLE_DIR, 'data.js'), 'utf8'));
  const validation = validateBoard(exampleBoard, EXAMPLE_DIR);
  assert.deepEqual(validation.errors, []);
  assert.deepEqual(validation.warnings, []);

  const skill = fs.readFileSync(path.join(REPO_ROOT, 'design-canvas', 'SKILL.md'), 'utf8');
  assert.match(skill, /^disable-model-invocation:\s*true$/m);
  assert.doesNotMatch(skill, /Blick Redesign/i);
});
