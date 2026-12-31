# LEXIPLAY v4.0 — WARM TACTILE STUDIO & VIVID ARCADE UI SPEC

- **Phụ trách:** An — Game Art & Audio (GĐ 3 & GĐ 4)
- **Bàn giao cho:** Minh — Game Dev & Linh — Game QA & CH Play
- **Mục tiêu nâng cấp từ v3.0:** Thoát hoàn toàn khỏi giao diện nền đen-xanh neon (`#0B0F19` + `#22D3EE`) đã quá bão hòa ở các app do AI tạo; lột xác sang phong cách **Warm Tactile Studio & Vivid Arcade** ấm áp, có chiều sâu vật lý, sinh động theo từng cấp CEFR và 4 thế giới game tách biệt.
- **Ràng buộc kỹ thuật & Chính sách:**
  - **100% CSS + Inline SVG + HTML5 Canvas 2D** — **0 KB** file ảnh/font ngoài, chạy **100% offline**.
  - **Chuẩn độ tuổi 13+ (Google Play Safe):** Hình học origami sắc nét, thẩm mỹ ấn phẩm/game arcade hiện đại (tuyệt đối tránh nét hoạt hình trẻ em/mắt to kẹo ngọt để không dính Google Play Families Policy).
  - **DOM-Safe 100%:** Toàn bộ hệ giao diện v4.0 áp dụng qua CSS variables (`data-theme`, `data-cefr`), class trạng thái và hàm vẽ Canvas — **không đổi hay xóa bất kỳ DOM ID nào của v3.0**.

---

## 1. Hệ Thiết Kế Cốt Lõi: Warm Tactile Studio (Anti-AI-Slop)

### 1.1. Quy tắc chuyển Theme & Cấp độ CEFR (Không đụng DOM ID)
Gắn 2 thuộc tính lên `document.documentElement` (hoặc container gốc):
- `data-theme="day"` (mặc định ban ngày — **Daylight Paper-Craft**) hoặc `data-theme="dusk"` (ban đêm — **Warm Dusk**). Lưu tại `localStorage.setItem('lexiplay_theme', mode)`.
- `data-cefr="A1" | "A2" | "B1" | "B2" | "C1" | "C2"` — cập nhật ngay khi người chơi bấm chọn cấp độ để Header, viền thẻ, nút chính, thanh tiến độ và màu áo linh vật Lexi tự chuyển sắc mượt (`220ms`).

### 1.2. CSS Variables: Daylight Paper-Craft (Default) & Warm Dusk Toggle

```css
/* =========================================================
   LEXIPLAY v4.0 — DESIGN TOKENS (100% OFFLINE)
   ========================================================= */
:root,
[data-theme="day"] {
  /* Fonts (Zero external CDN) */
  --font-display: "Segoe UI", system-ui, -apple-system, Roboto, Helvetica, Arial, sans-serif;
  --font-serif-accent: Georgia, "Times New Roman", serif;
  --font-mono: ui-monospace, "Cascadia Code", "SF Mono", Consolas, monospace;

  /* Daylight Paper-Craft Surfaces */
  --bg-outer: #EFE7D8;
  --bg-dot-pattern: rgba(124, 108, 84, 0.14);
  --bg-app: #F6F1E7;
  --bg-card: #FFFDF8;
  --bg-card-subtle: #FBF6EC;
  --bg-note-paper: #FEF6DF;      /* Giấy ghi chú cho câu ví dụ */
  --bg-note-border: #E8D59E;

  /* Ink & Borders (WCAG AAA >= 13:1 cho chữ chính) */
  --ink-primary: #1D1B2E;        /* Mực tím-than sâu */
  --ink-secondary: #5B556E;      /* Tương phản ~6.1:1 trên #FFFDF8 */
  --ink-muted: #867F98;
  --border-warm: #E5DCCB;
  --border-ledge: #D4C7B0;       /* Đáy khối 3D cho thẻ trắng ngà */

  /* Semantic Vivid Accents */
  --accent-coral: #F25C3B;
  --accent-coral-ledge: #C23C1F;
  --accent-emerald: #16A36E;
  --accent-emerald-ledge: #0E754E;
  --accent-gold: #F59E0B;
  --accent-gold-ledge: #B87004;
  --accent-danger: #E11D48;
  --accent-danger-ledge: #A61233;

  /* Elevation */
  --shadow-card: 0 3px 0 var(--border-ledge), 0 8px 20px rgba(45, 34, 20, 0.08);
  --shadow-soft: 0 4px 14px rgba(45, 34, 20, 0.07);
  --radius-card: 18px;
  --radius-btn: 14px;
  --radius-pill: 999px;
}

/* Warm Dusk — Chế độ tối dịu mắt (Ấm áp, KHÔNG quay về dark-cyan AI!) */
[data-theme="dusk"] {
  --bg-outer: #12101A;
  --bg-dot-pattern: rgba(250, 245, 235, 0.05);
  --bg-app: #181622;             /* Than ấm pha tím nâu */
  --bg-card: #242131;
  --bg-card-subtle: #1E1B2A;
  --bg-note-paper: #2D273A;      /* Giấy ghi chú ấm ban đêm */
  --bg-note-border: #5E4E34;

  --ink-primary: #FAF5EB;        /* Kem ấm, tương phản > 13.8:1 */
  --ink-secondary: #BEB6CE;
  --ink-muted: #8B839E;
  --border-warm: #363148;
  --border-ledge: #100E17;

  --shadow-card: 0 3px 0 #100E17, 0 10px 24px rgba(0, 0, 0, 0.34);
  --shadow-soft: 0 4px 16px rgba(0, 0, 0, 0.28);
}
```

