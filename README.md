# LEXIPLAY v9.0 — 3D Arcade Studio · Zero-Interrupt Flow & Custom Deck

Ứng dụng học & ôn tập **1.578 từ vựng Cambridge CEFR (`A1–C2`)**, **Kho Từ Lớp Học (Custom Deck)** và **120 câu Ngữ pháp CEFR** kết hợp **4 mini-game 2.5D/3D**, **Chuỗi Điểm Danh 7 Ngày**, **8 Thành Tựu**, **3 Nhiệm Vụ Ngày** và **WebAudio BGM Synth 120 BPM + Haptic**, chạy **100% offline** (0 KB ảnh ngoài, 0 `type="module"`, 0 `ctx.shadowBlur`, mượt **60 FPS**).

## Nâng cấp nổi bật trong v9.0
1. **Game #3 (`Hill Climb Lexicon`) — Zero-Interrupt Vocab Flow & 3D:**
   - Gỡ bỏ hoàn toàn popup tạm dừng ở `200m`; thay bằng **Cổng Vòm Từ Vựng 3D Ven Đường (`Roadside Vocab Arch`) mỗi `140m`** (2 lớp trước/sau xe, bảng LED `WORD → Nghĩa Việt`, lái xuyên qua cộng `+15🪙` & đọc từ tự động, 0 pause!).
   - **Hồi sinh Từ Vựng miễn phí (2 nút)** ngay trên modal Revive khi xe lật/cạn xăng.
   - Thêm tia sáng Volumetric góc `28°` + bóng mặt cắt địa tầng 3D; giữ nguyên 100% vật lý **Zero-Softlock 20/20** của v8.2.
2. **Đồ họa 2.5D/3D & Gameplay mới cho 3 Game còn lại:**
   - **Game #1 (`Echo Survivor`):** Lưới phối cảnh điểm tụ `VP(225,-140)` cuộn sâu + 2 tầng sao parallax + Boss 3 tầng kèm vòng năng lượng elip tách 2 lượt vẽ + vệt phản lực 3 lớp.
   - **Game #2 (`Flash Blitz 60s`):** Thẻ lật CSS 3D (`perspective: 900px`) + thanh Fever + Streak 5 bật **`🔥 FEVER ×2`** & tặng nút **`❄ Đóng băng 5s`** (tối đa 2 lượt).
   - **Game #4 (`Word Grid`):** Khối chữ lập phương nổi 3D (lún `2.5px` khi vuốt, dải sáng 2 lớp, sóng lật 3D qua bảng) + **`📅 Thử thách hôm nay`** (`9×9` seed `YYYY-MM-DD`, `75s`, thưởng `+80🪙`/ngày).
3. **Hệ thống v9.0:**
   - **Kho Từ Lớp Học (`📚 Bộ từ riêng`):** Dán `word - nghĩa` (`4–100` từ), lưu bền `localStorage` & `LEXI5`, dùng xuyên suốt Flashcard & cả 4 Game.
   - **Điểm danh 7 ngày (`+50..+300🪙` + Buff x1.5 ngày 7)** + **8 Thành tựu** tự mở khóa & nhận thưởng 1 lần.
   - **BGM Synth 120 BPM** (tự giảm âm khi TTS đọc, dừng khi ẩn tab) + **Haptic `navigator.vibrate`** (có toggle).

## Thứ tự nạp `<script defer>` (13 file, 0 `type="module"`)
1. `./src/config.js`
2. `./src/vocabCefrData.js`
3. `./src/grammarCefrData.js`
4. `./src/storage.js`
5. `./src/audio.js`
6. `./src/ads.js`
7. `./src/study.js`
8. `./src/exam.js`
9. `./src/games/echoSurvivor.js`
10. `./src/games/flashBlitz.js`
11. `./src/games/nitroLexicon.js`
12. `./src/games/wordGrid.js`
13. `./src/app.js`
