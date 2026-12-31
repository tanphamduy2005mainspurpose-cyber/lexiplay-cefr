# GDD v3.0 — LEXIPLAY UPGRADE: 1.800 TỪ CEFR + TIER UNLOCK + NITRO LEXICON & WORD GRID

- **Phiên bản:** `v3.0` (kế thừa kiến trúc Hub, `localStorage` & `AdManager` của `v2.0`, định vị **13+**, màn hình dọc `9:16` / `450×800`, HTML5 Canvas + Vanilla JS offline).
- **Mục tiêu v3.0:** Mở rộng kho từ vựng lên **~300 từ/cấp CEFR (`A1..C2`, tổng ~1.800 từ)** có lộ trình mở khóa tăng dần bằng Vàng (`500 → 900 → 1.200 → 1.600+`), đồng thời nâng Arcade Hub lên **4 game chơi được ngay** (`ECHO SURVIVOR`, `FLASH BLITZ`, `NITRO LEXICON`, `WORD GRID`).

---

## 1. Nâng cấp 1 — Kho ~1.800 Từ CEFR & Hệ thống Mở khóa Tier bằng Vàng

### 1.1. Cấu trúc Tier & Mốc Vàng (Áp dụng riêng từng cấp `A1..C2`)
| Tier | Số từ bổ sung | Tổng từ mở khóa / cấp | Giá mở khóa (Vàng) | Trạng thái |
| :--- | :---: | :---: | :---: | :--- |
| **Tier 1** *(Starter)* | `60 từ` (3 bộ × 20) | `60 từ` | **Miễn phí** | Mở sẵn ở cả 6 cấp (`360 từ` chơi ngay) |
| **Tier 2** *(Core)* | `+80 từ` (4 bộ × 20) | `140 từ` | **`500 🪙`** | Mua bằng Vàng trong Tab Học / Kho Từ |
| **Tier 3** *(Expand)* | `+80 từ` (4 bộ × 20) | `220 từ` | **`900 🪙`** | Mở sau khi đã sở hữu Tier 2 |
| **Tier 4** *(Master)* | `+80 từ` (4 bộ × 20) | **`300 từ`** | **`1.200 🪙`** | Mở sau khi đã sở hữu Tier 3 |
| **Tier 5+** *(Future)* | `+100 từ / Tier` | `400+ từ` | **`1.600 → 2.200+ 🪙`** | Kiến trúc data mở sẵn (*"Sắp ra mắt"*) |

- **Schema dữ liệu mở rộng (`vocab_cefr.json` v3.0):** Mỗi từ giữ nguyên 7 trường v2.0 + thêm `tier` (`1|2|3|4`) và `set` (`1..15`, mỗi set 20 từ). Mức `levels[]` bổ sung mảng `tiers: [{ tier, label, count, cost }]` để dễ thêm mốc `1.600 / 2.200+` mà không sửa logic code.
- **Lưu trữ (`lexiplay_state_v3` — tương thích ngược v2.0):** Thêm `unlockedTiers: { A1: 1, A2: 1, B1: 1, B2: 1, C1: 1, C2: 1 }`. Giữ nguyên toàn bộ `gold`, `studiedIds`, `masteredIds`, `weakIds`, `upgrades`, `settings`.
- **Smart Word Pool v3.0:** Mọi game chỉ rút từ trong tập **đã mở khóa** (`w.tier <= unlockedTiers[level]`), theo thứ tự ưu tiên: `weakIds` → `studiedIds` → toàn bộ từ đã mở của cấp đang chọn.

### 1.2. UX Tab Học Flashcard (Chống ngợp với 300 từ/cấp)
- **Tầng 1 (Cấp độ):** Thanh chọn `A1 → C2` hiển thị tổng tiến độ (`VD: 42/140 từ đã mở`).
- **Tầng 2 (Tier Tabs):** 4 thẻ gọn `Tier 1 (Free)` · `Tier 2 🔒 500🪙` · `Tier 3 🔒 900🪙` · `Tier 4 🔒 1.200🪙`. Bấm Tier đang khóa → hiện modal xem trước 5 từ mẫu + nút **Mở khóa bằng Vàng**.
- **Tầng 3 (Bộ 20 từ — Study Sets):** Trong mỗi Tier chia thành các **Set 20 từ** (`Set 1: 1–20`, `Set 2: 21–40`...) kèm thanh tiến độ và bộ lọc nhanh: `Tất cả | Chưa học | Cần ôn (weakIds)`.

