# LEXIPLAY v7.0 — 2.5D/3D-SHADED GRAPHICS OVERHAUL SPEC

- **Phụ trách:** An — Game Art & Audio (GĐ 3 & GĐ 4)
- **Bàn giao cho:** Minh — Game Dev & Linh — Game QA & CH Play
- **Phạm vi:** Nâng cấp đồ họa toàn diện sang chuẩn **2.5D/3D nổi khối (Volumetric Vector Studio)** cho **Game #3 (`HILL CLIMB LEXICON`)** và **Game #1 (`ECHO SURVIVOR · BOSS TURNS`)**.
- **Cam kết kỹ thuật & Chính sách:**
  - **100% HTML5 Canvas 2D Procedural Vector** — **0 KB** file ảnh/texture rời, chạy **100% offline**.
  - **Tuyệt đối 0 `ctx.shadowBlur`**, giữ vững **60 FPS trên điện thoại** (`dpr = Math.min(window.devicePixelRatio || 1, 2)`, tổng hạt active `<= 90`, cache gradient bầu trời theo `mapId`).
  - **Chuẩn độ tuổi 13+ (Google Play Safe):** Tỷ lệ cơ khí/phi cơ sắc nét, tô bóng 3D phong cách arcade hiện đại, không hoạt hình thiếu nhi.

---

## 0. Bộ 4 Kỹ Thuật Tạo Khối 3D Siêu Nhẹ Trên Canvas 2D (Không `shadowBlur`)

Toàn bộ Game #1 và Game #3 dùng chung **1 hướng nguồn sáng duy nhất từ trên-trái (`L = [-0.6, -0.8]`)** để mọi vật thể hòa vào cùng một không gian 3D thuyết phục:

1. **3-Stop Metallic Gradient:** Mọi thân xe, bình xăng, giáp Boss tô dọc từ đỉnh xuống đáy theo 3 điểm: `0.00` (Ánh sáng đỉnh pha trắng) → `0.45` (Màu sơn chính) → `1.00` (Bóng gầm tối hơn 45%).
2. **Bevel Edge Pair (Vát cạnh nổi khối):** Sau khi fill hình, vẽ viền sáng mảnh cạnh trên (`1.4px rgba(255,255,255,0.58)`) và viền tối cạnh dưới (`2px rgba(8,10,22,0.45)`).
3. **2-Facet Solid Shading (Chia 2 mặt sáng/tối):** Núi tuyết, núi Mesa, Kim tự tháp, Tảng băng, Cánh phi cơ và Mảng giáp Boss luôn vẽ tách làm **2 đa giác tiếp giáp** (mặt hứng sáng bên trái + mặt đổ bóng đậm hơn 30% bên phải).
4. **Projected Drop Shadows:**
   - **Game #3 (Xe trên địa hình):** Bóng elip bám sát mặt đất `terrainY(carX)` tự thu nhỏ & mờ dần khi xe bay lên không trung.
   - **Game #1 (Không gian 3D):** Bóng elip tối lệch cố định `(+6px, +12px)` (Boss `(+10px, +18px)`) dưới mọi thực thể để tạo hiệu ứng bay nổi thực thụ.

---

## 1. GAME #3 — `HILL CLIMB LEXICON` (4 Xe 3D · Tài Xế Có Khớp · 5 Map 2.5D)

### 1.1. Hệ Cơ Khí & Tài Xế 3D Dùng Chung Cho 4 Xe

