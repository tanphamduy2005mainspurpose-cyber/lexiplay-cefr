# ONE-PAGE GDD — LEXIPLAY: CAMBRIDGE CEFR STUDY & GAME HUB (v2.0)

- **Sản phẩm:** **LEXIPLAY** — Ứng dụng Học & Ôn tập Tiếng Anh Offline chuẩn **Cambridge CEFR (`A1 → C2`)** kết hợp **Arcade Mini-Games** (khung dọc `9:16`, HTML5/JS sạch đẩy Web/GitHub trước → đóng `.aab` + AdMob lên CH Play).
- **Đối tượng & Định vị CH Play:** **13+** (học sinh THPT, sinh viên, người đi làm học giao tiếp / TOEIC / IELTS). *Quy tắc tuân thủ:* Chỉ dùng thang đo **Cambridge CEFR (`A1 Foundation`, `A2 Key`, `B1 Preliminary`, `B2 First`, `C1 Advanced`, `C2 Proficiency`)** — tuyệt đối **không** dùng nhãn trẻ em (*Starters / Movers / Flyers / Kids*) để tránh vướng Google Play Families Policy.
- **Điểm khác biệt (Hook):** Học xong **nhớ ngay bằng hành động** — mọi từ bạn vừa học hoặc hay sai trong Flashcard sẽ đi thẳng vào trận chiến của nhiều mini-game khác nhau; chơi 1–3 phút vừa xả stress vừa khóa chặt trí nhớ dài hạn.

---

## 1. Luồng chính (Study → Play → Master Loop)

1. **Chọn cấp độ CEFR (`A1 → A2 → B1 → B2 → C1 → C2`):** Cả 6 cấp mở sẵn (người học 13+ chọn đúng trình độ thật, hiển thị % đã học & số từ yếu từng cấp).
2. **Học Flashcards (Study Mode):**
   - Lật thẻ xem **Từ + Phiên âm + Nghĩa ngắn + Câu ví dụ** + nút **Loa nghe phát âm** (Web Speech API).
   - Có nút chuyển nhanh chế độ **"Điền khuyết (`_____`)"** ẩn từ trong câu ví dụ để tự kiểm tra.
   - Người dùng bấm **"Đã học"** (`studiedIds`) hoặc **"Cần ôn thêm"** (`weakIds`). Hoàn thành mỗi lô 5 thẻ thưởng `+15 Vàng`.
3. **Bấm "Chơi Game Ôn Tập Ngay" (Smart Word Pool):**
   - Bộ chọn từ dùng chung cho mọi game trong Hub theo thứ tự ưu tiên trên cấp độ đang chọn:
     1. **Ưu tiên 1:** Từ trong `weakIds` (từ đánh dấu "Cần ôn" hoặc từng chọn sai trong bất kỳ game nào).
     2. **Ưu tiên 2:** Từ trong `studiedIds` (từ vừa học Flashcard, chưa Mastered).
     3. **Fallback:** Nếu người dùng chưa học từ nào ở cấp này (hoặc số từ đã học `< 5`), tự động nạp **toàn bộ 20 từ của cấp độ đó** để vào chơi ngay không bị chặn.
   - Trả lời đúng **3 lần không sai** một từ ở bất kỳ game nào → nâng trạng thái sang `masteredIds`.

---

## 2. Hệ thống Game Ôn Tập (Arcade Hub — 2 Playable + 1 Roadmap)

### Game #1: `ECHO SURVIVOR` *(Top-down Mini Survivor 1 ngón tay — Đã QA lõi)*
- **Lối chơi:** Giữ nguyên cơ chế cốt lõi v1.0 (`450×800`, 1 ngón/chuột/WASD + auto-aim, 3 loại quái, 6 kỹ năng Roguelite, 4 nâng cấp Meta).
- **Cập nhật v2.0 (CEFR Integration):**
  - Nguồn từ lấy từ **Smart Word Pool** của cấp độ CEFR đang chọn; mỗi đợt Beacon lấy `1 correct` + **2 nghĩa ngẫu nhiên** từ `distractors[3]`.
  - **Cân bằng độ khó thích ứng theo CEFR** *(giúp người mới ôn A1–A2 không bị ngợp)*:

| Cấp CEFR | Thời gian Beacon | Tốc độ Quái Scale | Nhịp xuất hiện Beacon |
| :--- | :---: | :---: | :---: |
| **A1** *(Foundation)* | **`5.5s`** | `×0.85` | `8.0s` |
| **A2** *(Key)* | **`5.0s`** | `×0.92` | `7.5s` |
| **B1** *(Preliminary)* | **`4.5s`** | `×1.00` | `7.2s` |
| **B2** *(First)* | **`4.5s`** | `×1.05` | `7.0s` |
| **C1** *(Advanced)* | **`4.2s`** | `×1.10` | `6.5s` |
| **C2** *(Proficiency)* | **`4.2s`** | `×1.15` | `6.2s` |