### 1.3. Cân bằng Kinh tế Vàng (Economy Pacing)
- **Nguồn thu:** Hoàn thành 1 Set 20 Flashcards (`+45 🪙`, mỗi 5 thẻ `+10 🪙`, xong Set `+5 🪙`); mỗi trận game 1–2 phút kiếm trung bình **`65–130 🪙`** (`+50%` ở chế độ `HARD`, `x2` qua Rewarded Ad = `130–260 🪙`).
- **Nhịp mở khóa mục tiêu:** Mở Tier 2 (`500 🪙`) sau ~4–6 trận đầu; mở Tier 3 (`900 🪙`) sau ~7–10 trận; mở Tier 4 (`1.200 🪙`) sau ~10–14 trận.
- **Chống loãng ví Vàng:** 4 nâng cấp Meta vĩnh viễn của Hub được **dùng chung cho cả 4 game** (xem bảng quy đổi bên dưới), không tạo thêm cây nâng cấp riêng cho xe hay lưới chữ.

---

## 2. Game #3 — `NITRO LEXICON` (Lái xe vật lý 2D leo dốc 2 làn)

### 2.1. Core Loop & Điều khiển (`450×800`, 2-Button Native)
- **Điều khiển:** Giữ đúng **2 nút lớn** ở mép dưới màn hình dọc: Trái = **`PHANH / XUỐNG`** (`A` / `←`), Phải = **`GA / LÊN`** (`D` / `→`); phím `Space` hoặc nút Loa trên HUD để nghe lại từ.
- **Kiến trúc Vật lý 2D Sạch Bug (1.5D Spline + Spring Suspension):**
  - Thân xe bám theo hàm chiều cao địa hình `y = getTrackY(x, lane)` kèm nhún lò xo giảm xóc (spring-damper) và góc nghiêng bám dốc/nhấc mũi khi tăng tốc → cảm giác nảy mượt như *Hill Climb Racing* nhưng **tuyệt đối không kẹt gầm hay lật chết vô lý** ở ngã rẽ 2 tầng.
- **Cơ chế Cổng Rẽ 2 Tầng (Split-Gate):**
  1. Cứ mỗi **`260m`** (~10–13s chạy) xuất hiện 1 đoạn phân nhánh 2 tầng dài `180m`.
  2. Trước ngã rẽ **`110m`**: Biển báo phát sáng + HUD hiện từ (ẩn mặt chữ ở chế độ `HARD Audio-Only`) + tự động phát âm.
  3. Tại vùng chuyển làn dài `70m`: **Giữ nút GA** (`v >= 65% vMax` hoặc đang bấm Ga) → xe lấy đà bay lên **Cầu Trên (Làn A — Cyan)**; **nhả Ga hoặc giữ PHANH** → xe thả xuống **Đường Dưới (Làn B — Cam)**. Vẽ đường mũi tên dẫn hướng mờ từ mũi xe lên làn dự kiến để người chơi luôn kiểm soát rõ mình sắp vào làn nào.
  4. **Đạp ĐÚNG làn:** Hồi **`+45%` Xăng** (cap `100%`) + kích hoạt **Siêu Nitro** (`+55%` tốc độ trong `2.2s`) + `+1 Combo` (tối đa `x5`) + `+12 × (1 + 0.2 × Combo) 🪙` + cộng điểm tiến độ `masteredIds`.
  5. **Đạp SAI làn:** Đường gồ ghề giảm `-45%` tốc độ trong `1.8s`, mất `Combo = 0`, hao thêm `-8%` Xăng, nháy nghĩa đúng `1.2s` ở HUD (không dừng xe), đẩy từ vào **`weakIds`** chung.

