# Design Decisions — FITCUP Esports

> **Mục đích:** Ghi nhận các quyết định thiết kế: giữ/sửa/loại bỏ gợi ý từ skill `ui-ux-pro-max`, đối chiếu với nhận diện thật của giải (2 ảnh mẫu FIT CUP S3 + Đại hội Thể thao toàn quốc).

---

## 1. MÀU SẮC — THAY ĐỔI LỚN

### ❌ LOẠI BỎ: Neon purple #7C3AED làm primary
**Lý do:** Skill gợi ý tông tím (Neon purple + rose action) — đây chính xác là "gradient tím-hồng kiểu AI" mà yêu cầu tuyệt đối tránh. Hai ảnh mẫu cho thấy:
- **FIT CUP S3:** Tông tối (#08060A) + cam/amber (#FF8C00 → #FFB800) + đỏ + xanh dương
- **Đại hội Thể thao:** Xanh dương đậm + đỏ + trắng/vàng

### ✅ THAY THẾ: Hệ màu tuỳ biến theo giải (CSS variables)
| Token | FIT CUP S3 (mặc định) | Mô tả |
|-------|------------------------|-------|
| `--color-primary` | `#FF8C00` | Cam chủ đạo (amber/orange) |
| `--color-primary-light` | `#FFB800` | Cam sáng (highlight, hover) |
| `--color-on-primary` | `#000000` | Chữ trên nền cam |
| `--color-secondary` | `#2B82FF` | Xanh dương (đội Blue, thông tin) |
| `--color-accent` | `#FF343F` | Đỏ (đội Red, cảnh báo, CTA) |
| `--color-on-accent` | `#FFFFFF` | Chữ trên nền đỏ |
| `--color-background` | `#08060A` | Nền tối cực đậm |
| `--color-surface` | `#120E14` | Nền card/panel |
| `--color-surface-elevated` | `#1A1520` | Nền card nâng cao |
| `--color-foreground` | `#E8E4EC` | Chữ chính |
| `--color-muted` | `#1E1A24` | Nền muted |
| `--color-muted-foreground` | `#8A8494` | Chữ phụ |
| `--color-border` | `rgba(255,255,255,0.11)` | Viền mỏng |
| `--color-border-accent` | `rgba(255,140,0,0.4)` | Viền nhấn cam |
| `--color-destructive` | `#EF4444` | Lỗi/xoá |
| `--color-success` | `#22C55E` | Thành công |
| `--color-team-blue` | `#2B82FF` | Đội A (Blue side) |
| `--color-team-red` | `#FF343F` | Đội B (Red side) |
| `--color-ring` | `#FF8C00` | Focus ring |

**Ghi chú:** Toàn bộ màu này lấy từ nhận diện thật (ảnh ban/pick FIT CUP, hud-neon-ember, hud-team-blue/red trong index.css hiện có). Hệ thống theme đã có sẵn trong `themeStore.ts` cho phép đổi màu cho từng giải.

---

## 2. TYPOGRAPHY — GIỮ CÓ ĐIỀU CHỈNH

### ✅ GIỮ: Russo One (tiêu đề) + Chakra Petch (nội dung)
**Lý do:** Phù hợp mood esports/gaming, đậm, có tính cạnh tranh. Skill khớp đúng loại dự án.

### ⚠️ KIỂM TRA CẦN LÀM:
1. **Tiếng Việt:** Russo One và Chakra Petch cần kiểm tra hiển thị dấu tiếng Việt (ă, â, ê, ô, ơ, ư, đ). Nếu thiếu ký tự → fallback `'Be Vietnam Pro', sans-serif` (Google Font hỗ trợ tiếng Việt tốt).
2. **tabular-nums:** Chakra Petch hỗ trợ `font-variant-numeric: tabular-nums` → dùng cho bảng điểm, timer, số liệu.
3. **Font scale (overlay):**
   - H1 (tên giải): 48px, Russo One, uppercase, tracking +2px
   - H2 (tên đội): 32-36px, Russo One
   - Số liệu (tỉ số, timer): 56-72px, Russo One, tabular-nums
   - Body: 16-18px, Chakra Petch 400
   - Label: 11-12px, Chakra Petch 500, uppercase, tracking +1.5px

---

## 3. STYLE — THAY ĐỔI

### ❌ LOẠI BỎ: "3D & Hyperrealism" / WebGL / Three.js
**Lý do:** Dự án là công cụ esports broadcast, không phải showcase sản phẩm 3D. Overlay cần nhẹ, chạy 60fps trong OBS Browser Source. WebGL/Three.js là overkill và gây tải.

### ❌ LOẠI BỎ: Glassmorphism lạm dụng, bo góc tròn lớn
**Lý do:** Yêu cầu rõ ràng. Dùng chamfer (vát góc) thay vì border-radius lớn — giống ngôn ngữ hình học các giải esports chuyên nghiệp (VCT, LEC, Worlds).

### ✅ THAY THẾ: "Broadcast Esports HUD"
- Nền tối cực đậm + gradient subtle (đã có: `hud-panel`, `fc-carbon-surface`)
- Khung vát góc chamfer (đã có: `fc-chamfer-sm/md/tr/tl`)
- Vạch kẻ tactical mảnh (đã có: `fc-tactical-hatch`)
- Neon glow **có kiểm soát** trên viền (team blue/red, gold highlight) — KHÔNG lan toả quá đà
- Box-shadow sâu, nhiều lớp (đã có trong `hud-team-blue/red`, `hud-neon-gold/ember`)
- **border-radius:** tối đa 6px cho control UI, 2-4px cho overlay panel, 0 cho chamfer elements

---

## 4. EFFECTS & MOTION — ĐIỀU CHỈNH

### ✅ GIỮ: Stagger list animation (back.out(1.4))
**Lý do:** Phù hợp cho control panels khi load danh sách tướng/map. Dùng Framer Motion (đã có trong deps) thay vì GSAP.

### ❌ LOẠI BỎ: Page Transition overlay full-screen
**Lý do:** Control app SPA chuyển tab, không cần transition cinematic kiểu marketing page.

### ✅ THÊM (theo yêu cầu overlay):
- Overlay transitions: 300-500ms, ease-out
- Scale-in cho elements xuất hiện: `scale(0.92) → scale(1)`, 400ms
- Slide-in cho lower-third/scorebug: `translateX(-100%) → translateX(0)`, 500ms
- Number roll cho tỉ số/timer: countUp animation
- `prefers-reduced-motion: reduce` → skip toàn bộ, hiện final state

---

## 5. COMPONENT SPECS — ĐIỀU CHỈNH

### ❌ LOẠI BỎ: Card hover translateY(-2px)
**Lý do:** "Layout-shifting hovers" nằm trong anti-pattern của chính skill. Card control không cần bay lên.

### ❌ LOẠI BỎ: Modal background white, border-radius 16px
**Lý do:** Dark theme toàn bộ. Modal dùng `--color-surface-elevated` + `border-radius: 6px` + viền accent mỏng.

### ❌ LOẠI BỎ: Input border #E2E8F0 (trắng sáng)
**Lý do:** Dark theme. Input dùng `--color-muted` background + `--color-border` viền.

### ✅ GIỮ: cursor-pointer, focus ring visible, transition 200ms

---

## 6. ANTI-PATTERNS — BỔ SUNG THÊM

Ngoài danh sách của skill, **tuyệt đối tránh** (theo yêu cầu §1):
- ❌ Gradient tím-hồng "kiểu AI" → Dùng cam/amber + dark gradient
- ❌ Neon lòe loẹt, glow quá đà → Glow chỉ 1 lớp, opacity ≤ 0.3
- ❌ Glassmorphism lạm dụng → `.glass` class chỉ dùng cho overlay HUD khi thật cần
- ❌ Bo góc tròn lớn (>8px) → Chamfer hoặc 2-6px
- ❌ Bóng đổ nặng → Dùng bóng nhiều lớp nhẹ (đã có trong hud-panel)
- ❌ Emoji làm icon → Lucide React hoặc inline SVG
- ❌ Card trắng trên nền tối kiểu template → Card dùng `--color-surface`
- ❌ Ảnh minh hoạ tự tạo / Lorem ipsum → Dùng dữ liệu thật
- ❌ Chữ/logo/comment ám chỉ AI → Không có "AI", "Generated by", sparkle ✨
- ❌ Pulsing elements không ngừng → `hud-subtle-pulse` chỉ cho active state, dừng sau 3 chu kỳ

---

## 7. ICON SET

### ✅ QUYẾT ĐỊNH: Lucide React (`lucide-react`)
**Lý do:** Lightweight, consistent stroke width (2px mặc định), tree-shakeable, hỗ trợ React, có đủ icon cho esports dashboard (Trophy, Swords, Shield, Users, Timer, Settings, Monitor, Copy, ExternalLink...).
- Size: 16px (inline), 20px (button), 24px (nav)
- Stroke width: 2px (control), 1.5px (overlay nếu cần mảnh hơn)

---

## 8. SPACING & GRID

### ✅ GIỮ: 8px grid base (skill output khớp)
- Control: Density 8/10 (dashboard dense) — `--space-sm: 8px` gap
- Public: Density 5/10 (thoáng hơn) — `--space-md: 16px` gap  
- Overlay: Cố định 1920×1080, khoảng cách tính bằng px tuyệt đối, safe zone 5% (96px × 54px)

---

## Tóm tắt thay đổi so với skill output

| Hạng mục | Skill gợi ý | Quyết định FITCUP |
|----------|-------------|-------------------|
| Primary color | #7C3AED (tím) | #FF8C00 (cam amber) |
| Accent color | #F43F5E (hồng đỏ) | #FF343F (đỏ esports) |
| Background | #0F0F23 | #08060A (tối hơn) |
| Card bg | #1E1C35 (tím xám) | #120E14 (đen ấm) |
| Border | #4C1D95 (tím đậm) | rgba(255,255,255,0.11) |
| Style | 3D & Hyperrealism | Broadcast Esports HUD |
| Effects | WebGL/Three.js | CSS transitions + Framer Motion |
| Border radius | 8-16px | 2-6px + chamfer |
| Modal bg | white | --color-surface-elevated |
| Font | ✅ Giữ nguyên | Russo One + Chakra Petch |
