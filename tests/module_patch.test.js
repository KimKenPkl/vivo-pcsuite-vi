'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { run, readText, replaceOne } = require('../core/lib/module_patch');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vivo-module-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const resources = path.join(root, 'FakeModule', 'resources');
  fs.mkdirSync(resources, { recursive: true });
  const data = [Buffer.from('{"version":"1.0"}'), Buffer.from('const language="zh_CN";')];
  const header = { files: {} };
  let offset = 0;
  for (const [i, name] of ['package.json', 'main.js'].entries()) {
    header.files[name] = { size: data[i].length, offset: String(offset) };
    offset += data[i].length;
  }
  const json = Buffer.from(JSON.stringify(header));
  const bytes = Buffer.alloc(16 + Math.ceil(json.length / 4) * 4);
  bytes.writeUInt32LE(4, 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.writeUInt32LE(bytes.length - 12, 8);
  bytes.writeUInt32LE(json.length, 12);
  json.copy(bytes, 16);
  const archive = path.join(resources, 'app.asar');
  fs.writeFileSync(archive, Buffer.concat([bytes, ...data]));
  const spec = {
    dir: 'FakeModule', exe: 'nonexistent.exe', version: '1.0', entry: 'main.js',
    localeFiles: ['locale.json'],
    plan(a) {
      return {
        replacements: new Map([['main.js', Buffer.from(replaceOne(readText(a, 'main.js'), '"zh_CN"', '"vi_VN"', 'fake'))]]),
        locales: new Map([['locale.json', Buffer.from('{"hello":"Xin chào"}\n')]]),
        report: 'synthetic test',
      };
    },
  };
  return { root, resources, archive, spec };
}

test('dry-run writes nothing, apply is idempotent and restore removes added locale', (t) => {
  const { root, resources, archive, spec } = fixture(t);
  const initial = fs.readFileSync(archive);
  const quiet = () => {};
  run(spec, [root, '--dry-run'], quiet);
  assert.deepEqual(fs.readdirSync(resources), ['app.asar']);
  run(spec, [root], quiet);
  const patched = fs.readFileSync(archive);
  assert.notDeepEqual(initial, patched);
  run(spec, [root, '--verify'], quiet);
  run(spec, [root], quiet);
  assert.deepEqual(fs.readFileSync(archive), patched);
  run(spec, [root, '--restore', '--dry-run'], quiet);
  assert.deepEqual(fs.readFileSync(archive), patched);
  run(spec, [root, '--restore'], quiet);
  assert.deepEqual(fs.readFileSync(archive), initial);
  assert.equal(fs.existsSync(path.join(resources, 'locale.json')), false);
});

test('unsupported version and unknown flags fail before mutation', (t) => {
  const { root, resources, spec } = fixture(t);
  assert.throws(() => run({ ...spec, version: '2.0' }, [root], () => {}));
  assert.throws(() => run(spec, [root, '--force'], () => {}));
  assert.deepEqual(fs.readdirSync(resources), ['app.asar']);
});

test('tampered archive backup is detected on verification and restore', (t) => {
  const { root, resources, archive, spec } = fixture(t);
  run(spec, [root], () => {});
  const backupRoot = path.join(resources, '_vivo_vi_backup');
  const backup = path.join(backupRoot, fs.readdirSync(backupRoot)[0], 'app.asar');
  fs.appendFileSync(backup, 'corrupt');
  const patched = fs.readFileSync(archive);
  assert.throws(() => run(spec, [root, '--verify'], () => {}));
  assert.throws(() => run(spec, [root, '--restore'], () => {}));
  assert.deepEqual(fs.readFileSync(archive), patched);
});

test('unmatched anchor and failed archive commit do not leave JSON changes', (t) => {
  const { root, resources, archive, spec } = fixture(t);
  const initial = fs.readFileSync(archive);
  assert.throws(() => run({ ...spec, plan(a) { replaceOne(readText(a, 'main.js'), 'missing', 'x', 'test'); } }, [root], () => {}));
  assert.deepEqual(fs.readdirSync(resources), ['app.asar']);
  const original = fs.renameSync;
  fs.renameSync = (src, dst) => {
    if (dst === archive) throw new Error('Simulated locked archive');
    return original(src, dst);
  };
  try {
    assert.throws(() => run(spec, [root], () => {}), /Simulated locked/);
  } finally { fs.renameSync = original; }
  assert.deepEqual(fs.readFileSync(archive), initial);
  assert.equal(fs.existsSync(path.join(resources, 'locale.json')), false);
  assert.equal(fs.readdirSync(resources).some((name) => name.includes('.vi-tmp-')), false);
});
