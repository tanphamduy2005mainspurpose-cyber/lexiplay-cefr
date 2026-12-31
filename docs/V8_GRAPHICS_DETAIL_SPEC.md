# LEXIPLAY v8.0 — GAME #3 DETAILED GRAPHICS, HAZARDS & GRAMMAR UI SPEC

- **Phụ trách:** An — Game Art & Audio (GĐ 3 & GĐ 4)
- **Bàn giao cho:** Minh — Game Dev & Linh — Game QA & CH Play
- **Nền tảng tham chiếu:** Nâng cấp trực tiếp từ `lexiplay-cefr/src/games/nitroLexicon.js` & `src/exam.js` (v7.0 — `VIEW_W = 450`, `VIEW_H = 800`, `PX_PER_M = 12`, 5 map: `countryside`, `canyon`, `desert`, `arctic`, `moon`; 4 xe: `jeep`, `motocross`, `monster`, `rally`).
- **Cam kết kỹ thuật & Chính sách:**
  - **100% HTML5 Canvas 2D Procedural Vector + CSS** — **0 KB** ảnh/font ngoài, chạy **100% offline**.
  - **Tuyệt đối 0 `ctx.shadowBlur`**, giữ mượt **60 FPS trên điện thoại** (`maxDpr = 2`, `maxParticles <= 95`, `tireTracks <= 28` ring buffer).
  - **Chuẩn độ tuổi 13+ (Google Play Safe)** & giữ nguyên toàn bộ DOM ID hiện có.

---

## 0. Thứ Tự Lớp Vẽ Canvas Mở Rộng Cho v8.0 (`render()` trong `nitroLexicon.js`)

```text
1. drawSkyAndCelestials(mArt)     // Trời, sao/mây, Trái Đất, Cực quang 3 lớp, Sao băng (Moon)
2. drawFarMountains3D(mArt)       // L2 (0.15x): Núi tuyết / Mesa / Kim tự tháp có vân gạch / Băng / Đá
3. drawMidground(mArt)            // L3 (0.38x): Đồi + CÔNG TRÌNH NỀN ĐẶC TRƯNG 5 MAP (Mới v8.0)
4. drawRoadsideProps(mArt)        // L4 (1.00x): Cây, rào, xương rồng, cờ, radar
5. drawWarningSignposts()         // ★ MỚI v8.0: Biển báo ⚠ trước chướng ngại 90–140px
6. drawTerrain3D(mArt)            // L5 (1.00x): Địa tầng chi tiết (đá ngầm, rễ cây, hóa thạch, tinh thể)
7. drawTerrainHazards3D()         // ★ MỚI v8.0: Bùn, khúc gỗ, đá tảng, cát lún, băng đen, miệng hố
8. drawTireTracks()               // ★ MỚI v8.0: Vết hằn lốp / vệt trượt mờ dần (max 28 đoạn)
9. drawPickups3D()                // Xu vàng xoay 3D & Bình xăng 3D
10. drawVehicle3D()               // ★ NÂNG CẤP v8.0: Tay đòn phuộc, đinh tán, đèn phanh đỏ, khói tải nặng
11. drawForegroundDepth(mArt)     // ★ MỚI v8.0: Lớp tiền cảnh silhouette lướt nhanh (1.18x) sát đáy
12. Weather + Particles + Sparks  // Mưa tuyết, giọt bùn, bụi cát, tia lửa va quệt
13. drawVehicleSurfaceAlert()     // ★ MỚI v8.0: Pill cảnh báo gần xe (⚠ LẦY / TRƠN / QUÁ DỐC)
14. FloatingTexts + HUD Pills     // Giữ sạch, không bị che
```

---

## 1. Đồ Họa Chướng Ngại Vật Vật Lý Trên Mặt Đường (5 Map — Rõ Từ Xa)

### 1.1. Biển Báo Cảnh Báo Ven Đường (`Warning Signposts`)
Đặt tự động trước vùng nguy hiểm **`90–140px` (`7.5–12m`)** để độ khó tăng nhưng **hoàn toàn công bằng**, người chơi kịp nhả ga hoặc rà phanh:

| Mã biển | Nhãn hiển thị | Dùng trước | Màu viền / biểu tượng |
| :--- | :--- | :--- | :--- |
| `slope` | `⚠ DỐC` | Dốc đứng `> 28°` | Vàng `#FACC15` · Viền đỏ `#DC2626` |
| `mud` | `⚠ BÙN` | Vũng bùn lầy (`countryside`) | Vàng `#FACC15` · Viền nâu đỏ `#B45309` |
| `rock` | `⚠ ĐÁ` | Khúc gỗ / Đá tảng / Gờ băng | Vàng `#FACC15` · Viền đỏ `#DC2626` |
| `ice` | `⚠ BĂNG` | Băng đen siêu trơn (`arctic`) | Vàng `#FACC15` · Viền cyan-đỏ `#DC2626` |
| `crater` | `⚠ HỐ` | Cát lún / Miệng hố (`desert`, `moon`) | Vàng `#FACC15` · Viền đỏ `#DC2626` |

- **Công thức vẽ 3D (cao `50px` tính từ `terrainY(wx)`):**
  1. **Chân đế & Cọc sắt 3D:** Bóng elip tối dưới chân (`rx=8, ry=3`), cọc sắt `4×44px` tô 2 sọc dọc (`#CBD5E1` trái / `#475569` phải).
  2. **Tam giác cảnh báo nổi khối (`y: -52..-28`):** Vẽ bóng khối dày dịch xuống `+2.5px` màu `#7F1D1D`; vẽ tam giác đều cạnh `24px` bo góc (`lineJoin: 'round'`), fill `#FACC15`, viền đỏ `#DC2626` dày `3px`, dấu `!` đậm `#1D1B2E` ở giữa.
  3. **Bảng chữ phụ bên dưới (`y: -26..-14`):** Hộp bo góc `44×13px` nền `#1D1B2E`, viền `#FACC15` `1.2px`, chữ `900 8.5px monospace` màu `#FEF08A` căn giữa (`DỐC` / `BÙN` / `ĐÁ` / `BĂNG` / `HỐ`).
  4. **Nhịp cảnh báo gần:** Khi khoảng cách tới xe `< 220px`, viền ngoài tam giác nháy nhẹ thêm lớp stroke trắng `rgba(255,255,255,0.75)` theo `Math.floor(elapsed * 8) % 2 === 0`.

---

### 1.2. Công Thức Vẽ 6 Loại Chướng Ngại Vật 2.5D/3D (Bám `terrainY(wx)`)