### 2.2. Thông số Balancing & Kiểm soát độ khó `A1..C2`
- **Bình Xăng (`Fuel`):** Tối đa `100`, hao nền `4.2/s` (khi giữ Ga `5.2/s`, tăng nhẹ `+4%` mỗi `500m`). Thua khi `Fuel <= 0` và xe dừng hẳn (`v <= 5 px/s`).
- **Quy đổi 4 Nâng cấp Meta dùng chung:**
  - *Swift Boots:* `+5%` tốc độ tối đa / cấp.
  - *Pulse Core:* `+0.25s` thời lượng Siêu Nitro / cấp.
  - *Resonance Amp:* `+5%` lượng Xăng hồi khi chọn đúng làn / cấp.
  - *Focus Clock:* Hiển thị biển báo từ vựng sớm hơn `+15m` / cấp.
- **Scale theo CEFR:**

| Cấp CEFR | Tốc độ tối đa (`vMax`) | Thời gian đọc trước ngã rẽ | Biên độ dốc | Thưởng Vàng |
| :--- | :---: | :---: | :---: | :---: |
| **A1** | `215 px/s` | `~5.2s` | Nhẹ (`0.85×`) | `1.0×` |
| **A2** | `230 px/s` | `~4.8s` | Vừa (`0.92×`) | `1.0×` |
| **B1** | `245 px/s` | `~4.4s` | Chuẩn (`1.00×`) | `1.05×` |
| **B2** | `255 px/s` | `~4.2s` | Khá (`1.08×`) | `1.10×` |
| **C1–C2** | `270 px/s` | `~3.9s` | Cao (`1.18×`) | `1.15×` |

- **Rewarded Ads & Hậu trận:**
  - **Bơm xăng khẩn cấp** (1 lần/trận khi vừa cạn xăng): nạp `65%` Xăng + bật Nitro `1.5s`.
  - **x2 Vàng** cuối lượt + **Bảng ôn nhanh 3 từ sai gần nhất** (từ, IPA, nghĩa, câu ví dụ, nút Loa).

---

## 3. Game #4 — `WORD GRID` (Tìm từ có thời gian `3×3 → 4×4 → 9×9`)

### 3.1. Chế độ chơi & Tiến trình Lưới
- **2 Lựa chọn tại màn khởi động Game #4:**
  1. **Chuỗi Leo Thang (`3×3 → 4×4 → 9×9` — Mặc định):**
     - **Vòng 1 (`3×3`):** Tìm `2–3 từ` (dài `3` chữ cái), đồng hồ khởi đầu **`45s`**. Dọn sạch lưới → thưởng **`+25s`** và lên Vòng 2.
     - **Vòng 2 (`4×4`):** Tìm `3–4 từ` (dài `3–4` chữ cái), dọn sạch lưới → thưởng **`+45s`** và lên Vòng 3.
     - **Vòng 3+ (`9×9` Endless):** Tìm `5–6 từ` (dài `4–9` chữ cái) thuộc cấp CEFR đang chọn; mỗi khi xong 1 bảng `9×9` thưởng **`+45s`** (cap tối đa `120s`) và sinh bảng `9×9` mới.
  2. **Chơi thẳng kích thước (Quick Mode):** Chọn trực tiếp `3×3` (`45s`), `4×4` (`60s`) hoặc `9×9` (`90s`).

### 3.2. Cách chơi, UX 8 Hướng & Quy tắc Chọn Từ An toàn
- **Bố cục `450×800`:**
  - Trên cùng (`220px`): Đồng hồ đếm ngược, Điểm, Combo, nút **Hint**, và danh sách chip **Nghĩa tiếng Việt** cần tìm *(mỗi chip có icon **Loa** để nghe phát âm tiếng Anh tương ứng mà không lộ mặt chữ)*.
  - Trung tâm (`420×420px`): Lưới chữ cái in hoa rõ nét (`3×3`: ô `120px`; `4×4`: ô `92px`; `9×9`: ô `42px`).
- **Kéo/Vuốt 8 hướng (Snap-to-Line):** Chạm ô đầu `(r0, c0)` và kéo theo **ngang, dọc hoặc chéo** (cả xuôi và ngược). Thuật toán tự khóa góc về 1 trong 8 vector chuẩn `(dr, dc) ∈ {-1, 0, 1}` để vuốt chéo trên lưới `9×9` không bao giờ trượt ô.
- **Quy tắc Fallback độ dài từ (Chống lỗi thiếu từ ở lưới nhỏ):**
  - Chỉ đưa vào lưới các từ đơn thuần chữ cái `A–Z` (bỏ dấu cách/gạch nối).
  - `3×3` cần từ dài đúng `3` ký tự; `4×4` cần từ `3–4` ký tự. Nếu cấp CEFR đang chọn (ví dụ `C1/C2`) không đủ từ `3–4` ký tự trong các Tier đã mở → tự động mượn bổ sung từ danh sách từ `3–4` ký tự cùng hệ CEFR gần nhất (gắn badge cấp nhỏ cạnh nghĩa) để **100% không bao giờ lỗi sinh bảng**.
  - `9×9` lọc hoàn toàn từ dài `4–9` ký tự trong **Smart Word Pool** của cấp đang chọn.
