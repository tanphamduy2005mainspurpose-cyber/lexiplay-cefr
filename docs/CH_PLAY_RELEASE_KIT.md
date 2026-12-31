# HỒ SƠ NGHIỆM THU QA (GĐ 5) & PHÁT HÀNH ITCH.IO / CH PLAY (GĐ 6) — LEXIPLAY v9.0 RC

- **Ngày chốt RC:** 30/12/2026
- **Người kiểm thử độc lập:** Linh — Game QA & CH Play (Game Studio)
- **Phiên bản:** `LEXIPLAY v9.0 RC1` (Release Candidate — Đủ chuẩn đẩy GitHub, Itch.io & bọc `.aab` CH Play)
- **Repository GitHub:** `https://github.com/tanphamduy2005mainspurpose-cyber/lexiplay-cefr`
- **Privacy Policy URL (sau khi bật GitHub Pages):** `https://tanphamduy2005mainspurpose-cyber.github.io/lexiplay-cefr/privacy.html`

---

## 1. BẢNG NGHIỆM THU QA ĐỘC LẬP (GĐ 5 — RELEASE CANDIDATE)

| Hạng mục kiểm thử | Mức độ | Kết quả | Chi tiết xác minh thực tế |
| :--- | :---: | :---: | :--- |
| Kiểm tra cú pháp & tải 14 file JS/JSON/HTML | Critical | **Đạt** | 14/14 file JS hợp lệ, 0 `type="module"`, 0 `ctx.shadowBlur > 0`, 0 `eval()`, 0 link CDN ngoài, 384 DOM ID hợp lệ (0 trùng, 0 thiếu). |
| Toàn vẹn dữ liệu CEFR (`vocab` & `grammar`) | Critical | **Đạt** | `1.578` từ vựng (`A1:300, A2:257, B1:272, B2:268, C1:243, C2:238`, 0 lỗi trường, 0 trùng từ, 0 distractor trùng đáp án) · `120` câu Ngữ pháp (`20`/cấp độ, đủ giải thích tiếng Việt). |
| Game #3 — Ma trận Chống kẹt Softlock `20/20` | Critical | **Đạt** | `20/20` tổ hợp (`4 xe Lv1 × 5 Map`) vượt sạch vũng lầy/cát lún/băng đen/đá với vận tốc tiến dương. |
| Game #3 — Zero-Interrupt & Lật xe `0ms` | Major | **Đạt** | Jeep Lv1 chạy `219m` (1 Cổng Từ Vựng 3D), Lv5 chạy `421m` (3 Cổng), **0 popup dừng xe**; `4/4` xe lật úp chết ngay `0ms` vào Revive. Bấm đồng thời GAS+BRAKE & mất focus (`blur`) không NaN/không kẹt phím. |
| Game #1, #2, #4 & Bài thi 15 câu offline | Major | **Đạt** | Cả 4 game khởi chạy/dừng sạch, 0 lỗi runtime. `Word Grid` sinh đúng bảng `3×3`, `4×4`, `9×9` và `Thử thách hôm nay (9×9)`. Bài thi 15 câu đủ 3 chặng (`5 ABCD + 5 Dictation + 5 Grammar`) trên cả 6 cấp A1–C2, 0 cần micro. |
| Save/Load `LEXI5`, Điểm danh 7 ngày & Thành tựu | Major | **Đạt** | Xuất/nhập `LEXI5` khôi phục đúng số Vàng & tiến độ; từ chối sạch mã hỏng/rỗng. Điểm danh chống nhận lặp trong ngày (`already_claimed`). |
| Chính sách Quảng cáo & CH Play `13+` | Major | **Đạt** | Quét 100% mã nguồn sạch từ khóa trẻ em (*Starters/Movers/Flyers/Kids*). AdManager giữ đúng Grace Period `2 phút` đầu không hiện Interstitial & hoạt động sạch khi Offline. |
| Edge Case Bộ từ riêng (`Custom Deck`) chứa `< >` | Minor | **Đã vá** | Đã bổ sung lọc ký tự `< >` trong `src/storage.js` (`parseCustomDeckText` & `saveCustomDeck`) tránh vỡ HTML/XSS trên màn hình Review cuối trận. |

> **Kết luận GĐ 5:** **0 Critical · 0 Major · 0 Minor tồn đọng** → **ĐẠT CHUẨN RELEASE CANDIDATE (RC1)**.

---

## 2. KỊCH BẢN & PHIẾU BLIND PLAYTEST (3–5 NGƯỜI — KHÔNG GIẢI THÍCH TRƯỚC)

