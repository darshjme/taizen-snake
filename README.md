# Snake Game — Samsung Tizen TV

Game rắn săn mồi chạy trên TV Samsung (Tizen OS), điều khiển bằng remote.

## Tính năng
- 3 cấp độ: **Dễ (cho bé)** / **Trung bình** / **Khó** (khó có chướng ngại vật)
- Cài đặt: âm thanh, màu rắn (Xanh/Cyan/Neon), chế độ tường (chết khi đụng / xuyên tường)
- Đồ hoạ: rắn uốn lượn, phát sáng, hạt khi ăn, rung màn hình khi thua, kỷ lục theo từng độ khó

## Điều khiển
| Remote | Hành động |
|---|---|
| Mũi tên | Di chuyển / điều hướng menu |
| OK (Enter) | Chọn / bắt đầu / chơi lại |
| Back | Tạm dừng khi đang chơi / quay lại menu |
| Play/Pause | Tạm dừng |

## Chạy thử trên trình duyệt
```bash
cd ~/snake-game-tizen
python3 -m http.server 8000
```
Mở http://localhost:8000 (phím mũi tên + Enter).

## Cài lên TV Samsung bằng TizenBrew

### 1. Bật Developer Mode trên TV
1. Mở **Apps** trên TV.
2. Bấm dãy số `12345` trên remote.
3. Bật **Developer mode = On**, nhập **IP máy tính** vào ô *Host PC IP*.
4. OK → khởi động lại TV.

### 2. Cài TizenBrew (chỉ 1 lần)
1. Tải **TizenBrew Installer Desktop**: https://github.com/reisxd/TizenBrewInstaller/releases/latest
2. Chạy file (Linux/macOS: `chmod +x tizenbrew-installer-*` rồi chạy từ terminal).
3. Bấm **Install TizenBrew**.
4. Tizen 7+ (TV 2022 trở lên): đăng nhập Samsung account để tạo certificate theo hướng dẫn.

### 3. Đóng gói `.wgt`
```bash
cd ~/snake-game-tizen
tizen package -t wgt -- . -- SnakeGame.wgt
```
Không có Tizen Studio: `zip -r SnakeGame.wgt .` (TizenBrew sẽ tự ký khi cài).

### 4. Cài game
Mở **TizenBrew** trên TV → **Package Manager** → cài `SnakeGame.wgt`.

## Cài trực tiếp bằng Tizen App Installer

TV QA50LS03BAKXXV đang chạy Tizen 6.5, nên cần package có Samsung certificate. Binary đã chuẩn bị tại:

```bash
cd ~/tizen-app-installer-cli
./TizenAppInstallerCli
```

Nếu không tự tìm thấy TV, nhập IP TV thủ công. Trong file picker chọn **Enter path manually**, sau đó nhập:

```text
/home/khanhphan/SnakeGame.wgt
```

Công cụ sẽ mở trình duyệt để đăng nhập Samsung account và ký package theo DUID của TV trước khi cài.

> TV và PC phải cùng mạng LAN. App cài qua Developer Mode có thể hết hạn sau ~30 ngày nếu cert không phải loại chính thức.

## Cấu trúc
```
config.xml          manifest Tizen (profile tv)
index.html          trang chính
css/style.css
js/settings.js      độ khó + theme + lưu localStorage
js/audio.js         âm thanh tự sinh (Web Audio)
js/render.js        đồ hoạ canvas
js/game.js          logic + state machine + menu + input
js/main.js          khởi động
icon.png            icon launcher (512x512)
assets/             icon trái cây (Twemoji, CC-BY 4.0)
```

## Tín dụng hình ảnh
Biểu tượng trái cây từ [Twemoji](https://github.com/jdecked/twemoji), giấy phép CC-BY 4.0.
