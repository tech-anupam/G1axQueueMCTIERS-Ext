import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = process.cwd();
const nextOutDir = path.join(root, 'out');
const distDir = path.join(root, 'dist');

function rmSafe(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, dstPath);
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function walkFiles(dir, result = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, result);
    } else {
      result.push(full);
    }
  }
  return result;
}

if (!fs.existsSync(nextOutDir)) {
  console.error('Missing out/ directory. Run `next build` first.');
  process.exit(1);
}

rmSafe(distDir);
copyDir(nextOutDir, distDir);

// 1. Rename `_next` -> `next` because Chrome MV3 forbids leading-underscore folders.
const underscoreNext = path.join(distDir, '_next');
const cleanNext = path.join(distDir, 'next');
if (fs.existsSync(underscoreNext)) {
  fs.renameSync(underscoreNext, cleanNext);
}

// 2. Rewrite `_next/` and `/_next/` references to `next/` across HTML, JS, CSS, TXT.
const textExts = new Set(['.html', '.js', '.css', '.json', '.txt', '.map']);
for (const file of walkFiles(distDir)) {
  const ext = path.extname(file);
  if (!textExts.has(ext)) continue;
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;
  if (content.includes('./_next/')) {
    content = content.replaceAll('./_next/', './next/');
    changed = true;
  }
  if (content.includes('/_next/')) {
    content = content.replaceAll('/_next/', './next/');
    changed = true;
  }
  if (content.includes('_next/')) {
    content = content.replaceAll('_next/', 'next/');
    changed = true;
  }
  if (changed) {
    fs.writeFileSync(file, content, 'utf8');
  }
}

// 3. Remove unused leading-underscore Next.js internal files (e.g. __next.* payloads if safe? Keep only if not prefixed at root).
for (const entry of fs.readdirSync(distDir, { withFileTypes: true })) {
  if (entry.name.startsWith('_') && entry.name !== '_locales' && entry.name !== '_metadata') {
    rmSafe(path.join(distDir, entry.name));
  }
}

// 4. Extract inline <script> blocks from HTML pages into external files for MV3 CSP compliance.
const inlineDir = path.join(distDir, 'next', 'static', 'inline');
fs.mkdirSync(inlineDir, { recursive: true });

for (const file of walkFiles(distDir)) {
  if (!file.endsWith('.html')) continue;
  let html = fs.readFileSync(file, 'utf8');
  let scriptIndex = 0;
  const pageStem = path.basename(file, '.html');

  html = html.replace(/<script([^>]*)>([\s\S]*?)<\/script>/gi, (match, attrs, body) => {
    if (/\bsrc\s*=/i.test(attrs)) return match;
    const trimmed = body.trim();
    if (!trimmed) return '';
    // Keep non-executable JSON/LD scripts untouched only if type says json, otherwise extract.
    if (/type\s*=\s*["']application\/(?:ld\+)?json["']/i.test(attrs)) return match;
    const hash = crypto.createHash('sha256').update(trimmed).digest('hex').slice(0, 10);
    const filename = `${pageStem}-inline-${scriptIndex++}-${hash}.js`;
    fs.writeFileSync(path.join(inlineDir, filename), trimmed, 'utf8');
    const cleanAttrs = attrs.replace(/\bnonce\s*=\s*["'][^"']*["']/gi, '').trim();
    const attrPart = cleanAttrs ? ` ${cleanAttrs}` : '';
    return `<script${attrPart} src="./next/static/inline/${filename}"></script>`;
  });

  // Also ensure any root-relative asset paths in href/src like href="/icons/..." become "./icons/..."
  html = html.replace(/(href|src)="\/(?!\/)/g, '$1="./');

  // Fix inline script path consistency inside HTML for CSS preload references
  fs.writeFileSync(file, html, 'utf8');
}

// 5. Copy bundled Figtree & JetBrains Mono woff2 fonts for Shadow DOM overlay usage.
const fontsDst = path.join(distDir, 'fonts');
fs.mkdirSync(fontsDst, { recursive: true });

const figtreeSrc = path.join(root, 'node_modules', '@fontsource-variable', 'figtree', 'files', 'figtree-latin-wght-normal.woff2');
const monoSrc = path.join(root, 'node_modules', '@fontsource-variable', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-wght-normal.woff2');

if (fs.existsSync(figtreeSrc)) {
  fs.copyFileSync(figtreeSrc, path.join(fontsDst, 'figtree-latin-wght-normal.woff2'));
}
if (fs.existsSync(monoSrc)) {
  fs.copyFileSync(monoSrc, path.join(fontsDst, 'jetbrains-mono-latin-wght-normal.woff2'));
}

// 6. Bundle MV3 background service worker and content script with esbuild.
await build({
  entryPoints: [path.join(root, 'src', 'extension', 'background.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['chrome114'],
  minify: true,
  outfile: path.join(distDir, 'background.js'),
});

await build({
  entryPoints: [path.join(root, 'src', 'extension', 'content.ts')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome114'],
  minify: true,
  outfile: path.join(distDir, 'content.js'),
});

await build({
  entryPoints: [path.join(root, 'src', 'extension', 'offscreen.ts')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome114'],
  minify: true,
  outfile: path.join(distDir, 'offscreen.js'),
});

// 7. Copy manifest.json, offscreen.html, and ensure icons are present.
const manifestSrc = path.join(root, 'extension', 'manifest.json');
fs.copyFileSync(manifestSrc, path.join(distDir, 'manifest.json'));
const offscreenHtmlSrc = path.join(root, 'extension', 'offscreen.html');
if (fs.existsSync(offscreenHtmlSrc)) {
  fs.copyFileSync(offscreenHtmlSrc, path.join(distDir, 'offscreen.html'));
}

const iconsSrc = path.join(root, 'public', 'icons');
if (fs.existsSync(iconsSrc)) {
  copyDir(iconsSrc, path.join(distDir, 'icons'));
}

// 8. Sanity checks for MV3 compliance.
const badRootEntries = fs.readdirSync(distDir).filter((n) => n.startsWith('_') && n !== '_locales' && n !== '_metadata');
if (badRootEntries.length > 0) {
  throw new Error(`Invalid MV3 root entries starting with underscore: ${badRootEntries.join(', ')}`);
}

const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const remainingInline = [...indexHtml.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)].filter(
  (m) => !/\bsrc\s*=/i.test(m[1]) && m[2].trim().length > 0,
);
if (remainingInline.length > 0) {
  throw new Error(`Found ${remainingInline.length} remaining inline script tag(s) in dist/index.html`);
}

if (indexHtml.includes('/_next/') || indexHtml.includes('../next/')) {
  throw new Error('Found broken _next or ../next/ reference in dist/index.html');
}

const manifest = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.json'), 'utf8'));
for (const req of ['background.js', 'content.js', 'offscreen.js', 'offscreen.html', 'index.html', 'icons/icon-16.png', 'icons/icon-128.png']) {
  if (!fs.existsSync(path.join(distDir, req))) {
    throw new Error(`Missing required extension output file: dist/${req}`);
  }
}

console.log(`Built ${manifest.name} v${manifest.version} -> dist/ (MV3 CSP verified)`);
