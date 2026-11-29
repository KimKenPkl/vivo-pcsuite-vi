# Xử lý lỗi

---

## 1. Vẫn còn tiếng Trung sau khi vá

Thứ tự kiểm tra:

1. **Xoá cache giao diện** — chạy `4_Don_Cache_App.bat`, rồi mở lại app.
   Electron cache bundle cũ trong `%APPDATA%\pcsuite\Cache`, `Code Cache`, `GPUCache`.
2. **Kiểm tra hook đã cài chưa**:
   ```powershell
   node tools\verify_install.js
   ```
   Nếu dòng *Runtime hook tiếng Việt* là `FAIL`, chạy lại `1_VietHoa_PCSuite.bat`.
3. **Quét chuỗi còn sót** — chạy `3_KiemTra_TiengViet.bat`.
   Nếu có `missing_new.json`, thêm bản dịch vào `core\custom_vi.json` rồi vá lại.
4. **Xác định chuỗi có dịch được không** — xem mục *Không Việt hoá được* trong
   [TINH-NANG.md](TINH-NANG.md). Nội dung cloud và câu trả lời AI nằm ngoài phạm vi.

---

## 2. App báo lỗi hoặc không mở được sau khi vá

```powershell
2_KhoiPhuc_BanGoc.bat   # khôi phục bản gốc đã sao lưu
```

Nếu vẫn lỗi:

1. Gỡ và cài lại vivo PC Suite.
2. Chạy `8_Go_Sach_Vivo_PCSuite.bat` nếu cần gỡ sạch dữ liệu.
3. Mở Issue kèm:
   - phiên bản vivo (`config.ini` → `PCSuiteVer`)
   - ảnh chụp hộp thoại lỗi
   - 20 dòng cuối của log trong `%APPDATA%\pcsuite\log`

---

## 3. VClaw vẫn hiển thị tiếng Trung

| Nguyên nhân | Cách xử lý |
|---|---|
| VClaw đang chạy khi vá | Thoát hẳn: chuột phải icon khay hệ thống → **Thoát**, rồi chạy `9_VietHoa_VClaw.bat` |
| `language` bị ghi đè | Kiểm tra `%APPDATA%\VClaw\settings.json` → `"language": "vi_VN"` |
| Thiếu tệp locale | Chạy `node tools\audit_vclaw.js` xem tệp nào thiếu |
| Bản VClaw mới thêm khoá | `node tools\build_manifest.js` rồi bổ sung bản dịch |

Khôi phục VClaw về trạng thái trước khi vá:

```powershell
node core\vclaw\patch_vclaw.js --restore
```

---

## 4. Script báo "VClaw đang chạy"

Đây là bảo vệ có chủ đích: VClaw giữ `settings.json` trong bộ nhớ và sẽ ghi đè
`language` khi thoát. Hãy thoát hẳn VClaw rồi chạy lại.

Kiểm tra tiến trình còn sống:

```powershell
Get-Process VClaw -ErrorAction SilentlyContinue
```

Không có tuỳ chọn `--force` trong trình vá mới. Hãy thoát hẳn VClaw trước khi chạy lại.

---

## 5. Lỗi quyền truy cập (Access denied)

- Chạy `.bat` bằng **Run as administrator**.
- Tắt hẳn app trước khi vá (script tự tắt, nhưng tiến trình treo có thể chặn).
- Kiểm tra antivirus có đang khoá `app.asar` không.

---

## 6. Lỗi "Header asar không hợp lệ"

Nguyên nhân: `app.asar` đã bị một công cụ khác (asar CLI, patcher khác) ghi sai
bố cục, hoặc quá trình tải/cập nhật bị lỗi.

Cách xử lý:

```powershell
2_KhoiPhuc_BanGoc.bat    # khôi phục từ _backup
```

Nếu `_backup` cũng lỗi, cài lại vivo PC Suite.

---

## 7. Sau khi vivo cập nhật, bản Việt hoá mất

Đây là hành vi bình thường: bản cập nhật ghi đè `app.asar`.

- Vá lại: `1_VietHoa_PCSuite.bat`
- Kiểm tra chỉ đọc lúc đăng nhập (tuỳ chọn): `6_CaiDat_TuDong_Va_Khi_Update.bat` (Task Scheduler)
- Tắt tạm một số updater của app chính: `5_Bat_Tat_AutoUpdate.bat` — không chặn được mọi cơ chế cập nhật.

Trình vá không tự ép vá bản vivo mới và EXE không tự tạo tác vụ nền. Khuyến nghị giữ cập nhật bật.

---

## 8. Chữ tiếng Việt hiển thị thành ô vuông hoặc dấu rời

- Chạy `node tools\normalize.js` để chuẩn hoá NFC.
- Kiểm tra font: vivo PC Suite dùng font hệ thống; Windows 11 mặc định đã đủ.
- Nếu chỉ một vài chuỗi bị lỗi, gửi Issue kèm ảnh chụp.

---

## 9. Gửi báo lỗi hiệu quả

Kèm theo:

```
- Phiên bản vivo PC Suite:  (config.ini → PCSuiteVer)
- Phiên bản VClaw:          (VClaw → Giới thiệu)
- Windows:                  (winver)
- Script đã chạy:           1 / 2 / 3 / 9
- Kết quả verify_install.js
- Ảnh chụp màn hình
```
