# KẾ HOẠCH NÂNG CẤP & PHÁT HÀNH GAME STUDIO — LEXIPLAY (`v8.2 → v9.0 → CH PLAY`)

- **Ngày lập:** 23/12/2026 (bản trình duyệt cho anh Phạm Duy Tân vào sáng mai).
- **Tài sản lõi hiện có:** `1.578` từ vựng Cambridge CEFR (`A1–C2`), `120` câu Ngữ pháp (`A1–C2`), `4` game ôn tập (`Echo Survivor`, `Flash Blitz 60s`, `Hill Climb 2D/3D`, `Word Grid 3×3→9×9`), Bài thi 15 câu 100% offline (`5 ABCD · 5 Dictation · 5 Ngữ pháp`), Cổng từ vựng 200m, Sổ 10 từ hay quên SRS, 3 Nhiệm vụ ngày + Study Buff `x1.5` Vàng, và Save Code `LEXI5`.
- **Nguyên tắc vận hành:** Tuân thủ nghiêm Quy trình 6 giai đoạn — **khóa sạch lỗi lõi (Zero-Softlock) trước khi thêm tính năng mới; không bao giờ đẩy bản chưa qua Cổng QA tự động lên tay người chơi.**

---

## CHẶNG 1 — `v8.2`: NỀN MÓNG KHÔNG LỖI (`ZERO-SOFTLOCK`) *(Hoàn thành đêm nay)*

- **Xóa triệt để lỗi kẹt địa hình Game #3 (`Hill Climb`):** Cân chỉnh lại lực cản, độ bám và ngưỡng thoát hiểm tại toàn bộ vùng `mud` (vũng lầy), `quicksand` (cát lún), `black_ice` (băng đen) và `rock/log` (đá tảng/gờ gỗ) — đảm bảo **mọi xe đều có thể thoát lầy/vượt chướng ngại vật bằng kỹ năng**, chỉ bị chậm hoặc khó leo dốc cao chứ không bao giờ mắc kẹt chết đứng (softlock).
- **Khóa chuẩn kiểm thử tự động `20/20`:** Thiết lập bộ test ma trận **`4` xe × `5` map = `20` kịch bản** kiểm chứng tự động mỗi lần đụng tới vật lý hoặc địa hình. Từ `v8.2` trở đi, chỉ cần `1/20` kịch bản bị kẹt là **chặn phát hành ngay**.

---

## CHẶNG 2 — `v9.0`: GIỮ CHÂN NGƯỜI CHƠI & CÁ NHÂN HÓA LỚP HỌC *(Dự kiến 1–2 ngày)*

Tập trung vào 3 đòn bẩy giữ chân người học quay lại hằng ngày và phục vụ trực tiếp nhu cầu **giảng dạy** của anh Tân:

### 2.1. Kho Từ Tùy Biến (`Custom Deck` — Dán Text / Nhập CSV)
- **Giá trị trực tiếp cho lớp học:** Giáo viên hoặc học sinh dán nhanh danh sách từ bài học trên lớp theo cú pháp gọn (`từ | nghĩa ngắn <= 4 chữ | câu ví dụ tùy chọn`) hoặc tải file `.csv` → tạo bộ từ riêng (`8–100 từ/deck`, tối đa `5` deck lưu `localStorage`).
- **Chơi ngay trên cả 4 Game + Flashcard:** Chọn Custom Deck ở thanh cấp độ để ôn trực tiếp trên `Echo Survivor`, `Flash Blitz`, `Hill Climb` (Cổng 200m) và `Word Grid` (tự lọc từ đơn `A–Z` hợp lệ; distractors lấy từ chính Deck và tự bù từ kho CEFR nếu Deck nhỏ).
- **Chia sẻ nhanh cho học sinh:** Tạo **Mã Deck rút gọn** (1 chạm Copy) để anh Tân gửi vào nhóm lớp, học sinh dán mã là có nguyên bộ từ buổi học đó để luyện game ngay (100% offline, không cần server).

### 2.2. Chuỗi Ngày Học (`Login Streak 7 Ngày`) & Bảng Thành Tựu (`Achievements`)
- **Chuỗi 7 Ngày (Local Date):** Hoàn thành tối thiểu 1 phiên học/chơi mỗi ngày để giữ chuỗi.
  - Ngày 1–6: Thưởng Vàng tăng dần (`+30 → +120 🪙`) kèm Study Buff.
  - **Ngày 7:** Rương Vàng lớn (`+250 🪙`) + mở khóa **Skin Xe / Phi cơ độc quyền** (thuần thẩm mỹ, không phá cân bằng gameplay).