> **Nền giấy chấm bi tinh tế cho `body` (0 KB ảnh):**
> ```css
> body {
>   background-color: var(--bg-outer);
>   background-image: radial-gradient(var(--bg-dot-pattern) 1.2px, transparent 1.2px);
>   background-size: 20px 20px;
>   color: var(--ink-primary);
>   font-family: var(--font-display);
> }
> ```

---

### 1.3. Bảng 6 Màu Chữ Ký Cho 6 Cấp Cambridge CEFR (`A1 → C2`)

| Cấp | Tên sắc thái | Primary (`--cefr-main`) | Đáy 3D (`--cefr-ledge`) | Nền dịu Day (`--cefr-soft`) | Nền dịu Dusk | Chữ Badge (Day / Dusk) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A1** | **Fresh Meadow** (Xanh lá tươi) | `#16A34A` | `#0F7636` | `#DCFCE7` | `#163322` | `#14532D` / `#86EFAC` |
| **A2** | **Lagoon Teal** (Xanh ngọc biển) | `#0D9488` | `#0F6B64` | `#CCFBF1` | `#133331` | `#115E59` / `#5EEAD4` |
| **B1** | **Amber Ochre** (Hổ phách vàng cam) | `#D97706` | `#A15204` | `#FEF3C7` | `#3A2912` | `#78350F` / `#FCD34D` |
| **B2** | **Vivid Coral** (San hô đỏ cam) | `#EA580C` | `#B43E07` | `#FFEDD5` | `#3D1F14` | `#7C2D12` / `#FDBA74` |
| **C1** | **Royal Indigo** (Chàm hoàng gia) | `#4F46E5` | `#3730A3` | `#E0E7FF` | `#1F1E45` | `#312E81` / `#A5B4FC` |
| **C2** | **Imperial Plum & Gold** (Mận chín & Vàng kim) | `#9D174D` | `#6B0F34` | `#FCE7F3` | `#361528` | `#831843` / `#F9A8D4` *(viền kim `#EAB308`)* |

```css
/* Auto-theme theo thuộc tính data-cefr */
[data-cefr="A1"] { --cefr-main:#16A34A; --cefr-ledge:#0F7636; --cefr-soft:#DCFCE7; --cefr-ink:#14532D; }
[data-cefr="A2"] { --cefr-main:#0D9488; --cefr-ledge:#0F6B64; --cefr-soft:#CCFBF1; --cefr-ink:#115E59; }
[data-cefr="B1"] { --cefr-main:#D97706; --cefr-ledge:#A15204; --cefr-soft:#FEF3C7; --cefr-ink:#78350F; }
[data-cefr="B2"] { --cefr-main:#EA580C; --cefr-ledge:#B43E07; --cefr-soft:#FFEDD5; --cefr-ink:#7C2D12; }
[data-cefr="C1"] { --cefr-main:#4F46E5; --cefr-ledge:#3730A3; --cefr-soft:#E0E7FF; --cefr-ink:#312E81; }
[data-cefr="C2"] { --cefr-main:#9D174D; --cefr-ledge:#6B0F34; --cefr-soft:#FCE7F3; --cefr-ink:#831843; --cefr-gold:#EAB308; }

[data-theme="dusk"][data-cefr="A1"] { --cefr-soft:#163322; --cefr-ink:#86EFAC; }
[data-theme="dusk"][data-cefr="A2"] { --cefr-soft:#133331; --cefr-ink:#5EEAD4; }
[data-theme="dusk"][data-cefr="B1"] { --cefr-soft:#3A2912; --cefr-ink:#FCD34D; }
[data-theme="dusk"][data-cefr="B2"] { --cefr-soft:#3D1F14; --cefr-ink:#FDBA74; }
[data-theme="dusk"][data-cefr="C1"] { --cefr-soft:#1F1E45; --cefr-ink:#A5B4FC; }
[data-theme="dusk"][data-cefr="C2"] { --cefr-soft:#361528; --cefr-ink:#F9A8D4; }
```

- **Ứng dụng trên Header:** Vẽ 1 dải màu nhấn dày `4px` ở mép trên Header (`background: var(--cefr-main)`), pill cấp độ đang chọn dùng nền `var(--cefr-main)` + đáy 3D `var(--cefr-ledge)` + chữ `#FFFFFF`, còn 5 pill cấp khác dùng nền `var(--bg-card)` + viền `var(--border-warm)`. Khi đổi cấp, sắc thái toàn Header và nút chính đổi theo tức thì.

---

### 1.4. Hệ Nút Bấm Vật Lý 3D (Chunky Tactile Buttons) & Nút Chuyển Sáng/Tối

Mọi nút chính, nút đáp án, nút Loa, nút chọn cấp đều dùng cảm giác **nhấn lún vật lý (`translateY(3px)`)**:

```css
.btn-tactile {
  --btn-bg: var(--bg-card);
  --btn-fg: var(--ink-primary);
  --btn-ledge: var(--border-ledge);
  --btn-border: var(--border-warm);

  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 16px;
  border-radius: var(--radius-btn);
  border: 2px solid var(--btn-border);
  background: var(--btn-bg);
  color: var(--btn-fg);
  font-weight: 700;
  cursor: pointer;
  user-select: none;
  box-shadow: 0 4px 0 var(--btn-ledge), 0 6px 12px rgba(29, 27, 46, 0.08);
  transition: transform 90ms cubic-bezier(0.2, 0.9, 0.3, 1),
              box-shadow 90ms cubic-bezier(0.2, 0.9, 0.3, 1),
              filter 120ms ease;
}

.btn-tactile:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 5px 0 var(--btn-ledge), 0 8px 16px rgba(29, 27, 46, 0.11);
  filter: brightness(1.02);
}

.btn-tactile:active:not(:disabled),
.btn-tactile.is-pressed {
  transform: translateY(3px);
  box-shadow: 0 1px 0 var(--btn-ledge), 0 1px 3px rgba(29, 27, 46, 0.10);
}

/* Biến thể màu */
.btn-tactile--cefr {
  --btn-bg: var(--cefr-main);
  --btn-fg: #FFFFFF;
  --btn-ledge: var(--cefr-ledge);
  --btn-border: transparent;
}
.btn-tactile--emerald {
  --btn-bg: var(--accent-emerald);
  --btn-fg: #FFFFFF;
  --btn-ledge: var(--accent-emerald-ledge);
  --btn-border: transparent;
}
.btn-tactile--gold {
  --btn-bg: var(--accent-gold);
  --btn-fg: #1D1B2E;
  --btn-ledge: var(--accent-gold-ledge);
  --btn-border: transparent;
}
.btn-tactile--coral {
  --btn-bg: var(--accent-coral);
  --btn-fg: #FFFFFF;
  --btn-ledge: var(--accent-coral-ledge);
  --btn-border: transparent;
}
```

- **Nút Warm Dusk Toggle (đặt gọn góc phải Header):** Kích thước `40×38px`, dạng `.btn-tactile` nhỏ (`box-shadow: 0 3px 0 var(--border-ledge)`), hiển thị icon **Trăng khuyết `#5B556E`** khi ở chế độ `day` (gợi ý bấm để chuyển tối ấm) và **Mặt trời vàng `#FBBF24`** khi ở chế độ `dusk`.

---

### 1.5. Linh Vật Đồng Hành 13+ — "LEXI" (Cú Origami Cánh Lửa, Inline SVG ~1KB)

- **Ý tưởng tạo hình 13+:** Hình học đa giác sắc cạnh kiểu **Origami Low-Poly 2D** — tối giản, sang trọng, thông minh (tượng trưng cho tri thức + tốc độ arcade). Phần ngực/cánh tự động nhận biến `var(--cefr-main)` nên mỗi cấp độ CEFR linh vật khoác một sắc áo mới!
- **Vị trí đặt:** Góc trái Header (`36×36px`) cạnh logo **LEXIPLAY**, và phiên bản mini (`42×42px`) bên góc thẻ kết quả/lô thưởng `+15 Vàng`.

```html
<!-- LEXI — Origami Fire-Owl Mascot (~950 bytes, 100% inline SVG, 13+ geometric) -->
<svg class="lexi-mascot is-idle" viewBox="0 0 64 64" width="40" height="40" aria-hidden="true">
  <!-- Bóng đế mềm -->
  <ellipse cx="32" cy="58" rx="16" ry="3.5" fill="rgba(29,27,46,0.16)"/>
  <g class="lexi-body">
    <!-- Cánh trái & phải (đổi màu theo CEFR) -->
    <polygon class="lexi-wing-l" points="14,28 4,40 17,46" fill="var(--cefr-ledge, #0F7636)"/>
    <polygon class="lexi-wing-r" points="50,28 60,40 47,46" fill="var(--cefr-ledge, #0F7636)"/>
    <!-- Thân chính Origami -->
    <polygon points="18,18 46,18 52,44 32,54 12,44" fill="var(--cefr-main, #16A34A)"/>
    <!-- Mào tai sắc cạnh -->
    <polygon points="18,18 13,6 27,15" fill="var(--cefr-ledge, #0F7636)"/>
    <polygon points="46,18 51,6 37,15" fill="var(--cefr-ledge, #0F7636)"/>
    <!-- Mặt nạ giấy kem sáng -->
    <polygon points="20,20 44,20 47,36 32,44 17,36" fill="#FFFDF8"/>
    <!-- Vệt ngực hình học -->
    <polygon points="26,45 38,45 32,52" fill="#FEF3C7" opacity="0.85"/>
    <!-- Mắt hình học sắc nét 13+ -->
    <g class="lexi-eyes">
      <polygon points="22,26 29,27.5 27.5,32.5 21.5,31" fill="#1D1B2E"/>
      <polygon points="42,26 35,27.5 36.5,32.5 42.5,31" fill="#1D1B2E"/>
      <circle cx="24.5" cy="28.5" r="1.2" fill="#FFFDF8"/>
      <circle cx="39.5" cy="28.5" r="1.2" fill="#FFFDF8"/>
    </g>
    <!-- Mỏ vàng kim sắc cạnh -->
    <polygon points="29,33 35,33 32,39" fill="#F59E0B"/>
  </g>
</svg>
```

