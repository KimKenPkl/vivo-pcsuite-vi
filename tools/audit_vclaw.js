#!/usr/bin/env node
'use strict';

/**
 * audit_vclaw.js — Kiểm tra mức độ Việt hoá module VClaw AI.
 *
 * Cách dùng:
 *   node tools/audit_vclaw.js [installDir] [--json] [--write]
 *
 * Kiểm tra:
 *   1. Độ phủ khoá của resources/locales/vi_VN so với en_US.
 *   2. Ngôn ngữ đang đặt trong %APPDATA%\VClaw\settings.json.
 *   3. Chuỗi tiếng Trung còn cứng trong app.asar của VClaw (dist/, dist-electron/).
 *
 * Mã thoát: 0 = đạt, 1 = còn thiếu.
 */

const fs = require('fs');
const path = require('path');
const { openAsar } = require('./lib/asar');
const { run } = require('../core/lib/module_patch');
const { spec } = require('../core/vclaw/patch_vclaw');

const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const AS_JSON = argv.includes('--json');
const WRITE = argv.includes('--write');
const installDir = argv.find((a) => !a.startsWith('--')) || 'C:\\Program Files (x86)\\pcsuite';

const vclawDir = path.join(installDir, 'VClaw');
const localesRoot = path.join(vclawDir, 'resources', 'locales');
const asarPath = path.join(vclawDir, 'resources', 'app.asar');
const appData = process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming');
const settingsPath = path.join(appData, 'VClaw', 'settings.json');

const CJK = /[\u3400-\u9fff]/g;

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

/* ------------------------------------------------------------------ */
/* 1. Độ phủ locale                                                    */
/* ------------------------------------------------------------------ */

const enDir = path.join(localesRoot, 'en_US');
const viDir = path.join(localesRoot, 'vi_VN');

const locale = { totalKeys: 0, translated: 0, missing: [], files: [] };

if (!fs.existsSync(enDir)) {
  console.error('[LOI] Khong tim thay locale en_US: ' + enDir);
  process.exit(1);
}

for (const name of fs.readdirSync(enDir).filter((f) => f.endsWith('.json')).sort()) {
  const ref = flatten(readJson(path.join(enDir, name)));
  const total = Object.keys(ref).length;
  locale.totalKeys += total;

  const viPath = path.join(viDir, name);
  if (!fs.existsSync(viPath)) {
    locale.files.push({ file: name, total, translated: 0, missing: total, note: 'thieu ca file' });
    locale.missing.push(...Object.keys(ref).map((k) => name + ':' + k));
    continue;
  }

  const vi = flatten(readJson(viPath));
  const missing = Object.keys(ref).filter((k) => !(k in vi) || typeof ref[k] !== typeof vi[k] ||
    (typeof vi[k] === 'string' && !vi[k].trim()));
  locale.translated += total - missing.length;
  locale.files.push({ file: name, total, translated: total - missing.length, missing: missing.length });
  locale.missing.push(...missing.map((k) => name + ':' + k));
}

locale.coverage = locale.totalKeys ? +((locale.translated / locale.totalKeys) * 100).toFixed(1) : 100;

/* ------------------------------------------------------------------ */
/* 2. Ngôn ngữ trong settings                                          */
/* ------------------------------------------------------------------ */

let language = null;
if (fs.existsSync(settingsPath)) {
  try {
    language = readJson(settingsPath).language || null;
  } catch {
    language = 'khong doc duoc';
  }
}

/* ------------------------------------------------------------------ */
/* 3. Chuỗi Hán cứng trong asar                                        */
/* ------------------------------------------------------------------ */

const hardcoded = [];
let scanned = 0;

if (fs.existsSync(asarPath)) {
  try {
    const asar = openAsar(asarPath);
    const files = asar.listFiles().filter(
      (f) =>
        !f.unpacked && !f.link &&
        /^dist(-electron)?\//.test(f.path) &&
        /\.(js|html)$/.test(f.path) &&
        f.size > 0 &&
        f.size < 32 * 1024 * 1024
    );

    for (const file of files) {
      const text = asar.readText(file.path);
      if (!text) continue;
      scanned++;
      const matches = text.match(CJK);
      if (matches) hardcoded.push({ file: file.path, count: matches.length });
    }
    asar.close();
  } catch (e) {
    console.error('[CANH BAO] Khong doc duoc VClaw app.asar: ' + e.message);
  }
}

hardcoded.sort((a, b) => b.count - a.count);
let archiveVerified = false;
let archiveDetail = '';
try {
  run(spec, [installDir, '--verify'], (text) => { archiveDetail = text; });
  archiveVerified = true;
} catch (err) {
  archiveDetail = err.message;
}

/* ------------------------------------------------------------------ */
/* Báo cáo                                                             */
/* ------------------------------------------------------------------ */

const report = {
  vclawDir,
  asar: fs.existsSync(asarPath) ? asarPath : null,
  language,
  expectedLanguage: 'vi_VN',
  locale,
  hardcodedCjkFiles: hardcoded,
  scannedFiles: scanned,
  archiveVerified,
  archiveDetail,
};

if (WRITE) {
  const outDir = path.join(ROOT, 'reports');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'audit_vclaw.json');
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2) + '\n', 'utf8');
  if (!AS_JSON) console.log('Da ghi bao cao: ' + outFile);
}

if (AS_JSON) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log('== AUDIT VCLAW AI ==');
  console.log('Ngon ngu hien tai : ' + (language || 'khong ro') + (language === 'vi_VN' ? '  [DAT]' : '  [CHUA DAT]'));
  console.log('Do phu ban dich   : ' + locale.coverage + '% (' + locale.translated + '/' + locale.totalKeys + ')');
  if (locale.missing.length) {
    console.log('Khoa con thieu    : ' + locale.missing.length);
    for (const f of locale.files) {
      if (f.missing) console.log('  - ' + f.file + ': thieu ' + f.missing + '/' + f.total + (f.note ? ' (' + f.note + ')' : ''));
    }
  }
  console.log('File da quet asar : ' + scanned);
  console.log('File con chu Han  : ' + hardcoded.length);
  console.log('Luu y: locale ngon ngu khac, log va comment khong dong nghia UI con tieng Trung.');
  console.log('Ban va renderer  : ' + (archiveVerified ? '[DAT] ' : '[CHUA DAT] ') + archiveDetail);
  for (const h of hardcoded.slice(0, 12)) console.log('  - ' + h.file + ': ' + h.count + ' ky tu');
}

const pass = locale.missing.length === 0 && archiveVerified;
process.exit(pass ? 0 : 1);
