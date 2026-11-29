# Kế hoạch hoàn thiện Việt hoá các module phụ

**Mục tiêu:** Hoàn thiện bản vá một lần bấm cho vivo PC Suite 7.0.6, VClaw 1.5.7 và PC từ xa 3.0.6.

**Thiết kế:** Giữ bản vá app chính đã chạy ổn. Với hai module phụ, sửa đúng điểm chọn locale và hợp nhất bản dịch vào renderer đã biên dịch. Không đổi xác thực, quyền truy cập, máy chủ, dịch vụ điều khiển hay lõi AI.

**Công cụ:** Node.js, PowerShell Windows, ASAR/SHA-256, JSON. Không dependency npm.

## Các bước

1. `tools/lib/asar.js`, `asar_write.js`: kiểm tra header/range, giữ link/unpacked và nội dung không sửa; ghi tệp mới và cập nhật integrity.
2. `core/lib/module_patch.js`: chặn ứng dụng đang chạy, kiểm phiên bản, backup theo hash, staging cùng ổ, rollback JSON nếu thay archive thất bại.
3. `core/vclaw/patch_vclaw.js`: 14 namespace của locale, bổ sung bản dịch vào renderer; thay mặc định nội địa sang tiếng Việt nhưng giữ ngôn ngữ khác. Không sửa tệp settings người dùng.
4. `core/vivocontrol/patch_vivocontrol.js`: dùng `vvi` cả main và renderer, chuẩn NFC locale, chỉ ánh xạ dữ liệu ngôn ngữ giao diện.
5. `scripts/run_patch.ps1`, BAT 1/2/3/9/10: một runner chờ UAC và truyền mã thoát, không mở GUI bằng quyền quản trị sau khi vá.
6. `tests/asar.test.js`, `tools/verify_install.js`: kiểm fixture tổng hợp, round-trip bản sao, cú pháp bundle và nội dung archive thực tế.
7. `scripts/build_release.ps1`: đóng ZIP mã nguồn theo allowlist, không đưa binary, cấu hình cá nhân hoặc backup lên repo.

## Điều kiện bàn giao

- `npm test`, `npm run validate`: đạt.
- Hai module: dry-run không ghi; áp dụng, xác minh, áp dụng lại giữ hash; restore khớp hash gốc.
- Mở lại app thực tế để kiểm ngôn ngữ. Phân biệt độ phủ khoá locale với toàn bộ chuỗi xuất hiện trên mọi màn hình.
- Không commit/push/deploy tự động.
