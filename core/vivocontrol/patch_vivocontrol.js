#!/usr/bin/env node
'use strict';

const { cli, readText, replaceOne, jsonBuffer } = require('../lib/module_patch');
const vm = require('vm');

const entry = 'dist/main.js';
const ELECTRON_LOCALE = 'vvi';
const title = 'PC từ xa vivo';
const defaultLocale = 'getRenderI18nDefaultLocale=function(){return"vzh_rCN"}';
const defaultData = 'defaultLangData={lang:"vzh_rCN",isRtl:!1,language:"zh_CN",isRtlSysEnv:!1}';
const uiChange = 'r=Object.assign(Object.assign({},e),{isRtlSysEnv:n});';
const uiStrings = {
  'dist/1.js': [
    ['"手机或Pad远程控制和访问本机时需验证的密码"', '"Mật khẩu xác thực khi điện thoại hoặc máy tính bảng điều khiển và truy cập máy tính này"'],
    ['desc:"仅使用随机产生的临时密码作为安全验证"', 'desc:"Chỉ xác thực bằng mật khẩu tạm thời được tạo ngẫu nhiên"'],
    ['desc:"仅使用安全密码作为安全验证"', 'desc:"Chỉ xác thực bằng mật khẩu bảo mật"'],
  ],
  'dist/2.js': [
    ['e._v("暂无连接记录")', 'e._v("Chưa có lịch sử kết nối")'],
  ],
  'dist/3.js': [
    ['"手机或平板远程控制电脑"', '"Điều khiển máy tính từ điện thoại hoặc máy tính bảng"'],
    ['case 1:return"临时密码"', 'case 1:return"Mật khẩu tạm thời"'],
    ['case 2:return"安全密码"', 'case 2:return"Mật khẩu bảo mật"'],
    ['case 3:default:return"临时密码或安全密码"', 'case 3:default:return"Mật khẩu tạm thời hoặc mật khẩu bảo mật"'],
    ['>上一步</div>', '>Quay lại</div>'],
    ['5===e.step?"确认":"下一步"', '5===e.step?"Xác nhận":"Tiếp theo"'],
    ['title:"欢迎使用vivo远控PC"', 'title:"Chào mừng đến với PC từ xa vivo"'],
    ['cnt:"如需远程控制本设备，需在主控端输入设备代码及密码(密码区分大小写)进行连接。"', 'cnt:"Để điều khiển thiết bị này từ xa, hãy nhập mã thiết bị và mật khẩu trên thiết bị điều khiển. Mật khẩu phân biệt chữ hoa và chữ thường."'],
    ['title:"登录"', 'title:"Đăng nhập"'],
    ['cnt:"登录后可以把当前设备自动加入到设备列表内，让您在移动端设备列表便捷控制此设备。"', 'cnt:"Đăng nhập để tự động thêm máy tính này vào danh sách thiết bị và điều khiển thuận tiện từ điện thoại."'],
    ['title:"设备列表"', 'title:"Danh sách thiết bị"'],
    ['cnt:"登录账号即可将设备保存至设备列表，方便后续连接，支持查看设备列表和查看被控历史。"', 'cnt:"Đăng nhập để lưu thiết bị cho những lần kết nối sau, xem danh sách thiết bị và lịch sử điều khiển."'],
    ['title:"安全设置"', 'title:"Cài đặt bảo mật"'],
    ['cnt:"安全设置中可配置远控验证方式、密码更新策略、隐私设置。"', 'cnt:"Chọn cách xác thực điều khiển từ xa, cách cập nhật mật khẩu và cài đặt quyền riêng tư."'],
    ['title:"开机自启动"', 'title:"Khởi động cùng Windows"'],
    ['cnt:"设置开机启动，可以保障您在任意时刻都可直接控制此电脑。"', 'cnt:"Bật khởi động cùng Windows để máy tính sẵn sàng nhận kết nối điều khiển từ xa."'],
  ],
  'dist/4.js': [
    ['title:"鼠标键盘"', 'title:"Chuột và bàn phím"'],
    ['title:"文件传输"', 'title:"Truyền tệp"'],
    ['title:"取消连接"', 'title:"Ngắt kết nối"'],
  ],
};

function normalize(node) {
  if (typeof node === 'string') return node.normalize('NFC');
  if (Array.isArray(node)) return node.map(normalize);
  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, normalize(v)]));
  }
  return node;
}