| Loại (`type`) | Map chính | Công thức hình học & màu sắc 2.5D/3D (0 `shadowBlur`) | Hiệu ứng tương tác hạt khi xe đi qua |
| :--- | :--- | :--- | :--- |
| **`mud`**<br>(Bùn lầy) | `countryside` | Dải dài `85–160px` ôm theo `terrainY(wx)` (bước lấy mẫu `10px`):<br>• **Viền đất ướt bóng:** stroke `14px` `#3F2312` + mép trên ánh nước mảnh `2px rgba(180, 140, 100, 0.55)`.<br>• **Lòng vũng bùn lõm:** fill gradient dọc `#5C341B → #3A1F0E` sâu xuống `+10px`.<br>• **Bọt khí & gợn sóng:** `4` vòng bọt tròn nhỏ `r = 2..4.5px` phồng theo `Math.abs(Math.sin(elapsed*3.2 + k))` màu `#7C4A2A` kèm chấm sáng `#C2956E`. | Bắn **`4–7` giọt bùn nâu hình giọt nước** (`#4A2814` & `#6B3D1F`, `r: 2.5–4.5px`) theo hướng văng sau bánh khi bánh quay trượt trong bùn! |
| **`log`**<br>(Khúc gỗ đổ) | `countryside` | Vẽ tại `(wx, terrainY(wx))` xoay theo `slopeAngle`:<br>• **Bóng tiếp đất hướng tây-bắc:** elip tối lệch `(+4, +2)` `rgba(15,12,8,0.42)`.<br>• **Thân gỗ trụ 3 sắc:** hình viên nang nghiêng `26×14px` gradient `#8B5A2B → #5C3A21 → #382110`, 2 vạch vỏ gỗ `#2B180B`.<br>• **Mặt cắt đầu gỗ 3D:** elip `#E7C896` viền `#5C3A21` + 2 vòng vân đồng tâm `#9A6B3F`.<br>• **Chùm rêu xanh đỉnh gỗ:** 3 chấm nhỏ `#4ADE80` / `#16A34A`. | Va chạm làm văng **mảnh vụn vỏ gỗ nâu + mẩu rêu xanh** + rung nhẹ `shakeAmp = 2.5`. |
| **`rock` / `ice_ridge` / `meteor_rock`**<br>(Đá tảng / Gờ băng / Đá thiên thạch) | `canyon`, `countryside`, `arctic`, `moon` | Đa giác góc cạnh rộng `24–36px`, cao `14–22px`, chia **3 mặt sáng – trung – tối** theo hướng sáng trên-trái + bóng tiếp đất tối:<br>• **`rock` (Canyon):** `#E07A5F` / `#A84434` / `#5E211C` + 2 vết nứt tối.<br>• **`rock` (Meadow):** `#CBD5E1` / `#64748B` / `#334155` + vệt rêu.<br>• **`ice_ridge` (Arctic):** tinh thể lăng trụ nhọn `#F0F9FF` / `#7DD3FC` / `#0369A1` + sọc phản quang trắng chéo.<br>• **`meteor_rock` (Moon):** `#E2E8F0` / `#64748B` / `#1E293B` + 2 lỗ rỗ tròn nhỏ & ánh kim mảnh `#93C5FD`. | Khi lốp hoặc gầm xe va vào: phun **tia lửa cam va quệt** (`#FFFFFF → #FACC15 → #F97316`) + vụn đá/tinh thể băng bật nảy! |
| **`quicksand`**<br>(Cát lún xoáy) | `desert` | Dải dài `95–170px` ôm theo địa hình:<br>• **3 dải màu cát xoáy:** ngoài `#F59E0B` → giữa `#B45309` → lõi tối `#78350F` (`depth 11px`).<br>• **Hiệu ứng gợn xoáy động:** `3` vòng elip mảnh `rgba(254, 240, 138, 0.55)` co dần vào tâm theo `(1 - ((elapsed*0.9 + k*0.33) % 1))` + `5` hạt cát lấp lánh `#FEF9C3`. | **Cột bụi cát vàng xoay bốc lên** từ quanh lốp (`#FDE68A` & `#D97706`) + hình vẽ bánh xe lún thị giác thêm `4px` xuống cát! |
| **`black_ice`**<br>(Băng đen siêu trơn) | `arctic` | Tấm phủ dài `110–190px` dày `9px` ôm khít đường địa hình:<br>• **Nền băng đen-ngọc:** stroke `10px` `#0C4A6E` + lớp mặt bán trong suốt `rgba(56, 189, 248, 0.48)`.<br>• **Vệt phản quang gương di chuyển theo `camX`:** vẽ 4–6 thanh chéo nghiêng `45°` màu `rgba(255, 255, 255, 0.72)` (dịch chuyển nhẹ theo `(camX * 0.25) % 28` tạo cảm giác mặt gương trơn bóng loáng!).<br>• Viền mép trên sáng loáng `2px #FFFFFF`. | Khi bánh mất bám: **tia băng & bột tuyết trắng-xanh** (`#FFFFFF`, `#BAE6FD`) bắn trượt ngang tầm thấp phía sau bánh + vệt cào trắng trên mặt băng! |
| **`crater_lip`**<br>(Miệng hố thiên thạch) | `moon` | Cấu trúc 2.5D rộng `64–96px`:<br>• **Lòng hố sâu tối:** cung lõm xuống `+14px` fill `#0F172A` với bóng đổ mặt trong `#1E293B`.<br>• **2 Vành miệng hố nổi 3D:** 2 gờ nhô cao `+7px` hai đầu, mặt hướng tây-bắc sáng bạc `#E2E8F0` / mặt khuất bóng `#475569`.<br>• **Bụi trọng lực thấp:** `4` chấm xám bạc `#CBD5E1` bay lơ lửng chậm phía trên miệng hố (`vy: -12 px/s`). | Lốp chạm vành hố tung **chùm bụi xám mặt trăng** rơi cực chậm (`gravity 0.38g`, sống `1.4s`). |

