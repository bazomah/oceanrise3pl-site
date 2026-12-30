#!/usr/bin/env node
/**
 * OceanRise 3PL automated quality & security gate (CI checks).
 * Runs on every push/PR to main via .github/workflows/ci-checks.yml.
 *
 * Checks:
 *  1. JavaScript syntax (`node --check`) for all frontend JS files.
 *  2. Dashboard (`app/dashbord/index.html`) ?v= SHA-256 (10-hex LF) match for every JS & CSS asset.
 *  3. Courier PWA (`app/courier-v2/index.html` <-> `sw.js`) ?v= & SHELL_FILES integrity.
 *  4. No leaked backend secrets / service_role JWTs in public web directories.
 *  5. Unix LF line endings on all .sh shell scripts (prevents Linux CI/emulator failures).
 *  6. No committed PNG test screenshots inside tests/.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const errors = [];
const ok = [];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git' || ent.name === '_site') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const rel = p => path.relative(ROOT, p).replace(/\\/g, '/');
const sha10LF = filePath => {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(Buffer.from(raw, 'utf8')).digest('hex').slice(0, 10);
};

// 1. JS syntax check across dashboard, courier-v2, and marketing site
const jsDirs = ['app/dashboard', 'app/dashbord', 'app/courier-v2', 'home'];
const jsFiles = jsDirs.flatMap(d => walk(path.join(ROOT, d)).filter(f => f.endsWith('.js')));
for (const f of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    errors.push(`JS syntax error in ${rel(f)}: ${(e.stderr || e.message).toString().trim()}`);
  }
}
ok.push(`Checked JS syntax across ${jsFiles.length} frontend files`);

// 2. Dashboard ?v= SHA-256 hash verification (eager JS/CSS + lazy meta or-lazy)
const dashHtmlPath = path.join(ROOT, 'app/dashboard/index.html');
const dashHtml = fs.readFileSync(dashHtmlPath, 'utf8');
if (/<style[\s>]/i.test(dashHtml)) {
  errors.push('app/dashboard/index.html contains an inline <style> block; place styles in app/dashboard/css/*.css');
}
const dashScriptTags = [...dashHtml.matchAll(/<script\s+src="([^"]+)"/g)];
for (const [, src] of dashScriptTags) {
  if (!/^\/app\/dashboard\/(?:js\/(?:core|pages)\/)?[a-z0-9-]+\.js\?v=[0-9a-f]{10}$/.test(src)) {
    errors.push(`Invalid <script src> in app/dashboard/index.html: ${src}`);
  }
}
const dashRefs = [...dashHtml.matchAll(/\/app\/dashboard\/((?:(?:css|js\/core|js\/pages)\/)?[a-z0-9-]+\.(?:js|css))\?v=([0-9a-f]+)/g)];
if (dashRefs.length < 27) {
  errors.push(`Expected at least 27 versioned assets in app/dashboard/index.html, found ${dashRefs.length}`);
}
for (const [, sub, v] of dashRefs) {
  const target = path.join(ROOT, 'app/dashboard', sub);
  if (!fs.existsSync(target)) {
    errors.push(`Missing dashboard asset referenced in index.html: app/dashboard/${sub}`);
    continue;
  }
  const actual = sha10LF(target);
  if (actual !== v) {
    errors.push(`Stale ?v= hash for app/dashboard/${sub}: index.html has ?v=${v}, expected ?v=${actual}`);
  }
}
ok.push(`Verified ${dashRefs.length} dashboard asset ?v= SHA-256 hashes (eager + lazy)`);

// 3. Courier PWA version & SHELL_FILES sync
const cv2Html = fs.readFileSync(path.join(ROOT, 'app/courier-v2/index.html'), 'utf8');
const cv2Sw = fs.readFileSync(path.join(ROOT, 'app/courier-v2/sw.js'), 'utf8');
const swVerMatch = cv2Sw.match(/const\s+VERSION\s*=\s*['"]v2-(\d+)['"]/);
if (!swVerMatch) {
  errors.push('Could not find VERSION = "v2-N" in app/courier-v2/sw.js');
} else {
  const ver = swVerMatch[1];
  const htmlVers = [...cv2Html.matchAll(/\/app\/courier-v2\/[^"']+\?v=(\d+)/g)];
  if (!htmlVers.length) errors.push('No ?v= tags found in app/courier-v2/index.html');
  for (const [full, v] of htmlVers) {
    if (v !== ver) errors.push(`Version mismatch in app/courier-v2/index.html: ${full} != sw.js v2-${ver}`);
  }
  const swShellVers = [...cv2Sw.matchAll(/BASE\s*\+\s*['"]([^'"]+)\?v=(\d+)['"]/g)];
  for (const [, p, v] of swShellVers) {
    if (v !== ver) errors.push(`Version mismatch in app/courier-v2/sw.js SHELL_FILES: ${p}?v=${v} != v2-${ver}`);
  }
  const swShellPaths = [...cv2Sw.matchAll(/BASE\s*\+\s*['"]([^'"?]+)/g)].map(m => m[1]);
  for (const p of swShellPaths) {
    const target = path.join(ROOT, 'app/courier-v2', p);
    if (!fs.existsSync(target)) errors.push(`Missing file listed in courier-v2 sw.js SHELL_FILES: app/courier-v2/${p}`);
  }
  ok.push(`Verified courier-v2 PWA version v2-${ver} and ${swShellPaths.length} SHELL_FILES`);
}

// 4. Secret leak scan in public web files
const publicRoots = ['index.html', 'about', 'services', 'solutions', 'sectors', 'partnerships', 'contact', 'dashboard', 'android', 'app', 'home'];
const publicFiles = [];
for (const entry of publicRoots) {
  const full = path.join(ROOT, entry);
  if (!fs.existsSync(full)) continue;
  if (fs.statSync(full).isDirectory()) walk(full, publicFiles);
  else publicFiles.push(full);
}
const textExts = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.txt', '.svg']);
const forbiddenPatterns = [
  { name: 'Supabase secret key', re: /\bsb_secret_[A-Za-z0-9_-]{16,}/ },
  { name: 'Private key header', re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'Zoho OAuth token', re: /Zoho-oauthtoken\s+[A-Za-z0-9._-]{10,}/i },
];
let scannedPublic = 0;
for (const f of publicFiles) {
  if (!textExts.has(path.extname(f).toLowerCase())) continue;
  scannedPublic++;
  const txt = fs.readFileSync(f, 'utf8');
  for (const p of forbiddenPatterns) {
    if (p.re.test(txt)) errors.push(`Forbidden secret (${p.name}) detected in public file ${rel(f)}`);
  }
  // Decode any embedded JWTs and reject service_role tokens
  for (const m of txt.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g)) {
    try {
      const payload = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8'));
      if (payload && payload.role === 'service_role') {
        errors.push(`CRITICAL: service_role JWT leaked in public file ${rel(f)}`);
      }
    } catch {}
  }
}
ok.push(`Scanned ${scannedPublic} public web files for leaked secrets`);

// 5. Shell scripts must use Unix LF line endings (no CRLF)
const shFiles = walk(ROOT).filter(f => f.endsWith('.sh'));
let shBad = 0;
for (const f of shFiles) {
  if (fs.readFileSync(f).includes(13)) {
    shBad++;
    errors.push(`Shell script has Windows CRLF line endings (must be LF): ${rel(f)}`);
  }
}
if (!shBad) ok.push(`Verified Unix LF line endings on ${shFiles.length} shell script(s)`);

// 6. No committed PNG test screenshots inside tests/
const testPngs = walk(path.join(ROOT, 'tests')).filter(f => f.toLowerCase().endsWith('.png'));
if (testPngs.length) {
  errors.push(`Found ${testPngs.length} committed PNG screenshot(s) under tests/: ${testPngs.slice(0, 5).map(rel).join(', ')}`);
} else {
  ok.push('Verified 0 committed PNG screenshots under tests/');
}

// 7. Browser global lexical collision check across all eager + lazy dashboard scripts
const dashScripts = dashRefs.map(m => m[1]).filter(sub => sub.endsWith('.js'));
const seenDecls = new Map();
let colCount = 0;
for (const sub of dashScripts) {
  const code = fs.readFileSync(path.join(ROOT, 'app/dashboard', sub), 'utf8');
  for (const line of code.split(/\r?\n/)) {
    const m = line.match(/^(const|let|var|async\s+function|function)\s+([A-Za-z_$][A-Za-z0-9_$]*)/);
    if (!m) continue;
    const kind = m[1].replace(/\s+/, ' '), name = m[2];
    if (seenDecls.has(name)) {
      const prev = seenDecls.get(name);
      if (kind === 'const' || kind === 'let' || prev.kind === 'const' || prev.kind === 'let') {
        colCount++;
        errors.push(`Global lexical collision for '${name}': ${prev.kind} in app/dashboard/${prev.sub} vs ${kind} in app/dashboard/${sub}`);
      }
    } else {
      seenDecls.set(name, { kind, sub });
    }
  }
}
if (!colCount) ok.push(`Verified 0 global lexical collisions across ${dashScripts.length} dashboard scripts`);

for (const msg of ok) console.log('PASS:', msg);
if (errors.length) {
  console.error('\nCI CHECK FAILED:');
  for (const e of errors) console.error('FAIL:', e);
  process.exit(1);
}
console.log('\nALL CI CHECKS PASSED');