#### A. Bóng đổ bám sát mặt đất (Ground-Hugging Shadow)
```js
// Vẽ TRƯỚC khi vẽ xe để xe như chạm đất thật hoặc bay cao có độ sâu
function drawGroundShadow(ctx, x, carY, groundY, slopeAngle, baseRadiusX) {
  const h = Math.max(0, groundY - carY);
  const scale = Math.max(0.32, 1.05 - h / 220);
  const alpha = Math.max(0.08, 0.44 - h / 420);
  ctx.save();
  ctx.translate(x, groundY + 2);
  ctx.rotate(slopeAngle);
  ctx.fillStyle = `rgba(12, 14, 24, ${alpha * 0.55})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, baseRadiusX * scale * 1.18, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(12, 14, 24, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, baseRadiusX * scale * 0.82, 4.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
```

#### B. Lò xo giảm xóc Zigzag nén/giãn thật (`drawCoilSpring`)
- Nối trực tiếp từ ngàm khung xe `(ax, ay)` tới tâm trục bánh xe `(wx, wy)` (tọa độ thế giới hoặc local).
- **Lớp 1 (Ty phuộc chrome bên trong):** Đoạn thẳng dày `3.5px` màu `#94A3B8` + vạch sáng mảnh `1px` `#FFFFFF` chạy dọc trục.
- **Lớp 2 (Cuộn lò xo zigzag `N = 6` vòng):** Tạo đường polyline lệch vuông góc `±coilHalfW` (`5px–7px`) theo vector pháp tuyến `(nx, ny)`. Khi xe đáp mạnh làm khoảng cách `dist` thu ngắn, các vòng zigzag tự động khít sát lại trông như lò xo nén thật! Màu cuộn lò xo: `#FACC15` (Jeep/Monster), `#F97316` (Moto), `#38BDF8` (Cyber Rally), viền bóng tối `1px #1E293B` phía dưới.

#### C. Bánh xe 3D chi tiết (`drawWheel3D`)
Vẽ theo thứ tự 5 lớp tại `(wx, wy)` với góc quay `wheelAngle`:
1. **Vấu gai lốp quay (Tire Treads):** Vòng lặp `k = 0..lugCount-1` (`12` vấu Jeep/Cyber, `10` vấu sâu Moto, `14` vấu to Monster), mỗi vấu là hình thang nhỏ vươn ra ngoài bán kính lốp `+2.5px` đến `+4.5px`, fill `#181A22`, đỉnh vấu có vạch sáng `#3F4559`.
2. **Thân lốp cao su:** Vòng tròn bán kính `R`, gradient xuyên tâm `#383E52` (mép trong) → `#1C1F2B` (giữa) → `#11131C` (rìa).
3. **Đĩa phanh ngầm:** Vòng `0.58 * R` màu `#475569` + má phanh đỏ `#EF4444` cố định góc `-35°`.
4. **Vành hợp kim 5 chấu (5-Spoke Alloy Rim):** Vòng tròn viền ngoài `0.62 * R` gradient kim loại `#F8FAFC → #94A3B8 → #475569`; vẽ **5 chấu nan hình thang hẹp** cách nhau `72°` xoay theo `wheelAngle` (mặt sáng `#E2E8F0`, cạnh tối `#64748B`).
5. **Ốc trục trung tâm 3D:** Lục giác bán kính `0.18 * R` màu `#CBD5E1`, chấm tối `#334155` ở giữa và chấm phản sáng trắng `#FFFFFF` lệch trên-trái `(-1.5px, -1.5px)`.

#### D. Tài xế có khớp động & Tọa độ Neo Đầu Mũ Bảo Hiểm (`Driver Rig`)
Để hình ảnh tài xế sống động **và đồng bộ 1:1 với hitbox đầu chạm đất** (fix triệt để lỗi lật Moto/Jeep đầu chạm đất không chết):
- **Góc lắc đầu/thân:** `headTilt = clamp(-accelX * 0.22 + angularVel * 0.14, -0.38, 0.38)` (dùng lerp `0.18` mỗi frame để tạo độ quán tính êm).
- **Cấu trúc vẽ 4 phần có khớp (tính theo local của khung xe):**
  1. **Thân (Torso):** Đoạn từ `seat` đến `shoulder` nghiêng theo `bodyLean` (`+0.18 rad` khi đạp Ga trên Moto, `-0.14 rad` khi Phanh), tô 2 mặt sáng/tối.
  2. **Cánh tay & Bàn tay:** Vẽ đường cong 2 đốt `shoulder → elbow → handlePoint` (tay luôn bám chặt vô lăng/ghi đông!).
  3. **Cổ & Đầu Mũ Bảo Hiểm:** Tâm mũ tại `headLocal = (shoulder.x + sin(headTilt)*11, shoulder.y - cos(headTilt)*11)`, bán kính `helmetR = 9.5px`.
  4. **Quy ước đồng bộ Hitbox cho Minh:** Biến đổi chính xác `headLocal` sang tọa độ thế giới `headWorld` bằng góc xoay thân xe `carAngle`; nếu `headWorld.y + helmetR * 0.85 >= terrainY(headWorld.x)` thì mũ bảo hiểm đã đập đất → kích hoạt ngay trạng thái `DRIVER DOWN` (kèm hiệu ứng văng sao/rung nhẹ)!

---

### 1.2. Đặc Tả 4 Mô Hình Xe 3D-Shaded (Tọa độ Local & Màu 3 Lớp)

| Thông số | #1 Hill Jeep 3D | #2 Motocross 3D | #3 Monster Truck 3D | #4 Cyber Rally 3D |
| :--- | :--- | :--- | :--- | :--- |
| **Chiều dài thân / Nâng gầm** | `84 × 24px` · Gầm trung | `74 × 18px` · Khung ống mở | `92 × 30px` · **Nâng gầm +22px** | `94 × 20px` · Gầm thấp khí động |
| **Wheelbase (`rearX, frontX`)** | `(-28, +28)`, `R = 16px` | `(-26, +28)`, `R = 17px` (gai sâu) | `(-31, +31)`, **`R = 27px`** (khổng lồ) | `(-30, +30)`, `R = 15px` (mâm rộng) |
| **Gradient sơn 3 lớp (Metallic)** | `#FF6B6B → #DC2626 → #7F1D1D` (Đỏ Ánh Kim) | `#FDE047 → #F97316 → #C2410C` (Cam-Vàng Bóng) | `#C084FC → #7E22CE → #3B0764` (Tím Hoàng Gia + Sét `#FACC15`) | `#F8FAFC → #0284C7 → #0F172A` (Bạc Titan - Xanh Điện + sọc `#F97316`) |
| **Bevel Highlight / Shadow** | `#FCA5A5` / `#450A0A` | `#FEF08A` / `#7C2D12` | `#E9D5FF` / `#2E1065` | `#FFFFFF` / `#082F49` |
| **Điểm nhấn 3D đặc trưng** | • Lưới tản nhiệt dọc chrome trước mũi<br>• **Đèn pha chiếu nón sáng** `rgba(255,248,210,0.22)` dài `70px`<br>• **Khung Roll-Cage ống thép** (`#475569` + vệt sáng `#E2E8F0`)<br>• Kính chắn gió nghiêng `22°` phản quang chéo | • **Khung sườn ống cào cào** tam giác sắc nét `#334155`<br>• **Phuộc trước dài nghiêng `26°` mạ chrome** (`#F8FAFC → #94A3B8`)<br>• Chắn bùn vểnh cao trước/sau<br>• Bình xăng giọt nước bóng + **ống pô bạc vắt chéo** | • **Dàn thanh giằng chữ X & giảm xóc đôi** lộ rõ dưới gầm (`#64748B` + lò xo vàng)<br>• Thân bán tải hốc bánh cắt hầm hố<br>• **Dàn 3 đèn nóc LED** trên khung mui có chùm sáng nón nhỏ<br>• Vành 5 chấu vàng đồng `#F59E0B` | • Mũi vát siêu xe hình nêm + **hốc gió bên hông tối** `#0F172A`<br>• **Kính buồng lái vòm bóng** `#67E8F9 → #0E7490` + 2 vạch phản quang trắng<br>• **Cánh gió sau 2 tầng** có trụ đỡ<br>• **Ống xả đôi phun lửa xanh-vàng** khi đạp Ga |
| **Tạo hình Tài xế & Neo đầu (`shoulder`, `helmetR`)** | Áo navy `#1E3A8A`, **mũ lưỡi trai đỏ** quay mũi trước, **khăn choàng vàng `#FACC15` 3 đốt uốn sin bay theo tốc độ**.<br>`seat:(-8,-12)`, `handle:(+8,-14)`, `helmetR:9.5` | Áo giáp đen-cam, **mũ Full-Face** (`#FFFDF8` + sọc `#F97316`, **kính phản quang cong `#0F172A` có vệt sáng `#38BDF8`**), người ngả trước/sau rõ theo Ga/Phanh.<br>`seat:(-6,-16)`, `handle:(+14,-22)`, `helmetR:10` | Áo xanh rêu đậm, mũ bảo hiểm Off-road vàng đen + kính goggle cam.<br>`seat:(-8,-26)`, `handle:(+10,-26)`, `helmetR:9.5` | Tay đua đội mũ khí động học bạc-cyan ngồi thấp sát trong kính buồng lái.<br>`seat:(-6,-11)`, `handle:(+10,-12)`, `helmetR:8.5` |
| **Khói / Lửa Ống Xả** | Khói xám ấm tròn nở dần `rgba(240,235,225,0.45)` | Khói trắng mảnh bắn chéo lên theo đuôi pô + tia lửa nhỏ khi bốc đầu | Khói đậm 2 ống xả dọc sau cabin | **Lửa phản lực 2 lớp** (`#F59E0B → #38BDF8 → #FFFFFF`) + tàn lửa cam khi đạp Ga |

---

### 1.3. Đặc Tả 5 Map Giàu Chiều Sâu 2.5D (5 Lớp Parallax + Địa Hình Cắt Lớp + Props)

> **Kỹ thuật sinh Props ven đường không tốn bộ nhớ:** Duyệt `cell = Math.floor((camX - 80) / propStep)` đến `Math.ceil((camX + W + 80) / propStep)`. Dùng hàm hash deterministic `h = Math.sin(cell * 127.1 + mapSeed * 311.7) * 43758.5453; frac = h - Math.floor(h)` để chọn loại prop & kích thước, đặt chân prop đúng tại `(x, terrainY(x))` và xoay nhẹ `slopeAngle * 0.4`!

| Lớp / Thành phần | Map 1: Thảo Nguyên Xanh | Map 2: Hẻm Núi Hoàng Hôn | Map 3: Sa Mạc Sahara | Map 4: Bắc Cực Băng Giá | Map 5: Mặt Trăng (`0.38g`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **L1 — Bầu trời & Thiên thể** (`0.02×`) | Gradient `#2563EB → #60A5FA → #DBEAFE`. **Mây 3D** 3 tầng bóng: đỉnh `#FFFFFF`, đáy xám xanh `#CBD5E1` | Gradient `#3B1D5E → #C0395B → #F08A5D → #FDE68A`. **Mặt trời hoàng hôn lớn** `r=54px` (`#FFF3B0 → #FF7A18`) + 2 vòng quầng sáng `alpha 0.14` | Gradient `#0284C7 → #7DD3FC → #FEF3C7`. Mặt trời sáng chói `r=36px` + quầng nhiệt mờ | Gradient đêm cực `#091024 → #162344 → #26436E`. **Cực quang (Aurora Borealis):** 2 dải sóng sin thẳng đứng chuyển sắc `#2DD4BF → #38BDF8 → #A855F7` (`alpha 0.28`) uốn lượn theo `t` | Vũ trụ `#04060E → #0D1528`, dải Ngân hà mờ + 2 lớp sao lấp lánh. **Trái Đất 3D (`r=46px`)**: đại dương `#1D4ED8` + lục địa `#22C55E` + mây trắng + **vành khí quyển phát sáng `#38BDF8`** + bóng lưỡi liềm tối |
| **L2 — Núi / Kiến trúc xa 2 mặt 3D** (`0.15×`) | **Núi tuyết 3D:** mặt sáng `#F8FAFC` / mặt tối `#94A3B8`, sườn đá dưới `#64748B` / `#475569` | **Núi Mesa đỉnh phẳng 3D:** mặt nắng `#D97757` / mặt bóng `#5B2333`, vệt sọc ngang đá | **3 Kim Tự Tháp 3D:** mặt hứng sáng `#F6C26B` / mặt khuất bóng `#B47634` cực sắc nét | **Núi băng góc cạnh 3D:** mặt sáng `#E0F2FE` / mặt bóng `#38BDF8` & `#0369A1` | **Dãy núi đá mặt trăng 3D:** mặt sáng `#94A3B8` / mặt khuất bóng `#334155` |
| **L3 — Trung cảnh Parallax** (`0.38×`) | Đồi xanh `#22C55E` / `#15803D` + cụm **cây thông 2 mặt sáng tối** (`#166534` / `#14532D`) | Đồi đất đỏ `#8F3438` + khe núi đổ bóng `#5C1D24` | **Ốc đảo:** mặt nước `#0EA5E9` phản chiếu + **cây cọ tán quạt `#15803D`** + cồn cát giữa `#EAB354` | Băng trôi góc cạnh `#7DD3FC` / `#0284C7` trên biển đêm `#0C2845` | Đồi đá xám trung cảnh `#475569` kèm **hố thiên thạch xa** hình elip |
| **L4 — Props ven đường bám đất** (`1.0×`, `propStep: 140–220px`) | • **Cọc rào gỗ** 2 thanh ngang (`#92400E` / `#B45309`)<br>• **Cây xanh tán tròn 2 sắc** (`#4ADE80` / `#15803D`)<br>• **Bụi hoa** chấm vàng `#FACC15` & đỏ `#FB7185` | • **Xương rồng Saguaro** 2 nhánh có vệt sáng `#4ADE80` & bóng `#166534`<br>• **Biển cảnh báo dốc** tam giác vàng `#FACC15` viền đen cột gỗ | • Biển chỉ ốc đảo gỗ nghiêng<br>• Tảng đá sa mạc 2 mặt<br>• Bụi cỏ khô `#B45309` | • **Cọc tiêu băng đỏ-trắng**<br>• **Cây thông phủ tuyết** (`#FFFFFF` đỉnh + `#1E3A5F` lá)<br>• Khối tinh thể băng nổi | • **Cờ cắm vải ngang** bay nhẹ (cột bạc + cờ đỏ/cam)<br>• **Trạm Radar nhỏ** (đĩa parabol xoay chậm + chấm đèn đỏ nhấp nháy) |
| **L5 — Địa hình cắt lớp 3D** (`1.0×`) | • **Dải cỏ nổi 3D (`14px`):** mép trên sáng `#86EFAC`, mặt cỏ `#22C55E`, bóng rũ `#15803D`<br>• **Tầng đất 2 lớp:** `#9A5B36` trên + `#6D3D22` dưới<br>• **Sỏi đá ngầm** elip `#B4846C` & `#522D18` | • **Mặt đường đá đỏ (`12px`):** highlight `#F4A261`, mặt `#D96B43`<br>• **Đá sa thạch phân tầng sọc ngang:** 3 dải màu `#B84A39` / `#8C3128` / `#5E1F1C` | • **Mặt cồn cát óng ánh:** vệt nắng sáng `#FEF3C7` dọc đỉnh dốc + thân cát `#EAB354`<br>• **Gợn sóng cát:** các đường cong sin mảnh `#C68632` song song bên dưới | • **Mặt băng trong suốt bóng loáng (`16px`):** gradient `#E0F2FE → #38BDF8` + vệt sáng trắng chéo<br>• **Vân nứt băng zigzag `#F0F9FF`**<br>• Tầng băng sâu `#0C4A6E` & `#082F49` | • **Mặt đất regolith xám:** highlight `#CBD5E1`, thân `#64748B`, tầng sâu `#334155`<br>• **Miệng hố thiên thạch elip 2.5D** khắc trên sườn (lòng tối `#1E293B`, vành sáng `#E2E8F0`) |
| **Hiệu ứng hạt môi trường & Bánh xe** | Mẩu cỏ xanh + hạt đất nâu văng sau bánh khi tăng tốc | Bụi đất đỏ cam cuộn nhẹ | **Bụi cát vàng cuộn xoáy** `#FDE68A` sau 2 bánh xe | **Tuyết rơi 2 lớp** (xa nhỏ chậm `alpha 0.4`, gần nhanh có gió xiên `alpha 0.85`) + vẩy băng trắng sau bánh | **Bụi mặt trăng xám nhạt** bay lơ lửng chậm (trọng lực thấp `0.38g`, thời gian sống dài `1.4s`) |

---

### 1.4. Pickups 3D-Shaded (Game #3)
- **Đồng Xu Vàng Xoay 3D (`r = 12px`):**
  - `spin = Math.cos(time * 4.5 + x * 0.02)`, `rx = Math.max(2, r * Math.abs(spin))`, `edgeOffset = (spin >= 0 ? -1 : 1) * (1 - Math.abs(spin)) * 3.8`.
  - Vẽ **vành dày 3D** lệch `edgeOffset` màu `#B45309`, vẽ mặt đồng xu chính gradient `#FEF08A → #F59E0B → #D97706`, vòng khắc trong `#92400E`, chữ `$` hoặc ngôi sao 4 cánh lấp lánh `#FFFFFF` ở góc trên-trái khi `Math.abs(spin) > 0.82`.
- **Bình Xăng Đỏ 3D (`22 × 26px`):**
  - Nhún nhẹ `dy = Math.sin(time * 3.2) * 3`.
  - Thân bo góc tô gradient trụ ngang `#FF6B6B → #DC2626 → #7F1D1D` (tạo độ tròn khối hộp), tay cầm hở phía trên `#991B1B`, vòi rót vàng `#FACC15` nghiêng `35°` có đầu sáng, dấu chữ `X` dập nổi (`#991B1B` + highlight `#FCA5A5`), **vệt phản sáng trắng dọc cạnh trái `rgba(255,255,255,0.55)`** và nhãn `FUEL` nhỏ gọn.

---

## 2. GAME #1 — `ECHO SURVIVOR · BOSS TURNS` (2.5D/3D Volumetric Arcade)

### 2.1. Sàn Đấu 3D Phối Cảnh & 3 Lớp Tinh Vân Parallax
- **Nền đấu trường sâu:** Radial gradient tâm `(W*0.5, H*0.42)` `#26215C` → giữa `#151238` → rìa `#09071C`.
- **3 Lớp Tinh vân & Sao bụi Parallax** (dịch ngược vận tốc Player để cảm giác phi cơ đang lướt nhanh qua không gian):
  - **Lớp 1 (`0.06×`):** 3 đám mây tinh vân tròn lớn gradient mềm (`rgba(139, 92, 246, 0.14)`, `rgba(56, 189, 248, 0.11)`, `rgba(244, 63, 94, 0.08)`) mờ về `transparent`.
  - **Lớp 2 (`0.14×`):** 35 ngôi sao xa `r = 1px` (`#E2E8F0`, `alpha 0.35–0.75` lấp lánh chậm).
  - **Lớp 3 (`0.26×`):** 18 hạt sao bụi gần `r = 1.6px` (`#BAE6FD` & `#FEF08A`, `alpha 0.55`).
- **Lưới tọa độ 2.5D có độ sâu (Dual-Depth Grid):**
  - Vẽ lớp lưới chính `56px` màu `rgba(148, 163, 255, 0.11)` + dấu `+` ở giao điểm.
  - Vẽ lớp bóng lưới chìm dịch lệch `(+2px, +5px)` màu `rgba(56, 189, 248, 0.05)` tạo cảm giác đang bay phía trên một tấm kính radar 2 tầng.
  - Viền biên đấu trường vát góc 45° vẽ 2 lớp (`4px rgba(56,189,248,0.22)` + `1.5px #67E8F9`).

### 2.2. Hiệu Ứng Nổi 3D (Floating Drop Shadow)
Mọi vật thể bay đều vẽ bóng elip lệch xuống dưới-phải trước khi vẽ thân vật thể:
- **Phi cơ / Quái / Beacon:** `offset = (+6px, +12px)`, bóng 2 tầng elip (`rgba(4, 3, 16, 0.22)` ngoài, `rgba(4, 3, 16, 0.36)` lõi), giữ nguyên góc xoay `rot`.
- **Boss cơ khí (bay cao & to hơn):** `offset = (+10px, +18px)`, bóng elip rộng `1.08×` bán kính Boss.

### 2.3. 4 Phi Cơ Hangar 3D Beveled Hull & Lồng Cầu Khiên Lục Giác 3D
Kỹ thuật **Split-Spine Bevel**: mỗi phi cơ luôn vẽ 2 nửa cánh trái/phải với độ sáng lệch nhau ~28% + vạch sống mũi trắng `#FFFFFF` `1.4px`, buồng lái kính vòm gradient (`#E0F2FE → #0284C7 → #0C4A6E` + 1 chấm phản quang trắng), 2 đèn chớp đầu cánh (trái `#FB7185`, phải `#34D399`), luồng đẩy Plasma co giãn theo tốc độ:

| Phi cơ Hangar | Hình dáng 3D | Mặt Sáng (Trái) / Mặt Tối (Phải) | Điểm nhấn & Luồng đẩy Plasma |
| :--- | :--- | :--- | :--- |
| **#1 Vanguard (Interceptor)** | Mũi tên cánh xuôi sắc gọn, 2 cánh phụ đuôi | `#F8FAFC` / `#94A3B8` (viền `#38BDF8`) | 1 luồng đẩy chính dài (`#38BDF8` ngoài, `#FFFFFF` lõi) |
| **#2 Valkyrie (Twin-Blade)** | Cánh lưỡi hái hướng ngược về trước (forward-swept) | `#FDA4AF` / `#BE123C` (viền `#FFF1F2`) | 2 luồng đẩy song song cam-vàng (`#F59E0B → #FEF08A`) |
| **#3 Aegis (Heavy Cruiser)** | Thân rộng 2 khoang giáp bên vát cạnh dày | `#FDE047` / `#B45309` (giáp xám `#64748B`) | 3 luồng đẩy ngắn dày + viền giáp sáng trên đỉnh |
| **#4 Spectre (Stealth Delta)** | Cánh tam giác tàng hình cắt 3 mảng đa giác | `#D8B4FE` / `#581C87` (vạch năng lượng `#34D399`) | Luồng đẩy ngọc lục bảo mảnh kéo dài + vệt sáng đầu cánh |

- **Lồng Cầu Khiên Lục Giác 3D (Rotating 3D Hex Shield):**
  Khi Player đang có Khiên, vẽ bao quanh bán kính `R = 24px`:
  1. Nền cầu trong mờ radial gradient `rgba(56,189,248,0.04) → rgba(56,189,248,0.22)` (sáng ở viền như hiệu ứng Fresnel 3D!).
  2. 2 đường kinh tuyến elip xoay liên tục theo `time`: `ctx.ellipse(0, 0, Math.abs(R * Math.cos(t*1.8 + k*1.05)), R, 0, 0, Math.PI*2)` (`stroke: rgba(125,211,252,0.45)`).
  3. Khung lục giác xoay chậm bên ngoài (`stroke: #67E8F9`, `lineWidth: 1.5`) + 6 chấm sáng ở 6 đỉnh.

### 2.4. Quái Giáp 3D, Mảnh Vỡ 3D & 5 Dạng Boss Cơ Khí Đa Pha

#### A. Quái thường có Giáp 3D & Mảnh vỡ lật 3D
- **Swarm (Cầu giáp đỏ `#FB7185`):** Vẽ gradient cầu lệch tâm sáng `(-3px, -3px)` (`#FFE4E6 → #FB7185 → #881337`), vành giáp mảnh `#FFFDF8`, lõi năng lượng nhịp đập ở tâm.
- **Dasher (Mũi tên giáp vàng `#FBBF24`):** Chia 2 mặt sáng `#FEF08A` / tối `#B45309` dọc sống mũi, động cơ đuôi sáng trắng khi nạp pha lao.
- **Brute (Khối bát giác/thoi giáp tím `#C084FC`):** 4 mảng giáp vát nổi quanh lõi `#F5D0FE` đập nhịp.
- **Mảnh vỡ đa giác 3D khi nổ (Shatter Debris):** Sinh `6–9` tam giác/tứ giác nhỏ, mỗi mảnh có `flip += flipSpeed * dt`; vẽ với `ctx.scale(1, Math.cos(p.flip))` và đổi màu sáng/tối tùy dấu `Math.cos(p.flip)` → tạo hiệu ứng mảnh kim loại xoay lật trong không gian 3D cực bắt mắt!

#### B. 5 Dạng Boss Cơ Khí 3D Đồ Sộ (Theo từng Boss Turn)
Cả 5 Boss đều có: **Bóng đổ nổi `(+10, +18)`**, **Giáp nhiều mảng 2 mặt sáng/tối có đinh tán/khe phát sáng**, **Tháp pháo xoay bám theo hướng Player** (`turretAngle = atan2(playerY - ty, playerX - tx)` với nòng đôi giật lùi `3px` khi bắn), và **Lõi Năng Lượng trung tâm**.

| Boss Turn | Tên & Cấu trúc Cơ Khí 3D | Bảng màu Giáp (Sáng / Tối / Accent) | Tháp pháo & Chuyển động riêng |
| :--- | :--- | :--- | :--- |
| **Turn 1** | **IRON AEGIS** — Pháo đài Lục giác 6 mảng giáp vát dày | `#E2E8F0` / `#475569` / Cam `#F97316` | 2 tháp pháo vai xoay độc lập + vòng lõi quay chậm |
| **Turn 2** | **VIPER CARRIER** — Mẫu hạm cánh chữ V rộng, 2 khoang phóng drone hai bên | `#C084FC` / `#4C1D95` / Cyan `#38BDF8` | 1 tháp pháo mũi xoay + 2 đèn khe khoang drone nhấp nháy |
| **Turn 3** | **SOLAR CORE** — 2 vòng giáp bát giác đồng tâm xoay ngược chiều quanh lõi mặt trời | `#FDE047` / `#92400E` / Vàng `#F59E0B` | 4 ụ pháo mini gắn trên vòng ngoài xoay liên tục |
| **Turn 4** | **CRIMSON DREADNOUGHT** — Chiến hạm 2 thân song song kẹp nòng pháo Laser chính ở giữa | `#FB7185` / `#881337` / Bạc `#F1F5F9` | Khe nạp Laser giữa thân sáng rực + 2 tháp pháo hông xoay |
| **Turn 5** | **OMEGA OVERLORD** — Trùm cuối kim cương 3 tầng + 2 cánh giáp vệ tinh bay tách rời (Floating Pods) | `#4338CA` / `#1E1B4B` / **Vàng Kim `#FACC15`** | 2 cánh vệ tinh lơ lửng theo quỹ đạo `sin(t)` + 2 tháp pháo chính xoay |

#### C. Hiệu Ứng Boss Phase 2 (`HP < 50%`) & Tia Laser 2 Lớp
- **Quá tải Lõi Năng Lượng:** Lõi chuyển ngay sang **Đỏ Rực (`#FF1E42` viền ngoài, `#FFF1F2` tâm trắng)**, biên độ đập nhịp tăng `2×` (`scale = 1 + 0.16 * sin(t * 14)`).
- **Tia điện hồ quang chớp giật (Electric Arcs):** Mỗi `60ms` sinh mới `3–4` tia zigzag `5` đoạn nối từ tâm lõi ra các khớp giáp Boss:
  - Lớp hào quang: `lineWidth: 3.2`, `rgba(255, 65, 108, 0.58)` (hoặc `rgba(56, 189, 248, 0.65)`).
  - Lớp lõi sét: `lineWidth: 1.2`, `#FFFFFF`.
- **Tia Laser 2 Lớp Năng Lượng (Không `shadowBlur`):**
  1. **Cảnh báo tụ năng (`500ms`):** Vẽ đường ngắm đứt đoạn `rgba(255, 65, 108, 0.55)` + 6 hạt sáng nhỏ hút thu vào miệng nòng.
  2. **Chùm tia phóng (3 lớp chồng):**
     - Ngoài cùng: `lineWidth: 18 + pulse`, `rgba(255, 45, 85, 0.24)`
     - Lớp năng lượng chính: `lineWidth: 10 + pulse * 0.6`, `rgba(255, 75, 110, 0.78)`
     - Lõi trắng rực: `lineWidth: 4.2`, `#FFFFFF` (`pulse = Math.sin(t * 45) * 2.2`).

### 2.5. Vòng Beacon Hologram 3D & Vụ Nổ Shockwave 3 Tầng
- **Bệ phóng Elip 2.5D trên sàn:** Vẽ đế elip ngang `(rx = 44, ry = 21)` fill `#131130`, viền `#38BDF8` `2px` + vòng trong đứt đoạn xoay chậm `0.5 rad/s`.
- **Cột ánh sáng Hologram (Volumetric Beam):** Hình thang mềm vươn cao `48px` phía trên đế elip, fill `createLinearGradient` dọc từ `rgba(56, 189, 248, 0.28)` ở đáy lên `rgba(56, 189, 248, 0.0)` ở đỉnh, kèm 2–3 đường quét ngang mảnh (scanlines) trôi lên.
- **Vòng đồng tâm & Bảng chữ nổi siêu dễ đọc (`<= 0.5s`):**
  - 2 vòng tròn xoay ngược chiều (vòng ngoài nét đứt `#67E8F9`, vòng trong 4 vấu khóa `#FEF08A`).
  - Chữ đáp án nằm trên tấm nền pill kính đậm `rgba(11, 10, 32, 0.94)` có viền sáng `1.5px #38BDF8`, chữ `#FFFFFF` bold (luôn vẽ **sau quái** để không bao giờ bị che).
- **Vụ nổ Shockwave 3D — 3 Tầng Vòng khi đạp trúng:**
  - **Tầng 1 (Sóng mặt sàn 2.5D — Elip):** `rx: 44 → 280px`, `ry = rx * 0.55`, thời lượng `340ms`, màu `#34D399`, `lineWidth: 8 → 1px`.
  - **Tầng 2 (Vòng xung năng lượng chính — Tròn):** Trễ `35ms`, `r: 44 → 240px`, thời lượng `300ms`, màu `#67E8F9`, `lineWidth: 6 → 1px`.
  - **Tầng 3 (Vòng xung lõi + 24 mảnh pha lê lật 3D):** Trễ `70ms`, `r: 44 → 190px`, màu `#FEF08A` / `#FFFFFF`, kết hợp hit-stop `40ms` và screen shake `6px / 180ms`.

---

## 3. Bộ Hằng Số & Helper Sẵn Dùng Cho Minh (`V7_GRAPHICS`)

```js
export const V7_GRAPHICS = {
  perf: { maxDpr: 2, maxParticles: 90, shadowBlurForbidden: true },
  hillClimb: {
    vehicles: {
      jeep:    { paint: ['#FF6B6B','#DC2626','#7F1D1D'], bevelHi:'#FCA5A5', coil:'#FACC15', wheelR:16, lugs:12, seat:[-8,-12], handle:[8,-14], helmetR:9.5 },
      moto:    { paint: ['#FDE047','#F97316','#C2410C'], bevelHi:'#FEF08A', coil:'#F97316', wheelR:17, lugs:10, seat:[-6,-16], handle:[14,-22], helmetR:10.0 },
      monster: { paint: ['#C084FC','#7E22CE','#3B0764'], bevelHi:'#E9D5FF', coil:'#FACC15', wheelR:27, lugs:14, seat:[-8,-26], handle:[10,-26], helmetR:9.5 },
      rally:   { paint: ['#F8FAFC','#0284C7','#0F172A'], bevelHi:'#FFFFFF', coil:'#38BDF8', wheelR:15, lugs:12, seat:[-6,-11], handle:[10,-12], helmetR:8.5 },
    },
    maps: {
      meadow: { sky:['#2563EB','#60A5FA','#DBEAFE'], mtnLit:'#F8FAFC', mtnDark:'#94A3B8', topHi:'#86EFAC', topMain:'#22C55E', soil:['#9A5B36','#6D3D22'] },
      canyon: { sky:['#3B1D5E','#C0395B','#F08A5D','#FDE68A'], mtnLit:'#D97757', mtnDark:'#5B2333', topHi:'#F4A261', topMain:'#D96B43', soil:['#B84A39','#8C3128','#5E1F1C'] },
      sahara: { sky:['#0284C7','#7DD3FC','#FEF3C7'], mtnLit:'#F6C26B', mtnDark:'#B47634', topHi:'#FEF3C7', topMain:'#EAB354', soil:['#D99B3D','#B87725'] },
      arctic: { sky:['#091024','#162344','#26436E'], aurora:['#2DD4BF','#38BDF8','#A855F7'], mtnLit:'#E0F2FE', mtnDark:'#0369A1', topHi:'#F0F9FF', topMain:'#38BDF8', soil:['#0C4A6E','#082F49'] },
      moon:   { sky:['#04060E','#0D1528'], mtnLit:'#94A3B8', mtnDark:'#334155', topHi:'#CBD5E1', topMain:'#64748B', soil:['#475569','#1E293B'], gravity: 0.38 },
    },
  },
  echoSurvivor: {
    arenaBg: ['#26215C', '#151238', '#09071C'],
    shadowOffset: { unit: [6, 12], boss: [10, 18] },
    ships: {
      vanguard: { lit:'#F8FAFC', dark:'#94A3B8', accent:'#38BDF8', plasma:['#38BDF8','#FFFFFF'] },
      valkyrie: { lit:'#FDA4AF', dark:'#BE123C', accent:'#FFF1F2', plasma:['#F59E0B','#FEF08A'] },
      aegis:    { lit:'#FDE047', dark:'#B45309', accent:'#64748B', plasma:['#FB923C','#FFFFFF'] },
      spectre:  { lit:'#D8B4FE', dark:'#581C87', accent:'#34D399', plasma:['#34D399','#FFFFFF'] },
    },
    bosses: [
      { id:'iron_aegis',          lit:'#E2E8F0', dark:'#475569', accent:'#F97316', core:'#34D399' },
      { id:'viper_carrier',       lit:'#C084FC', dark:'#4C1D95', accent:'#38BDF8', core:'#67E8F9' },
      { id:'solar_core',          lit:'#FDE047', dark:'#92400E', accent:'#F59E0B', core:'#FEF08A' },
      { id:'crimson_dreadnought', lit:'#FB7185', dark:'#881337', accent:'#F1F5F9', core:'#FDA4AF' },
      { id:'omega_overlord',      lit:'#4338CA', dark:'#1E1B4B', accent:'#FACC15', core:'#C084FC' },
    ],
    bossPhase2: { coreOuter:'#FF1E42', coreInner:'#FFF1F2', arcOuter:'rgba(255,65,108,0.62)', arcCore:'#FFFFFF' },
    shockwave3Tier: { floor:'#34D399', mid:'#67E8F9', core:'#FEF08A', crystalCount:24 },
  },
};

// Helper vẽ Lò xo giảm xóc Zigzag nén/giãn thật (0 shadowBlur)
export function drawCoilSpring(ctx, x1, y1, x2, y2, coils = 6, halfW = 5.5, color = '#FACC15') {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  // Ty phuộc chrome bên trong
  ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x1 + nx, y1 + ny); ctx.lineTo(x2 + nx, y2 + ny); ctx.stroke();
  // Cuộn lò xo zigzag
  ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1);
  for (let i = 1; i <= coils * 2 - 1; i++) {
    const t = i / (coils * 2);
    const side = (i % 2 === 0 ? -1 : 1) * halfW;
    ctx.lineTo(x1 + dx * t + nx * side, y1 + dy * t + ny * side);
  }
  ctx.lineTo(x2, y2); ctx.stroke();
}
```
