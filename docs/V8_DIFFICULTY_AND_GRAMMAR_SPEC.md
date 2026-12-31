# SPEC v8.0 — TÁI CÂN BẰNG ĐỘ KHÓ GAME #3 (`HILL CLIMB LEXICON`) & ĐẠI TU BÀI THI 15 CÂU NGỮ PHÁP (`exam.js`)

- **Phiên bản:** `v8.0` (nâng cấp trực tiếp trên nền mã nguồn `v7.0`: `src/config.js`, `src/games/nitroLexicon.js`, `src/exam.js`, `index.html`).
- **Mục tiêu cốt lõi:**
  1. Xóa triệt để tình trạng **"giữ lì GAS chạy mãi không chết"** ở Game #3 bằng địa hình dốc sắc `26°–45°`, lực bốc đầu + hất đỉnh dốc thực tế, chướng ngại vật vật lý riêng cho từng Map và **Upgrade Gate** rõ ràng buộc nâng cấp 4 bộ phận trong Garage.
  2. Loại bỏ hoàn toàn 5 câu Speaking phụ thuộc Micro trong `exam.js`, thay bằng **5 câu Ngữ pháp Ngẫu nhiên chuẩn Cambridge CEFR (`A1 → C2`)** nạp từ `data/grammar_cefr.json` (120 câu offline 100%).

---

## PHẦN 1 — TÁI CÂN BẰNG VẬT LÝ, CHƯỚNG NGẠI VẬT & UPGRADE GATE CHO GAME #3 (`nitroLexicon.js` + `config.js`)

### 1.1. Chẩn đoán gốc rễ lỗi "quá dễ" ở v7.0
- Độ dốc Thảo Nguyên chỉ ~`10°–12°` (`hillAmp: 58`, `hillFreq: 0.0046`), lực kéo tụt dốc `slopeSin * gravity * 0.42` chỉ đạt `~83 px/s²` trong khi `Hill Jeep Lv1` có `enginePower: 520` (mạnh gấp 6 lần trọng lực dốc).
- Lực tự cân bằng quá cứng (`alignK = 16`, `angVel *= Math.pow(0.06, dt)`) còn mô-men bốc đầu quá nhỏ (`-1.35 / suspFactor`) nên giữ lì GAS không bao giờ bốc bánh lật ngửa.
- Mặt đường chưa có chướng ngại vật vật lý (`mud`, `rock`, `quicksand`, `black_ice`, `crater_lip`) để tạo giá trị thật cho `Tires` và `Suspension`.

### 1.2. Công thức Địa hình `terrainYForMap(mapSpec, worldX)` (Dốc thực `26°–45°` tăng tiến)
Giữ mượt $C^1$ không gãy khúc nhưng thêm sóng đỉnh sắc (`ridge`) & scale độ dốc theo cự ly `distM = Math.max(0, worldX - 120) / 12`:

```js
function terrainYForMap(mapSpec, worldX) {
  if (worldX < 220) return BASE_GROUND_Y; // đoạn xuất phát phẳng 10m
  var distM = Math.max(0, (worldX - 120) / PX_PER_M);
  var ramp = clamp((worldX - 220) / 360, 0, 1);

  // Độ gắt tăng rõ theo cự ly: 0-160m ~27°, 180-260m ~32° (Upgrade Gate), 350m+ lên 39-45°
  var progScale = 1 + Math.min(0.85, distM / 420);
  var slopeScale = mapSpec.slopeScale || 1.0;
  var bumpiness = mapSpec.bumpiness || 1.0;
  var amp = mapSpec.hillAmp * slopeScale * ramp * progScale;
  var f = mapSpec.hillFreq;

  // Sóng chính + đỉnh sắc (sharpened crest giúp giữ lì GAS dễ bay hất mũi)
  var s1 = Math.sin(worldX * f);
  var h1 = s1 * amp;
  var sharpCrest = Math.sign(s1) * Math.pow(Math.abs(s1), 1.45) * (amp * 0.30);
  var h2 = Math.sin(worldX * f * 2.25 + 1.1) * (amp * 0.34 * bumpiness);
  var h3 = Math.cos(worldX * f * 0.55 + 0.6) * (amp * 0.40);

  // Sóng phụ đặc trưng theo từng map
  var extra = 0;
  if (mapSpec.id === 'canyon') extra = Math.sin(worldX * f * 3.15) * (amp * 0.20 * bumpiness);
  else if (mapSpec.id === 'desert') extra = Math.cos(worldX * f * 2.65) * (amp * 0.24 * bumpiness);
  else if (mapSpec.id === 'arctic') extra = Math.sin(worldX * f * 2.95 + 0.5) * (amp * 0.22 * bumpiness);
  else if (mapSpec.id === 'moon') extra = -Math.pow(Math.abs(Math.sin(worldX * f * 1.45)), 0.72) * (amp * 0.46 * bumpiness);

  // Giới hạn biên độ cục bộ để độ dốc tối đa đạt ~45° (|dy/dx| <= 1.02) mà không dựng đứng gây lỗi va chạm
  return BASE_GROUND_Y - (h1 + sharpCrest + h2 + h3 + extra);
}
```
- **Lưu ý trong `terrainSlope(worldX)`:** `clamp((terrainY(x + 6) - terrainY(x - 6)) / 12, -1.04, 1.04)` (tối đa `±46°`) để tránh lỗi chia/xuyên sàn ở các đoạn dốc cực đại.

