#!/usr/bin/env node
'use strict';

/**
 * verify_install.js — Kiểm tra một bản cài vivo PC Suite đã được Việt hoá đầy đủ.
 *
 * Cách dùng:
 *   node tools/verify_install.js [installDir] [--json]
 *
 * Mã thoát: 0 = đạt tất cả, 1 = có mục chưa đạt.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { openAsar } = require('./lib/asar');
const { run } = require('../core/lib/module_patch');

const argv = process.argv.slice(2);
const AS_JSON = argv.includes('--json');
const installDir = argv.find((a) => !a.startsWith('--')) || 'C:\\Program Files (x86)\\pcsuite';

const appData = process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming');

const checks = [];

function check(name, status, detail) {
  checks.push({ name, status, detail });
}

function sha256(file) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(file));
  return h.digest('hex');
}

/* ------------------------------------------------------------------ */
/* 1. Cài đặt                                                          */
/* ------------------------------------------------------------------ */

const appAsar = path.join(installDir, 'resources', 'app.asar');
const mainOk = fs.existsSync(appAsar);
check('Thu muc cai dat', mainOk ? 'PASS' : 'FAIL', mainOk ? installDir : 'Khong tim thay ' + appAsar);

/* ------------------------------------------------------------------ */
/* 2. App chính                                                        */
/* ------------------------------------------------------------------ */

let hookInstalled = false;
let hookSize = 0;
let zhLocaleSize = 0;

if (mainOk) {
  try {
    const asar = openAsar(appAsar);
    hookInstalled = asar.has('dist/electron/vi_runtime_l10n.js');
    const files = asar.listFiles();
    const hook = files.find((f) => f.path === 'dist/electron/vi_runtime_l10n.js');
    const zh = files.find((f) => f.path === 'dist/electron/locales-zh_CN.js');
    hookSize = hook ? hook.size : 0;
    zhLocaleSize = zh ? zh.size : 0;
    asar.close();
  } catch (e) {
    check('Doc app.asar', 'FAIL', e.message);
  }
}

check(
  'Runtime hook tieng Viet',
  hookInstalled ? 'PASS' : 'FAIL',
  hookInstalled ? Math.round(hookSize / 1024) + ' KB' : 'Chua cai — chay 1_VietHoa_PCSuite.bat'
);

check(
  'Goi locale zh_CN da vá',
  zhLocaleSize > 200 * 1024 ? 'PASS' : 'WARN',
  Math.round(zhLocaleSize / 1024) + ' KB' + (zhLocaleSize > 200 * 1024 ? '' : ' (co the chua vá)')
);

const backupOrig = path.join(installDir, '_backup', 'app.asar');
check(
  'Ban sao luu goc',
  fs.existsSync(backupOrig) ? 'PASS' : 'WARN',
  fs.existsSync(backupOrig) ? Math.round(fs.statSync(backupOrig).size / 1048576) + ' MB' : 'Chua co _backup/app.asar'
);

/* ------------------------------------------------------------------ */
/* 3. Module Qt                                                        */
/* ------------------------------------------------------------------ */

const qtTargets = [
  ['vivoScreen', 'vivoScreen.exe'],
  ['vivoScreen', 'PCMode.exe'],
  ['vivoCamera', 'vCamera_core.dll'],
];

for (const [dir, name] of qtTargets) {
  const live = path.join(installDir, dir, name);
  const bak = path.join(installDir, '_backup_mirror', name);

  if (!fs.existsSync(live)) {
    check('Qt ' + name, 'SKIP', 'Khong co tren may nay');
    continue;
  }
  if (!fs.existsSync(bak)) {
    check('Qt ' + name, 'WARN', 'Chua co ban sao luu — co the chua vá');
    continue;
  }

  const patched = sha256(live) !== sha256(bak);
  check('Qt ' + name, patched ? 'PASS' : 'WARN', patched ? 'Da vá vi-VN.qm' : 'Giong ban goc (chua vá)');
}

/* ------------------------------------------------------------------ */
/* 4. VClaw                                                            */
/* ------------------------------------------------------------------ */

const vclawDir = path.join(installDir, 'VClaw');
const localesRoot = path.join(vclawDir, 'resources', 'locales');
const enDir = path.join(localesRoot, 'en_US');
const viDir = path.join(localesRoot, 'vi_VN');
const settingsPath = path.join(appData, 'VClaw', 'settings.json');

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

if (!fs.existsSync(vclawDir)) {
  check('Module VClaw', 'SKIP', 'Chua cai VClaw');
} else {
  let total = 0;
  let translated = 0;

  if (fs.existsSync(enDir) && fs.existsSync(viDir)) {
    for (const name of fs.readdirSync(enDir).filter((f) => f.endsWith('.json'))) {
      const ref = flatten(readJson(path.join(enDir, name)));
      total += Object.keys(ref).length;
      const viPath = path.join(viDir, name);
      if (!fs.existsSync(viPath)) continue;
      const vi = flatten(readJson(viPath));
      translated += Object.keys(ref).filter((k) => k in vi).length;
    }
  }

  const coverage = total ? +((translated / total) * 100).toFixed(1) : 0;
  check('VClaw — do phu ban dich', coverage >= 100 ? 'PASS' : 'FAIL', coverage + '% (' + translated + '/' + total + ')');

  let language = null;
  if (fs.existsSync(settingsPath)) {
    try {
      language = readJson(settingsPath).language;
    } catch {
      language = 'loi';
    }
  }
  check('VClaw — ngon ngu da luu', language === 'vi_VN' ? 'PASS' : 'WARN',
    language || 'Chua khoi dong VClaw sau khi va');
}

for (const [label, module] of [
  ['VClaw — archive giao dien', '../core/vclaw/patch_vclaw'],
  ['PC tu xa — archive giao dien', '../core/vivocontrol/patch_vivocontrol'],
]) {
  const { spec } = require(module);
  if (!fs.existsSync(path.join(installDir, spec.dir, 'resources', 'app.asar'))) {
    check(label, 'SKIP', 'Module chua cai');
    continue;
  }
  try {
    let detail = '';
    run(spec, [installDir, '--verify'], (text) => { detail = text; });
    check(label, 'PASS', detail);
  } catch (error) {
    check(label, 'FAIL', error.message);
  }
}

/* ------------------------------------------------------------------ */
/* Báo cáo                                                             */
/* ------------------------------------------------------------------ */

const failed = checks.filter((c) => c.status === 'FAIL');
const warned = checks.filter((c) => c.status === 'WARN');

if (AS_JSON) {
  console.log(JSON.stringify({ installDir, checks, failed: failed.length, warned: warned.length }, null, 2));
} else {
  console.log('== KIEM TRA BAN CAI ==');
  console.log('Thu muc: ' + installDir);
  console.log('');
  for (const c of checks) {
    const label = c.status.padEnd(4);
    console.log('  [' + label + '] ' + c.name.padEnd(28) + ' ' + (c.detail || ''));
  }
  console.log('');
  console.log('--------------------------------------------------------');
  console.log('Ket qua: ' + (checks.length - failed.length - warned.length) + ' dat, ' + warned.length + ' canh bao, ' + failed.length + ' that bai');
}

process.exit(failed.length === 0 ? 0 : 1);