```css
/* Hoạt ảnh 4 biểu cảm của Lexi */
.lexi-mascot { overflow: visible; }
.lexi-mascot.is-idle .lexi-body {
  transform-origin: 32px 52px;
  animation: lexiBreathe 3.2s ease-in-out infinite;
}
.lexi-mascot.is-idle .lexi-eyes {
  transform-origin: 32px 29px;
  animation: lexiBlink 4.6s steps(1) infinite;
}
.lexi-mascot.is-happy .lexi-body {
  transform-origin: 32px 52px;
  animation: lexiHop 460ms cubic-bezier(0.22, 1.3, 0.36, 1) 2;
}
.lexi-mascot.is-cheer .lexi-body {
  transform-origin: 32px 52px;
  animation: lexiCheer 620ms ease-in-out 2;
}
.lexi-mascot.is-thinking .lexi-body {
  transform-origin: 32px 44px;
  transform: rotate(-7deg);
  transition: transform 220ms ease;
}

@keyframes lexiBreathe { 0%,100%{transform:scaleY(1)} 50%{transform:scaleY(1.03) translateY(-1px)} }
@keyframes lexiBlink   { 0%,94%,100%{transform:scaleY(1)} 96%{transform:scaleY(0.12)} }
@keyframes lexiHop     { 0%,100%{transform:translateY(0) scale(1)} 45%{transform:translateY(-7px) scale(1.06)} }
@keyframes lexiCheer   { 0%,100%{transform:rotate(0) scale(1)} 25%{transform:rotate(-9deg) translateY(-6px) scale(1.08)} 75%{transform:rotate(9deg) translateY(-6px) scale(1.08)} }
```

- **Confetti thưởng (+15 Vàng / Streak):** Khi người chơi hoàn thành lô từ mới hoặc nhận thưởng Vàng, thả **24 mảnh giấy hình học** (`6×10px`, màu `[var(--cefr-main), '#F59E0B', '#F25C3B', '#16A36E', '#38BDF8']`) bắn hình quạt từ tâm thẻ thưởng bằng 1 overlay Canvas tạm (hoặc 24 `div` CSS keyframe tự hủy sau `1150ms`), bật `.lexi-mascot.is-cheer` trong `1.2s`.

---

## 2. Nâng Cấp Từng Màn Hình & 4 Thế Giới Đồ Họa Riêng Biệt

### 2.1. Tab Học Flashcards — Lật Thẻ 3D Thật (Paper-Craft Study Desk)

- **Cấu trúc hiệu ứng lật 3D:**
```css
.flashcard-scene {
  perspective: 1000px;
  width: 100%;
  min-height: 300px;
}
.flashcard-inner {
  position: relative;
  width: 100%;
  min-height: 300px;
  transform-style: preserve-3d;
  transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
  cursor: pointer;
}
.flashcard-inner.is-flipped {
  transform: rotateY(180deg);
}
.flashcard-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  background: var(--bg-card);
  border: 2px solid var(--border-warm);
  border-radius: 22px;
  box-shadow: 0 6px 0 var(--border-ledge), 0 14px 28px rgba(29, 27, 46, 0.10);
  overflow: hidden;
  padding: 24px 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.flashcard-face::before {
  /* Thanh màu CEFR ở đỉnh thẻ */
  content: "";
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 7px;
  background: var(--cefr-main);
}
.flashcard-back {
  transform: rotateY(180deg);
}
/* Hiệu ứng lắc/bay nhẹ khi chuyển sang thẻ tiếp theo */
.flashcard-scene.is-next-enter { animation: cardSlideIn 240ms cubic-bezier(0.2, 0.9, 0.3, 1); }
@keyframes cardSlideIn {
  from { opacity: 0; transform: translateX(26px) rotate(2deg); }
  to   { opacity: 1; transform: translateX(0) rotate(0); }
}
```
- **Mặt trước (Front):**
  - Hàng trên: Pill cấp độ CEFR (`background: var(--cefr-soft); color: var(--cefr-ink)`) + nhãn loại từ (`adj / noun / verb`) góc phải.
  - Giữa: Từ vựng cực rõ (`clamp(28px, 7.5vw, 38px)`, `font-weight: 800`, `letter-spacing: -0.02em`), bên dưới là phiên âm IPA (`font-family: var(--font-mono)`, màu `var(--ink-secondary)`).
  - Nút Loa tròn 3D nổi `54×54px` (`border-radius: 50%`, nền `var(--cefr-main)`, đáy `0 4px 0 var(--cefr-ledge)`), khi TTS đọc phát vòng sóng `outline` lan ra mờ dần.
  - Chân thẻ: dòng chữ nhỏ `"Chạm thẻ để lật nghĩa ↻"` (`12px`, `var(--ink-muted)`).
- **Mặt sau (Back):**
  - Nghĩa tiếng Việt nổi bật (`24px`, `font-weight: 800`, màu `var(--ink-primary)`).
  - **Khung câu ví dụ dạng Giấy Ghi Chú:** `background: var(--bg-note-paper); border: 1.5px solid var(--bg-note-border); border-left: 5px solid var(--cefr-main); border-radius: 12px; padding: 12px 14px;` — từ mục tiêu trong câu được bọc `<mark>` nền `var(--cefr-soft)` chữ đậm.
  - Hai nút hành động 3D đặt dưới thẻ: `"Ôn lại ↺"` (trái, viền ấm) và `"Đã thuộc ✓"` (phải, `.btn-tactile--emerald`, bấm vào kích hoạt `lexi.is-happy`).

---

### 2.2. Tab 4 Game Ôn Tập (Arcade Hub — 4 Bìa Minh Họa Độc Bản)

Mỗi thẻ game trong Hub thiết kế như 1 **Băng Game / Arcade Card 3D** (`border-radius: 20px`, `box-shadow: 0 5px 0 var(--border-ledge)`), phía trên có **Banner minh họa `height: 86px`** bằng Gradient + Inline SVG riêng biệt để nhìn lướt `0.3s` nhận ra ngay thể loại:

| Game | Nền Banner CSS Gradient | Minh họa Inline SVG nổi bật | Tag Thể loại |
| :--- | :--- | :--- | :--- |
| **#1 Echo Survivor** | `linear-gradient(135deg, #1E1B4B 0%, #3730A3 60%, #4F46E5 100%)` | Tàu con thoi trắng nghiêng `35°` + 3 viên đá năng lượng phát sáng `#34D399` & `#67E8F9` | `SURVIVOR · 1 NGÓN` |
| **#2 Flash Blitz 60s** | `linear-gradient(135deg, #EA580C 0%, #F59E0B 55%, #FDE047 100%)` | Tia sét hình học lớn màu trắng ngà + vòng đồng hồ 60s + ngôi sao Fever | `PHẢN XẠ · 60 GIÂY` |
| **#3 Nitro Lexicon** | `linear-gradient(180deg, #4C1D95 0%, #DB2777 45%, #FB923C 78%, #FDE047 100%)` | Mặt trời hoàng hôn + dãy núi silhouette + xe rally đỏ cam lao dốc có tia lửa Nitro | `ĐUA XE · HOÀNG HÔN` |
| **#4 Word Grid** | `linear-gradient(135deg, #14532D 0%, #1E6B45 100%)` | 4 ô gạch Scrabble màu ngà (`L-E-X-I`) nổi 3D xuyên bởi dải highlight màu bạc hà `#34D399` | `Ô CHỮ · 3×3 → 9×9` |

*(Gợi ý triển khai cho Minh: dùng trực tiếp `<svg viewBox="0 0 240 86" preserveAspectRatio="xMidYMid slice">` lồng trong `.game-card-banner`, mỗi ảnh chỉ ~5–8 thẻ `<polygon>/<circle>/<rect>`, tổng cả 4 bìa < 2KB).*

---

### 2.3. Game #1 — `ECHO SURVIVOR` (Canvas: Deep Indigo Arcade & Vibrant Gem)

Thoát hoàn toàn khỏi nền đen lạnh AI; giữ nguyên bố cục 9:16 + vùng an toàn 1 ngón tay, nâng cấp bảng màu sang **Chàm Hoàng Hôn & Đá Năng Lượng**:

- **Nền sân đấu (Deep Indigo Depth):**
  - Fill nền: Radial Gradient từ tâm `(W/2, H*0.42)` màu `#26235E` tỏa ra rìa `#151336` (ấm và sâu hơn hẳn `#0B0F19`).
  - Lưới tọa độ tinh tế: ô `48px` màu `rgba(199, 210, 254, 0.08)`, giao điểm có chấm sao mảnh `r = 1.2px` màu `rgba(254, 243, 199, 0.22)` (trôi cực chậm tạo cảm giác phi thuyền bay qua không gian).
- **Nhân vật chính (Shuttle Craft):**
  - Hình tàu con thoi mũi nhọn: thân `#FFFDF8` (trắng ngà), viền `#38BDF8` (`2px`), buồng lái hình thoi nhỏ `#0284C7`, 2 cánh đuôi `#FB7185`.
  - Lửa phản lực sau đuôi: tam giác nhỏ nhấp nháy độ dài theo tốc độ (`#F59E0B` ngoài, `#FEF08A` lõi).
- **3 Loại Quái Đa Sắc Có Viền Trắng Sắc Nét (High-Readability Arcade):**
  - Tất cả quái đều vẽ **viền ngoài trắng kem `#FFFDF8` dày `1.8px`** (không cần `shadowBlur` nặng!) giúp cực kỳ nổi trên nền chàm và phân biệt tốt cho người mù màu:
    1. **Swarm (Tròn, `r = 11px`):** Fill `#FB7185` (hồng san hô rực), lõi `#FFE4E6`.
    2. **Dasher (Tam giác nhọn, `r = 14px`):** Fill `#FBBF24` (vàng rực), vạch chữ V `#92400E`, tia ngắm laser `rgba(251, 191, 36, 0.72)`.
    3. **Brute (Hình thoi viền kép, `r = 20px`):** Fill `#C084FC` (tím phong lan sáng), viền ngoài `#FFFDF8` `2px`, hình thoi lõi `#581C87`.
- **3 Vòng Beacon Đá Năng Lượng (Energy Relics):**
  - Vẽ dạng **lục giác bo góc (hoặc tròn viền tinh thể 2 lớp)** bán kính `44px`:
    - Nền bên trong: `#1B1745` (`alpha 0.94`) để chữ `#FFFFFF` đạt tương phản `> 14:1`.
    - Viền ngoài: `#67E8F9` (`lineWidth: 2.5`) kèm 4 đỉnh chấm sáng `#FEF08A` xoay chậm `0.4 rad/s`.
    - Đạp đúng: phát nổ sóng `#34D399` + vòng phụ `#FDE047` + 20 mảnh pha lê hình thoi nhỏ; Đạp sai: lắc trục X `4px/160ms` + viền đỏ `#FB7185`.
- **HUD Pill Nổi 3D:** Các hộp HP / Wave / Gold và Vocab Card phía trên dùng nền `#FFFDF8` (Day) hoặc `#242131` (Dusk) viền đáy cứng `3px` màu `#120F2E`, bo tròn pill rõ ràng thay vì khung mờ nhạt.

---

### 2.4. Game #2 — `FLASH BLITZ 60s` (Game Show Phản Xạ & Fever Mode x2)

- **Thẻ câu hỏi trung tâm:** Nền `var(--bg-card)`, viền `2.5px solid var(--border-warm)`, đáy 3D `6px`, từ vựng lớn `32px bold`, nút Loa 3D đặt cạnh.
- **Thanh thời gian 60s (Energy Timer Bar):** Cao `12px`, bo tròn, màu đổi theo mức giây còn lại:
  - `60s → 31s`: `#16A36E` (Xanh ngọc)
  - `30s → 16s`: `#F59E0B` (Hổ phách)
  - `15s → 0s`: `#E11D48` (Đỏ san hô + nhấp nháy nhẹ `pulse 0.6s`)
