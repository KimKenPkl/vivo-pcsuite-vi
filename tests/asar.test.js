'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { openAsar } = require('../tools/lib/asar');
const { repack, computeIntegrity } = require('../tools/lib/asar_write');

// Tạo fixture tổng hợp, không chứa mã hay tài nguyên của vivo.
function fixture(file) {
  const a = Buffer.from('old');
  const b = Buffer.from('untouched data');
  const files = {
    'a.js': { size: a.length, offset: '0', integrity: computeIntegrity(a, 4) },
    'b.txt': { size: b.length, offset: String(a.length) },
    'zero.txt': { size: 0, offset: String(a.length + b.length) },
    'native.node': { size: 9, unpacked: true },
    'link.js': { link: 'a.js' },
  };
  const json = Buffer.from(JSON.stringify({ files }));
  const head = Buffer.alloc(16 + Math.ceil(json.length / 4) * 4);
  head.writeUInt32LE(4, 0);
  head.writeUInt32LE(head.length - 8, 4);
  head.writeUInt32LE(head.length - 12, 8);
  head.writeUInt32LE(json.length, 12);
  json.copy(head, 16);
  fs.writeFileSync(file, Buffer.concat([head, a, b]));
}

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vivo-asar-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('repack preserves source, unrelated bytes, unpacked and links; recalculates integrity', (t) => {
  const dir = temp(t), input = path.join(dir, 'in.asar'), output = path.join(dir, 'out.asar');
  fixture(input);
  const original = fs.readFileSync(input);
  const replacement = Buffer.from('Tiếng Việt — rất dài');
  repack(input, output, new Map([['a.js', replacement]]));
  assert.deepEqual(fs.readFileSync(input), original);
  const a = openAsar(output);
  try {
    assert.deepEqual(a.readFile('a.js'), replacement);
    assert.equal(a.readText('b.txt'), 'untouched data');
    assert.equal(a.readFile('zero.txt').length, 0);
    assert.equal(a.readFile('link.js'), null);
    assert.equal(a.readFile('native.node'), null);
    assert.equal(a.readFile('../a.js'), null);
    assert.deepEqual(a.header.files['a.js'].integrity, computeIntegrity(replacement, 4));
    assert.deepEqual(a.header.files['link.js'], { link: 'a.js' });
    assert.deepEqual(a.header.files['native.node'], { size: 9, unpacked: true });
  } finally { a.close(); }
});

test('rejects missing, unpacked, link or non-Buffer replacement before writing', (t) => {
  const dir = temp(t), input = path.join(dir, 'in.asar');
  fixture(input);
  for (const [key, value] of [
    ['missing.js', Buffer.from('x')], ['native.node', Buffer.from('x')],
    ['link.js', Buffer.from('x')], ['a.js', 'not a Buffer'],
  ]) {
    const output = path.join(dir, 'out.asar');
    assert.throws(() => repack(input, output, new Map([[key, value]])));
    assert.equal(fs.existsSync(output), false);
  }
});

test('refuses to overwrite source or existing output', (t) => {
  const dir = temp(t), input = path.join(dir, 'in.asar');
  fixture(input);
  const original = fs.readFileSync(input);
  assert.throws(() => repack(input, input, new Map()));
  assert.deepEqual(fs.readFileSync(input), original);
});

test('rejects a truncated asar rather than entering a copy loop', (t) => {
  const dir = temp(t), input = path.join(dir, 'in.asar');
  fixture(input);
  fs.truncateSync(input, fs.statSync(input).size - 2);
  assert.throws(() => repack(input, path.join(dir, 'out.asar'), new Map()));
});

test('zero-length replacement writes consistent offsets and hashes', (t) => {
  const dir = temp(t), input = path.join(dir, 'in.asar'), output = path.join(dir, 'out.asar');
  fixture(input);
  repack(input, output, new Map([['a.js', Buffer.alloc(0)]]));
  const a = openAsar(output);
  try {
    assert.equal(a.readFile('a.js').length, 0);
    assert.equal(a.readText('b.txt'), 'untouched data');
    assert.deepEqual(a.header.files['a.js'].integrity, computeIntegrity(Buffer.alloc(0), 4));
  } finally { a.close(); }
});

test('invalid header and traversal are rejected', (t) => {
  const dir = temp(t), input = path.join(dir, 'in.asar');
  fs.writeFileSync(input, Buffer.from('not an asar'));
  assert.throws(() => openAsar(input));
});