### Game #2: `FLASH BLITZ` *(60s Speed Reflex — Phiên ôn siêu tốc)*
- **Core Loop (60 giây):**
  - Màn hình hiển thị **1 thẻ từ trung tâm** (phát âm tự động; hiện câu ví dụ dạng điền khuyết `_____` ở bên dưới giúp nhớ ngữ cảnh) và **4 nút đáp án** (`1 correct` + đủ `3 distractors`).
  - **Chọn ĐÚNG:** `+10 × (1 + 0.2 × Streak)` điểm, thưởng **`+1.5s`** thời gian *(tối đa không vượt `60s`)*, thưởng `+3 Vàng` (`+50%` ở chế độ `HARD`), tăng `+1 Streak`. Mỗi mốc **Streak 5** kích hoạt **Fever Mode (x2 điểm trong 5s)**.
  - **Chọn SAI:** Reset `Streak = 0`, trừ **`-2.0s`** thời gian, nháy đỏ nút sai + sáng xanh đáp án đúng trong `0.7s` (không dừng đồng hồ lâu), **đẩy thẳng từ đó vào `weakIds`** dùng chung toàn App.
- **Điều khiển:** Chạm trực tiếp 4 nút trên Mobile hoặc bấm phím số `1 / 2 / 3 / 4` trên Web (`Space` nghe lại).
- **Kết thúc 60s:** Hiển thị điểm, Best Score từng cấp, tổng Vàng, **bảng ôn nhanh 2–3 từ vừa sai** (kèm câu ví dụ đầy đủ & nút Loa) và nút **"Đổi sang Echo Survivor"** hoặc **"Chơi lại"**.

### Game #3 (Roadmap Card trong Arcade Hub): `NITRO LEXICON`
- Hiển thị dạng thẻ **"Sắp ra mắt · v2.2"** *(Lái xe vật lý 2D leo dốc chọn 2 làn phản xạ)* — khóa nhẹ chưa code ở v2.0 để giữ gọn phạm vi MVP, thể hiện rõ định hướng hệ sinh thái nhiều game.

---

## 3. Hệ thống Dùng chung & Kinh tế (`localStorage`)

- **Kho dữ liệu duy nhất:** `data/vocab_cefr.json` (`120 từ`, `6 cấp × 20 từ`, mỗi từ đủ `3 distractors` và `example` khớp nguyên dạng `word` cho tính năng điền khuyết `_____`).
- **Trạng thái lưu chung (`lexiplay_state_v2`):**
  - `currentLevel`: `"A1".."C2"`
  - `progress`: `{ studiedIds: [], masteredIds: [], weakIds: [], stats: { [wordId]: { right, wrong } } }`
  - `gold`: Tiền tệ Meta dùng chung *(kiếm từ Flashcards, Echo Survivor & Flash Blitz; tiêu cho 4 nâng cấp Echo Survivor + mở khóa tiện ích)*.
  - `settings`: `{ silent: boolean, hardAudioOnly: boolean }` *(Chế độ `HARD` ẩn mặt chữ ở cả 2 game và thưởng **`+50% Vàng`**; chế độ `SILENT` tự khóa `HARD` để tránh mất chữ lẫn tiếng)*.
  - `bestScores`: Lưu kỷ lục Wave (Echo Survivor) & Điểm (Flash Blitz) theo từng cấp độ.
- **Mock `AdManager` dùng chung:**
  - **Rewarded Ads:**
    - *Echo Survivor:* Hồi sinh 1 lần/trận (`60% HP` + nổ xóa quái), Reroll 3 kỹ năng, x2 Vàng cuối trận.
    - *Flash Blitz:* Bù giờ `+15s` (tối đa 1 lần/trận khi hết giờ), x2 Vàng cuối trận.
  - **Interstitial Ads:** Grace Period **2 phút đầu** không hiện; tối đa **1 lần mỗi 2 trận** VÀ cách nhau tối thiểu **5 phút**; bỏ qua nếu người dùng vừa xem Rewarded Ad ở cuối trận đó.

---

## 4. Cắt 50% Phạm vi cho Bản MVP v2.0

- **GIỮ (Làm ngay):** Hub 3 tab gọn (`Học A1–C2` / `Kho Game` / `Nâng cấp`), Flashcard + điền khuyết `_____`, Smart Word Pool, `ECHO SURVIVOR` (CEFR-tuned), `FLASH BLITZ` (60s), Roadmap card `NITRO LEXICON`, Shared State `localStorage`, `SILENT`/`HARD`, `AdManager` mock.
- **CẮT BỎ (Để v2.2+):** Đăng nhập/Cloud sync, bảng xếp hạng online, thu âm chấm phát âm AI (Speech Recognition), tạo bộ từ vựng tùy chỉnh của người dùng, chuỗi Daily Streak cần server, code Game #3 `NITRO LEXICON`.