- **4 Nút Đáp Án 3D Có Badge Phím `1–4` Phân Biệt Màu:**
  Thân nút giữ nền sạch `var(--bg-card)` để chữ đọc siêu nhanh, còn **khối huy hiệu số phím bên trái (`32×32px`, bo `9px`)** và dải nhấn trái mang 4 màu Game Show rõ rệt:
  - **Phím `1`:** Badge `#0D9488` (Ngọc biển), chữ `#FFFFFF`
  - **Phím `2`:** Badge `#2563EB` (Xanh dương), chữ `#FFFFFF`
  - **Phím `3`:** Badge `#D97706` (Cam hổ phách), chữ `#FFFFFF`
  - **Phím `4`:** Badge `#7C3AED` (Tím điện), chữ `#FFFFFF`
  - Khi chọn Đúng: toàn nút đổi nền `#16A36E`, đáy `#0E754E`, chữ `#FFFFFF` + nhảy `scale(1.03)`. Khi chọn Sai: đổi `#E11D48` + rung ngang `shakeX 180ms`.
- **Hiệu ứng FEVER MODE x2 (`streak >= 5`):**
```css
.blitz-stage.is-fever {
  border: 3px solid #F59E0B;
  background: linear-gradient(180deg, rgba(254, 243, 199, 0.55) 0%, transparent 45%);
  box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.25), 0 10px 26px rgba(234, 88, 12, 0.22);
  animation: feverGlow 900ms ease-in-out infinite alternate;
}
[data-theme="dusk"] .blitz-stage.is-fever {
  background: linear-gradient(180deg, rgba(245, 158, 11, 0.18) 0%, transparent 50%);
}
.fever-badge {
  background: linear-gradient(90deg, #EA580C, #F59E0B);
  color: #FFFFFF;
  font-weight: 900;
  padding: 4px 12px;
  border-radius: 999px;
  box-shadow: 0 3px 0 #9A3412;
  animation: feverPop 450ms ease-in-out infinite alternate;
}
@keyframes feverGlow { from { border-color: #F59E0B; } to { border-color: #F25C3B; } }
@keyframes feverPop  { from { transform: scale(1) rotate(-2deg); } to { transform: scale(1.07) rotate(2deg); } }
```

---

### 2.5. Game #3 — `NITRO LEXICON` (Canvas: Sunset Canyon Hill Climb)

Thứ tự vẽ 6 lớp Canvas (từ xa đến gần) giúp tạo chiều sâu điện ảnh ở 60 FPS mà **không cần bất kỳ file ảnh nào**:

| Lớp | Thành phần | Hệ số Parallax | Công thức màu & hình học vẽ Canvas 2D |
| :--- | :--- | :--- | :--- |
| **L1** | **Bầu trời Hoàng Hôn** | `0×` | `createLinearGradient(0, 0, 0, H * 0.72)`:<br>`0.00 → #3B1D5E` (tím hoàng hôn)<br>`0.38 → #B83B5E` (hồng mận)<br>`0.72 → #F08A5D` (cam san hô)<br>`1.00 → #F9D56E` (vàng đào chân trời) |
| **L2** | **Mặt trời & Mây dải** | `0.06×` | • Mặt trời đặt tại `(W * 0.72, H * 0.34)`, `r = 56px`, gradient dọc `#FFF3B0 → #FF8C42`. Vẽ 3 vạch cắt ngang nền trời mảnh (`2px, 3px, 4px`) ở nửa dưới đĩa mặt trời tạo nét retro-warm.<br>• 3–4 dải mây viên thuốc bo tròn `rgba(255, 245, 225, 0.28)` trôi trái nhẹ. |
| **L3a** | **Dãy núi hẻm xa** | `0.18×` | Đường gấp khúc cao nguyên (mesa/canyon) fill `#5B2C6F`, viền đỉnh mảnh `1.5px` `rgba(253, 186, 116, 0.40)`. |
| **L3b** | **Đồi gần & Rừng thông** | `0.42×` | Đường đồi uốn sóng mượt fill `#3D1F47`; đặt cụm 2–3 cây thông hình học (2 tam giác chồng nhau cao `22–34px`, fill `#2A1434`) dọc theo sườn đồi bằng tọa độ `(x - scroll * 0.42) % (W + 120)`. |
| **L4** | **Mặt đường đua & Đất đồi** | `1.0×` | • **Thân đất hẻm núi:** `#8D493A`, thêm dải tầng đất dưới `#6E352A` và các tảng đá hình thang nhỏ `#A65D49`.<br>• **Lề đường ấm:** dải dày `5px` màu `#E08E45`.<br>• **Mặt đường nhựa ấm (`thickness 16px`):** `#2E293A`, giữa đường có vạch tốc độ đứt đoạn `#FDE047` (`dash [18, 16]`, dịch chuyển theo `scroll`). |
| **L5** | **Ngã rẽ: Cầu Trên & Đường Dưới** | `1.0×` | • **Cầu Trên (Upper Bridge):** Trụ cầu xám `#475569`, dầm cầu `#15803D`, mặt cầu `#2E293A`. **Biển báo nổi:** hình chữ nhật bo góc `8px`, nền `#16A34A`, viền trắng `#FFFFFF` `2px`, đáy 3D `#0F6B30`, chữ trắng đậm `#FFFFFF` + mũi tên `▲`.<br>• **Đường Dưới (Lower Canyon):** **Biển báo nổi:** nền `#EA580C`, viền trắng `#FFFFFF` `2px`, đáy 3D `#9A3412`, chữ trắng đậm `#FFFFFF` + mũi tên `▼`. |
| **L6** | **Xe Rally & VFX Nitro** | Gắn xe | • **Xe Rally Đỏ Cam:** thân hình thang thể thao `#EF4444` (viền `#991B1B`), sọc đua ngang `#FACC15`, mui trắng kem `#FFFDF8`, kính nghiêng `#38BDF8`, đuôi cánh gió nhỏ `#1D1B2E`.<br>• **2 Bánh xe:** lốp `#1E1B2E`, mâm tròn `#F8FAFC` có 2 nan chữ thập quay theo `wheelAngle`.<br>• **Khói ống xả thường:** hạt tròn `rgba(255, 245, 230, 0.48)`, `r: 4 → 12px`, bay lùi & mờ dần.<br>• **Tia lửa Nitro (trúng đáp án / boost):** 2 lớp hình giọt nước/tam giác nhọn sau ống xả — ngoài `#F59E0B`, giữa `#38BDF8`, lõi `#FFFFFF`, cộng `6–8` vạch speed-lines trắng mờ `rgba(255,255,255,0.45)` lướt ngang màn hình! |

