# GDD v5.0 — LEXIPLAY ACTION OVERHAUL: `ECHO INVADERS` + `TURBO RIDER` + KỲ THI 15 CÂU

- **Phiên bản:** `v5.0` (nâng cấp trực tiếp Game #1 & Game #3 trong hệ sinh thái **LEXIPLAY CEFR 13+**, giữ nguyên Game #2 `FLASH BLITZ`, Game #4 `WORD GRID`, kho 1.800 từ `A1..C2`, Tier Unlock & `AdManager`).
- **Mục tiêu kỹ thuật:** Thuần HTML5 Canvas 2D + Vanilla JS (`450×800` dọc 9:16, 60 FPS mượt trên điện thoại thật), không cần engine 3D nặng hay backend server.

---

## 1. GAME #1 — `ECHO INVADERS` (Bắn Máy Bay / Bắn Gà Bản Đồ Rộng)

### 1.1. Bản đồ cuộn rộng & Điều khiển 1 ngón
- **Không gian bay:** Map logic rộng **`720 px`** (Viewport `450×800`), camera trượt ngang mượt bám máy bay (`lerp = 0.12`) kèm vạch radar biên trái/phải.
- **Nền bầu trời/tinh vân 3 lớp Parallax:** Lớp sao sâu (`25 px/s`), lớp mây/tinh vân giữa (`70 px/s`), vệt tốc độ tiền cảnh (`160 px/s`) → cảm giác bay tốc độ thực thụ.
- **Điều khiển:** Kéo 1 ngón tay tương đối (**Relative Drag**, hệ số `1.15×` để ngón tay không che máy bay) hoặc chuột kéo / `WASD` / Mũi tên; **tự động bắn liên tục**; `Space` hoặc nút HUD kích nổ EMP khi đầy thanh.

### 1.2. 4 Loại Địch, Đội Hình & 4 Bậc Súng Trong Trận
- **Đội hình (Formations):** Chữ V, Sóng Sin ngang, Hàng ngang thả bom, Kẹp chéo 2 biên.

| Loại địch | Hành vi & Đội hình | HP gốc | Đạn / Sát thương | Rớt đồ (Drops) |
| :--- | :--- | :---: | :--- | :--- |
| **1. Scout** | Bay chữ V / sóng Sin | `24` | 1 viên đơn (`160 px/s`), `10 DMG` | `3 🪙` |
| **2. Wingman** | Bay cặp đôi, giữ tầm | `48` | 2 tia chéo, `14 DMG` | `5 🪙` + `18%` **Đá Nâng Súng** |
| **3. Bomber** | Bay ngang trên cao | `85` | Thả **Bom/Trứng** rơi dọc nổ 4 mảnh, `18 DMG` | `8 🪙` + `25%` **Hộp HP (+25)** |
| **4. Striker** | Khóa tia đỏ `0.6s` → lao thẳng | `40` | Lao `360 px/s`, `20 DMG` | `6 🪙` + `12%` **Đá Nâng Súng** |

- **4 Bậc Súng tạm thời trong trận** *(tăng khi nhặt Đá Nâng Súng hoặc bắn đúng Khí cầu Tiếng Anh)*:
  - `Lv.1`: 1 tia thẳng (`1.0×` DPS).
  - `Lv.2`: 2 tia song song (`1.65×` DPS).
  - `Lv.3`: 3 tia tỏa `±14°` (`2.25×` DPS).
  - `Lv.4 (MAX)`: 5 tia tỏa (`±10°, ±22°`) + **Tên lửa dẫn đường** bắn tự động mỗi `1.4s` (`3.2×` DPS). *(Khi mất máu chỉ tụt tối đa 1 bậc từ Lv.4 xuống Lv.3; ở A1–A2 không tụt bậc để thân thiện người mới).*

### 1.3. 4 Boss Lớn Cuối Mỗi Wave (Khớp Bậc Nâng Cấp Máy Bay)
- **Nhịp Wave:** `35s` đánh đội hình địch → Cảnh báo `WARNING!` (`1.8s`) → **Boss xuất hiện** (thanh HP đỉnh màn hình, kích Phase 2 dưới `50% HP`).
- Sau Wave 4, Boss lặp vòng `1 → 4` với `HP × (1 + 0.35 × Loop)` và tốc độ đạn `+12%`.

| Wave | Tên Boss | Máy bay đối ứng | HP gốc | Chiêu thức Phase 1 & Phase 2 (`< 50% HP`) | Thưởng diệt Boss |
| :---: | :--- | :--- | :---: | :--- | :--- |
| **W1** | **Iron Dreadnought** | *Viper Mk.I* | `650` | Bắn quạt 5 tia (`185 px/s`) → P2: bắn 2 đợt quạt so le góc | `+50 🪙` + Hộp HP |
| **W2** | **Twin-Beam Cruiser** | *Falcon Twin* | `1.250` | Đạn 2 cánh + nạp `1.1s` tia đỏ → quét **2 Laser dọc `1.4s`** | `+85 🪙` + Đá Súng |
| **W3** | **Hive Carrier** | *Tempest Plasma* | `2.100` | Triệu hồi `3` Drone mỗi `6s` → P2: thả **Bom chùm nổ 6 hướng** | `+130 🪙` + Hộp HP |
| **W4+** | **Nova Empress** | *Aegis Nova* | `3.200` | Vòng đạn xoắn ốc kép → P2: lướt ngang + mưa đạn + tia khóa | `+200 🪙` + Full Power |

### 1.4. Tích hợp Tiếng Anh Kiểu Bắn Gà (Zero-Pause)
- Mỗi **`10s`** (kể cả trong trận Boss để tiếp tế!), loa đọc 1 từ từ **Smart Word Pool CEFR** (ẩn chữ ở chế độ `HARD +50% 🪙`).
- **3 Khí cầu / Hộp Năng Lượng** mang 3 nghĩa ngắn (`<= 4 chữ`) bay ngang trong **`6.5s` (A1–A2) / `5.5s` (B1–B2) / `4.8s` (C1–C2)**.
- **Bắn vỡ (3 viên) hoặc chạm ĐÚNG Khí cầu:** Kích **OVERDRIVE NOVA** — xóa sạch toàn bộ đạn địch trên màn hình + gây `120 DMG` toàn map (trúng cả Boss) + `+1` bậc súng (hoặc Overcharge `4s` nếu đang Lv.4) + hồi `+15 HP` + `+15 × (1 + 0.2 × Combo) 🪙` + cập nhật `masteredIds`.
- **Bắn SAI / Bỏ lỡ:** Mất `Combo = 0`, nháy nghĩa đúng `1.2s` ở HUD (không mất máu oan, không dừng game), đẩy từ vào `weakIds`.

### 1.5. Hangar 4 Máy Bay (Lưu bền `localStorage`)
Mỗi máy bay có 3 chỉ số nâng từ `Lv.1 → Lv.5` (*Firepower `+14%`*, *HP `+18%`*, *Speed/Crit `+8%`*, giá `100 × 1.65^(lv-1) 🪙`):

| Máy bay | Giá mở khóa | HP gốc | DMG / Rate | Nội tại đặc trưng |
| :--- | :---: | :---: | :---: | :--- |
| **1. Viper Mk.I** | Miễn phí | `100` | `16` / `0.20s` | Cân bằng, dễ điều khiển |
| **2. Falcon Twin** | `600 🪙` | `130` | `21` / `0.18s` | Khởi đầu sẵn **Súng Lv.2 (2 tia)**, tốc bay `+10%` |
| **3. Tempest Plasma** | `1.400 🪙` | `165` | `28` / `0.17s` | Đạn Plasma nổ lan nhỏ + **Khiên chặn 1 đòn/Wave** |
| **4. Aegis Nova** | `2.600 🪙` | `210` | `36` / `0.15s` | **Tên lửa dẫn đường sẵn từ Lv.1** + nam châm hút Vàng rộng |

- **Rewarded Ads:** Hồi sinh `1 lần/trận` (`80% HP` + xóa đạn + bất tử `2.5s`), **x2 Vàng** cuối trận.

---

## 2. GAME #3 — `TURBO RIDER` (Cao Tốc 4 Làn Pseudo-3D + Near-Miss + Garage)

### 2.1. Lối chơi Cao tốc 4 Làn Góc Nhìn 3D (Pseudo-3D Road Perspective)
- **Phối cảnh (`450×800`):** Đường chân trời `y = 240 px`, mặt đường mở rộng xuống đáy `y = 800 px`, chia rõ **4 làn** (`L1–L2` trái: **ngược chiều**, `L3–L4` phải: **cùng chiều**, vạch vàng đôi ở giữa). Cột đèn, lan can, cây ven đường và vạch kẻ phóng to mượt theo chiều sâu `z` tạo cảm giác tốc độ `100–320 km/h`.
- **Điều khiển:** Nút **Trái / Phải** (hoặc vuốt ngang chuyển làn mượt) + nút giữ **GA / NITRO** (bốc đầu nhẹ, kéo dài hiệu ứng `speed-lines`) + nút **PHANH**. Web hỗ trợ `A/D` hoặc `←/→`, `W/↑` Ga, `Shift/Space` Nitro, `S/↓` Phanh.
- **4 Loại xe giao thông:** `Sedan` (`75 km/h`), `Pickup` (`68 km/h`), `Bus` (`55 km/h`), `Truck` (`50 km/h`).
- **Quy tắc chống khóa đường (Fairness Rule):** Tại mọi lát cắt chiều dọc `z`, bộ sinh xe đảm bảo **luôn có ít nhất 1 làn trống an toàn** có thể lách qua.

### 2.2. Cơ chế Kích Thích: Near-Miss, Ngược Chiều & Cột Mốc Km
- **NEAR MISS (Vượt sát xe ở tốc độ `>= 110 km/h`):** Lướt sát xe khác trong khoảng cách dọc `<= 1.2m` ở làn kề hoặc chuyển làn ngay sát đuôi → chớp vàng + SFX *WHOOSH!* + **`+8 × Combo 🪙`** *(Combo tối đa `x10`, giữ trong `4.0s`)* + sạc **`+18%` thanh Nitro**.
- **Làn Ngược Chiều (`L1, L2` ở tốc độ `>= 100 km/h`):** Kích hoạt viền cảnh báo đỏ nhẹ → **nhân `x2` toàn bộ Điểm & Vàng/km**; Near-Miss ngược chiều thưởng **`+15 × Combo 🪙`**.
- **Mốc Km (Distance Rewards):** Mỗi `1.0 km` thưởng `+25 🪙`; lần đầu cán mốc `3 km / 5 km / 10 km` nhận thưởng cột mốc `+80 / +150 / +300 🪙`.
- **Va chạm:** Tông trực diện tốc độ cao → Crash (Game Over). Va quệt nhẹ cạnh hông ở tốc độ `< 95 km/h` → bật sang làn kế + mất Combo (không chết oan).
- **Rewarded Ads:** **Tiếp tục chặng (Revive)** `1 lần/trận` (dọn sạch xe trong `120m` trước mặt + bất tử `2.5s`), **x2 Vàng** cuối chặng.

### 2.3. Garage 4 Dòng Xe (Gắn liền Kỳ Thi Bằng Lái Tiếng Anh)
- Mỗi xe có 3 chỉ số nâng từ `Lv.1 → Lv.5` (**Max Speed**, **Nitro**, **Handling**, giá `120 × 1.6^(lv-1) 🪙`).
- **Liên kết Học ↔ Đua:** Đua xe kiếm Vàng mua nâng cấp cơ bản `Lv.1–Lv.3`; **đậu Kỳ Thi Tiếng Anh 15 Câu** để nhận **Bằng Lái (`C / B / A / S`)** mở khóa dòng xe cao hơn, mở trần nâng cấp `Lv.4–Lv.5` và nhận **Rương Vàng Lớn**!

| Dòng xe | Điều kiện mở khóa | Top Speed | Nitro Boost | Handling |
| :--- | :--- | :---: | :---: | :---: |
| **1. Urban 150** | Miễn phí (Bằng `D` có sẵn) | `165 km/h` | `+35 km/h` (`2.5s`) | `1.00×` |
| **2. Street 600** | `700 🪙` + **Bằng hạng C** | `215 km/h` | `+45 km/h` (`3.0s`) | `1.15×` |
| **3. Apex 1000RR** | `1.500 🪙` + **Bằng hạng B** | `265 km/h` | `+55 km/h` (`3.5s`) | `1.28×` |
| **4. Hyperion X** | `2.800 🪙` + **Bằng hạng A** | `320 km/h` | `+65 km/h` (`4.2s`) | `1.40×` + tự sạc Nitro |

---

## 3. KỲ THI TIẾNG ANH 15 CÂU (`LICENSE & UPGRADE EXAM`)

- **Nguồn câu hỏi:** Rút `15` từ không trùng lặp từ **Smart Word Pool CEFR (`A1..C2`)** đang chọn (ưu tiên `weakIds` & `studiedIds`).
- **2 Hình thức tham gia:**
  - **Thi Chính Thức 15 Câu (5–5–5):** Đạt **`>= 11 / 15`** → **ĐẬU**: nâng hạng Bằng Lái (`D → C → B → A → S`) + mở khóa xe/bậc nâng cấp + **Rương Vàng Lớn** (`+250 🪙` A1–A2, `+350 🪙` B1–B2, `+500 🪙` C1–C2; thi lại đạt `>= 11/15` nhận thưởng ôn tập `+100 🪙`).
  - **Luyện Lẻ Từng Chặng (5 Câu):** Chọn luyện nhanh riêng `ABCD` / `Dictation` / `Speaking` bất cứ lúc nào (`+35 🪙` khi đạt `>= 4/5`).

### 3.1. Chặng 1 (Câu 1–5) — Chọn `ABCD`
- Gồm 3 câu chọn nghĩa Việt đúng (có loa phát âm) + 2 câu điền từ vào câu ví dụ `_____`.
- Sai hiện đáp án đúng ngay + đẩy từ vào `weakIds` dùng chung.

### 3.2. Chặng 2 (Câu 6–10) — `Dictation` (Nghe & Gõ Chính Tả)
- Loa đọc từ (`0.95×`, có nút nghe chậm `0.70×` + hiện nghĩa tiếng Việt gợi ý).
- **Chấm từng ký tự (Character Alignment Diff):**
  - Ký tự đúng: **tô xanh lá**.
  - Ký tự sai/dư: **tô đỏ gạch chân**; ký tự bị thiếu hiện **vàng cam** phía trên để nhận diện ngay lỗi chính tả.
  - Khớp `100%` (case-insensitive, trim space) = `1 điểm`; sai đẩy vào `weakIds`.

### 3.3. Chặng 3 (Câu 11–15) — `Speaking` (Đọc Phát Âm & Phân Tích Âm Sai)
- Hiện từ chuẩn + phiên âm IPA + nút **Nghe mẫu** + nút **Bấm Mic để đọc** (tối đa `2` lượt thử/câu).
- Dùng **`SpeechRecognition` / `webkitSpeechRecognition`** (`lang: 'en-US'`, `maxAlternatives: 5`).
- **Chấm điểm % & Phân tích âm sai phía client (không cần backend):**
  - Tính `% chính xác` từ kết quả khớp tốt nhất trong `alternatives` (chuẩn hóa Levenshtein + so khớp âm vị cơ bản); **`>= 75%`** hoặc khớp đúng 1 alternative = **Đạt (`1 điểm`)**.
  - **5 Nhóm lỗi phát âm tự động phát hiện & mẹo sửa tiếng Việt** *(so chiếu `word` + `phonetic` IPA vs `transcript`)*:
    1. **Thiếu âm cuối (`/t, d, s, z, k, p, ʃ, tʃ/`):** Transcript mất phụ âm đuôi → *"Thiếu âm cuối — bật nhẹ hơi/đầu lưỡi ở kết thúc từ"*.
    2. **Nhầm `th` (`/θ, ð/`):** Đọc thành `/t, d, s, z/` → *"Âm `th`: đặt nhẹ đầu lưỡi giữa hai hàm răng rồi thổi hơi"*.
    3. **Nhầm nguyên âm dài/ngắn (`/iː`↔`ɪ/`, `/uː`↔`ʊ/`, `/æ`↔`e/`):** Khớp nhầm cặp từ tối thiểu → *"Chú ý độ dài nguyên âm theo IPA — kéo dài hoặc mở khẩu hình rõ hơn"*.
    4. **Trượt `/r/` vs `/l/` hoặc rớt cụm phụ âm đầu (`st-, pr-, tr-, cl-`):** So khớp đầu từ → *"Giữ đủ cụm phụ âm đầu; với `/r/` cuộn nhẹ lưỡi không chạm răng"*.
    5. **Sai trọng âm (`ˈ` trong IPA):** Transcript lệch sang từ đa âm tiết khác → Tô đậm âm tiết chứa dấu `ˈ` + *"Nhấn mạnh và cao giọng hơn ở âm tiết có dấu `ˈ`"*.
- **Fallback An toàn (Không bao giờ kẹt kỳ thi):**
  - Nếu thiết bị không hỗ trợ `SpeechRecognition`, mất mạng khiến trình duyệt từ chối nhận giọng nói, hoặc người dùng chặn quyền Micro (`not-allowed` / `service-not-allowed`): tự động hiện thông báo gọn và chuyển Câu 11–15 sang **Chế độ Dự Phòng — Nghe & Chọn Phiên Âm IPA / Trọng Âm Đúng** để vẫn hoàn thành trọn vẹn 15/15 câu.

---

## 4. LƯU TIẾN ĐỘ BỀN VỮNG & MÃ SAO LƯU (`SAVE CODE BACKUP`)

- **Schema `lexiplay_state_v5` (tự động migrate từ v2/v3/v4, không mất dữ liệu cũ):**
  - Bổ sung `hangar: { selectedPlane, ownedPlanes, upgrades }` và `garage: { selectedBike, ownedBikes, licenseRank, upgrades, bestKm, examsPassed }`.
- **Sao lưu / Khôi phục trong Cài đặt (`Backup & Restore`):**
  - **Xuất Mã (Export):** Đóng gói JSON tiến độ → nén gọn `Base64URL` kèm checksum 4 ký tự (`LEXI5-<payload>-<crc4>`) → hỗ trợ **1 chạm Copy mã** và **Tải file `.json`**.
  - **Khôi phục (Import):** Dán mã hoặc chọn file `.json` → kiểm tra checksum hợp lệ → hiện hộp thoại xác nhận tóm tắt (*Vàng, số từ đã học, máy bay/xe sở hữu*) trước khi áp dụng.

---

## 5. SCOPE LOCK v5.0 (Gọn Sạch Cho Minh Code Nhanh)

- **GIỮ (Làm trọn gói ở v5.0):** `ECHO INVADERS` (map rộng `720px`, 3 lớp Parallax, 4 địch, 4 bậc súng, 4 Boss, Khí cầu tiếng Anh, Hangar 4 máy bay), `TURBO RIDER` (cao tốc 4 làn Pseudo-3D, Near-Miss, Làn ngược chiều x2, 4 xe giao thông, Garage 4 xe), **Kỳ thi 15 câu** (5 ABCD + 5 Dictation diff màu + 5 Speaking phân tích 5 nhóm âm sai + Fallback an toàn), `Save Code` Backup/Restore.
- **CẮT BỎ:** Đồ họa WebGL/3D model nặng (dùng Canvas 2D vector/sprite mượt), multiplayer online, AI backend chấm phát âm thu phí.
