# Việt hoá toàn bộ vivo Suite

Bộ vá tiếng Việt cho **vivo PC Suite 7.0.6**, bao gồm các module Qt, **PC từ xa** và **VClaw AI**.
Không phân phối bộ cài, tệp nhị phân hay mô hình của vivo.

## Cài bằng một EXE

Tải **`VivoSuite-VietHoa-2.0.0.exe`** và tệp `.sha256` ở [Releases](https://github.com/KimKenPkl/vivo-pcsuite-vi/releases).
Các liên kết chỉ có bản tải sau khi người bảo trì thực sự công bố release.

1. Cài sẵn vivo PC Suite **7.0.6** từ nguồn chính thức, lưu công việc đang mở.
2. Đối chiếu SHA-256 rồi mở EXE, chấp nhận UAC nếu đúng nguồn tải.
3. Chọn thư mục có `pcsuite.exe`, bấm **Cài Việt hoá**.
4. Bấm **Kiểm tra**, sau đó mở lại vivo từ biểu tượng thông thường.

**Hướng dẫn đầy đủ:** [Cài đặt và khôi phục](docs/CAI-DAT.md) · [Có nên tắt cập nhật?](docs/CAP-NHAT.md) · [Xử lý lỗi](docs/XU-LY-LOI.md).

EXE dùng .NET Framework 4.5+ của Windows, chưa được ký Authenticode. Windows có thể báo nhà phát hành không xác định.
Không tắt Defender/SmartScreen; nếu chưa xác minh nguồn và mã hash, không chạy.

## Phạm vi đã kiểm chứng

| Thành phần | Phiên bản / cách vá |
|---|---|
| App chính | 7.0.6; bundle `zh_CN`, locale gốc tiếng Việt và runtime hook |
| Chiếu màn hình, PC Mode, camera | Locale Qt trong `vivoScreen.exe`, `PCMode.exe`, `vCamera_core.dll` |
| PC từ xa (vivoControl) | 3.0.6; locale `vvi` đủ 156 khoá, NFC và các chuỗi UI nội địa |
| VClaw AI | 1.5.7; 14 namespace, đủ 1.164 khoá ở cả renderer và locale trên đĩa |

Độ phủ **khoá locale** không phải cam kết mọi màn hình hoặc nội dung từ máy chủ đều là tiếng Việt.
Tên mô hình, gợi ý trực tuyến và dữ liệu người dùng có thể giữ nguyên ngôn ngữ gốc.
Việt hoá giao diện **không** làm BlueLM tự có khả năng trả lời tiếng Việt.

Không thay tài khoản, mật khẩu, quyền điều khiển, địa chỉ máy chủ hay `openclaw.asar`.
Không tự khởi động vivo bằng quyền quản trị sau khi cài.

## Cập nhật

**Mặc định giữ cập nhật bật.** Bản cập nhật vivo có thể ghi đè bản dịch.
Các phiên bản chưa kiểm chứng sẽ bị từ chối vá; không tự ép vá bản mới.
EXE không tắt cập nhật và không đăng ký tác vụ nền. Xem [CAP-NHAT.md](docs/CAP-NHAT.md).

## Dùng từ mã nguồn

Không có dependency npm. Node.js 18+ dành cho phát triển/kiểm thử; trình vá có thể dùng Node 16 tích hợp trong vivo.

| Tệp | Chức năng |
|---|---|
| `1_VietHoa_PCSuite.bat` | Vá toàn suite, module chưa cài được bỏ qua |
| `2_KhoiPhuc_BanGoc.bat` | Khôi phục bản gốc đã sao lưu |
| `3_KiemTra_TiengViet.bat` | Kiểm tra bản cài, bao gồm archive module phụ |
| `4_Don_Cache_App.bat` | Dọn cache giao diện |
| `5_Bat_Tat_AutoUpdate.bat` | Tiện ích cũ đổi tên một số tệp updater; không chặn được mọi cơ chế cập nhật |
| `6_CaiDat_TuDong_Va_Khi_Update.bat` | Tuỳ chọn đăng ký kiểm tra chỉ đọc lúc đăng nhập, không tự vá |
| `7_Tai_Ban_Moi_Nhat_Vivo.bat` | Tiện ích tải bản vivo; bản mới chưa chắc vá được |
| `8_Go_Sach_Vivo_PCSuite.bat` | Gỡ sạch; có thể mất dữ liệu — không cần cho cài Việt hoá |
| `9_VietHoa_VClaw.bat` | Chỉ vá VClaw |
| `10_VietHoa_PC_TuXa.bat` | Chỉ vá PC từ xa |

```powershell
powershell -NoProfile -File scripts/run_patch.ps1 -Mode All -DryRun
powershell -NoProfile -File scripts/run_patch.ps1 -Mode Verify
node core/vclaw/patch_vclaw.js --dry-run
node core/vivocontrol/patch_vivocontrol.js --dry-run
```

## Sao lưu

- App chính: `<pcsuite>\_backup\app.asar`; trạng thái trước lần vá: `_backup_auto`.
- Module Qt: `<pcsuite>\_backup_mirror`.
- Module phụ: `<module>\resources\_vivo_vi_backup\<SHA-256>\`, gồm archive gốc và snapshot locale.
- Module phụ ghi tệp tạm cùng ổ, xác minh nội dung trước khi thay thế; rollback JSON nếu commit archive thất bại.

Giữ backup nếu cần khôi phục. Không lấy backup bản cũ ghi đè một bản vivo mới.
Trình vá mới không đọc hoặc thay tệp thiết lập chứa dữ liệu đăng nhập người dùng.

## Kiểm thử và build

```powershell
npm test
npm run validate
node tools/test_install_copy.js   # Cần bộ cài; chỉ ghi bản sao tạm, kiểm tra restore SHA-256
node tools/verify_install.js
powershell -NoProfile -File scripts/build_installer.ps1
powershell -NoProfile -File scripts/build_release.ps1
```

`dist/` chứa EXE, ZIP và hash, không commit lên nhánh mã nguồn.
EXE chỉ nhúng script/bản dịch/hướng dẫn. Không cần tải Node hoặc thư viện lúc cài.
Kiểm thử tự động không thay thế kiểm tra giao diện hoặc thử kết nối thiết bị thực.

## Tài liệu và nguồn

[Kiến trúc](docs/KIEN-TRUC.md) · [Tính năng/phạm vi](docs/TINH-NANG.md) · [Thuật ngữ](docs/THUAT-NGU.md) · [Đóng góp](CONTRIBUTING.md).

Phát triển từ [CheemsGalaxy/vivo-pcsuite-vi](https://github.com/CheemsGalaxy/vivo-pcsuite-vi), giấy phép MIT.
Giữ thông báo bản quyền gốc. vivo/iQOO/VClaw thuộc các chủ sở hữu tương ứng; đây không phải sản phẩm chính thức của vivo.