---

## 2. Nâng Cấp Chi Tiết 4 Xe & Phản Hồi Vật Lý Sống Động (Juice & Detail)

Mở rộng trực tiếp trong `drawVehicle3D()` của `src/games/nitroLexicon.js` (giữ nguyên `getDriverHeadLocal` / `computeHeadWorld` để đồng bộ 100% hitbox mũ bảo hiểm):

### 2.1. Chi Tiết Cơ Khí Bổ Sung Trên Cả 4 Xe (`jeep`, `motocross`, `monster`, `rally`)
1. **Tay đòn phuộc nhún nối trục bánh thực sự co giãn (`drawControlArms`):**
   - Nối từ 2 chốt khung gầm trung tâm `(-6, 4)` và `(+6, 4)` tới tâm trục bánh sau `(art.rearX, wyL)` và bánh trước `(art.frontX, wyR)`.
   - Vẽ thanh thép chữ A/tay đòn dày `3.2px` màu `#475569` + viền sáng trên `1px #CBD5E1` + **2 ốc khớp tròn `r = 2.4px` màu `#E2E8F0`** ở 2 đầu chốt. Khi bánh nhún theo `compressL / compressR`, cả tay đòn lẫn lò xo `drawCoilSpring` co giãn đồng bộ cực đã mắt!
2. **Đinh tán thân xe (Rivets) & Ống xả kim loại:**
   - **Đinh tán:** Vẽ `4–6` chấm đinh tán siêu gọn (`r = 1.1px`, chấm tối `#0F172A` + chấm sáng `rgba(255,255,255,0.55)` lệch `-0.6px`) dọc viền gân thân `jeep`, `monster`, `rally`.
   - **Ống xả kim loại thật:** Vẽ ống kim loại 2 sắc (`#CBD5E1` trên / `#475569` dưới + miệng ống đen `#0F172A`) thò ra rõ phía sau đuôi xe cho cả `jeep`, `monster`, `rally` (riêng `motocross` thêm ốp chống nóng đục lỗ bạc trên ống pô vắt chéo).
3. **Đèn Pha Chiếu Xa + ĐÈN PHANH ĐỎ RỰC (`BRAKE LIGHT`) — Bắt Buộc Cả 4 Xe:**
   - **Đèn pha chiếu xa:** Giữ nón sáng phía trước cho `jeep` & `monster`, bổ sung thêm nón sáng gọn (`length 64px`, `rgba(224, 242, 254, 0.20)`) cho `motocross` (gắn đầu phuộc) và `rally` (mũi siêu xe) — đặc biệt nổi bật trên map tối `arctic` & `moon`!
   - **Đèn phanh đỏ rực khi `isBrakePressed()` là `true`:**
     - Cụm đèn hậu ở đuôi xe (tọa độ local `tailLight`: Jeep `(-41,-10)`, Moto `(-33,-14)`, Monster `(-45,-26)`, Rally `(-46,-6)`) đổi từ đỏ trầm `#7F1D1D` sang **Đỏ rực `#FF1E42` + lõi trắng hồng `#FFE4E6`**.
     - Vẽ thêm **2 lớp hào quang + nón hắt sáng đỏ phía sau đuôi xe** (không dùng `shadowBlur`): elip ngoài `rx=16, ry=9` `rgba(239, 68, 68, 0.24)` + nón đỏ `32px` hướng lùi `rgba(255, 30, 66, 0.30)`.
4. **Phản hồi Tải Động Cơ (`Engine Load Telemetry`):**
   - Định nghĩa mức tải trực quan `highLoad = isGasPressed() && run.fuel > 0 && run.grounded && (slopeAngle < -0.22 || inHazard === 'mud' || inHazard === 'quicksand') && run.vx < 130`.
   - Khi `highLoad === true`:
     - **Khói ống xả chuyển đen-xám đậm (`rgba(32, 35, 44, 0.72)`)** cỡ lớn hơn (`r: 5 → 13px`) + đôi khi phun **1–2 tàn lửa cam `#F97316`** từ miệng pô!
     - **Thân xe rung cơ khí nhẹ** theo trục Y cục bộ: `engineVibY = Math.sin(run.elapsed * 58) * 1.2` (báo hiệu rất thật bằng cảm giác nhìn rằng máy đang gồng và người chơi nên nâng **Engine**!).

