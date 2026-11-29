# Có nên tắt cập nhật vivo?

**Khuyến nghị mặc định: giữ cập nhật bật.** Bản Việt hoá không thay thế các bản sửa lỗi và bảo mật của vivo.
EXE không tự đổi trạng thái cập nhật và không tạo tác vụ vá nền.

## Khi vivo cập nhật

1. Bản cập nhật có thể ghi đè `app.asar` hoặc locale, làm mất một phần tiếng Việt.
2. Chạy **Kiểm tra** để biết trạng thái. Không dùng kết quả có đủ khoá locale để kết luận renderer đã Việt hoá.
3. Chỉ cài lại bộ vá nếu phiên bản đó đã được hỗ trợ.
4. Bộ này kiểm chứng vivo **7.0.6**, VClaw **1.5.7**, PC từ xa **3.0.6**. Phiên bản khác sẽ bị từ chối vá.
5. Không lấy backup phiên bản cũ ghi đè vào một bản vivo mới; nên cài lại đúng phiên bản từ nguồn chính thức nếu cần.

## Khi nào cân nhắc tạm hoãn cập nhật?

Chỉ khi cần giữ môi trường 7.0.6 ổn định trong một thời gian ngắn, đã sao lưu và chấp nhận tự quản lý các bản cập nhật bảo mật.
Không nên đóng băng cập nhật vô thời hạn.

Script `5_Bat_Tat_AutoUpdate.bat` cũ chỉ đổi tên một số tệp updater của app chính:
điều đó **không bảo đảm chặn mọi cập nhật**, nhất là VClaw và module độc lập. Không nên coi đây là cơ chế an toàn hay quản trị cập nhật đầy đủ.
Nếu đã dùng script này, hãy bật lại cập nhật trước khi muốn nhận bản mới.

Script `6_CaiDat_TuDong_Va_Khi_Update.bat` dành cho người biết quản trị Task Scheduler.
Bản bàn giao mới chỉ đăng ký **kiểm tra chỉ đọc**, không tự ép vá phiên bản chưa kiểm chứng.
EXE không tự chạy hoặc đăng ký tác vụ này.

## Kiểm tra mà không thay đổi bản cài

```powershell
powershell -NoProfile -File .\scripts\run_patch.ps1 -Mode Verify
powershell -NoProfile -File .\scripts\run_patch.ps1 -Mode All -DryRun
```

Nếu đang dùng bản không được hỗ trợ: giữ giao diện gốc, chờ bộ Việt hoá tương thích. Không bỏ qua cảnh báo phiên bản.
