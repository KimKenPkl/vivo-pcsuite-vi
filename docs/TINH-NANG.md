# Tính năng vivo PC Suite 7.x

Tài liệu này mô tả ứng dụng gốc để người dịch hiểu ngữ cảnh trước khi đặt thuật ngữ.

Tên hiển thị chính thức: **Bộ công cụ vivo Office** (vivo Office Suite), bản nội địa Trung Quốc.

---

## 1. Tính năng người dùng

| Nhóm | Người dùng làm được gì | Module phụ trách |
|---|---|---|
| **Kết nối thiết bị** | Cắm USB hoặc kết nối Wi‑Fi; nhận diện vivo/iQOO; xem model, pin, dung lượng, phiên bản OS; quản lý nhiều máy | `pcsuite.exe`, `adb\`, `drivers\` |
| **Truyền & quản lý tệp** | Duyệt bộ nhớ điện thoại từ PC, kéo‑thả hai chiều, copy/paste, xem trước ảnh/video/tài liệu, quản lý thẻ nhớ | `VDFS`, app chính |
| **Ảnh & video** | Xem album, tải về PC, xoá, chia sẻ, sao lưu ảnh/video | app chính (`media`, `media-player-manager`) |
| **Sao lưu & khôi phục** | Sao lưu toàn bộ hoặc chọn lọc (danh bạ, SMS, cuộc gọi, ảnh, video, ứng dụng, ghi chú, lịch, ghi âm, tài liệu); sao lưu tăng dần; lịch sử; khôi phục về máy | app chính |
| **Danh bạ** | Xem/sửa/thêm/xoá, nhóm, gộp trùng, nhập/xuất VCF/CSV | app chính |
| **Tin nhắn & cuộc gọi** | Đọc/gửi SMS trên PC, xem lịch sử cuộc gọi, gọi/nhận cuộc gọi qua PC (Bluetooth) | `phoneCall\` |
| **Ứng dụng** | Cài/gỡ APK, sao lưu app, quản lý app đã cài, cập nhật | app chính, `updateApk\` |
| **Ghi chú & Lịch** | Xem/sửa ghi chú, lịch trên PC, đồng bộ hai chiều, nhắc nhở | app chính, `SyncService\` |
| **Chiếu màn hình** | Chiếu màn hình điện thoại lên PC, điều khiển bằng chuột/bàn phím, chụp ảnh, quay video, chỉnh chất lượng/âm thanh | `vivoScreen\` |
| **PC Mode** | Biến điện thoại thành "desktop" trên PC: mở app trong cửa sổ, kéo‑thả file, dùng như máy tính phụ | `PCMode.exe`, `vCamera_core.dll` |
| **Chia sẻ camera** | Dùng camera điện thoại làm webcam cho Zoom/Meet/Teams/OBS; chọn camera trước/sau, độ phân giải, FPS | `vivoCamera\` |
| **Màn hình mở rộng** | Dùng điện thoại/tablet làm màn hình phụ, kéo cửa sổ sang | `vivoExtScreen\` |
| **Điều khiển từ xa / hỗ trợ** | Phiên điều khiển/hỗ trợ kỹ thuật từ xa | `vivoControl\`, `vivo_remote_service.exe` |
| **Cloud vivo** | Đồng bộ ảnh, danh bạ, ghi chú, lịch, ghi âm; mở trang `yun.vivo.com.cn` trong app | `vivoesService\`, webview |
| **AI — VClaw** | Trợ lý AI: chat, tìm kiếm AI, skills/plugins, đọc–tóm tắt–phân tích tệp, viết | `VClaw\` (Electron riêng) |
| **Tiện ích & cài đặt** | Thông báo điện thoại trên PC, theme sáng/tối, khởi động cùng Windows, cập nhật app/firmware, chọn ngôn ngữ | `pc_toast.exe`, `update.exe`, app chính |

> Một số mục chỉ hiện khi điện thoại hỗ trợ: PC Mode, chia sẻ camera, màn hình mở rộng, gọi qua PC.

---

## 2. Module chạy nền

| Module | Việc thật sự làm |
|---|---|
| `pcsuite.exe` + `resources\app.asar` (348 MB) | Toàn bộ giao diện chính (Electron) |
| `vivoScreen\` | Chiếu màn hình, quay/chụp |
| `PCMode.exe` | Chế độ desktop trên PC |
| `vivoCamera\` | Biến điện thoại thành webcam |
| `phoneCall\` | Đàm thoại qua PC |
| `vivoControl\` | Điều khiển/hỗ trợ từ xa |
| `vivoExtScreen\` | Màn hình mở rộng |
| `SyncService\`, `vivoesService\` | Đồng bộ dữ liệu, dịch vụ cloud |
| `VDFS\` | Giao thức truyền file |
| `VClaw\` | Trợ lý AI (Electron riêng, ~700 MB asar) |
| `adb\`, `drivers\` | Kết nối và driver USB |
| `updateApk\`, `update.exe` | Cập nhật app/APK |

---

## 3. Phạm vi Việt hoá

### Việt hoá được

- Chuỗi tĩnh trong bundle giao diện: nhãn, nút, tiêu đề, thông báo lỗi, tooltip.
- Locale của 3 module Qt: `vivoScreen.exe`, `PCMode.exe`, `vCamera_core.dll`.
- Toàn bộ khoá locale của VClaw AI (14 tệp JSON).
- Menu chuột phải trên Windows.

### Không Việt hoá được (nằm ngoài tầm kiểm soát)

- Nội dung máy chủ vivo trả về: trang cloud `yun.vivo.com.cn`, gợi ý AI, mẫu tin nhắn.
- Câu trả lời của mô hình AI (do mô hình sinh, không phải chuỗi giao diện).
- Tên gói, tên tiến trình, thông báo từ driver hệ thống.
- Một số chuỗi nằm trong ảnh bitmap (PNG/JPG) của bộ cài.

### Vì sao vẫn còn tiếng Trung sau khi vá?

1. **Cache giao diện** — chạy `4_Don_Cache_App.bat`.
2. **Chuỗi động ghép từ nhiều mảnh** — cần bổ sung vào `core/custom_vi.json`.
3. **VClaw chưa khởi động lại** — thoát hẳn khỏi khay hệ thống rồi mở lại.
4. **Nội dung từ máy chủ** — không thể dịch cục bộ.
5. **Bản cập nhật mới ghi đè** — chạy lại `1_VietHoa_PCSuite.bat` hoặc bật `6_CaiDat_TuDong_Va_Khi_Update.bat`.