### 2.2. Hiệu Ứng Va Chạm, Vết Hằn Lốp & Indicator Cảnh Báo Gần Xe
- **Vết hằn lốp / vệt trượt tạm thời (`run.tireTracks`, ring buffer tối đa `28` đoạn, sống `1.6s`):**
  - Sinh 1 đoạn nối `(prevWheelX, prevGroundY) → (wheelX, groundY)` khi bánh đang tiếp đất và: đang phanh gấp (`isBrakePressed() && Math.abs(vx) > 65`), hoặc đang trượt trên `black_ice`, hoặc quay trượt trong `mud` / `quicksand`.
  - Màu sắc theo bề mặt: Nhựa/đất (`rgba(25, 22, 20, 0.42)`), Bùn (`rgba(58, 31, 14, 0.65)`), Cát (`rgba(161, 98, 7, 0.48)`), Băng đen (`rgba(240, 249, 255, 0.62)` dạng vệt cào mảnh `2px`).
- **Tia lửa va quệt gầm/đá (`spark` particles):**
  - Khi va chạm `rock`/`log`/`ice_ridge`/`meteor_rock` hoặc đáy xe quệt đỉnh dốc mạnh: sinh `6–10` tia lửa dạng **đoạn thẳng ngắn theo vector vận tốc** (`moveTo(x,y) -> lineTo(x - vx*0.03, y - vy*0.03)`), màu chuyển từ lõi `#FFFFFF` → `#FACC15` → `#F97316`, sống `240–380ms` (vẽ bằng `stroke` siêu nhanh!).
- **Mini-Indicator gần xe (`drawVehicleSurfaceAlert`):**
  - Khi xe bị giảm tốc mạnh do bề mặt hoặc dốc, hiển thị 1 pill nhỏ gọn ngay phía trên xe `(sx, sy - 54)` (chỉ hiện 1 nhãn ưu tiên cao nhất, tránh chồng chéo):
    - `⚠ LẦY!` (trong `mud` / `quicksand`): nền `rgba(29, 27, 46, 0.90)`, viền `#F59E0B`, chữ `#FDE047`
    - `⚠ TRƠN!` (trên `black_ice`): nền `rgba(15, 23, 42, 0.90)`, viền `#38BDF8`, chữ `#BAE6FD`
    - `⚠ QUÁ DỐC!` (đang gồng leo dốc gắt với `highLoad`): nền `rgba(69, 10, 10, 0.92)`, viền `#EF4444`, chữ `#FCA5A5`

---

## 3. Độ Sâu Cảnh Nền, Công Trình Đặc Trưng & Địa Tầng 5 Map

### 3.1. Công Trình Nền Đặc Trưng (Midground Landmarks — Parallax `0.38×`, lặp mỗi `460px`)

