# Changelog

Mọi thay đổi đáng chú ý của dự án được ghi ở đây.
Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), phiên bản theo [SemVer](https://semver.org/lang/vi/).

## [2.0.0] — 2026-11-29

Bản làm lại toàn diện để có thể công bố công khai.

### Thêm mới

- **Module Việt hoá VClaw AI** (`core/vclaw/`): bổ sung 4 tệp locale còn thiếu
  (`agents.json`, `dashboard.json`, `setup.json`, `clawh5.json`) và 18 khoá còn
  thiếu trong `cron.json`, đồng thời chuyển `language` sang `vi_VN`.
- **Bộ công cụ kiểm tra** (`tools/`):
  - `validate.js` — kiểm tra JSON/JS, độ phủ bản dịch, placeholder, chữ Hán sót.
  - `audit_main.js` — quét `app.asar` tìm chuỗi UI tiếng Trung còn sót.
  - `audit_vclaw.js` — đo độ phủ locale VClaw và chuỗi Hán cứng trong asar.
  - `verify_install.js` — xác minh một bản cài đã Việt hoá đầy đủ.
  - `build_manifest.js` — sinh manifest khoá bắt buộc cho CI.
- **Thư viện đọc asar** (`tools/lib/asar.js`) xử lý đúng header không chuẩn của vivo.
- **CI** trên GitHub Actions: kiểm tra cú pháp, độ phủ bản dịch và chặn commit tệp nhị phân.
- **Tài liệu**: kiến trúc, tính năng, thuật ngữ, xử lý lỗi, hướng dẫn đóng góp.

### Thay đổi

- `1_VietHoa_PCSuite.bat` gọi thêm bước Việt hoá VClaw sau khi vá `app.asar`.
- `3_Quet_Chuoi_Sot.bat` đổi tên thành `3_KiemTra_TiengViet.bat`, chạy cả audit app chính và VClaw.
- Chuẩn hoá thông báo console sang ASCII để không lỗi trên codepage 1252.

### Ghi chú kỹ thuật

- Xác nhận **không thể** chuyển app chính sang `LanguageTag=vi_VN` trong `config.ini`:
  bản nội địa Trung Quốc báo lỗi khi khởi động. Vì vậy dự án giữ kiến trúc
  inject vào bundle `zh_CN` + runtime hook, nhưng dùng locale `vi_VN` chính thức
  làm nguồn tham chiếu.
- VClaw đọc locale từ thư mục thật `resources/locales/vi_VN`, không nằm trong asar,
  nên chỉ cần hợp nhất JSON — không phải đóng gói lại 217 MB.

## [1.x] — Bản cộng đồng

- Bản vá gốc của [CheemsGalaxy](https://github.com/CheemsGalaxy/vivo-pcsuite-vi):
  vá `app.asar`, chèn runtime hook, tạo locale `vi_VN`, vá `vi-VN.qm` cho các module Qt.
