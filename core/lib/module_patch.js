'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { openAsar } = require('../../tools/lib/asar');
const { repack } = require('../../tools/lib/asar_write');

const INSTALL_DIR = 'C:\\Program Files (x86)\\pcsuite';
const ORIGIN = /\n\/\* VIVO_PCSUITE_VI_ORIGIN:([a-f0-9]{64}) \*\/\n$/;
const tempName = (file) => file + '.vi-tmp-' + crypto.randomBytes(8).toString('hex');
const jsonBuffer = (data) => Buffer.from(JSON.stringify(data, null, 2) + '\n', 'utf8');
const parseJson = (buf) => JSON.parse(buf.toString('utf8').replace(/^\uFEFF/, ''));

function optionalFile(file) {
  try {
    return fs.readFileSync(file);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

function fileHash(file) {
  const hash = crypto.createHash('sha256');
  const buf = Buffer.allocUnsafe(4 * 1024 * 1024);
  const fd = fs.openSync(file, 'r');
  try {
    for (let n; (n = fs.readSync(fd, buf, 0, buf.length, null)) > 0;) {
      hash.update(buf.subarray(0, n));
    }
    return hash.digest('hex');
  } finally {
    fs.closeSync(fd);
  }
}

function readText(asar, entry) {
  const text = asar.readText(entry);
  if (typeof text !== 'string' || text.includes('\uFFFD')) {
    // A Unicode replacement character is legal in vendor JS; check UTF-8 by roundtrip instead.
    const bytes = asar.readFile(entry);
    if (!bytes || !bytes.equals(Buffer.from(text ?? ''))) throw new Error('Asar thieu tep UTF-8: ' + entry);
  }
  return text;
}

function replaceOne(text, needle, replacement, where) {
  const at = text.indexOf(needle);
  if (at < 0 || text.indexOf(needle, at + needle.length) >= 0) {
    throw new Error('Khong nhan dien duoc diem va: ' + where + '. Chua thay doi ban cai.');
  }
  return text.slice(0, at) + replacement + text.slice(at + needle.length);
}

function assertClosed(root, exe) {
  if (process.platform !== 'win32' || !fs.existsSync(path.join(root, exe))) return;
  const tool = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tasklist.exe');
  const result = execFileSync(tool, ['/FI', 'IMAGENAME eq ' + exe, '/FO', 'CSV', '/NH'], {
    encoding: 'utf8', windowsHide: true,
  });
  if (result.split(/\r?\n/).some((row) => row.toLowerCase().startsWith('"' + exe.toLowerCase() + '",'))) {
    throw new Error(exe + ' dang chay. Hay thoat han (ke ca o khay he thong) roi thu lai.');
  }
}

function within(root, rel) {
  const parts = rel.split('/');
  if (parts.some((p) => !p || p === '.' || p === '..' || /[\\:]/.test(p))) {
    throw new Error('Duong dan noi bo khong hop le.');
  }
  return path.join(root, ...parts);
}

function equal(a, b) {
  return a === null ? b === null : b !== null && a.equals(b);
}

function writeAtomic(file, bytes) {
  if (bytes === null) {
    fs.rmSync(file, { force: true });
    return;
  }
  const tmp = tempName(file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(tmp, bytes, { flag: 'wx' });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function makeBackup(backup, archive, sha, original) {
  const temp = tempName(backup);
  fs.mkdirSync(path.dirname(backup), { recursive: true });
  fs.mkdirSync(temp);
  try {
    fs.copyFileSync(archive, path.join(temp, 'app.asar'), fs.constants.COPYFILE_EXCL);
    if (fileHash(path.join(temp, 'app.asar')) !== sha) throw new Error('Asar goc da thay doi khi sao luu.');
    const inventory = {};
    for (const [name, bytes] of original) {
      inventory[name] = bytes !== null;
      if (bytes !== null) writeAtomic(within(path.join(temp, 'locales'), name), bytes);
    }
    fs.writeFileSync(path.join(temp, 'snapshot.json'), jsonBuffer(inventory));
    fs.renameSync(temp, backup);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function readBackup(backup, names) {
  const inventory = parseJson(fs.readFileSync(path.join(backup, 'snapshot.json')));
  return new Map(names.map((name) => {
    if (typeof inventory[name] !== 'boolean') throw new Error('Sao luu thieu muc: ' + name);
    const data = inventory[name] ? fs.readFileSync(within(path.join(backup, 'locales'), name)) : null;
    return [name, data];
  }));
}

// Thay ASAR sau cùng. Nếu có lỗi trước khi commit, hoàn nguyên mọi JSON đã đổi.
function installFiles(resources, archive, temp, before, after, checkClosed) {
  const touched = [];
  try {
    checkClosed();
    for (const [name, bytes] of after) {
      if (equal(before.get(name), bytes)) continue;
      writeAtomic(within(resources, name), bytes);
      touched.push(name);
    }
    if (temp) fs.renameSync(temp, archive);
  } catch (err) {
    const failed = [];
    for (const name of touched.reverse()) {
      try {
        writeAtomic(within(resources, name), before.get(name));
      } catch {
        failed.push(name);
      }
    }
    if (failed.length) err.message += '; khoi phuc JSON that bai: ' + failed.join(', ');
    throw err;
  }
}

function run(spec, argv, log = console.log) {
  const flags = new Set(argv.filter((arg) => arg.startsWith('--')));
  const args = argv.filter((arg) => !arg.startsWith('--'));
  if (args.length > 1 || [...flags].some((flag) => !['--dry-run', '--restore', '--verify'].includes(flag)) ||
      (flags.has('--verify') && flags.size > 1)) {
    throw new Error('Cu phap: [thu-muc-cai] [--dry-run | --verify | --restore [--dry-run]]');
  }
  const dry = flags.has('--dry-run');
  const verify = flags.has('--verify');
  const restore = flags.has('--restore');
  const root = path.join(path.resolve(args[0] || INSTALL_DIR), spec.dir);
  const resources = path.join(root, 'resources');
  const archive = path.join(resources, 'app.asar');
  const names = spec.localeFiles || [];
  const checkClosed = () => assertClosed(root, spec.exe);
  if (!dry && !verify) checkClosed();

  const current = openAsar(archive);
  let origin;
  try {
    const version = parseJson(current.readFile('package.json')).version;
    if (version !== spec.version) throw new Error('Phien ban ' + spec.dir + ' ' + version + ' chua duoc ho tro.');
    origin = readText(current, spec.entry).match(ORIGIN)?.[1];
  } finally {
    current.close();
  }
  if (!origin && restore) {
    log('[BO QUA] ' + spec.dir + ': chua co ban va asar cua repo.');
    return;
  }
  if (!origin && verify) throw new Error(spec.dir + ' chua duoc va giao dien.');
  const sha = origin || fileHash(archive);
  const backup = path.join(resources, '_vivo_vi_backup', sha);
  const saved = path.join(backup, 'app.asar');
  const source = origin ? saved : archive;
  if (origin && fileHash(saved) !== sha) throw new Error('Ban sao luu asar khong khop ma SHA-256.');
  const before = new Map(names.map((name) => [name, optionalFile(within(resources, name))]));
  const temp = tempName(archive);

  if (restore) {
    const original = readBackup(backup, names);
    if (!dry) {
      try {
        fs.copyFileSync(saved, temp, fs.constants.COPYFILE_EXCL);
        installFiles(resources, archive, temp, before, original, checkClosed);
      } finally {
        fs.rmSync(temp, { force: true });
      }
    }
    log((dry ? '[DU KIEN] ' : '[OK] ') + spec.dir + ': khoi phuc archive va locale cung phien ban.');
    return;
  }

  const a = openAsar(source);
  let plan;
  try {
    plan = spec.plan(a, resources, before);
    const main = plan.replacements.get(spec.entry);
    if (!main) throw new Error('Thieu diem danh dau trong ' + spec.entry);
    plan.replacements.set(spec.entry, Buffer.concat([main, Buffer.from('\n/* VIVO_PCSUITE_VI_ORIGIN:' + sha + ' */\n')]));
  } finally {
    a.close();
  }
  const sameArchive = Boolean(origin) && (() => {
    const installed = openAsar(archive);
    try {
      return [...plan.replacements].every(([name, buf]) => installed.readFile(name)?.equals(buf));
    } finally {
      installed.close();
    }
  })();
  const sameLocales = [...plan.locales].every(([name, buf]) => equal(before.get(name), buf));
  if (verify && (!sameArchive || !sameLocales)) throw new Error(spec.dir + ': tep da va khong khop ban dich.');
  if (dry || (sameArchive && sameLocales)) {
    log((dry ? '[DU KIEN] ' : '[OK] ') + spec.dir + ': ' + plan.report + (dry ? ' (khong ghi tep).' : ' (da ap dung).'));
    return;
  }
  if (!origin && !fs.existsSync(backup)) makeBackup(backup, archive, sha, before);
  if (fileHash(saved) !== sha) throw new Error('Khong the xac minh ban sao luu asar.');
  readBackup(backup, names);
  try {
    if (!sameArchive) repack(source, temp, plan.replacements);
    if (!origin && fileHash(archive) !== sha) throw new Error('Ban cai da thay doi, dung va de tranh ghi de cap nhat.');
    installFiles(resources, archive, sameArchive ? null : temp, before, plan.locales, checkClosed);
  } finally {
    fs.rmSync(temp, { force: true });
  }
  log('[OK] ' + spec.dir + ': ' + plan.report + '. Mo lai de ap dung.');
}

function cli(spec) {
  try {
    run(spec, process.argv.slice(2));
  } catch (err) {
    console.error('[LOI] ' + spec.dir + ': ' + err.message);
    if (err.code === 'EPERM' || err.code === 'EACCES') {
      console.error('Hay dong ung dung va chay tep .bat voi quyen Administrator.');
    }
    process.exitCode = 1;
  }
}

module.exports = { run, cli, readText, replaceOne, parseJson, jsonBuffer, fileHash, optionalFile };