| Map (`id`) | Công trình nền đặc trưng (vẽ bằng Canvas 2D vector 0 KB ảnh) | Hoạt ảnh nhẹ 60 FPS |
| :--- | :--- | :--- |
| **`countryside`** | **Cối xay gió nông trại + Nhà kho mái đỏ:** Tháp gỗ hình thang 2 mặt (`#D6B48C` / `#A17C54`), 4 cánh quạt gỗ nan lưới (`#FFFDF8` / `#92400E`); bên cạnh là nhà kho tường đỏ `#B91C1C`, mái xám đen `#334155`, cửa chữ X trắng `#FFFDF8`. | 4 cánh cối xay gió quay chậm đều `angle = elapsed * 0.65`. |
| **`canyon`** | **Cổng vòm đá tự nhiên (Natural Stone Arch) + Cầu giàn gỗ vượt khe:** Vòm đá cao `75px` 2 mặt sáng/tối (`#D97757` / `#5B2333`) lộ bầu trời hoàng hôn xuyên qua lỗ vòm; cầu giàn gỗ chữ X màu `#6B3423` vắt ngang rãnh núi xa. | Bóng nắng nhẹ ổn định, tạo khung cảnh cực hùng vĩ. |
| **`desert`** | **Quần thể Kim Tự Tháp có đường vân tầng đá + Ốc đảo hồ nước:** Thêm 4–5 đường sọc ngang mảnh trên mặt Kim tự tháp (`rgba(146, 64, 14, 0.25)`); ốc đảo gồm mặt hồ elip xanh `#0EA5E9` có 2 vạch sóng sáng `#E0F2FE` + cụm 3 cây cọ tán lá cong. | Vạch sáng mặt nước hồ ốc đảo lấp lánh nhẹ theo `sin(elapsed * 2.5)`. |
| **`arctic`** | **Trạm Nghiên Cứu Bắc Cực + Cực Quang 3 lớp:** Nhà vòm nửa cầu 2 mặt (`#F8FAFC` / `#94A3B8`) có dải cam quốc tế `#F97316`, 3 ô cửa sổ hắt ánh đèn vàng ấm `#FDE047`, tháp ăng-ten chớp đèn đỏ; nâng cực quang từ 2 lên **3 dải lụa sóng sin** (`#2DD4BF`, `#38BDF8`, `#A855F7`) có sọc rèm dọc mờ. | Đèn đỉnh tháp ăng-ten chớp `1Hz`; cực quang uốn lượn mềm. |
| **`moon`** | **Tàu Đổ Bộ Mặt Trăng (Lunar Lander) + Sao Băng:** Khoang tàu bát giác màu bạc `#CBD5E1`, đế bọc lá vàng kim `#F59E0B` sáng/tối, 4 chân chống xòe hình chữ V, đĩa radar vàng trên nóc; thêm **Sao băng (Shooting Star)** cứ `4.5s` xẹt chéo bầu trời dài `55px` trong `0.45s`. | Sao băng lướt chéo từ trên-trái xuống dưới-phải + đèn hiệu xanh trên tàu đổ bộ. |

### 3.2. Lát Cắt Địa Chất Phong Phú & Lớp Tiền Cảnh (`Foreground Depth — 1.18×`)
- **Nâng cấp chi tiết địa tầng (`drawTerrain3D`):**
  - `countryside`: Đá cuội nhiều cỡ + **rễ cây ngoằn ngoèo** (`#5C341B`) rũ xuống `18–32px` từ mép cỏ + lớp sỏi nhỏ.
  - `canyon`: **3 dải trầm tích uốn sóng** (`#B84A39`, `#8C3128`, `#5E1F1C`) + **hóa thạch xoắn ốc ammonite mini** (`rgba(254, 215, 170, 0.35)`) ẩn rải rác dưới tầng sâu!
  - `desert`: Gợn sóng cát 2 tầng + **tảng đá cổ / gạch sa thạch chôn vùi** dưới tầng cát sâu.
  - `arctic`: **Tinh thể băng đa giác mờ (`rgba(186, 230, 253, 0.28)`)** + vết nứt phân nhánh chữ Y bên trong tầng băng sâu `#082F49`.
  - `moon`: Tầng đá bazan phân lớp + **mạch khoáng thạch ánh lam-bạc mảnh** (`rgba(147, 197, 253, 0.28)`) + miệng hố thiên thạch elip 2.5D.
- **Lớp Tiền Cảnh (`drawForegroundDepth` — Parallax `1.18×`):**
  - Vẽ ở mép đáy màn hình (`y ∈ [VIEW_H - 72, VIEW_H]`, chỉ ở 2 rìa hoặc cực thấp để **không bao giờ che xe hay gây rối mắt ở vùng 2 nút BRAKE/GAS**), dùng `globalAlpha = 0.38`:
    - `countryside`: Cụm lá cỏ nhọn cao `#0F3D22` lướt nhanh.
    - `canyon`: Mỏm đá & bóng xương rồng gần `#3B1219`.
    - `desert`: Gợn cồn cát tối & bụi cỏ gai `#6B3B10`.
    - `arctic`: Chóp khối băng góc cạnh mờ `#07263D`.
    - `moon`: Mỏm đá đen sắc cạnh `#090D1A`.

---

## 4. Huy Hiệu & Giao Diện Thẻ Câu Hỏi Ngữ Pháp Mới (Exam v8.0)

Thiết kế đồng bộ 100% với **Warm Tactile Daylight Paper-Craft & Warm Dusk** (sử dụng trực tiếp các CSS variable đã có trong `styles.css`, không đổi DOM ID của `src/exam.js`):

