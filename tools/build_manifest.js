#!/usr/bin/env node
'use strict';

/**
 * build_manifest.js — Sinh manifest khoá bắt buộc cho bộ dịch VClaw.
 *
 * Manifest cho phép CI kiểm tra độ phủ bản dịch mà không cần cài vivo PC Suite.
 * Chạy script này mỗi khi vivo ra bản VClaw mới (có thêm khoá).
 *
 * Cách dùng:
 *   node tools/build_manifest.js [installDir]
 *
 * Kết quả: core/vclaw/manifest.json
 *   {
 *     "source": "en_US",
 *     "vclawVersion": "...",
 *     "files": { "agents.json": ["title", "subtitle", ...], ... }
 *   }
 */

const fs = require('fs');
const path = require('path');

const installDir = process.argv[2] || 'C:\\Program Files (x86)\\pcsuite';
const localesRoot = path.join(installDir, 'VClaw', 'resources', 'locales');
const enDir = path.join(localesRoot, 'en_US');
const viDir = path.join(localesRoot, 'vi_VN');
const outFile = path.join(__dirname, '..', 'core', 'vclaw', 'manifest.json');
const overlayDir = path.join(__dirname, '..', 'core', 'vclaw', 'locales', 'vi_VN');

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = v;
  }
  return out;
}

function readJson(file) {
  let raw = fs.readFileSync(file, 'utf8');
  if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);
  return JSON.parse(raw);
}

if (!fs.existsSync(enDir)) {
  console.error('[LOI] Khong tim thay locale en_US: ' + enDir);
  process.exit(1);
}

const files = {};
let total = 0;

for (const name of fs.readdirSync(enDir).filter((f) => f.endsWith('.json')).sort()) {
  const ref = flatten(readJson(path.join(enDir, name)));
  const viPath = path.join(viDir, name);

  if (!fs.existsSync(viPath)) {
    // Thiếu cả file: cần dịch toàn bộ
    files[name] = Object.keys(ref);
    total += files[name].length;
    continue;
  }

  const vi = flatten(readJson(viPath));
  // Giữ các khoá overlay ngay cả khi chạy trên máy đã Việt hoá.
  const overlay = fs.existsSync(path.join(overlayDir, name))
    ? flatten(readJson(path.join(overlayDir, name))) : {};
  const missing = Object.keys(ref).filter((k) => k in overlay || !(k in vi) ||
    (typeof ref[k] === 'string' && (typeof vi[k] !== 'string' || !vi[k].trim())));
  if (missing.length) {
    files[name] = missing;
    total += missing.length;
  }
}

let vclawVersion = 'unknown';
try {
  const pkgPath = path.join(installDir, 'VClaw', 'resources', 'app.asar');
  const { openAsar } = require('./lib/asar');
  if (fs.existsSync(pkgPath)) {
    const asar = openAsar(pkgPath);
    try {
      vclawVersion = JSON.parse(asar.readText('package.json')).version || 'unknown';
    } finally {
      asar.close();
    }
  }
} catch {
  /* bỏ qua */
}

const manifest = {
  $comment: 'Sinh tự động bởi tools/build_manifest.js — không sửa tay.',
  source: 'en_US',
  target: 'vi_VN',
  vclawVersion,
  generatedAt: new Date().toISOString(),
  totalKeys: total,
  files,
};

fs.writeFileSync(outFile, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

console.log('Da ghi manifest: ' + outFile);
console.log('So file can bo sung: ' + Object.keys(files).length);
console.log('So khoa can bo sung : ' + total);
for (const [name, keys] of Object.entries(files)) {
  console.log('  - ' + name + ': ' + keys.length);
}
