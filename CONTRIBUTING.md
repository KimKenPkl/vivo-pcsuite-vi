# Đóng góp

Cảm ơn bạn muốn cải thiện bản Việt hoá. Dự án nhỏ, quy trình cũng gọn.

## Cần gì để tham gia

- Windows 10/11
- [Node.js](https://nodejs.org/) 18 trở lên (hoặc dùng Node tích hợp trong `pcsuite.exe`)
- vivo PC Suite đã cài (để kiểm tra thực tế)

## Các cách đóng góp

### 1. Báo chuỗi chưa dịch

1. Chạy `3_KiemTra_TiengViet.bat`.
2. Gửi nội dung `missing_new.json` (nếu có) kèm ảnh chụp màn hình vị trí chuỗi.
3. Hoặc mở Issue với mẫu: **chuỗi gốc → ngữ cảnh → đề xuất dịch**.

### 2. Bổ sung bản dịch

**App chính** — thêm vào `core/custom_vi.json`:

```json
{
  "串 gốc tiếng Trung": "Bản dịch tiếng Việt"
}
```

Sau đó chạy lại `1_VietHoa_PCSuite.bat`.

**VClaw AI** — sửa tệp tương ứng trong `core/vclaw/locales/vi_VN/`:

| Tệp | Nội dung |
|---|---|
| `agents.json` | Trang Tác nhân |
| `dashboard.json` | Bảng điều khiển |
| `setup.json` | Trình thiết lập |
| `cron.json` | Tác vụ định kỳ |
| `clawh5.json` | Chi tiết mức dùng |

Giữ nguyên placeholder: `{{name}}`, `{{0}}`, `$t(common:appName)`.

### 3. Gửi Pull Request

```powershell
git clone https://github.com/<ban>/vivo-pcsuite-vi.git
cd vivo-pcsuite-vi
node tools/validate.js
```

Trước khi mở PR, chạy:

```powershell
node tools/validate.js --verbose
```

PR cần đạt: `KET QUA: DAT`, không có lỗi placeholder, không có chữ Hán trong bản dịch.

## Quy ước dịch

Xem [docs/THUAT-NGU.md](docs/THUAT-NGU.md). Tóm tắt:

- Giữ nguyên tên thương hiệu: vivo, iQOO, WeChat, OpenClaw, DeepSeek…
- "设备" → "thiết bị", "备份" → "sao lưu", "恢复" → "khôi phục".
- Câu ngắn, dùng "bạn", tránh dịch máy.
- Không thêm dấu chấm cuối nhãn nút.
- Dùng dấu ba chấm `…` cho trạng thái đang xử lý.

## Không nhận

- Tệp nhị phân của vivo (`.exe`, `.dll`, `.asar`, `.qm`).
- Bản dịch chứa quảng cáo, link cá nhân, hoặc thay đổi chức năng gốc.
- Chỉnh sửa `core/patch_engine.js` làm mất tính năng sao lưu/khôi phục.

## Giấy phép

Khi gửi PR, bạn đồng ý phát hành phần đóng góp theo giấy phép MIT của dự án.