### 4.1. Cấu trúc hiển thị trong Modal Exam (Chặng ABCD / Grammar)
1. **Huy hiệu Chủ điểm Ngữ pháp (`.exam-grammar-badge`):**
   - Hiển thị ngay trên câu hỏi khi `q.type === 'grammar'`:
     ```html
     <div class="exam-grammar-badge">
       <span class="egb-tag mono">GRAMMAR</span>
       <span class="egb-cefr mono">B1</span>
       <span class="egb-topic">Conditionals (Câu điều kiện)</span>
     </div>
     ```
2. **Câu đề bài có Ô Trống Nổi Bật (`.exam-grammar-blank`):**
   - Phần `_____` trong câu hỏi hiển thị dạng khe giấy đứt nét nổi bật; ngay khi người chơi bấm đáp án, khe trống tự điền chữ đáp án đúng và chuyển màu xanh ngọc (`is-filled-ok`) hoặc đỏ (`is-filled-bad`).
3. **Khung Giải Thích Ngữ Pháp Tiếng Việt (`.exam-grammar-explain`):**
   - Hiện ngay dưới feedback banner sau khi người chơi chọn đáp án (dù đúng hay sai), dạng **Phiếu Ghi Chú Giấy Vàng Ấm**:
     ```html
     <div class="exam-grammar-explain">
       <div class="ege-head mono">📘 GIẢI THÍCH NGỮ PHÁP</div>
       <div class="ege-formula mono">If + S + V(ed/V2), S + would + V(bare)</div>
       <p class="ege-text">Câu điều kiện loại 2 diễn tả giả định không có thật ở hiện tại nên vế sau dùng "would + V nguyên mẫu".</p>
     </div>
     ```

### 4.2. CSS Sẵn Dùng Cho Minh (Dán trực tiếp vào `styles.css`)

```css
/* ==================== v8.0 GRAMMAR EXAM BADGE & EXPLANATION BOX ==================== */
.exam-grammar-badge {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 4px 10px 4px 5px;
  margin-bottom: 8px;
  border-radius: 999px;
  background: var(--bg-card-subtle, #FBF6EC);
  border: 1.5px solid var(--border-warm, #E5DCCB);
  box-shadow: 0 2px 0 var(--border-ledge, #D4C7B0);
  font-size: 11px;
  font-weight: 800;
  color: var(--ink-primary, #1D1B2E);
}
.exam-grammar-badge .egb-tag {
  background: #4F46E5;
  color: #FFFFFF;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 9.5px;
  letter-spacing: 0.06em;
}
.exam-grammar-badge .egb-cefr {
  background: var(--cefr-soft, #DCFCE7);
  color: var(--cefr-ink, #14532D);
  border: 1px solid var(--cefr-main, #16A34A);
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
}
.exam-grammar-badge .egb-topic {
  color: var(--ink-primary, #1D1B2E);
  font-weight: 800;
}

.exam-grammar-blank {
  display: inline-block;
  min-width: 58px;
  padding: 0 6px;
  margin: 0 2px;
  text-align: center;
  font-weight: 800;
  color: var(--cefr-main, #16A34A);
  background: var(--cefr-soft, #DCFCE7);
  border-bottom: 2.5px dashed var(--cefr-main, #16A34A);
  border-radius: 6px 6px 2px 2px;
}
.exam-grammar-blank.is-filled-ok {
  background: #DCFCE7; color: #14532D; border-bottom-style: solid; border-bottom-color: #16A34A;
}
.exam-grammar-blank.is-filled-bad {
  background: #FFE4E6; color: #9F1239; border-bottom-style: solid; border-bottom-color: #E11D48;
}

.exam-grammar-explain {
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--bg-note-paper, #FEF6DF);
  border: 1.5px solid var(--bg-note-border, #E8D59E);
  border-left: 4.5px solid var(--cefr-main, #16A34A);
  box-shadow: 0 2px 0 var(--border-ledge, #D4C7B0);
  text-align: left;
}
.exam-grammar-explain .ege-head {
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.06em;
  color: var(--cefr-ink, #14532D);
  margin-bottom: 4px;
}
.exam-grammar-explain .ege-formula {
  display: inline-block;
  font-size: 11.5px;
  font-weight: 800;
  padding: 3px 8px;
  margin-bottom: 5px;
  border-radius: 7px;
  background: var(--bg-card, #FFFDF8);
  border: 1px solid var(--border-warm, #E5DCCB);
  color: var(--ink-primary, #1D1B2E);
}
.exam-grammar-explain .ege-text {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.42;
  color: var(--ink-primary, #1D1B2E);
}

[data-theme="dusk"] .exam-grammar-badge {
  background: #242131; border-color: #363148; box-shadow: 0 2px 0 #100E17;
}
[data-theme="dusk"] .exam-grammar-explain {
  background: #2D273A; border-color: #5E4E34; box-shadow: 0 2px 0 #100E17;
}
[data-theme="dusk"] .exam-grammar-explain .ege-formula {
  background: #1E1B2A; border-color: #423B59; color: #FAF5EB;
}
[data-theme="dusk"] .exam-grammar-blank.is-filled-ok { background: #163322; color: #86EFAC; }
[data-theme="dusk"] .exam-grammar-blank.is-filled-bad { background: #3D1420; color: #FDA4AF; }
```

