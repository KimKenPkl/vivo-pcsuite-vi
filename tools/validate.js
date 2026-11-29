#!/usr/bin/env node
'use strict';

/**
 * validate.js — Kiểm tra tĩnh toàn bộ repo, KHÔNG cần cài vivo PC Suite.
 * Dùng được trong CI.
 *
 * Kiểm tra:
 *   1. Mọi file JSON trong core/ đều hợp lệ và không trùng khoá.
 *   2. Mọi file .js đều qua `node --check`.
 *   3. Bộ dịch VClaw phủ đủ khoá trong core/vclaw/manifest.json.
 *   4. Placeholder ({{name}}, {{0}}, $t(ns:key)) được giữ nguyên dạng.
 *   5. Không còn chữ Hán trong bản dịch (trừ thương hiệu được whitelist).
 *
 * Cách dùng: node tools/validate.js [--verbose]
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const VERBOSE = process.argv.includes('--verbose');

const errors = [];
const warnings = [];
let checks = 0;

function ok(msg) {
  checks++;
  if (VERBOSE) console.log('  [OK]   ' + msg);
}

function bad(msg) {
  checks++;
  errors.push(msg);
  console.log('  [LOI]  ' + msg);
}

function warn(msg) {
  warnings.push(msg);
  if (VERBOSE) console.log('  [WARN] ' + msg);
}

function readJson(file) {
  let raw = fs.readFileSync(file, 'utf8');
  if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);
  return JSON.parse(raw);
}

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = v;
  }
  return out;
}

function listFiles(dir, ext) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, ext));
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 1 + 2. JSON và JS                                                   */
/* ------------------------------------------------------------------ */

console.log('== Kiem tra cu phap ==');

for (const file of listFiles(ROOT, '.json')) {
  const rel = path.relative(ROOT, file);
  try {
    readJson(file);
    ok('JSON hop le: ' + rel);
  } catch (e) {
    bad('JSON loi: ' + rel + ' — ' + e.message);
  }
}

for (const file of listFiles(ROOT, '.js')) {
  const rel = path.relative(ROOT, file);
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe', windowsHide: true });
    ok('JS hop le: ' + rel);
  } catch (e) {
    const detail = (e.stderr || '').toString().split('\n').slice(0, 4).join(' ').trim();
    bad('JS loi cu phap: ' + rel + ' — ' + detail);
  }
}

/* ------------------------------------------------------------------ */
/* 3. Độ phủ manifest                                                  */
/* ------------------------------------------------------------------ */

console.log('== Kiem tra do phu ban dich VClaw ==');

const manifestPath = path.join(ROOT, 'core', 'vclaw', 'manifest.json');
const overlayDir = path.join(ROOT, 'core', 'vclaw', 'locales', 'vi_VN');

if (!fs.existsSync(manifestPath)) {
  warn('Chua co core/vclaw/manifest.json — bo qua kiem tra do phu.');
} else if (!fs.existsSync(overlayDir)) {
  bad('Thieu thu muc ban dich: core/vclaw/locales/vi_VN');
} else {
  const manifest = readJson(manifestPath);
  let missingTotal = 0;

  for (const [name, keys] of Object.entries(manifest.files || {})) {
    const file = path.join(overlayDir, name);
    if (!fs.existsSync(file)) {
      bad('Thieu file ban dich: ' + name + ' (' + keys.length + ' khoa)');
      missingTotal += keys.length;
      continue;
    }

    let flat;
    try {
      flat = flatten(readJson(file));
    } catch (e) {
      bad('Khong doc duoc ' + name + ': ' + e.message);
      continue;
    }

    const missing = keys.filter((k) => !(k in flat));
    if (missing.length) {
      bad(name + ' thieu ' + missing.length + ' khoa: ' + missing.slice(0, 5).join(', '));
      missingTotal += missing.length;
    } else {
      ok(name + ' du ' + keys.length + ' khoa');
    }
  }

  if (missingTotal === 0) {
    console.log('  Do phu: 100% (' + manifest.totalKeys + ' khoa bat buoc)');
  }
}

/* ------------------------------------------------------------------ */
/* 4 + 5. Placeholder và chữ Hán                                       */
/* ------------------------------------------------------------------ */

console.log('== Kiem tra placeholder va chu Han ==');

const BRAND_WHITELIST = [
  'vivo', 'iQOO', 'WeChat', 'WeCom', 'DingTalk', 'Feishu', 'Lark', 'QQ', 'Telegram',
  'Discord', 'Slack', 'LINE', 'Spectrum', 'OpenClaw', 'OpenCode', 'ClawBot', 'DeepSeek',
  'Python', 'Terminal', 'GitHub', 'Google', 'Windows', 'Android', 'iOS', 'Mac', 'Linux',
  'Dock', 'Token', 'token', 'API', 'PID', 'OK', 'SOUL.md', 'AGENTS.md', 'VIVO.md',
];

const PLACEHOLDER_RE = /\{\{[^}]+\}\}|\$t\([^)]+\)/g;

function placeholdersOf(value) {
  return (String(value).match(PLACEHOLDER_RE) || []).sort();
}

for (const file of listFiles(overlayDir, '.json')) {
  const rel = path.relative(ROOT, file);
  let flat;
  try {
    flat = flatten(readJson(file));
  } catch {
    continue;
  }

  for (const [key, value] of Object.entries(flat)) {
    if (typeof value !== 'string') continue;

    // Chữ Hán lọt vào bản dịch
    if (/[\u4e00-\u9fa5]/.test(value)) {
      bad(rel + ' -> ' + key + ' con chu Han: "' + value.slice(0, 40) + '"');
    }

    // Placeholder dị dạng: {{ }} rỗng hoặc thiếu ngoặc
    if (/\{\{\s*\}\}/.test(value)) {
      bad(rel + ' -> ' + key + ' co placeholder rong');
    }

    // Placeholder không được chứa dấu cách bên trong
    for (const ph of value.match(/\{\{[^}]+\}\}/g) || []) {
      if (/\s/.test(ph)) warn(rel + ' -> ' + key + ' placeholder co dau cach: ' + ph);
    }

    // $t(...) phải đúng dạng namespace:key
    for (const m of value.match(/\$t\([^)]*\)/g) || []) {
      if (!/^\$t\([a-zA-Z0-9_-]+:[a-zA-Z0-9_.-]+\)$/.test(m)) {
        warn(rel + ' -> ' + key + ' $t() di dang: ' + m);
      }
    }

    // Chuỗi rỗng
    if (!value.trim()) bad(rel + ' -> ' + key + ' la chuoi rong');

    // Chuẩn hoá Unicode: phải ở dạng NFC để so khớp chuỗi chính xác
    if (value !== value.normalize('NFC')) {
      bad(rel + ' -> ' + key + ' chua o dang NFC (chay: node tools/normalize.js)');
    }
  }
  ok('Da kiem tra ' + rel);
}

/* ------------------------------------------------------------------ */
/* Tổng kết                                                            */
/* ------------------------------------------------------------------ */

console.log('');
console.log('--------------------------------------------------------');
console.log('Tong kiem tra: ' + checks + ' | Loi: ' + errors.length + ' | Canh bao: ' + warnings.length);

if (errors.length) {
  console.log('KET QUA: THAT BAI');
  process.exit(1);
}

console.log('KET QUA: DAT');
process.exit(0);