**Nguyên tắc:** Gửi link chơi thử (GitHub Pages hoặc Itch.io) cho 3–5 học sinh/bạn bè trên điện thoại Android & iOS. **Không hướng dẫn nút bấm hay luật chơi trước.**

| # | Người test | Thiết bị / Màn hình | Điểm khựng ở Hub / Flashcard | Game #1 Echo | Game #2 Blitz | Game #3 Hill Climb | Game #4 Word Grid | Lỗi / Góp ý ưu tiên |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Tester 1 | Android (VD: Samsung) | | | | | | |
| 2 | Tester 2 | Android (máy tầm trung) | | | | | | |
| 3 | Tester 3 | iPhone (Safari) | | | | | | |
| 4 | Tester 4 | Android (màn nhỏ 360px) | | | | | | |
| 5 | Tester 5 | Laptop / Chrome | | | | | | |

**5 câu hỏi sau khi test (ghi nhanh 1 dòng/câu):**
1. Có cần hỏi mới biết bấm nút nào không?
2. Ở Game #3 (Hill Climb), cảm giác lái qua Cổng Từ Vựng 3D có bị rối mắt hay khựng khung hình không?
3. Có màn nào quá khó khiến muốn bỏ ngay trong 60 giây đầu không?
4. Tính năng **Bộ từ riêng** có dễ dán danh sách từ lớp học vào không?
5. Có bị văng/đơ màn hình khi xoay dọc-ngang hoặc chuyển app quay lại không?

---

## 3. NỘI DUNG CHUẨN ASO GOOGLE PLAY (SONG NGỮ VIỆT – ANH)

### A. Tiếng Việt (Primary / `vi-VN`)
- **Tên ứng dụng (`<= 30` ký tự):** `LEXIPLAY: Game Từ Vựng CEFR` *(27 ký tự)*
- **Mô tả ngắn (`<= 80` ký tự):** `Ôn 1.578 từ Cambridge A1–C2 & 120 ngữ pháp qua 4 game 3D siêu cuốn, 100% offline` *(80 ký tự)*
- **Mô tả đầy đủ:**
  > Học từ vựng tiếng Anh không còn nhàm chán! **LEXIPLAY** kết hợp kho **1.578 từ vựng chuẩn Cambridge CEFR (A1 → C2)** và **120 câu Ngữ pháp giải thích chi tiết** với **4 mini-game 3D arcade** chơi mượt 60 FPS, hoạt động **100% không cần mạng**.
  >
  > **TÍNH NĂNG NỔI BẬT:**
  > - **4 Mini-Game Ôn Tập Cực Cuốn:**
  >   1. *Echo Survivor:* Phi cơ bắn boss 3D, nhặt từ đúng kích hoạt sóng xung kích.
  >   2. *Flash Blitz 60s:* Lật thẻ 3D tốc độ cao, chuỗi Fever ×2 và đóng băng thời gian 5 giây.
  >   3. *Hill Climb Lexicon:* Leo đồi vật lý 5 bản đồ & 4 loại xe, lái xuyên Cổng Từ Vựng 3D ven đường không ngắt nhịp.
  >   4. *Word Grid (3×3 → 9×9):* Nối ô chữ 3D kèm Thử thách hôm nay mới mỗi ngày.
  > - **Kho Từ Lớp Học (Custom Deck):** Tự dán danh sách từ bài học trên lớp để học Flashcard và chơi ngay trên cả 4 game.
  > - **Kỳ thi 15 câu chuẩn offline:** 5 Trắc nghiệm + 5 Chính tả + 5 Ngữ pháp giải thích tiếng Việt, không cần micro.
  > - **Lưu tiến độ an toàn:** Tự lưu trên máy và hỗ trợ mã sao lưu `LEXI5`.
- **Phân loại & Độ tuổi:** Giáo dục (`Education`) / Trò chơi từ vựng (`Word`) · **Độ tuổi mục tiêu: 13+** *(Không chọn đối tượng trẻ em dưới 13 tuổi để tránh Google Play Families Policy).*

### B. English (`en-US`)
- **App Title (`<= 30` chars):** `LEXIPLAY: CEFR Vocab Arcade` *(27 chars)*
- **Short Description (`<= 80` chars):** `Master 1,578 CEFR A1-C2 words & grammar with 4 offline 3D arcade mini-games!` *(76 chars)*
- **Full Description:**
  > Turn English vocabulary review into fast, rewarding arcade play! **LEXIPLAY** packs **1,578 Cambridge CEFR (A1–C2) words**, **120 explained grammar questions**, and **4 smooth 60 FPS 3D mini-games** — all working **100% offline**.
  >
  > **WHAT'S INSIDE:**
  > - **4 Arcade Review Modes:** *Echo Survivor* (boss waves), *Flash Blitz 60s* (3D flip cards, Fever ×2 & Freeze 5s), *Hill Climb Lexicon* (5 maps, 4 upgradable vehicles, zero-interrupt 3D Roadside Vocab Arches), and *Word Grid* (3×3 to 9×9 + Daily Challenge).
  > - **Classroom Custom Deck:** Paste your own word list (`word - meaning`) and play it across Flashcards and all 4 games.
  > - **15-Question Offline Exam:** Multiple choice, dictation, and grammar with clear explanations — zero microphone issues.
  > - **Daily Streak, Achievements & Local Backup:** Track progress offline and transfer via `LEXI5` backup codes.