### 1.3. Thông số Vật lý v8.0 (Chốt cứng để "Giữ lì GAS = Rất dễ chết hoặc tụt dốc")

| Hằng số / Biến trong `nitroLexicon.js` | Giá trị v7.0 (cũ) | **Giá trị v8.0 (Mới)** | Hiệu quả gameplay thực tế |
| :--- | :---: | :---: | :--- |
| `gravity` | `760 * map.gravity` | **`780 * map.gravity`** | Cảm giác xe có trọng lượng rõ hơn |
| `slopeGravityFactor` *(kéo tụt dốc)* | `0.42` | **`1.18`** | Dốc `34°` kéo lùi `~515 px/s²` → **Jeep Lv1 (`430`) hụt đà tụt dốc nếu không nâng Engine!** |
| `alignK` *(tự cân bằng 2 bánh / 1 bánh)* | `16` / `9` | **`8.5 * susp`** / **`3.2 * susp`** | Khi bốc bánh trước (`!frontTouch`), xe không tự úp xuống ngay mà dễ ngửa tiếp |
| `angDampGround` | `Math.pow(0.06, dt)` | **`Math.pow(0.18, dt)`** | Giữ đà xoay tự nhiên khi lao qua gờ/đỉnh dốc |
| `wheelieTorque` *(khi giữ GAS trên đất)* | `1.35 / susp` | **`(3.4 + Math.max(0, -slopeSin) * 4.2 + moonBonus) / Math.pow(susp, 0.75)`** | Giữ lì GAS leo dốc `30°+` → bánh trước bốc mạnh, không nhả ga/phanh sẽ lật ngửa đập đầu! *(moonBonus = `2.4` cho map Mặt Trăng)* |
| `crestLaunch` *(hất khi lao nhanh qua đỉnh lồi)* | Không có | Khi `curv = slope(x+18) - slope(x-18) > 0.14` & `vx > 220` & `gasNow`: `vy -= curv * vx * 0.58`; `angVel -= curv * (vx / 220) * (1.85 / susp)` | Phóng hết ga qua đỉnh dốc sắc = bay cao & ngửa mũi lật ngửa ngay |
| `airSpinRate` *(điều khiển xoay trên không)* | `airSpin * 2.1` | **`airSpin * 2.35`** (với `angVel` clamp `[-7.0, 7.0]`) | Cho phép người chơi có kỹ năng dùng BRAKE/GAS cứu xe trên không & làm Flip sướng tay |
| `fuelDrainGas` / `fuelDrainIdle` | `1.18` / `0.72` | **`1.30`** / **`0.78`** | Giữ lì GAS đốt xăng nhanh hơn rõ rệt |

### 1.4. Tái cân bằng 4 Xe (`HILL_VEHICLES`) & 4 Nâng cấp Garage (`vehParts`)
- **Công thức 4 nâng cấp Garage (`Lv1 → Lv5`, giữ `vehiclePartUpgradeCost` ở `config.js`):**
  - `enginePow = veh.enginePower * (1 + (vehParts.engine - 1) * 0.18 + getMetaLevel('pulse_core') * 0.05)`
  - `maxSpd = veh.maxSpeed * (1 + (vehParts.engine - 1) * 0.10 + getMetaLevel('swift_boots') * 0.04)`
  - `suspFactor = veh.suspension * (1 + (vehParts.suspension - 1) * 0.16)` *(giảm thẳng độ nảy & mô-men lật khi cán đá/gỗ)*
  - `baseGrip = clamp(activeMap.grip * veh.grip * (1 + (vehParts.tires - 1) * 0.18), 0.32, 1.65)`
  - **Kháng bùn/cát/băng của Lốp (`Tires`):** Khi xe đi vào `hazardZone`:
    `effHazardGrip = hz.gripMult + (1 - hz.gripMult) * (vehParts.tires - 1) * 0.14`
    `effHazardDrag = hz.dragMult * (1 - (vehParts.tires - 1) * 0.11)`
    *(Lốp Lv1 sa lầy nặng; Lốp Lv4–5 cắn bùn/cát/băng rõ rệt!)*
  - `fuelMaxSec = veh.fuelSec * (1 + (vehParts.fuel - 1) * 0.18 + getMetaLevel('resonance_amp') * 0.05)`

