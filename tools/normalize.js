#!/usr/bin/env node
'use strict';

/**
 * normalize.js — Chuẩn hoá Unicode toàn bộ bản dịch về NFC.
 *
 * Vì sao: tiếng Việt có thể được mã hoá ở dạng tổ hợp (NFD: "ệ" = "e" + dấu)
 * hoặc dựng sẵn (NFC: "ệ" = một ký tự). Hai dạng trông giống nhau nhưng so sánh
 * chuỗi sẽ khác nhau, khiến bộ vá tìm không thấy chuỗi cần thay.
 *
 * Cách dùng:
 *   node tools/normalize.js [--check]
 *
 *   --check   Chỉ báo cáo, không ghi (dùng trong CI)
 *
 * Mã thoát: 0 = đã sạch NFC, 1 = còn NFD (khi dùng --check).
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHECK_ONLY = process.argv.includes('--check');

const TARGETS = [
  'core/dictionary_vi.json',
  'core/custom_vi.json',
  ...fs
    .readdirSync(path.join(ROOT, 'core', 'vclaw', 'locales', 'vi_VN'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => 'core/vclaw/locales/vi_VN/' + f),
];

function normalizeDeep(value) {
  if (typeof value === 'string') return value.normalize('NFC');
  if (Array.isArray(value)) return value.map(normalizeDeep);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k.normalize('NFC')] = normalizeDeep(v);
    return out;
  }
  return value;
}

function countNfd(value) {
  if (typeof value === 'string') return value === value.normalize('NFC') ? 0 : 1;
  if (Array.isArray(value)) return value.reduce((s, v) => s + countNfd(v), 0);
  if (value && typeof value === 'object') {
    return Object.entries(value).reduce((s, [k, v]) => s + countNfd(k) + countNfd(v), 0);
  }
  return 0;
}

let totalNfd = 0;

for (const rel of TARGETS) {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) continue;

  let raw = fs.readFileSync(file, 'utf8');
  if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);

  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    console.error('[LOI] JSON khong hop le: ' + rel + ' — ' + e.message);
    process.exit(1);
  }

  const nfd = countNfd(data);
  totalNfd += nfd;

  if (nfd === 0) {
    console.log('  [OK]   ' + rel);
    continue;
  }

  if (CHECK_ONLY) {
    console.log('  [NFD]  ' + rel + ': ' + nfd + ' chuoi can chuan hoa');
    continue;
  }

  fs.writeFileSync(file, JSON.stringify(normalizeDeep(data), null, 2) + '\n', 'utf8');
  console.log('  [SUA]  ' + rel + ': da chuan hoa ' + nfd + ' chuoi sang NFC');
}

console.log('');
if (CHECK_ONLY) {
  console.log(totalNfd === 0 ? 'KET QUA: tat ca da o dang NFC.' : 'KET QUA: con ' + totalNfd + ' chuoi NFD.');
  process.exit(totalNfd === 0 ? 0 : 1);
}

console.log('KET QUA: da chuan hoa xong.');