---

## 5. Bộ Hằng Số Sẵn Dùng Cho Minh (`V8_DETAIL_ART`)

```js
export const V8_DETAIL_ART = {
  perf: { maxParticles: 95, maxTireTracks: 28, trackLifeSec: 1.6, shadowBlurForbidden: true },
  warningSign: {
    leadDistPx: 115,
    pulseDistPx: 220,
    labels: { slope: 'DỐC', mud: 'BÙN', rock: 'ĐÁ', ice: 'BĂNG', crater: 'HỐ' },
    colors: { face: '#FACC15', border: '#DC2626', ledge: '#7F1D1D', postLit: '#CBD5E1', postDark: '#475569' },
  },
  hazards: {
    mud:         { rim: '#3F2312', bodyTop: '#5C341B', bodyBot: '#3A1F0E', bubble: '#7C4A2A', drop: '#4A2814' },
    log:         { bark: ['#8B5A2B', '#5C3A21', '#382110'], cut: '#E7C896', ring: '#9A6B3F', moss: '#4ADE80' },
    rockCanyon:  { lit: '#E07A5F', mid: '#A84434', dark: '#5E211C' },
    rockMeadow:  { lit: '#CBD5E1', mid: '#64748B', dark: '#334155' },
    ice_ridge:   { lit: '#F0F9FF', mid: '#7DD3FC', dark: '#0369A1' },
    meteor_rock: { lit: '#E2E8F0', mid: '#64748B', dark: '#1E293B', glint: '#93C5FD' },
    quicksand:   { outer: '#F59E0B', mid: '#B45309', core: '#78350F', swirl: 'rgba(254,240,138,0.55)' },
    black_ice:   { base: '#0C4A6E', glaze: 'rgba(56,189,248,0.48)', sheen: 'rgba(255,255,255,0.72)' },
    crater_lip:  { rimLit: '#E2E8F0', rimDark: '#475569', pit: '#0F172A', dust: '#CBD5E1' },
  },
  vehicleFeedback: {
    tailLightLocal: { jeep: [-41, -10], motocross: [-33, -14], monster: [-45, -26], rally: [-46, -6] },
    brakeCore: '#FFE4E6',
    brakeGlow: 'rgba(255, 30, 66, 0.30)',
    heavySmoke: 'rgba(32, 35, 44, 0.72)',
    sparks: ['#FFFFFF', '#FACC15', '#F97316'],
    alerts: {
      mud:   { text: '⚠ LẦY!',     border: '#F59E0B', fg: '#FDE047' },
      ice:   { text: '⚠ TRƠN!',    border: '#38BDF8', fg: '#BAE6FD' },
      slope: { text: '⚠ QUÁ DỐC!', border: '#EF4444', fg: '#FCA5A5' },
    },
  },
  foregroundParallax: 1.18,
  foregroundTint: {
    countryside: '#0F3D22',
    canyon: '#3B1219',
    desert: '#6B3B10',
    arctic: '#07263D',
    moon: '#090D1A',
  },
};
```