| Xe (`HILL_VEHICLES`) | Giá & Bằng | `enginePower` v8 | `maxSpeed` v8 | `suspension` | `grip` | `fuelSec` | Vai trò cân bằng |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **1. Hill Jeep** | Free · Bằng `D` | **`430`** *(giảm từ 520)* | `370` | `0.95` | `0.98` | `23s` | Lv1 đủ tới `~160–190m` Thảo Nguyên; cần nâng cấp để phá Gate |
| **2. Motocross** | `550 🪙` · Bằng `D` | **`515`** | `425` | `1.08` | `0.94` | `22s` | Nhẹ, bốc đầu & bay cao, chuyên trị Flip nhưng dễ lật nếu giữ lì ga |
| **3. Monster Truck** | `1.350 🪙` · Bằng `C` | **`625`** | `450` | `1.26` | `1.26` | `28s` | Bánh lớn `r=27`, kháng bùn/cát/băng & đá tảng xuất sắc |
| **4. Cyber Rally** | `2.500 🪙` · Bằng `B` | **`730`** | `525` | `1.34` | `1.30` | `30s` | Leo dốc `42°–45°` & chạy tốc độ cao ở Bắc Cực / Mặt Trăng |

### 1.5. Hệ thống Chướng ngại vật Vật lý Thực thụ trên 5 Map (`hazardZones` & `bumpObstacles`)

#### Schema sinh tự động trong `populateWorldAhead(r)`
1. **`hazardZones[]`** *(vùng mặt đường biến tính — vẽ phủ lớp texture lên trên mặt đất)*:
   `{ id, type, startX, endX, gripMult, dragMult, sinkPx, label, colorTop, colorTint }`
   - Khi `run.x >= hz.startX && run.x <= hz.endX && run.grounded`:
     - Nhân `grip *= effHazardGrip`; áp lực cản `run.vx -= run.vx * effHazardDrag * dt`; hạ nhẹ `groundCenter += hz.sinkPx`; bắn hạt bùn/cát/tuyết theo loại `hz.type` + hiện badge cảnh báo nhỏ phía trên xe (`BÙN LẦY! / CÁT LÚN! / BĂNG ĐEN!`).
2. **`bumpObstacles[]`** *(vật cản cứng nhô lên mặt đường — vẽ khối đá/gỗ/gờ băng 2.5D ngay trên `terrainY(x)`)*:
   `{ id, type, x, width, height, bounceVy, pitchKick, slowRatio, cooldown }`
   - Khi bánh trước hoặc tâm xe chạm `[obs.x - obs.width*0.5, obs.x + obs.width*0.5]` lúc `run.grounded` và `obs.cooldown <= 0`:
     - `obs.cooldown = 0.7` (tránh trigger lặp 2 frame).
     - Tính hệ số tốc độ `spdRatio = clamp(Math.abs(run.vx) / 260, 0.35, 1.45)`.
     - Hất xe: `run.vy = Math.min(run.vy, (obs.bounceVy * spdRatio) / suspFactor)`; `run.angVel += (obs.pitchKick * spdRatio * (gasNow ? 1.35 : 0.75)) / suspFactor`; giảm tốc `run.vx *= (1 - obs.slowRatio / Math.sqrt(suspFactor))`; rung màn hình nhẹ + SFX va đập!
     - *(Nếu xe có `Monster Truck` bánh `r=27`, giảm `25%` hiệu ứng `bounceVy` và `pitchKick` — đúng chất bánh khổng lồ đè đá!)*