- **12 Thành Tựu Cốt Lõi (Achievements):** Chia đều 3 nhóm (*Học tập*, *4 Mini-Game*, *Kỳ thi 15 câu*), mỗi mốc thưởng `50–200 🪙` + huy hiệu hiển thị trên Hồ sơ và mở khóa skin sưu tầm.

### 2.3. Nâng cấp Cảm giác Chơi (`Game Feel`, `BGM` & `Haptic`)
- **Game #2 — `Flash Blitz`:**
  - Nâng hiệu ứng **Fever Combo** *(Streak 5 → x2 điểm + viền năng lượng)* và thêm **Power-up Đóng băng Thời gian (`Freeze 5s`)** tự sạc đầy sau mỗi `8` câu đúng liên tiếp (tối đa `2` lần dùng/trận, chủ động bấm kích hoạt).
- **Game #4 — `Word Grid`:**
  - Thêm chế độ **Thử Thách Ngày (`Daily Grid Challenge`)** dùng hạt giống cố định theo ngày (`YYYY-MM-DD`) — mọi người chơi cùng giải chung 1 bảng `9×9` theo chủ đề/cấp độ mỗi ngày, hoàn thành lần đầu thưởng `+120 🪙`.
- **Nhạc nền WebAudio nhẹ (`BGM Toggle`):** Tổng hợp bằng WebAudio API (0 KB file MP3, không làm nặng app), tự động giảm âm lượng (**auto-ducking**) khi loa đọc phát âm TTS, có nút bật/tắt **BGM** độc lập với SFX và `SILENT`.
- **Rung phản hồi (`Haptic Vibration`):** Dùng `navigator.vibrate()` trên Android (`15ms` đúng từ/nhặt xu, `35ms` Shockwave/Flip/va chạm), có công tắc bật/tắt trong Cài đặt.

*(Cắt phạm vi khỏi v9.0 để không phình scope: chưa làm đăng nhập tài khoản/Cloud DB, chưa làm PvP online hay BXH server).*

---

## CHẶNG 3 — `v9.5 → GĐ 6`: PHÁT HÀNH THỰC TẾ (`ITCH.IO` → `GOOGLE PLAY / CH PLAY`)

| Bước | Mốc thời gian | Mục tiêu & Đầu ra bắt buộc |
| :--- | :---: | :--- |
| **3A. Soft-Launch Web trên `Itch.io`** | `Ngày 3–4` | Đẩy bản `v9.0` hoàn chỉnh lên `Itch.io` (HTML5 playable dọc 9:16) để học sinh/người chơi thật test trên nhiều máy Android/iOS, gom bug thực chiến và chốt bản `v9.5`. |
| **3B. Đóng gói `.aab` & Gắn AdMob thật** | `Ngày 5–7` | Bọc dự án thành Android App Bundle (`.aab`) bằng **Capacitor** (ưu tiên offline-first, hỗ trợ chuẩn Haptic + AdMob SDK). Thay Mock `AdManager` bằng **AdMob thật**: `Banner` gọn ở Hub (tuyệt đối không che nút điều khiển game), `Rewarded Video` (Revive / x2 Vàng / Bù giờ), `Interstitial` giữ nguyên Grace Period `2 phút` & Cap `1 lần / 2 trận hoặc 5 phút`. Định vị **13+** (tránh Google Play Families Policy). |
| **3C. Tài sản Store, Pháp lý & Closed Testing** | `Ngày 8–22` | Hoàn thiện bộ Store Assets, Privacy Policy, Data Safety, mô tả ASO song ngữ Việt–Anh → Nộp **Closed Testing (`12` testers duy trì `14` ngày)** trên Google Play Console → Fix hotfix nếu có → Nộp duyệt **Production CH Play**. |

---

## BẢNG PHÂN CÔNG CHI TIẾT 4 THÀNH VIÊN GAME STUDIO

