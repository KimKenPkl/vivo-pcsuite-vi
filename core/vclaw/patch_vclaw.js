#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { cli, readText, replaceOne, parseJson, jsonBuffer, optionalFile } = require('../lib/module_patch');

const entry = 'dist-electron/main/index.js';
const overlayDir = path.join(__dirname, 'locales', 'vi_VN');
const overlays = ['agents.json', 'clawh5.json', 'cron.json', 'dashboard.json', 'setup.json', 'vsecurity.json'];
const localeFiles = overlays.map((f) => 'locales/vi_VN/' + f);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function loadLocale(file, bytes = fs.readFileSync(file)) {
  const data = parseJson(bytes);
  if (!isObject(data)) throw new Error('Tep locale phai la mot doi tuong: ' + file);
  return data;
}

function merge(base, overlay) {
  const result = { ...base };
  for (const [key, value] of Object.entries(overlay)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) {
      throw new Error('Khoa locale khong duoc ho tro: ' + key);
    }
    result[key] = isObject(value) ? merge(isObject(base[key]) ? base[key] : {}, value) : value;
  }
  return result;
}

function coverage(reference, translation) {
  let count = 0;
  let missing = 0;
  for (const [key, value] of Object.entries(reference)) {
    const vi = Object.prototype.hasOwnProperty.call(translation, key) ? translation[key] : undefined;
    if (isObject(value)) {
      const subtotal = coverage(value, isObject(vi) ? vi : {});
      count += subtotal.count;
      missing += subtotal.missing;
    } else {
      count++;
      if (vi === undefined || typeof vi !== typeof value || (typeof vi === 'string' && !vi.trim()) ||
          Array.isArray(vi) !== Array.isArray(value) || (value !== null && vi === null)) {
        missing++;
      }
    }
  }
  return { count, missing };
}

function plan(a, resources, before) {
  const locales = new Map();
  const translations = Object.create(null);
  const viDir = path.join(resources, 'locales', 'vi_VN');
  const reference = path.join(resources, 'locales', 'en_US');
  const referenceFiles = fs.readdirSync(reference).filter((name) => /^[a-z0-9]+\.json$/i.test(name)).sort();
  if (!referenceFiles.length || !overlays.every((name) => referenceFiles.includes(name))) {
    throw new Error('Thieu bo locale tham chieu cua VClaw.');
  }
  let count = 0;
  for (const name of referenceFiles) {
    const rel = 'locales/vi_VN/' + name;
    const viFile = path.join(viDir, name);
    const original = before.has(rel) ? before.get(rel) : optionalFile(viFile);
    let vi = original ? loadLocale(viFile, original) : {};
    if (before.has(rel)) {
      vi = merge(vi, loadLocale(path.join(overlayDir, name)));
      locales.set(rel, jsonBuffer(vi));
    }
    const total = coverage(loadLocale(path.join(reference, name)), vi);
    if (total.missing) throw new Error(name + ': locale tieng Viet con thieu ' + total.missing + ' khoa.');
    count += total.count;
    translations[path.basename(name, '.json')] = vi;
  }
  // Tên hiển thị dùng cho i18n, không sửa tên tiến trình, IPC hay nhận diện sản phẩm.
  if (!translations.common) throw new Error('Locale VClaw thieu common.json.');
  const rendererHtml = readText(a, 'dist/index.html');
  const entries = [...rendererHtml.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="\.\/(assets\/[a-zA-Z0-9_-]+\.js)"/g)];
  if (entries.length !== 1) throw new Error('Khong nhan dien duoc renderer VClaw.');
  const rendererEntry = 'dist/' + entries[0][1];
  let renderer = readText(a, rendererEntry);
  renderer = replaceOne(renderer, 'injectSupportedLanguageCodes(Object.keys(resources));',
    `Object.assign(resources.vi_VN??={},${JSON.stringify(translations)});resources.vi_VN.common.appName="VClaw";injectSupportedLanguageCodes(Object.keys(resources));`,
    'VClaw: tai locale renderer');
  renderer = replaceOne(renderer, 'l?d:"zh_CN"})(),fallbackLng:"en_US"',
    'l?d:(o&&d!=="zh_CN"?d:"vi_VN")})(),fallbackLng:"en_US"', 'VClaw: locale renderer luc khoi dong');

  let main = readText(a, entry);
  for (const [source, replacement, label] of [
    ['language:"zh_CN",startMinimized:', 'language:"vi_VN",startMinimized:', 'cau hinh mac dinh'],
    ['await gn("language","zh_CN")', 'await gn("language","vi_VN")', 'locale luc khoi dong cung Suite'],
    ['let Zc="zh_CN",Pv={}', 'let Zc="vi_VN",Pv={}', 'locale menu ban dau'],
    ['e=await t("language")||"zh_CN";Zc=eR(e)}catch{Zc="zh_CN"}', 'e=await t("language")||"vi_VN";Zc=eR(e==="zh_CN"?"vi_VN":e)}catch{Zc="vi_VN"}', 'locale menu du phong'],
    ['t.returnValue="zh_CN"}catch{t.returnValue=""}', 't.returnValue="vi_VN"}catch{t.returnValue=""}', 'locale IPC du phong'],
    ['const i=r?.language;if(i){const o=eR(i);wW(o)', 'const i=r?.language==="zh_CN"?"vi_VN":r?.language;if(i){const o=eR(i);wW(o)', 'locale nhan tu Suite'],
    ['webContents.send("language-changed",{lang:r})', 'webContents.send("language-changed",{lang:{...r,language:i}})', 'dong bo locale renderer'],
    ['title:"小V Claw",frame:!1', 'title:"VClaw",frame:!1', 'tieu de cua so'],
    ['async function nV(){return"小V Claw"}', 'async function nV(){return"VClaw"}', 'ten hien thi app'],
  ]) {
    main = replaceOne(main, source, replacement, 'VClaw: ' + label);
  }
  const splashEntry = 'dist/load.html';
  let splash = replaceOne(readText(a, splashEntry), '<html lang="en">', '<html lang="vi">', 'VClaw: HTML khoi dong');
  splash = replaceOne(splash, 'alt="loading"', 'alt="Đang tải"', 'VClaw: mo ta khoi dong');
  splash = replaceOne(splash, '>正在启动...</p>', '>Đang khởi động…</p>', 'VClaw: trang khoi dong');
  return {
    replacements: new Map([
      [entry, Buffer.from(main, 'utf8')],
      [rendererEntry, Buffer.from(renderer, 'utf8')],
      [splashEntry, Buffer.from(splash, 'utf8')],
    ]),
    locales,
    report: `${count}/${count} khoa tren ${referenceFiles.length} tep, ca renderer va locale tren dia`,
  };
}

const spec = { dir: 'VClaw', exe: 'VClaw.exe', version: '1.5.7', entry, plan, localeFiles };
if (require.main === module) cli(spec);
module.exports = { spec };
