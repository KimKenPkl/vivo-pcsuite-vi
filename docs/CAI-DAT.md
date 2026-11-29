# Cài bộ Việt hoá vivo Suite 2.0.0

## Điều kiện

- Windows 10/11, .NET Framework 4.5 trở lên (thường có sẵn).
- Đã cài **vivo PC Suite 7.0.6** từ vivo. EXE này chỉ chứa bộ vá, không phải bộ cài vivo.
- Các module đã kiểm chứng: VClaw **1.5.7**, PC từ xa **3.0.6**. Module chưa cài sẽ được bỏ qua.
- Quyền quản trị để ghi vào Program Files. Không cần cài Node.js riêng nếu Node tích hợp của vivo dùng được.

## Cài từ một EXE

1. Tải `VivoSuite-VietHoa-2.0.0.exe` và tệp `.sha256` từ cùng bản phát hành tin cậy.
2. Kiểm mã bằng PowerShell:
   ```powershell
   Get-FileHash .\VivoSuite-VietHoa-2.0.0.exe -Algorithm SHA256
   ```
   Đối chiếu với mã công bố trên trang phát hành. Tệp hash nhận từ nguồn không tin cậy không chứng minh tệp an toàn.
3. Lưu công việc trong vivo, thoát các phiên điều khiển từ xa trước khi cài.
4. Mở EXE, chấp nhận UAC nếu đường dẫn và nguồn tải đúng. Chọn thư mục có `pcsuite.exe`.
5. Bấm **Cài Việt hoá**. Bộ cài sẽ đóng cửa sổ vivo và sao lưu trước khi vá.
6. Bấm **Kiểm tra**, đọc kết quả. Mở lại vivo từ biểu tượng bình thường, không cần chạy vivo bằng quyền quản trị.

EXE chưa được ký Authenticode: Windows có thể hiển thị nhà phát hành không xác định hoặc cảnh báo SmartScreen.
Không tắt Defender/SmartScreen để cài. Nếu không xác minh được nguồn hoặc mã hash, dừng lại.

## Phạm vi và giới hạn

- App chính; các locale Qt của chiếu màn hình, PC Mode và camera; PC từ xa; VClaw.
- VClaw có 1.164/1.164 khoá locale, PC từ xa có 156/156. Đây không phải cam kết mọi nội dung từ máy chủ đều là tiếng Việt.
- Không đổi tài khoản, mật khẩu, xác thực, quyền điều khiển, địa chỉ dịch vụ hay mô hình AI.
- Việt hoá giao diện không buộc BlueLM trả lời tiếng Việt.
- Không tự tắt cập nhật, không thêm dịch vụ hay tác vụ nền.
- Bản vivo hoặc module khác phiên bản được hỗ trợ sẽ bị từ chối, không ép vá.

## Khôi phục

Bấm **Khôi phục gốc** trong cùng EXE. App chính lấy bản sao `_backup\app.asar`; các module phụ lấy bản gốc khớp SHA-256 và locale snapshot.
Giữ lại các thư mục backup trong thư mục cài vivo. Không xoá chúng nếu còn cần khôi phục.

Mã nguồn hỗ trợ được giải nén vào `%ProgramFiles%\VivoSuiteViPatch\<phiên-bản>-<mã-ngẫu-nhiên>`.
Mỗi lần mở EXE tạo nhiều nhất một thư mục hỗ trợ; không chứa thông tin đăng nhập.
Sau khi đóng bộ cài, có thể xoá thư mục hỗ trợ nếu không dùng script trực tiếp. Backup bản vivo nằm riêng và cần giữ lại.

## Nếu dùng mã nguồn

- `1_VietHoa_PCSuite.bat`: vá toàn bộ suite.
- `2_KhoiPhuc_BanGoc.bat`: khôi phục bản gốc.
- `3_KiemTra_TiengViet.bat`: kiểm tra.
- `9_VietHoa_VClaw.bat`: chỉ VClaw.
- `10_VietHoa_PC_TuXa.bat`: chỉ PC từ xa.

Xem [CAP-NHAT.md](CAP-NHAT.md) trước khi tắt hoặc bật cập nhật.
Không gửi nguyên `settings.json`, `config.json` hoặc ảnh chứa mã/mật khẩu PC từ xa khi báo lỗi.