| Thành viên | Chặng 1 (`v8.2`) | Chặng 2 (`v9.0`) | Chặng 3 (`v9.5 → CH Play`) |
| :--- | :--- | :--- | :--- |
| **Kiên** *(Game Design)* | Chốt lại thông số kháng lầy & giới hạn thoát hiểm | Viết spec ngắn cho `Custom Deck`, bảng thưởng `Streak 7 ngày`, 12 `Achievements`, `Freeze 5s` & `Daily Grid` | Chốt cân bằng vị trí AdMob & mức thưởng Rewarded sao cho không ép người chơi |
| **An** *(Art & Audio)* | Kiểm tra hiệu ứng hạt bùn/băng & độ rõ cảnh báo địa hình | Thiết kế 2–3 **Skin Xe / Phi cơ** thưởng Streak/Achievement, UI huy hiệu, **nhạc nền WebAudio synth** nhẹ & icon `Freeze` | Tạo trọn bộ tài sản CH Play: **App Icon `512×512`**, **Feature Graphic `1024×500`**, **5 Screenshots `9:16`**, **GIF/Trailer `20s`** |
| **Minh** *(Game Dev)* | Vá triệt để vũng lầy + chạy pass ma trận `20/20` | Lập trình `Custom Deck` (import/share mã), `Streak 7 ngày`, `Achievements`, `Freeze 5s`, `Daily Grid`, `BGM` + `Haptic`, giữ tương thích Save Code `LEXI5` | Đóng gói Capacitor Android `.aab`, tích hợp AdMob SDK thật + test ID, ký keystore & xử lý hotfix trong đợt Closed Testing |
| **Linh** *(QA & CH Play)* | Duyệt ma trận `20/20` chống kẹt, nghiệm thu `v8.2` | Chạy full test hồi quy 4 game + edge-case Custom Deck (file rỗng, ký tự lạ, deck < 8 từ) + lệch múi giờ Streak | Soạn **Privacy Policy**, **Data Safety**, nội dung **ASO Việt–Anh**, đẩy **Itch.io** và vận hành vòng **Closed Testing 12 testers / 14 ngày** lên CH Play |

---

## CỔNG KIỂM SOÁT QA BẮT BUỘC (KHÔNG ĐỂ TÁI DIỄN LỖI SOFTLOCK)

Mọi bản dựng (`v8.2`, `v9.0`, `v9.5`, `.aab`) **chỉ được báo hoàn tất khi vượt qua đủ 5 chốt chặn cứng**:

1. **Chốt chặn 1 — Ma trận Chống Softlock `20/20` (Tự động):** Chạy kiểm thử tự động toàn bộ `4 xe × 5 map` trên Game #3 — xác nhận mọi xe ở cả `Lv1` và `Lv3+` đều thoát được `mud / quicksand / black_ice / rock` với vận tốc tiến dương, không kẹt vô hạn.
2. **Chốt chặn 2 — Toàn vẹn Dữ liệu & Migration:** Kiểm tra `vocab_cefr.json` + `grammar_cefr.json` + `Custom Deck` bằng script Node (0 lỗi parse, 0 lặp câu); xác nhận dữ liệu cũ từ `localStorage` và mã sao lưu `LEXI5` khôi phục không mất Vàng/Tiến độ.
3. **Chốt chặn 3 — Zero-Dependency Offline & Audio:** Test tắt hoàn toàn mạng (Offline mode) và chặn quyền Audio/TTS — cả 4 game, Flashcards và Bài thi 15 câu vẫn chạy trơn tru 100%, không trắng màn hình hay kẹt luồng.
4. **Chốt chặn 4 — Mobile UX 9:16 & 60 FPS:** Kiểm tra trên khung dọc `360×640` và `450×800` (cả đa chạm 2 ngón GAS/BRAKE): không tràn chữ, không che nút điều khiển bởi Banner/HUD, BGM tự giảm âm khi đọc TTS.
5. **Chốt chặn 5 — Tuân thủ CH Play 13+:** Quét sạch nhãn trẻ em (*Starters/Movers/Flyers/Kids*), kiểm tra tần suất Interstitial (`>= 2 phút` đầu không hiện, cap `1 lần/2 trận hoặc 5 phút`), không ép bấm quảng cáo.

---

## 3 ĐIỂM ĐỂ ANH TÂN DUYỆT NHANH SÁNG MAI

1. **Duyệt thứ tự ưu tiên `v9.0`:** Làm `Custom Deck` (cho lớp học) + `Streak 7 ngày / Achievements` + `Freeze / Daily Grid / BGM / Haptic` trước, rồi đẩy `Itch.io` xong mới đóng `.aab` CH Play.
2. **Chốt công nghệ đóng gói Android:** Mặc định đề xuất **Capacitor** (chạy offline hoàn toàn, gắn AdMob & Haptic mượt nhất trên CH Play).
3. **Chuẩn bị cho Chặng 3 (khi sẵn sàng):** Tài khoản Google Play Console, AdMob App ID thật và danh sách 12 tài khoản Gmail hỗ trợ vòng Closed Testing 14 ngày (có thể nhờ học sinh/bạn bè test).