#### Bảng thông số Chướng ngại vật & `HILL_MAPS` v8.0 (5 Map)
| Map (`id`) | `hillAmp` / `hillFreq` / `slopeScale` / `bumpiness` | `fuelGapMin–Max` | Vùng mặt đường (`hazardZones`) | Vật cản cứng (`bumpObstacles`) | Độ dốc mục tiêu |
| :--- | :--- | :---: | :--- | :--- | :---: |
| **1. Thảo Nguyên Xanh** (`countryside`) | `54` / `0.0046` / `0.88` / `0.90` | `110–130m` | **`mud`** (Bùn lầy, từ `130m`, dài `38–55m`, mỗi `140–190m`): `gripMult: 0.42`, `dragMult: 2.4`, `sinkPx: 5` | **`log`** (Khúc gỗ / Mô đất, từ `85m`, mỗi `75–115m`): `w: 28, h: 13`, `bounceVy: -175`, `pitchKick: -2.2`, `slowRatio: 0.16` | `27°–39°` |
| **2. Hẻm Núi Hoàng Hôn** (`canyon`) | `62` / `0.0052` / `1.08` / `1.12` | `135–155m` | **`gravel`** (Sỏi trượt sườn dốc, từ `110m`, dài `40–60m`): `gripMult: 0.52`, `dragMult: 1.5`, `sinkPx: 3` | **`rock`** (Đá tảng / Bậc đá, từ `70m`, mỗi `60–95m`): `w: 32, h: 17`, `bounceVy: -225`, `pitchKick: -2.9`, `slowRatio: 0.22` | `32°–45°` |
| **3. Sa Mạc Sahara** (`desert`) | `60` / `0.0054` / `1.16` / `1.20` | `155–175m` | **`quicksand`** (Cồn cát lún, từ `95m`, dài `45–68m`, mỗi `120–165m`): `gripMult: 0.36`, `dragMult: 3.1`, `sinkPx: 8` | **`dune_crest`** (Gờ cồn cát sắc, từ `80m`, mỗi `70–105m`): `w: 34, h: 14`, `bounceVy: -205`, `pitchKick: -3.1`, `slowRatio: 0.18` | `32°–45°` |
| **4. Bắc Cực Băng Giá** (`arctic`) | `60` / `0.0054` / `1.24` / `1.26` | `175–195m` | **`black_ice`** (Băng đen siêu trơn, từ `75m`, dài `55–85m`, mỗi `110–155m`): `gripMult: 0.18`, `dragMult: 0.25`, `sinkPx: 0` | **`ice_ridge`** (Gờ băng cứng, từ `70m`, mỗi `65–100m`): `w: 30, h: 16`, `bounceVy: -215`, `pitchKick: -2.8`, `slowRatio: 0.15` | `34°–45°` |
| **5. Mặt Trăng `0.38g`** (`moon`) | `62` / `0.0052` / `1.32` / `1.35` | `195–220m` | **`moon_dust`** (Bụi hố sâu, từ `90m`, dài `40–65m`): `gripMult: 0.50`, `dragMult: 1.4`, `sinkPx: 6` | **`crater_lip` & `meteor_rock`** (từ `65m`, mỗi `60–90m`): `w: 32, h: 16`, `bounceVy: -210`, `pitchKick: -3.4`, `slowRatio: 0.16` | `34°–45°` |

### 1.6. Bảng Mốc Upgrade Gate & QA Tiêu chuẩn (Lv1 vs Lv3 vs Lv5)
| Trạng thái Xe / Nâng cấp | Hành vi **Giữ lì GAS 100%** (QA bắt buộc test) | Hành vi **Chơi đúng kỹ năng** (nhấp GAS + BRAKE) | Cảm giác chơi & Động lực Garage |
| :--- | :--- | :--- | :--- |
| **Hill Jeep Lv1 (Mặc định)** | **PHẢI CHẾT / KẸT trước `220m`** ở Thảo Nguyên (lật ngửa khi cán `log` / đỉnh dốc `140m` hoặc trượt tụt dốc ở bãi `mud` + dốc `33°` tại `180–210m`) | Đi tới `180–260m` rồi gặp bức tường dốc `35°` + bùn lầy hoặc thiếu xăng tới bình `240m` | Thấy rõ ngay lý do nâng **Engine + Tires + Suspension**! |
| **Hill Jeep Lv3** *(~`550–700 🪙`)* | Vẫn có thể lật ở đỉnh sắc nếu giữ lì GAS không hãm, nhưng vượt khỏe bãi bùn & dốc `36°` | Phá mượt Gate #1 (`180m`), đạt `400–650m` Thảo Nguyên & `300–450m` Hẻm Núi | Nâng cấp tạo khác biệt **đã tay ngay lập tức** |
| **Hill Jeep Lv5 / Monster / Rally Lv3+** | Phải kiểm soát góc trên không ở Bắc Cực / Mặt Trăng | Chinh phục `800m–1.500m+`, ăn chuỗi Air Time + Flip kiếm lượng Vàng lớn mở Tier Từ Vựng | Mục tiêu Endgame hấp dẫn cho 5 Map |

---