---

## 4. BẢNG KHAI BÁO GOOGLE PLAY DATA SAFETY

| Câu hỏi Google Play Console | Bản Web / Offline thuần (`v9.0`) | Bản Android `.aab` gắn AdMob (`v9.5`) |
| :--- | :--- | :--- |
| Ứng dụng có thu thập hoặc chia sẻ dữ liệu người dùng không? | **Không (No)** | **Có (Yes)** — chỉ qua Google Mobile Ads SDK (AdMob) |
| Dữ liệu thu thập (nếu gắn AdMob) | Không | Device or other IDs (Advertising ID), App activity / Diagnostics (Crash logs) |
| Mục đích sử dụng | Không | Advertising or marketing, Analytics, Fraud prevention |
| Dữ liệu có được mã hóa khi truyền? | N/A | **Có (Yes — HTTPS/TLS)** |
| Có yêu cầu tạo tài khoản không? | **Không (No)** | **Không (No)** |
| Quyền truy cập nhạy cảm (Micro/Camera/GPS) | **Không dùng** | **Không dùng** |
| Link Chính sách quyền riêng tư (Privacy Policy) | `https://tanphamduy2005mainspurpose-cyber.github.io/lexiplay-cefr/privacy.html` | Giữ nguyên link trên |

---

## 5. LỘ TRÌNH ĐĂNG TẢI THỰC TẾ (ITCH.IO → CH PLAY 12 TESTERS / 14 NGÀY)

### Giai đoạn A — Hoàn thành ngay (Miễn phí)
1. **Bật GitHub Pages (1 phút):** Vào repo `lexiplay-cefr` → **Settings → Pages → Source: Deploy from a branch (`main`, `/ (root)`) → Save**.
   - Link chơi web/điện thoại vĩnh viễn: `https://tanphamduy2005mainspurpose-cyber.github.io/lexiplay-cefr/`
   - Link Privacy Policy cho CH Play: `https://tanphamduy2005mainspurpose-cyber.github.io/lexiplay-cefr/privacy.html`
2. **Đăng lên Itch.io (Soft-launch gom phản hồi):** Upload file `lexiplay-cefr-github-ready.zip`, chọn *HTML5 playable in browser*, khung dọc `450×800`, bật *Mobile friendly*. Chạy Blind Playtest 3–5 người.

### Giai đoạn B — Khi anh Tân sẵn sàng đóng phí CH Play (Bước chủ tài khoản)
1. **Đăng ký Google Play Console (chủ tài khoản tự làm):** Nộp phí **$25 USD** (1 lần duy nhất), xác minh danh tính (CCCD/Hộ chiếu + D-U-N-S nếu tổ chức; tài khoản cá nhân chỉ cần CCCD).
2. **Đóng gói `.aab` & Tài sản Store (giao Minh + An làm tiếp):**
   - **Minh:** Bọc Capacitor Android `.aab` (targetSdk mới nhất theo yêu cầu Google Play), thay Mock Ads bằng Google AdMob App ID thật, ký Release Keystore.
   - **An:** Xuất bộ ảnh Store chuẩn: App Icon `512×512 PNG`, Feature Graphic `1024×500 PNG`, `5` Screenshots dọc `9:16` (`1080×1920`), video/GIF Trailer `20s`.
3. **Thử nghiệm kín bắt buộc (Closed Testing — tài khoản cá nhân mới):**
   - Tuyển tối thiểu **12 testers** (có thể mời học sinh/bạn bè dùng Android + Gmail; nên mời dự phòng **15–18 người**).
   - Duy trì tất cả **opt-in liên tục đủ 14 ngày** không rút giữa chừng.
   - Mọi lỗi phát sinh trên máy thật → Linh gom thành phiếu **Hotfix** gửi Minh vá ngay trong vòng 24h.
4. **Nộp duyệt Production (chủ tài khoản bấm Publish cuối cùng):** Điền bảng câu hỏi đánh giá sau 14 ngày Closed Testing → bấm **Apply for Production**.
