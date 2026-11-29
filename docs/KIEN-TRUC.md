# Kiến trúc bộ Việt hoá

## Các tầng

```text
EXE WinForms hoặc BAT
  → scripts/run_patch.ps1
     → core/patch_engine.js              app chính + Qt
     → core/vclaw/patch_vclaw.js          VClaw: archive + overlay JSON
     → core/vivocontrol/patch_vivocontrol.js  PC từ xa: archive
     → tools/verify_install.js
```

EXE nhúng ZIP mã nguồn, kiểm SHA-256 của từng tệp trước khi giải nén vào thư mục hỗ trợ riêng trong Program Files.
Không nhúng bộ cài vivo, Node, mô hình hoặc cấu hình tài khoản. Không giải nén qua đường dẫn liên kết.
Nút cài/khôi phục có xác nhận trước khi đóng các cửa sổ vivo. Không tự mở lại GUI vivo ở quyền quản trị.

## ASAR

Đây là bố cục Electron ASAR tiêu chuẩn: JSON ở offset 16, dữ liệu ở `8 + uint32LE(4)`.
`tools/lib/asar.js` kiểm header và giới hạn vùng dữ liệu; `asar_write.js` giữ link/unpacked và các tệp không sửa,
tính lại offset/integrity SHA-256 cho các tệp thay đổi. Không có yêu cầu định dạng ASAR riêng của vivo.

## App chính

Giữ chiến lược đã kiểm chứng: Việt hoá bundle `zh_CN`, dùng locale tiếng Việt có sẵn làm nguồn và thêm runtime hook.
Đổi đồng thời LanguageID/LanguageTag sang tiếng Việt từng khiến bản nội địa báo Error.
Chỉ đổi LanguageTag không giải quyết việc VClaw tự về tiếng Trung.

## VClaw

VClaw 1.5.7 có locale trên đĩa nhưng renderer còn nhúng locale đã biên dịch:
chỉ 10/14 namespace tiếng Việt. Main và renderer còn các mặc định nội địa `zh_CN`.
Vì vậy chỉ chép JSON hoặc sửa `settings.json` là chưa đủ.

Bản vá bổ sung 6 overlay JSON (223 khoá, gồm một khoá an toàn bị rỗng), nhúng đủ 14 namespace vào renderer,
đổi các điểm chọn locale nội địa sang tiếng Việt và giữ các ngôn ngữ khác.
Không sửa cơ chế login, endpoint, lõi AI hoặc tệp settings cá nhân.

## PC từ xa

vivoControl 3.0.6 có `vvi.json` đủ 156 khoá nhưng mặc định bundle chọn `vzh_rCN`.
Bản vá chọn `vvi` ở main/renderer, chuẩn NFC 70 giá trị và thay đúng các literal UI nội địa trong chunk.
Chỉ ánh xạ ngôn ngữ cửa sổ; payload điều khiển/xác thực chuyển đến dịch vụ được giữ nguyên.

## An toàn và khôi phục

- Runner kiểm phiên bản vivo 7.0.6; module phụ kiểm đúng phiên bản riêng.
- Chặn ghi archive module khi ứng dụng còn chạy; không có tuỳ chọn `--force`.
- Sao lưu module phụ theo SHA-256; ghi staging cùng ổ; rollback locale JSON nếu commit thất bại.
- `--dry-run` không ghi; `--verify` đối chiếu các tệp đã vá với bản dịch dự kiến.
- Restore module phụ dùng archive khớp hash và snapshot locale, xoá đúng các tệp do lần vá đó thêm.
- Không tự tắt cập nhật hoặc tự vá phiên bản mới khi đăng nhập.

## Bằng chứng kiểm thử

`npm test` dùng fixture tổng hợp để kiểm offset, integrity, tệp rỗng, link/unpacked, lỗi backup và rollback.
`tools/test_install_copy.js` kiểm dry-run/apply/verify/idempotence/restore trên bản sao bộ cài,
đồng thời kiểm archive thật không đổi. Không đưa các archive thử nghiệm lên GitHub.
