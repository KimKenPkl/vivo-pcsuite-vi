# Thuật ngữ

Quy ước dịch để toàn bộ giao diện thống nhất. Khi thêm bản dịch, đối chiếu bảng này trước.

---

## 1. Thuật ngữ cốt lõi

| Tiếng Trung | Tiếng Việt | Ghi chú |
|---|---|---|
| 备份 | Sao lưu | Danh từ và động từ |
| 恢复 | Khôi phục | |
| 还原 | Hoàn nguyên | Khi nói về cài đặt |
| 设备 | Thiết bị | |
| 手机 | Điện thoại | |
| 电脑 | Máy tính | Không dùng "PC" trong câu |
| 文件 | Tệp | Số nhiều: "các tệp" |
| 文件夹 | Thư mục | |
| 传输 | Truyền | "Truyền tệp" |
| 相册 | Album | Giữ nguyên |
| 照片 | Ảnh | |
| 视频 | Video | |
| 联系人 | Danh bạ | |
| 短信 | SMS | Giữ nguyên |
| 通话 | Cuộc gọi | |
| 应用 | Ứng dụng | |
| 笔记 | Ghi chú | |
| 日历 | Lịch | |
| 投屏 | Chiếu màn hình | |
| 屏幕 | Màn hình | |
| 相机 | Máy ảnh | "Camera" khi nói về thiết bị ngoài |
| 云服务 | Dịch vụ Cloud | Giữ "Cloud" |
| 设置 | Cài đặt | |
| 通知 | Thông báo | |
| 更新 | Cập nhật | |
| 升级 | Nâng cấp | |
| 账号 | Tài khoản | |
| 登录 | Đăng nhập | |
| 退出登录 | Đăng xuất | |
| 存储 | Bộ nhớ | "Dung lượng" khi nói về số GB |
| 电池 | Pin | |
| 型号 | Model | Giữ nguyên |
| 版本 | Phiên bản | |
| 权限 | Quyền | |
| 隐私 | Quyền riêng tư | |
| 安全 | Bảo mật | |
| 网络 | Mạng | |
| 连接 | Kết nối | |
| 断开 | Ngắt kết nối | |
| 下载 | Tải xuống | |
| 上传 | Tải lên | |
| 导入 | Nhập | |
| 导出 | Xuất | |
| 分享 | Chia sẻ | |
| 复制 | Sao chép | |
| 粘贴 | Dán | |
| 删除 | Xoá | Không dùng "Xóa" để thống nhất |
| 重命名 | Đổi tên | |
| 搜索 | Tìm kiếm | |
| 选择 | Chọn | |
| 确定 | OK | Nút xác nhận |
| 取消 | Huỷ | |
| 关闭 | Đóng | |
| 保存 | Lưu | |
| 完成 | Hoàn tất | |
| 加载中 | Đang tải… | |
| 处理中 | Đang xử lý… | |
| 请稍候 | Vui lòng chờ… | |
| 失败 | Thất bại | |
| 成功 | Thành công | |
| 未知错误 | Lỗi không xác định | |

---

## 2. Thuật ngữ VClaw

| Gốc (en/zh) | Tiếng Việt | Ghi chú |
|---|---|---|
| Agent | Tác nhân | Không dịch là "đại lý" |
| Gateway | Cổng kết nối | |
| Channel | Kênh | |
| Skill | Kỹ năng | |
| Provider | Nhà cung cấp | |
| Model | Mô hình | |
| Token | Token | Giữ nguyên |
| Usage | Mức dùng | |
| Credits | Tín dụng | |
| Workspace | Không gian làm việc | |
| Session | Phiên | |
| Cron | Tác vụ định kỳ | |
| Runtime | Môi trường chạy | |
| Bundle | Bộ | "Bộ kỹ năng" |
| Setup | Thiết lập | |
| Dashboard | Bảng điều khiển | |
| Dev Console | Bảng điều khiển nhà phát triển | |
| Uptime | Thời gian chạy | |
| Cache | Bộ nhớ đệm | |

---

## 3. Quy tắc trình bày

1. **Đại từ**: dùng "bạn". Không dùng "quý khách", "người dùng" trong câu giao tiếp.
2. **Câu ngắn**: ưu tiên dưới 15 từ. Bỏ chủ ngữ khi ngữ cảnh rõ ("Đang tải…").
3. **Dấu câu**:
   - Nhãn nút: không dấu chấm cuối.
   - Trạng thái đang xử lý: dùng `…` (một ký tự), không dùng `...`.
   - Câu mô tả: kết thúc bằng dấu chấm.
4. **Viết hoa**: chỉ viết hoa chữ đầu câu và tên riêng. Không viết hoa toàn bộ.
5. **Số và đơn vị**: `1,5 GB`, `30 giây`, `24 giờ`. Dùng dấu phẩy thập phân.
6. **Placeholder**: giữ nguyên `{{name}}`, `{{0}}`, `$t(common:appName)`,
   không thêm dấu cách bên trong.
7. **Thương hiệu**: giữ nguyên vivo, iQOO, WeChat, WeCom, DingTalk, Lark, QQ,
   Telegram, Discord, Slack, LINE, OpenClaw, OpenCode, DeepSeek.
8. **Không dịch máy**: tránh "tiêu đỉnh", "ester bão hoà", "bộ nhớ cache đệm",
   "thực thi một cuộc gọi". Đọc lại thành tiếng trước khi chốt.

---

## 4. Những lỗi đã gặp và cách sửa

| Lỗi | Cách sửa |
|---|---|
| "Xác nhận" (NFD) | Chạy `node tools/normalize.js` để chuẩn hoá NFC |
| "Mẹo" cho 提示 | Đổi thành "Gợi ý" |
| "Tệp" | "Tệp" sau chuẩn hoá NFC |
| Dịch "设备" thành "thiết bị đầu cuối" | Dùng "thiết bị" |
| "投屏" thành "ném màn hình" | Dùng "chiếu màn hình" |
| "云服务" thành "dịch vụ mây" | Dùng "Dịch vụ Cloud" |
