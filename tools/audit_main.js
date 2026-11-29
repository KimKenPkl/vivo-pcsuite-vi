#!/usr/bin/env node
'use strict';

/**
 * audit_main.js — Quét app.asar của vivo PC Suite tìm chuỗi UI tiếng Trung còn sót.
 *
 * Cách dùng:
 *   node tools/audit_main.js [installDir] [--json] [--write]
 *
 *   --json   In báo cáo dạng JSON
 *   --write  Ghi báo cáo ra reports/audit_main.json
 *
 * Mã thoát: 0 = sạch, 1 = còn chuỗi sót hoặc lỗi.
 */

const fs = require('fs');
const path = require('path');
const { openAsar } = require('./lib/asar');

const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const AS_JSON = argv.includes('--json');
const WRITE = argv.includes('--write');
const installDir = argv.find((a) => !a.startsWith('--')) || 'C:\\Program Files (x86)\\pcsuite';
const asarPath = path.join(installDir, 'resources', 'app.asar');

const CJK = /[\u4e00-\u9fa5]/;
const UESC = /\\u(?:4[eEfF][0-9a-fA-F]{2}|[5-8][0-9a-fA-F]{3}|9[0-9a-fA-F]{3})/;

const UI_HINT = /(?:_v\(|title:|label:|placeholder:|defaultHeader:|defaultDesc:|desc:|description:|explain:|linkTitle:|subTitle:|confirmButtonText:|cancelButtonText:|okText:|cancelText:|emptyText:|tooltip:)(['"])((?:\\.|(?!\1).)*?)\1/g;

function decode(raw) {
  try {
    return JSON.parse(
      '"' +
        raw
          .replace(/\\'/g, "'")
          .replace(/(?<!\\)"/g, '\\"')
          .replace(/\r/g, '\\r')
          .replace(/\n/g, '\\n') +
        '"'
    );
  } catch {
    return raw.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  }
}

function skipFile(p) {
  if (!p.endsWith('.js')) return true;
  if (p.startsWith('node_modules/')) return true;
  if (p.endsWith('verdor3.js')) return true;
  if (p.endsWith('vi_runtime_l10n.js')) return true;
  if (p.includes('formatjs')) return true;
  if (/dist\/electron\/locales-(?!zh_CN\.js)/.test(p)) return true;
  if (/dist\/electron\/locales\/(?!zh_CN\/)/.test(p)) return true;
  if (/tinymce\/[^/]+\/langs\/(?!zh_CN)/.test(p)) return true;
  return false;
}

function main() {
  if (!fs.existsSync(asarPath)) {
    console.error('[LOI] Khong tim thay: ' + asarPath);
    process.exit(1);
  }

  const asar = openAsar(asarPath);
  const files = asar.listFiles();
  const hasHook = asar.has('dist/electron/vi_runtime_l10n.js');
  const hookSize = hasHook ? asar.listFiles().find((f) => f.path === 'dist/electron/vi_runtime_l10n.js').size : 0;

  const found = new Map();
  let scanned = 0;
  let scannedBytes = 0;

  for (const file of files) {
    if (file.unpacked || skipFile(file.path)) continue;
    if (file.size > 12 * 1024 * 1024) continue;

    let text;
    try {
      text = asar.readText(file.path);
    } catch {
      continue;
    }
    if (!text) continue;

    scanned++;
    scannedBytes += file.size;

    for (const m of text.matchAll(UI_HINT)) {
      if (!CJK.test(m[2]) && !UESC.test(m[2])) continue;
      const value = decode(m[2]);
      if (CJK.test(value) && !found.has(value)) found.set(value, file.path);
    }
  }

  asar.close();

  const report = {
    asar: asarPath,
    asarSizeMB: +(fs.statSync(asarPath).size / 1048576).toFixed(1),
    runtimeHook: { installed: hasHook, sizeKB: Math.round(hookSize / 1024) },
    scannedFiles: scanned,
    scannedMB: +(scannedBytes / 1048576).toFixed(1),
    missingCount: found.size,
    missing: [...found.entries()].map(([text, file]) => ({ text, file })),
  };

  if (WRITE) {
    const outDir = path.join(ROOT, 'reports');
    fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, 'audit_main.json');
    fs.writeFileSync(outFile, JSON.stringify(report, null, 2) + '\n', 'utf8');
    if (!AS_JSON) console.log('Da ghi bao cao: ' + outFile);
  }

  if (AS_JSON) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('== AUDIT APP CHINH ==');
    console.log('asar            : ' + report.asar);
    console.log('Dung luong      : ' + report.asarSizeMB + ' MB');
    console.log('Runtime hook    : ' + (hasHook ? 'DA CAI (' + report.runtimeHook.sizeKB + ' KB)' : 'CHUA CAI'));
    console.log('File da quet    : ' + scanned + ' (' + report.scannedMB + ' MB)');
    console.log('Chuoi CJK sot   : ' + found.size);
    if (found.size) {
      console.log('');
      console.log('Mau chuoi con sot:');
      let i = 0;
      for (const [text, file] of found) {
        console.log('  - "' + text.slice(0, 60) + '"  [' + file + ']');
        if (++i >= 15) break;
      }
      console.log('');
      console.log('Goi y: them ban dich vao core/custom_vi.json roi chay lai 1_VietHoa_PCSuite.bat.');
    }
  }

  process.exit(found.size === 0 ? 0 : 1);
}

main();
