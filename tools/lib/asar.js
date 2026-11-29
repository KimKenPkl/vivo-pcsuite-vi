'use strict';

/**
 * lib/asar.js — Đọc file .asar của vivo PC Suite.
 *
 * Bố cục header (theo chuẩn asar của Electron):
 *   - 16 byte đầu: [0..3] = 4, [4..7] = headerSize, [8..11] = headerObjectSize,
 *     [12..15] = jsonLength
 *   - JSON bắt đầu tại offset 16
 *   - Vùng dữ liệu bắt đầu tại 8 + headerSize
 *
 * Thư viện này chỉ đọc. asar_write.js ghi archive cho các module phụ.
 */

const fs = require('fs');
const path = require('path');

const JSON_OFFSET = 16;

function readExact(fd, buf, position) {
  for (let off = 0; off < buf.length;) {
    const count = fs.readSync(fd, buf, off, buf.length - off, position + off);
    if (!count) throw new Error('File asar bi cat cut.');
    off += count;
  }
  return buf;
}

function openAsar(asarPath) {
  const fd = fs.openSync(asarPath, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const head = readExact(fd, Buffer.alloc(JSON_OFFSET), 0);
    const headerSize = head.readUInt32LE(4);
    const jsonLength = head.readUInt32LE(12);
    const base = 8 + headerSize;
    if (head.readUInt32LE(0) !== 4 || head.readUInt32LE(8) !== headerSize - 4 ||
        jsonLength <= 0 || jsonLength > 64 * 1024 * 1024 ||
        base !== JSON_OFFSET + Math.ceil(jsonLength / 4) * 4 || base > size) {
      throw new Error('Header asar khong hop le: ' + asarPath);
    }
    const header = JSON.parse(readExact(fd, Buffer.alloc(jsonLength), JSON_OFFSET).toString('utf8'));
    if (!header?.files || Array.isArray(header.files) || typeof header.files !== 'object') {
      throw new Error('Asar thieu muc luc: ' + asarPath);
    }
    return {
      fd, header, base, size,
      close: () => fs.closeSync(fd),
      readFile(relPath) {
        const node = getNode(header, relPath);
        if (!node || node.files || node.link !== undefined) return null;
        if (node.unpacked) {
          const unpackedPath = path.join(asarPath + '.unpacked', ...relPath.split('/'));
          return fs.existsSync(unpackedPath) ? fs.readFileSync(unpackedPath) : null;
        }
        const { offset, size: length } = packedRange(node, size - base, relPath);
        return readExact(fd, Buffer.alloc(length), base + offset);
      },
      readText(relPath) {
        return this.readFile(relPath)?.toString('utf8') ?? null;
      },
      listFiles() {
        const out = [];
        walk(header, '', out);
        return out;
      },
      has: (relPath) => Boolean(getNode(header, relPath)),
    };
  } catch (error) {
    fs.closeSync(fd);
    throw error;
  }
}

function packedRange(node, available, relPath) {
  const offset = Number(node.offset);
  const size = node.size;
  if (!/^\d+$/.test(String(node.offset)) || !Number.isSafeInteger(offset) ||
      !Number.isSafeInteger(size) || size < 0 || offset > available || size > available - offset) {
    throw new Error('Offset/kich thuoc asar khong hop le: ' + relPath);
  }
  return { offset, size };
}

function getNode(header, relPath) {
  let node = header;
  for (const part of relPath.split('/')) {
    if (!part || part === '.' || part === '..' || /[\\:]/.test(part) ||
        !node?.files || !Object.prototype.hasOwnProperty.call(node.files, part)) return null;
    node = node.files[part];
  }
  return node;
}

function walk(node, prefix, out) {
  if (node.files) {
    for (const [name, child] of Object.entries(node.files)) {
      walk(child, prefix ? prefix + '/' + name : name, out);
    }
    return;
  }
  out.push({
    path: prefix,
    size: Number(node.size || 0),
    offset: Number(node.offset || 0),
    unpacked: Boolean(node.unpacked),
    link: node.link,
  });
}

module.exports = { openAsar, getNode, walk, readExact, packedRange };