---

### 2.6. Game #4 — `WORD GRID` (`3×3 / 4×4 / 9×9` Canvas: Tactile Ivory Scrabble Tiles)

Lột xác từ bảng lưới tối đơn điệu sang **Bàn Cờ Ô Chữ Scrabble Nổi 3D** cực kỳ dễ đọc ngay cả ở kích thước `9×9`:

- **Khung & Mặt Bàn Cờ:**
  - Khung viền ngoài (gỗ óc chó ấm): `#5C3A21` (viền trong vát sáng `#7C5030`, đáy 3D `#3D2514`), bo góc `16px`, padding `10px`.
  - Nền bàn nỉ xanh lục trầm: `#1C4532` (ở chế độ `dusk`: `#153326`), tạo độ tương phản cực cao để các viên gạch ngà nổi bật lên.
- **Công thức vẽ Viên Gạch Chữ Nổi 3D (Tactile Ivory Tile):**
  Cho mỗi ô kích thước `cellSize`, khoảng cách `gap = Math.max(3, Math.round(cellSize * 0.08))`, kích thước gạch `tile = cellSize - gap`, độ dày đế 3D `depth = Math.max(2.5, Math.round(tile * 0.09))`, bo góc `r = Math.max(4, Math.round(tile * 0.16))`:
  1. **Vẽ đế 3D bên dưới:** `roundRect(x, y + depth, tile, tile - depth, r)` → fill `#D6C7A9` (hoặc `#C9B48B` khi hover/đang kéo).
  2. **Vẽ mặt gạch ngà:** `roundRect(x, y + pressOffset, tile, tile - depth, r)` → fill `#FFFBF0` (`pressOffset = 1.5px` khi ô đang được người chơi kéo chọn, đổi fill mặt sang `#FEF08A`).
  3. **Vẽ viền bóng sáng mép trên:** đường mảnh `1px` màu `#FFFFFF` dọc cạnh trên mặt gạch để tạo cảm giác gạch nhựa/ngà thật.
  4. **Vẽ dải Highlight của các từ đã tìm thấy (Layer nằm GIỮA mặt gạch và chữ cái!):**
     Vẽ 1 đoạn thẳng từ tâm ô đầu tới tâm ô cuối với `ctx.lineCap = 'round'`, `ctx.lineWidth = tile * 0.72`, `ctx.globalAlpha = 0.48` bằng màu riêng của từ đó.
     *(Khi đang kéo chưa thả tay: vẽ dải chọn màu `#FACC15` với `alpha = 0.42`).*
  5. **Vẽ chữ cái trên cùng (`globalAlpha = 1.0`):**
     - Màu mực: `#1D1B2E` (đậm, sắc nét hoàn hảo trên nền gạch ngà lẫn mọi màu highlight!).
     - Cỡ chữ: `fontSize = Math.max(15, Math.round(tile * 0.56))`, `font = "800 " + fontSize + "px system-ui, sans-serif"`, `textAlign = 'center'`, `textBaseline = 'middle'`.
     - Kiểm chứng bảng **`9×9`** trên màn dọc `390px`: `cellSize ≈ 39px`, `tile ≈ 36px`, `fontSize ≈ 20px` — to, thoáng, không bao giờ dính chữ!

- **Bảng 6 Màu Bút Highlight Riêng Cho Từng Từ Tìm Đúng (Xoay vòng `index % 6`):**

| STT | Tên màu Highlight | Màu dải băng trên Canvas (`ribbon`) | Màu viền / Chip danh sách từ (`chipBorder`) | Nền chip đã tìm (`chipBg`) |
| :--- | :--- | :--- | :--- | :--- |
| **0** | **Bạc hà (Mint)** | `#34D399` | `#059669` | `#D1FAE5` |
| **1** | **San hô (Coral)** | `#FB7185` | `#E11D48` | `#FFE4E6` |
| **2** | **Vàng nắng (Sunbeam)** | `#FBBF24` | `#D97706` | `#FEF3C7` |
| **3** | **Xanh trời (Sky)** | `#38BDF8` | `#0284C7` | `#E0F2FE` |
| **4** | **Tím hoa cà (Lilac)** | `#C084FC` | `#9333EA` | `#F3E8FF` |
| **5** | **Đào tươi (Peach)** | `#FB923C` | `#EA580C` | `#FFEDD5` |

---

