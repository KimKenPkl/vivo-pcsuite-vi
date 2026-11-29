#!/usr/bin/env node
'use strict';

// Integration test có bộ cài: chỉ ghi bản sao tạm, không chạy ứng dụng hay sao chép settings.
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
const { openAsar } = require('./lib/asar');
const { run, fileHash } = require('../core/lib/module_patch');

const sourceRoot = path.resolve(process.argv[2] || 'C:\\Program Files (x86)\\pcsuite');
const tempRoot = process.platform === 'win32'
  ? path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'Temp', 'opencode') : os.tmpdir();
fs.mkdirSync(tempRoot, { recursive: true });
const work = fs.mkdtempSync(path.join(tempRoot, 'vivo-copy-test-'));
const specs = [
  require('../core/vclaw/patch_vclaw').spec,
  require('../core/vivocontrol/patch_vivocontrol').spec,
];
try {
  for (const spec of specs) {
    const resources = path.join(sourceRoot, spec.dir, 'resources');
    const archive = path.join(resources, 'app.asar');
    const untouched = fileHash(archive);
    const source = openAsar(archive);
    let original;
    try {
      original = source.readText(spec.entry).match(/\n\/\* VIVO_PCSUITE_VI_ORIGIN:([a-f0-9]{64}) \*\/\n$/)?.[1];
    } finally { source.close(); }
    const input = original ? path.join(resources, '_vivo_vi_backup', original, 'app.asar') : archive;
    if (original) assert.equal(fileHash(input), original, 'source backup hash');
    const output = path.join(work, spec.dir, 'resources');
    fs.mkdirSync(output, { recursive: true });
    const target = path.join(output, 'app.asar');
    fs.copyFileSync(input, target);
    if (spec.dir === 'VClaw') {
      for (const lang of ['en_US', 'vi_VN']) {
        fs.cpSync(path.join(resources, 'locales', lang), path.join(output, 'locales', lang), { recursive: true });
      }
    }
    const locales = new Map((spec.localeFiles || []).map((rel) => {
      const file = path.join(output, rel);
      return [rel, fs.existsSync(file) ? fs.readFileSync(file) : null];
    }));
    const baseline = fileHash(target);
    run(spec, [work, '--dry-run']);
    assert.equal(fileHash(target), baseline, 'dry-run mutated archive');
    assert.equal(fs.existsSync(path.join(output, '_vivo_vi_backup')), false, 'dry-run wrote backup');
    run(spec, [work]);
    run(spec, [work, '--verify']);
    const patched = fileHash(target);
    run(spec, [work]);
    assert.equal(fileHash(target), patched, 'reapply changed archive');
    run(spec, [work, '--restore']);
    assert.equal(fileHash(target), baseline, 'restore did not match original SHA-256');
    for (const [name, bytes] of locales) {
      const file = path.join(output, name);
      if (bytes === null) assert.equal(fs.existsSync(file), false, 'restore left added locale');
      else assert.deepEqual(fs.readFileSync(file), bytes, 'restore changed locale');
    }
    assert.equal(fileHash(archive), untouched, 'live archive changed during read-only integration test');
    console.log('[PASS] ' + spec.dir + ': dry-run, apply, verify, idempotence, SHA-256 restore; source untouched.');
    fs.rmSync(path.join(work, spec.dir), { recursive: true, force: true });
  }
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