## PHẦN 2 — ĐẠI TU BÀI THI TIẾNG ANH 15 CÂU (`src/exam.js` + `data/grammar_cefr.json`)

### 2.1. Loại bỏ hoàn toàn Speaking/Micro → Cấu trúc 15 Câu 100% Offline
- **Xóa bỏ triệt để trong `src/exam.js` & `index.html`:** `SpeechRecognition`, `webkitSpeechRecognition`, `analyzePronunciation`, `startSpeechCapture`, `stopMic`, `buildFakeIpa`, `exam-stage-speak`, `exam-speak-mic-btn`, `exam-speak-fallback`.
- **Cấu trúc mới của bài thi chính thức (`modeId = 'full'`, 15 câu):**
  1. **Chặng 1 (Câu 1–5) — Nghĩa Từ Vựng (`stage: 'abcd'`):** Giữ nguyên (3 câu chọn nghĩa + 2 câu điền từ vào câu ví dụ `_____`).
  2. **Chặng 2 (Câu 6–10) — Nghe & Gõ Chính Tả (`stage: 'dictation'`):** Giữ nguyên (diff màu xanh/đỏ/cam từng ký tự + nút nghe chậm `0.70×`).
  3. **Chặng 3 (Câu 11–15) — Ngữ Pháp Ngẫu Nhiên (`stage: 'grammar'`):**
     - Rút ngẫu nhiên **5 câu không trùng lặp** từ `data/grammar_cefr.json` theo đúng `levelId` (`A1..C2`) đang chọn *(ưu tiên câu chưa nằm trong `passedGrammarIds` nếu lưu tiến độ, hết vòng tự reset)*.
     - Hiển thị: Huy hiệu chủ điểm ngữ pháp (`topic`, VD: `Present Perfect`), câu hỏi tiếng Anh có chỗ trống `___` (tô nổi bật phần `___`), **4 nút đáp án A / B / C / D** (tùy chọn xáo vị trí đáp án hoặc giữ đúng thứ tự `options[0..3]` đối chiếu `answerIndex`).
     - **Phản hồi tức thì sau khi chọn:** Khóa 4 nút → tô xanh đáp án đúng, tô đỏ nếu chọn sai → hiển thị **thẻ Giải thích Ngữ pháp tiếng Việt (`explanationVi`)** rõ ràng ngay dưới đáp án + hiện nút `Câu Tiếp Theo →`.
- **3 Nút luyện nhanh (Practice 5 câu):**
  - `5 ABCD` (`modeId: 'abcd'`)
  - `5 Dictation` (`modeId: 'dictation'`)
  - `5 Ngữ pháp` (`modeId: 'grammar'`) *(thay nút `5 Speaking` cũ)*
- **Điều kiện đậu & Thưởng (giữ chuẩn v7.0):**
  - Full 15 câu: Đạt **`>= 11 / 15`** → Đậu, thăng hạng Bằng Lái (`D → C → B → A → S`) & nhận Rương Vàng lớn (`250–500 🪙`).
  - Luyện nhanh 5 câu: Đạt **`>= 4 / 5`** → Thưởng `+35 🪙`.
- **Bảng Tổng kết (`exam-screen-summary`):**
  - Đổi ô điểm `sumSpeak` → **`sumGrammar`** (`Ngữ pháp: X/5`).
  - Mục **Câu sai cần ôn (`sumMissed`)** hiển thị cả từ vựng sai lẫn câu ngữ pháp sai (gồm `topic`, câu hoàn chỉnh đã điền đáp án đúng và `explanationVi`).

### 2.2. Schema Kho Dữ liệu `data/grammar_cefr.json` (120 câu = 20 câu × 6 cấp `A1..C2`)
```json
{
  "version": "8.0.0",
  "description": "120 câu trắc nghiệm Ngữ pháp Tiếng Anh chuẩn Cambridge CEFR (A1-C2, đối tượng 13+)",
  "questions": [
    {
      "id": "g_a1_01",
      "level": "A1",
      "topic": "Present Simple",
      "question": "My sister ___ to university by bus every morning.",
      "options": ["go", "goes", "going", "is go"],
      "answerIndex": 1,
      "explanationVi": "Chủ ngữ số ít 'My sister' ở thì Hiện tại đơn cần động từ thêm '-es' (goes)."
    }
  ]
}
```
- **Cách nạp offline an toàn cho Minh:** Nạp qua `fetch('./data/grammar_cefr.json')` kèm biến `window.GRAMMAR_CEFR_FALLBACK` (hoặc script bundle nhẹ) để kể cả mở trực tiếp `file://` không chạy local server vẫn thi được đầy đủ 120 câu không lỗi.