## 3. Bộ Hằng Số Canvas Sẵn Dùng Cho Minh (`UI_V4_CANVAS_THEME`)

```js
export const UI_V4_CANVAS_THEME = {
  cefr: {
    A1: { main: '#16A34A', ledge: '#0F7636', soft: '#DCFCE7' },
    A2: { main: '#0D9488', ledge: '#0F6B64', soft: '#CCFBF1' },
    B1: { main: '#D97706', ledge: '#A15204', soft: '#FEF3C7' },
    B2: { main: '#EA580C', ledge: '#B43E07', soft: '#FFEDD5' },
    C1: { main: '#4F46E5', ledge: '#3730A3', soft: '#E0E7FF' },
    C2: { main: '#9D174D', ledge: '#6B0F34', soft: '#FCE7F3', gold: '#EAB308' },
  },
  echoSurvivor: {
    bgCenter: '#26235E',
    bgEdge: '#151336',
    gridLine: 'rgba(199, 210, 254, 0.08)',
    starDot: 'rgba(254, 243, 199, 0.22)',
    playerBody: '#FFFDF8',
    playerStroke: '#38BDF8',
    playerCockpit: '#0284C7',
    playerWing: '#FB7185',
    thrusterOuter: '#F59E0B',
    thrusterCore: '#FEF08A',
    enemyOutline: '#FFFDF8',
    swarmFill: '#FB7185',
    dasherFill: '#FBBF24',
    bruteFill: '#C084FC',
    beaconBg: 'rgba(27, 23, 69, 0.94)',
    beaconStroke: '#67E8F9',
    beaconGemDot: '#FEF08A',
    beaconCorrect: '#34D399',
    beaconWrong: '#FB7185',
  },
  nitroLexicon: {
    skyStops: ['#3B1D5E', '#B83B5E', '#F08A5D', '#F9D56E'],
    sunTop: '#FFF3B0',
    sunBottom: '#FF8C42',
    cloud: 'rgba(255, 245, 225, 0.28)',
    mountainFar: '#5B2C6F',
    mountainRim: 'rgba(253, 186, 116, 0.40)',
    hillNear: '#3D1F47',
    pineTree: '#2A1434',
    soilTop: '#8D493A',
    soilDeep: '#6E352A',
    roadShoulder: '#E08E45',
    roadAsphalt: '#2E293A',
    roadDash: '#FDE047',
    upperSignBg: '#16A34A',
    upperSignLedge: '#0F6B30',
    lowerSignBg: '#EA580C',
    lowerSignLedge: '#9A3412',
    carBody: '#EF4444',
    carRoof: '#FFFDF8',
    carStripe: '#FACC15',
    carGlass: '#38BDF8',
    wheelTire: '#1E1B2E',
    wheelRim: '#F8FAFC',
    exhaustSmoke: 'rgba(255, 245, 230, 0.48)',
    nitroOuter: '#F59E0B',
    nitroMid: '#38BDF8',
    nitroCore: '#FFFFFF',
  },
  wordGrid: {
    frameWood: '#5C3A21',
    frameBevel: '#7C5030',
    frameShadow: '#3D2514',
    boardFeltDay: '#1C4532',
    boardFeltDusk: '#153326',
    tileFace: '#FFFBF0',
    tileLedge: '#D6C7A9',
    tileActiveFace: '#FEF08A',
    tileActiveLedge: '#CA8A04',
    tileInk: '#1D1B2E',
    dragRibbon: 'rgba(250, 204, 21, 0.42)',
    highlights: [
      { name: 'mint',    ribbon: '#34D399', border: '#059669', chipBg: '#D1FAE5' },
      { name: 'coral',   ribbon: '#FB7185', border: '#E11D48', chipBg: '#FFE4E6' },
      { name: 'sunbeam', ribbon: '#FBBF24', border: '#D97706', chipBg: '#FEF3C7' },
      { name: 'sky',     ribbon: '#38BDF8', border: '#0284C7', chipBg: '#E0F2FE' },
      { name: 'lilac',   ribbon: '#C084FC', border: '#9333EA', chipBg: '#F3E8FF' },
      { name: 'peach',   ribbon: '#FB923C', border: '#EA580C', chipBg: '#FFEDD5' },
    ],
  },
  confettiColors: ['#16A34A', '#F59E0B', '#F25C3B', '#38BDF8', '#C084FC', '#FDE047'],
};
```

---

## 4. Checklist Kiểm Tra Khi Minh Áp Dụng (Gửi Linh QA đối chiếu)
1. **Không đổi bất kỳ DOM ID nào của v3.0** — chỉ thêm `data-theme`, `data-cefr`, class `.btn-tactile`, cấu trúc lật thẻ 3D và thay bảng màu/render Canvas.
2. **Độ tương phản chữ:** Mọi chữ chính trên cả `day` (`#1D1B2E` trên `#FFFDF8`) và `dusk` (`#FAF5EB` trên `#242131`) đều đạt `> 13:1`; trên `Word Grid 9×9`, dải highlight vẽ **dưới** lớp chữ đen `#1D1B2E` nên không bao giờ làm mờ chữ.
3. **Chính sách CH Play 13+:** Không dùng nét vẽ hoạt hình trẻ em; linh vật Lexi dùng hình học Origami sắc cạnh; hiệu ứng nhấn nút & Confetti tiết chế, gọn gàng.
4. **Hiệu năng 60 FPS & 100% Offline:** Tuyệt đối không dùng `ctx.shadowBlur` trên nhiều thực thể Canvas; không gọi Google Fonts hay URL ảnh ngoài; toàn bộ SVG nhúng nội tuyến < 3.5 KB.
