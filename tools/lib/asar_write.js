'use strict';

const fs = require('fs');
const crypto = require('crypto');
const { openAsar, getNode, packedRange, readExact } = require('./asar');

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

function computeIntegrity(buf, blockSize) {
  if (!Number.isSafeInteger(blockSize) || blockSize <= 0) {
    throw new Error('Kich thuoc khoi integrity khong hop le.');
  }
  const blocks = [];
  for (let off = 0; off < buf.length || off === 0; off += blockSize) {
    blocks.push(sha256(buf.subarray(off, off + blockSize)));
  }
  return { algorithm: 'SHA256', hash: sha256(buf), blockSize, blocks };
}

function writeAll(fd, buf) {
  for (let off = 0; off < buf.length;) {
    const count = fs.writeSync(fd, buf, off, buf.length - off);
    if (!count) throw new Error('Khong ghi duoc file asar.');
    off += count;
  }
}

// Ghi sang tệp mới. Không thay đổi tệp nguồn, symlink hay tài nguyên unpacked.
function repack(source, output, replacements) {
  const a = openAsar(source);
  let fd;
  let created = false;
  let complete = false;
  try {
    const entries = a.listFiles()
      .filter((f) => !f.unpacked && f.link === undefined)
      .map((f) => {
        const node = getNode(a.header, f.path);
        return { node, ...packedRange(node, a.size - a.base, f.path), path: f.path };
      }).sort((a, b) => a.offset - b.offset || a.size - b.size);
    const packed = new Set(entries.map((entry) => entry.path));
    for (const [name, buf] of replacements) {
      if (!packed.has(name) || !Buffer.isBuffer(buf)) throw new Error('Dich asar khong hop le: ' + name);
    }
    let offset = 0;
    let originalEnd = 0;
    for (const entry of entries) {
      if (entry.size && entry.offset < originalEnd) throw new Error('Muc asar chong len nhau: ' + entry.path);
      originalEnd = Math.max(originalEnd, entry.offset + entry.size);
      const { node } = entry;
      const rep = replacements.get(entry.path);
      node.offset = String(offset);
      if (rep) {
        node.size = rep.length;
        if (node.integrity) {
          if (node.integrity.algorithm !== 'SHA256') throw new Error('Integrity asar khong duoc ho tro.');
          node.integrity = computeIntegrity(rep, node.integrity.blockSize);
        }
      }
      offset += node.size;
    }
    const json = Buffer.from(JSON.stringify(a.header), 'utf8');
    const padded = Math.ceil(json.length / 4) * 4;
    const header = Buffer.alloc(16 + padded);
    header.writeUInt32LE(4, 0);
    header.writeUInt32LE(8 + padded, 4);
    header.writeUInt32LE(4 + padded, 8);
    header.writeUInt32LE(json.length, 12);
    json.copy(header, 16);

    fd = fs.openSync(output, 'wx');
    created = true;
    writeAll(fd, header);
    const copy = Buffer.allocUnsafe(4 * 1024 * 1024);
    for (const entry of entries) {
      const rep = replacements.get(entry.path);
      if (rep) {
        writeAll(fd, rep);
      } else {
        for (let done = 0; done < entry.size;) {
          const chunk = copy.subarray(0, Math.min(copy.length, entry.size - done));
          readExact(a.fd, chunk, a.base + entry.offset + done);
          writeAll(fd, chunk);
          done += chunk.length;
        }
      }
    }
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;

    const check = openAsar(output);
    try {
      if (check.size !== check.base + offset) throw new Error('Kich thuoc asar moi khong dung.');
      for (const [name, rep] of replacements) {
        if (!check.readFile(name)?.equals(rep)) throw new Error('Asar moi khong khop: ' + name);
      }
    } finally {
      check.close();
    }
    complete = true;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    a.close();
    if (created && !complete) fs.rmSync(output, { force: true });
  }
}

module.exports = { repack, computeIntegrity };