- **Tương tác, Hint & Chế độ `HARD`:**
  - **Tìm ĐÚNG từ:** Tô dải màu neon cố định + gạch nghĩa + tự động phát âm + **`+4s`** (`3×3`/`4×4`) hoặc **`+6s`** (`9×9`) + **`+10 🪙`** (`3×3`/`4×4`) / **`+18 🪙`** (`9×9`) + tăng tiến độ `masteredIds`.
  - **Vuốt SAI:** Rung nhẹ và nhả chọn ngay, **không trừ thời gian** (tránh ức chế khi trượt tay trên `9×9`).
  - **Nút Hint:** `2` lượt miễn phí mỗi trận (sau đó `20 🪙`/lần) → nháy sáng **chữ cái đầu tiên** của 1 từ chưa tìm + phát âm từ đó.
  - **Chế độ `HARD (Audio-Only)`:** Ẩn nghĩa tiếng Việt trên chip, chỉ hiện nút Loa + độ dài từ (`VD: 🔊 5 chữ`), thưởng **`+50% Vàng`**.
  - **Hết giờ:** Mọi từ chưa tìm xong trong bảng hiện tại được đẩy thẳng vào **`weakIds`** dùng chung + nháy lộ vị trí `1.2s` trước khi mở màn Tổng kết (bảng ôn 3 từ chưa tìm thấy + nút Loa).

### 3.3. Kiểm soát độ khó `A1..C2` & Meta/Ads cho `WORD GRID`
| Cấp CEFR | Số từ trên lưới `9×9` | Tỷ lệ hướng Ngược / Chéo | Bù thời gian khởi đầu | Thưởng Vàng |
| :--- | :---: | :---: | :---: | :---: |
| **A1 – A2** | `5 từ` | `20%` (ưu tiên xuôi) | `+5s` | `1.0×` |
| **B1 – B2** | `5–6 từ` | `40%` | `0s` | `1.1×` |
| **C1 – C2** | `6 từ` | `55%` (đủ 8 hướng) | `0s` | `1.2×` |

- **Quy đổi 4 Nâng cấp Meta dùng chung:** *Focus Clock* (`+3s` thời gian khởi đầu/cấp); *Resonance Amp* (`+1` lượt Hint miễn phí ở Lv.2 & Lv.4); *Swift Boots* (`+1s` thưởng thêm khi hoàn thành cả bảng/cấp); *Pulse Core* (`+10%` Vàng thưởng mỗi từ/cấp).
- **Rewarded Ads:** **+20s Bù giờ** (tối đa **1 lần/trận** khi hết giờ) và **x2 Vàng** cuối trận *(Interstitial tuân thủ chung Grace Period 2 phút, Cap 1 lần/2 trận hoặc 5 phút)*.

---

## 4. Scope Lock v3.0 (Gọn nhẹ cho Minh lập trình nhanh)

- **GIỮ (Làm ngay ở v3.0):** Hệ thống Tier `1–4` (`Free / 500 / 900 / 1.200 🪙` + slot `1.600+`), Tab Học chia Set 20 từ, **Game #3 `NITRO LEXICON`** (1 mẫu xe, 1.5D spline + 2 làn, không bug kẹt), **Game #4 `WORD GRID`** (`3×3 → 4×4 → 9×9` + Quick Pick, 8 hướng snap-to-line), đồng bộ `weakIds / masteredIds / gold / AdManager`.
- **CẮT BỎ (Để v3.2+):** Nhiều loại xe/tùy biến phụ tùng, vật lý lật xe ragdoll phức tạp, từ uốn cong hình rắn (Boggle), chế độ đấu 2 người online, bảng xếp hạng server.