function stringKeys(node, prefix = '') {
  return Object.entries(node).flatMap(([key, value]) => {
    if (typeof value === 'string' && value.trim()) return [prefix + key];
    return value && typeof value === 'object' ? stringKeys(value, prefix + key + '.') : [];
  });
}

function plan(a) {
  const viPath = 'dist/assets/lang/vvi.json';
  const vendorVi = JSON.parse(readText(a, viPath));
  const vi = normalize(vendorVi);
  const zh = JSON.parse(readText(a, 'dist/assets/lang/vzh_rCN.json'));
  const actual = new Set(stringKeys(vi));
  const expected = stringKeys(zh);
  if (!expected.length || expected.some((key) => !actual.has(key))) {
    throw new Error('Locale vvi cua vivoControl thieu khoa.');
  }
  vi.remote.VivoRemotePC = title;
  const replacements = new Map([[viPath, jsonBuffer(vi)]]);
  for (const name of [entry, 'dist/renderer.js']) {
    let text = readText(a, name);
    text = replaceOne(text, defaultLocale, `getRenderI18nDefaultLocale=function(){return"${ELECTRON_LOCALE}"}`, name + ': locale mac dinh');
    text = replaceOne(text, defaultData, `defaultLangData={lang:"${ELECTRON_LOCALE}",isRtl:!1,language:"vi_VN",isRtlSysEnv:!1}`, name + ': locale luc khoi dong');
    if (name === entry) {
      // Chỉ ánh xạ dữ liệu ngôn ngữ của cửa sổ. Không sửa payload chuyển đến dịch vụ PC từ xa.
      text = replaceOne(text, uiChange, 'r=Object.assign({},e,{isRtlSysEnv:n},e?.language==="zh_CN"?{lang:"vvi",language:"vi_VN",isRtl:!1}:{});', name + ': dong bo locale giao dien');
    } else {
      const start = `JSON.parse('{"remote":{"VivoRemotePC":${JSON.stringify(vendorVi.remote.VivoRemotePC)}`;
      const at = text.indexOf(start);
      const literal = at < 0 ? null : /^JSON\.parse\('(?:[^'\\]|\\[\s\S])*'\)/.exec(text.slice(at));
      if (!literal || text.indexOf(start, at + 1) >= 0) throw new Error('Khong nhan dien duoc locale vvi trong renderer.');
      text = replaceOne(text, literal[0], `JSON.parse(${JSON.stringify(JSON.stringify(vi))})`, name + ': locale vvi');
      for (const [source, translation] of [
        ['label:"远程控制"', 'label:"Điều khiển từ xa"'],
        ['label:"设备列表"', 'label:"Danh sách thiết bị"'],
        ['label:"设置",id:"step_4"', 'label:"Cài đặt",id:"step_4"'],
        ['e._v("手机")', 'e._v("Điện thoại")'],
        ['e._v("邮箱")', 'e._v("Email")'],
      ]) text = replaceOne(text, source, translation, name + ': nhan giao dien');
      text = text.replaceAll('e.userInfo.phone||"未设置昵称"', 'e.userInfo.phone||"Chưa đặt biệt danh"');
    }
    new vm.Script(text, { filename: name });
    replacements.set(name, Buffer.from(text, 'utf8'));
  }
  for (const [name, strings] of Object.entries(uiStrings)) {
    let text = readText(a, name);
    for (const [source, translation] of strings) {
      text = replaceOne(text, source, translation, name + ': chuoi hien thi');
    }
    new vm.Script(text, { filename: name });
    replacements.set(name, Buffer.from(text, 'utf8'));
  }
  for (const [file, original, translation] of [
    ['dist/static/html/monitor.html', '<title>远程控制</title>', '<title>Điều khiển từ xa</title>'],
    ['dist/static/html/load.html', '<title>Loading</title>', '<title>Đang tải</title>'],
  ]) {
    let text = replaceOne(readText(a, file), original, translation, file + ': tieu de');
    text = text.replace(/<html(?:\s+lang="en")?>/, '<html lang="vi">');
    replacements.set(file, Buffer.from(text, 'utf8'));
  }
  return { replacements, locales: new Map(), report: `PC tu xa, locale vvi ${expected.length}/${expected.length} khoa` };
}

const spec = { dir: 'vivoControl', exe: 'vivocontrol.exe', version: '3.0.6', entry, plan };
if (require.main === module) cli(spec);
module.exports = { spec };
