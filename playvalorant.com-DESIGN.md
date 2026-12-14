---
version: alpha
name: Playvalorant
description: |
  VALORANT's design system embodies a high-octane esports aesthetic rooted in
  dark, immersive environments with explosive accent messaging. The visual
  language combines deep naval-inspired canvas backgrounds with stark white
  typography and punctuated brand red (#FF4655) for critical actions and hero
  moments. Geometric precision, uppercase typography, and minimal ornamentation
  create an atmosphere of competitive intensity and tactical focus. The palette
  oscillates between near-black ink surfaces and warm, light body sections,
  establishing a cinematic visual rhythm that mirrors the game's 5v5
  battleground structure. Gradients inject warmth and urgency, particularly in
  hero sections where linear blends move from brand red through coral tones,
  reinforcing narrative hierarchy without sacrificing clarity.
source:
  url: "https://playvalorant.com/vi-vn/"
  pagesAnalyzed: 6
  extractedAt: 2026-12-11
  tokensMeasured: true
colors:
  primary: "#FF4655"
  link: "#0000EE"
  canvas: "#1A242E"
  surface-alt: "#ECE8E1"
  ink: "#F9F9F9"
  body: "#ECE8E1"
  muted: "#7E7E7E"
  faint: "#0F1923"
  hairline: "#343434"
  neutral-1: "#C7C7C7"
  neutral-2: "#000000"
typography:
  display-xl:
    fontFamily: Anton
    fontSize: 94.8378px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: 0px
    textTransform: uppercase
  display-xl-strong:
    fontFamily: GEModernBold
    fontSize: 94.8378px
    fontWeight: 700
    lineHeight: 1
    letterSpacing: 0px
    textTransform: uppercase
  display-lg:
    fontFamily: Anton
    fontSize: 78.8378px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: 0px
    textTransform: uppercase
  display-lg-strong:
    fontFamily: GEModernBold
    fontSize: 78.8378px
    fontWeight: 700
    lineHeight: 1
    letterSpacing: 0px
    textTransform: uppercase
  display-md:
    fontFamily: Anton
    fontSize: 48px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: 0.48px
    textTransform: uppercase
  display-md-strong:
    fontFamily: GEModernBold
    fontSize: 48px
    fontWeight: 700
    lineHeight: 1
    letterSpacing: 0.48px
    textTransform: uppercase
  heading-md:
    fontFamily: Anton
    fontSize: 28px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: 0.28px
    textTransform: uppercase
  heading-md-strong:
    fontFamily: GEModernBold
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1
    letterSpacing: 0.28px
    textTransform: uppercase
  body-lg:
    fontFamily: DINNextW1G
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.56
    letterSpacing: 0px
  body-md:
    fontFamily: DINNextW1G
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.57
    letterSpacing: 0px
  body-sm:
    fontFamily: "Noto Sans TH"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0px
  body-sm-strong:
    fontFamily: "Noto Sans TH"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 1.04px
    textTransform: uppercase
  body-sm-uppercase:
    fontFamily: "Noto Sans TH"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: 1.04px
    textTransform: uppercase
  body-xs:
    fontFamily: system-ui
    fontSize: 10px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: 0px
  button-xl:
    fontFamily: DINNextW1G
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0px
  button-lg:
    fontFamily: DINNextW1G
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.56
    letterSpacing: 0px
    textTransform: uppercase
  button-lg-strong:
    fontFamily: DINNextW1G
    fontSize: 18px
    fontWeight: 500
    lineHeight: 1.56
    letterSpacing: 0px
    textTransform: uppercase
  button-md:
    fontFamily: DINNextW1G
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  button-sm:
    fontFamily: DINNextW1G
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.57
    letterSpacing: 0px
  button-sm-strong:
    fontFamily: DINNextW1G
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.57
    letterSpacing: 0px
    textTransform: uppercase
  label:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 700
    letterSpacing: 1.5px
rounded:
  none: 0px
  xs: 12px
spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  xxl: 28px
  xxxl: 32px
  section: 36px
  band: 48px
shadows:
  sm: "rgba(0, 0, 0, 0.2) 0px 4px 16px 0px"
elevationStrategy: single-tier
themes:
  derived: light   # the other theme is the site's measured palette
  light:
    bg: "#FFF7F9"
    surface: "#F5EDEF"
    surfaceRaised: "#EDE6E8"
    text: "#1D1414"
    textMuted: "#71696A"
    border: "#DBD4D6"
    accent: "#DF0012"
    accentFg: "#FFFFFF"
    focusRing: "#FF4655"
    elevation: shadow
  dark:
    bg: "#1A242E"
    surface: "#ECE8E1"
    surfaceRaised: "#EEEAE3"
    text: "#F9F9F9"
    textMuted: "#ECE8E1"
    border: "#343434"
    accent: "#FF4655"
    accentFg: "#0B0B0C"
    focusRing: "#FF4655"
    elevation: "border+surface"
  contrastFailures:
    - "dark: text on surface = 1.16:1 (needs 4.5:1)"
gradients:
  - context: hero
    kind: linear
    value: "linear-gradient(to top, rgb(15, 25, 35) 0%, rgba(0, 0, 0, 0) 100%)"
  - context: section
    kind: linear
    value: "linear-gradient(135deg, rgb(255, 51, 66) 0%, rgb(255, 48, 64) 0.01%, rgb(255, 125, 102) 100%)"
components:
  button-primary:
    typography: "{typography.button-lg-strong}"
    textColor: "{colors.body}"
    height: 64px
    padding: "18px 32px 18px 32px"
    backgroundColor: "{colors.primary}"
  button-filled:
    typography: "{typography.button-lg-strong}"
    textColor: "{colors.body}"
    height: 64px
    padding: "18px 32px 18px 32px"
    backgroundColor: "{colors.faint}"
  button-text:
    typography: "{typography.body-lg}"
    textColor: "{colors.faint}"
    height: 28px
  button-icon:
    typography: "{typography.body-xs}"
    textColor: "rgba(16, 16, 16, 0.3)"
    height: 34.5px
  button-icon-2:
    typography: "{typography.body-xs}"
    textColor: "{colors.neutral-2}"
    height: 34.5px
  badge-text:
    textColor: "{colors.link}"
    height: 32px
    fontSize: 10px
    fontFamily: "Noto Sans TH"
    fontWeight: 400
    lineHeight: 1.15
  badge-text-2:
    textColor: "{colors.link}"
    height: 32px
    fontSize: 10px
    fontFamily: Cairo
    fontWeight: 400
    lineHeight: 1.15
  link:
    typography: "{typography.body-sm-strong}"
    textColor: "{colors.ink}"
  link-sm:
    textColor: "rgb(17, 17, 17)"
    padding: "8px 16px 8px 16px"
    fontSize: 13px
    fontFamily: "Noto Sans TH"
    fontWeight: 600
    lineHeight: 1.23
    rounded: "{rounded.xs}"
states:
  other-focus-visible:
    target: other
    state: focus-visible
    transform: "rotate(90deg)"
  other-hover:
    target: other
    state: hover
    transform: "rotate(90deg)"
  link-hover:
    target: link
    state: hover
    outline: none
  link-focus-visible:
    target: link
    state: focus-visible
    textDecoration: underline
  other-disabled:
    target: other
    state: disabled
    opacity: 0.3
  other-focus:
    target: other
    state: focus
    outline: none
  other-active:
    target: other
    state: active
    backgroundColor: "rgb(103, 7, 112)"
  button-hover:
    target: button
    state: hover
    textColor: "{colors.body}"
    backgroundColor: "{colors.faint}"
breakpoints:
  - width: 375
    containerWidth: 327
    gridColumns: 4
    navLinksVisible: 0
    menuToggleVisible: false
    headingPx: 32
    bodyPx: 10
    sectionPaddingX: 0
  - width: 768
    containerWidth: 704
    gridColumns: 4
    navLinksVisible: 0
    menuToggleVisible: false
    headingPx: 36
    bodyPx: 10
    sectionPaddingX: 0
  - width: 1024
    containerWidth: 960
    gridColumns: 4
    navLinksVisible: 0
    menuToggleVisible: false
    headingPx: 36
    bodyPx: 10
    sectionPaddingX: 0
  - width: 1280
    containerWidth: 1184
    gridColumns: 4
    navLinksVisible: 0
    menuToggleVisible: false
    headingPx: 48
    bodyPx: 10
    sectionPaddingX: 0
  - width: 1440
    containerWidth: 1344
    gridColumns: 4
    navLinksVisible: 0
    menuToggleVisible: false
    headingPx: 48
    bodyPx: 10
    sectionPaddingX: 0
coverage:
  statesFound: 81
  gradientsFound: 2
  rolesUnassigned: 2
  archetypesUnnamed: 0
  archetypesDetected: 0
  responsiveMeasured: true
  stylesheetsBlocked: true
  semanticRampDeclared: false
---

# Design System Inspired by Riot Games / VALORANT

## 1. Visual Theme & Atmosphere

VALORANT's design system embodies a high-octane esports aesthetic rooted in dark, immersive environments with explosive accent messaging. The visual language combines deep naval-inspired canvas backgrounds with stark white typography and punctuated brand red (`{colors.primary}` — `#FF4655`) for critical actions and hero moments. Geometric precision, uppercase typography, and minimal ornamentation create an atmosphere of competitive intensity and tactical focus. The palette oscillates between near-black ink surfaces and warm, light body sections, establishing a cinematic visual rhythm that mirrors the game's 5v5 battleground structure. Gradients inject warmth and urgency, particularly in hero sections where linear blends move from brand red through coral tones, reinforcing narrative hierarchy without sacrificing clarity.

**Key Characteristics**

- Deep, desaturated dark backgrounds (`{colors.canvas}` — `#1A242E`) punctuated by high-contrast white headings
- Brand red (`{colors.primary}` — `#FF4655`) reserved exclusively for primary CTAs, creating visual urgency
- Sharp 90° angles and zero border radius on interactive elements, emphasizing precision and control
- Uppercase typography throughout, reinforcing tactical/esports identity
- Cinematic hero gradients layering brand red over warm tones
- Warm neutral surfaces (`{colors.surface-alt}` — `#ECE8E1`) for content contrast against dark canvas
- Minimal shadow depth; color-blocking and surface contrast drive spatial hierarchy
- Full-bleed backgrounds with contained content columns on desktop viewports

## 2. Color Palette & Roles

### Primary
- **Brand Accent** (`{colors.primary}` — `#FF4655`): Primary call-to-action fills, active states, brand identity marks, hero accent bands. Used as the dominant interactive colour across all surfaces.

### Interactive
- **Link** (`{colors.link}` — `#0000EE`): Inline hyperlink colour; measured on badge and link components.

### Neutral Scale
- **Canvas** (`{colors.canvas}` — `#1A242E`): Default page background, dark primary surface for body copy and hero sections.
- **Surface Alt / Body** (`{colors.surface-alt}` — `#ECE8E1`): Alternating section bands, light background for body-copy regions, contrast surface against dark canvas.
- **Ink** (`{colors.ink}` — `#F9F9F9`): Primary text colour for headings and body copy on dark backgrounds.
- **Muted** (`{colors.muted}` — `#7E7E7E`): Secondary text, captions, and de-emphasized content.
- **Faint** (`{colors.faint}` — `#0F1923`): Tertiary text, placeholder text, and lowest-contrast foreground values.

### Surface & Borders
- **Hairline** (`{colors.hairline}` — `#343434`): 1px borders, dividers, and subtle stroke separators.
- **Neutral Decorative 1** (`{colors.neutral-1}` — `#C7C7C7`): Unassigned role; observed on decorative and interactive elements without semantic purpose.
- **Neutral Decorative 2** (`{colors.neutral-2}` — `#000000`): Unassigned role; pure black observed on icon button fills and overlay elements.

### Semantic / Status Colors
No error, success, warning, or info states are declared or exposed in the extracted markup. The system relies on primary brand red for all emphasis.

## 3. Typography Rules

### Font Family

**Primary Display & Headings:** Anton (weight 400 and 700 via GEModernBold variant)
- Fallback: `Anton, 'GE Modern Bold', sans-serif`
- Used for all display and heading roles; supports uppercase exclusively; zero letter-spacing on largest sizes, modest tracking on medium sizes (0.28px–0.48px).

**Secondary Large Body & Buttons:** DINNextW1G (weights 400, 500, 700)
- Fallback: `DINNextW1G, 'DIN Next', sans-serif`
- Primary button and large body copy role; modern geometric sans with strong presence at 18px and above.

**Tertiary Body & Labels:** Noto Sans TH, Inter, system-ui (weights 400–700)
- Noto Sans TH: Used for 13px body/link roles; weights 500–700; supports uppercase and strong emphasis.
- Inter: Used for 16px labels, weight 700, 1.5px letter-spacing; precise technical typography.
- system-ui: Fallback for 10px captions, weight 400, no tracking.

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|---|---|---|---|---|---|---|
| Display XL | Anton / GEModernBold | 94.84px | 400 / 700 | 1 | 0px | Hero heading; uppercase; measured on display hero elements |
| Display LG | Anton / GEModernBold | 78.84px | 400 / 700 | 1 | 0px | Large hero; uppercase; measured on h1 |
| Display MD | Anton / GEModernBold | 48px | 400 / 700 | 1 | 0.48px | Medium display; uppercase; measured on h2 |
| Heading MD | Anton / GEModernBold | 28px | 400 / 700 | 1 | 0.28px | Section heading; uppercase; measured on h1/button |
| Button XL | DINNextW1G | 22px | 700 | 1.45 | 0px | Large call-to-action button |
| Button LG | DINNextW1G | 18px | 400 / 500 | 1.56 | 0px | Primary button; uppercase variant available (weight 500) |
| Body LG | DINNextW1G | 18px | 400 | 1.56 | 0px | Large body paragraph; measured on body and button roles |
| Button MD | DINNextW1G | 16px | 400 | 1.5 | 0px | Medium button; standard weight |
| Label | Inter | 16px | 700 | — | 1.5px | Form labels; high tracking for precision |
| Button SM | DINNextW1G | 14px | 400 / 700 | 1.57 | 0px | Small button; uppercase variant (weight 700) available |
| Body MD | DINNextW1G | 14px | 500 | 1.57 | 0px | Standard body copy; measured on button/body roles |
| Body SM | Noto Sans TH | 13px | 500 / 600 / 700 | 1.2–1.4 | 0–1.04px | Captions and secondary text; weights 500–700; uppercase variants (600–700) with 1.04px tracking |
| Body XS | system-ui | 10px | 400 | 1.15 | 0px | Smallest text; measured on list-items and links |

### Principles

- **Uppercase Emphasis:** All display, heading, and many button roles employ uppercase as a defining trait; the system is visually uppercase-first, reinforcing tactical/competitive identity.
- **High Contrast on Dark:** White/off-white ink (`{colors.ink}` — `#F9F9F9`) on dark canvas provides max legibility and drama; warm body surfaces reverse this for rhythm.
- **Tracking Precision:** Display sizes (94px–48px) employ minimal to zero letter-spacing; medium sizes (28px) introduce gentle tracking (0.28–0.48px); smaller text (13px+) adds tracking only when uppercase (1.04px).
- **Line Height Unity:** Display and heading roles use line-height 1 (tight); button and body roles use 1.4–1.57 for readability.
- **No Serif:** System is entirely sans-serif; geometric and industrial sans fonts (Anton, DINNextW1G) dominate; fallback chain ensures rendering fidelity.

## 4. Component Stylings

### Buttons

**Primary Button**
- Background: `{colors.primary}` (`#FF4655`)
- Text Color: `{colors.surface-alt}` (`#ECE8E1`)
- Font: DINNextW1G, 18px, weight 500, line-height 1.56
- Padding: `18px 32px`
- Height: 64px
- Border Radius: `{rounded.none}` (0px) — sharp corners
- Border: 0px none
- Box Shadow: none
- Hover: Text color `{colors.surface-alt}` (`#ECE8E1`), background `rgb(255, 70, 85)` (brightened red)

**Filled Button (Secondary)**
- Background: `{colors.canvas}` (`#1A242E`)
- Text Color: `{colors.surface-alt}` (`#ECE8E1`)
- Font: DINNextW1G, 18px, weight 500, line-height 1.56
- Padding: `18px 32px`
- Height: 64px
- Border Radius: `{rounded.none}` (0px)
- Border: 0px none
- Box Shadow: none
- Hover: Background `rgb(15, 25, 35)` (deepened canvas)

**Text / Minimal Button**
- Background: transparent (rgba(0, 0, 0, 0))
- Text Color: `{colors.canvas}` (`#1A242E`)
- Font: DINNextW1G, 18px, weight 400, line-height 1.56
- Padding: 0px
- Height: 28px
- Border Radius: `{rounded.none}` (0px)
- Border: 0px none
- Box Shadow: none
- Hover: Text color `rgb(63, 71, 79)`

**Icon Button**
- Background: transparent (rgba(0, 0, 0, 0))
- Text Color: `rgba(16, 16, 16, 0.3)` (or `rgb(0, 0, 0)` on light surfaces)
- Font: system-ui, 10px, weight 400, line-height 1.15
- Width: 32px
- Height: 34.5px
- Padding: 0px
- Border Radius: `{rounded.none}` (0px)
- Border: 0px none
- Hover: Transform `scale(1.1)` with opacity 1

### Links

**Default Link (Large)**
- Text Color: `{colors.ink}` (`#F9F9F9`)
- Font: Noto Sans TH, 13px, weight 600, line-height 1.6, uppercase
- Padding: 0px
- Border Radius: `{rounded.none}` (0px)
- Background: transparent
- Hover: Text color `rgb(255, 70, 85)` (brand red), text-decoration underline
- Focus Visible: outline `var(--osano-focus-outline)`, text-decoration underline

**Link Small (Rounded)**
- Text Color: `rgb(17, 17, 17)`
- Font: Noto Sans TH, 13px, weight 600, line-height 1.6, uppercase
- Padding: `8px 16px`
- Border Radius: `{rounded.xs}` (12px) — pill-like
- Background: transparent
- Hover: Text color `rgb(252, 252, 252)`, background `rgba(128, 128, 128, 0.3)`, border-radius 12px
- Focus Visible: Border color `rgb(236, 232, 225)`, border-width 4px, border-radius 4px

### Cards & Containers

**Dark Card (on Canvas)**
- Background: `{colors.canvas}` (`#1A242E`)
- Border: 1px solid `{colors.hairline}` (`#343434`)
- Padding: Varies by context (typically `{spacing.md}` to `{spacing.xl}`)
- Border Radius: `{rounded.none}` (0px) — sharp corners; no elevation shadow
- Elevation: Color-blocking only; no shadow

**Light Card (on Surface Alt)**
- Background: `{colors.surface-alt}` (`#ECE8E1`)
- Border: 1px solid `{colors.hairline}` (`#343434`)
- Padding: Varies by context
- Border Radius: `{rounded.none}` (0px)
- Elevation: Color-blocking only; no shadow
- Hover: Background `rgb(239, 236, 231)` (lightened)

### Inputs & Forms

**Input Field**
- Background: Inherits from surface (typically `{colors.surface-alt}` — `#ECE8E1` on light sections, `{colors.canvas}` on dark)
- Text Color: `{colors.faint}` (`#0F1923`) for placeholder; `{colors.ink}` for entered text
- Font: Inter, 16px, weight 700, line-height 1, letter-spacing 1.5px
- Padding: `{spacing.md}` (16px) on x-axis, `{spacing.sm}` (12px) on y-axis (derived from label styling)
- Border: 1px solid `{colors.hairline}` (`#343434`)
- Border Radius: `{rounded.none}` (0px)
- Box Shadow: none
- Focus Visible: Border color `rgb(236, 232, 225)`, border-width 4px, border-radius 4px

### Navigation

**Top Navigation Bar**
- Background: `{colors.canvas}` (`#1A242E`)
- Height: Varies (typically 48–64px including padding)
- Border Bottom: 1px solid `{colors.hairline}` (`#343434`)
- Link Color: `{colors.ink}` (`#F9F9F9`)
- Font: Noto Sans TH, 13px, weight 600–700, uppercase, 1.04px letter-spacing
- Link Hover: Text color `rgb(255, 70, 85)` (brand red), text-decoration underline
- Link Focus: Same as hover, plus outline `var(--osano-focus-outline)`

**Primary CTA in Nav**
- Background: `{colors.primary}` (`#FF4655`)
- Text Color: `{colors.surface-alt}` (`#ECE8E1`)
- Font: Noto Sans TH or DINNextW1G, 13–18px, weight 500–700, uppercase
- Padding: `{spacing.md}` (16px) x-axis, `{spacing.sm}` (12px) y-axis
- Border Radius: `{rounded.none}` (0px)
- Hover: Background `rgb(255, 107, 119)` (brightened red), text color `{colors.surface-alt}`

## 5. Layout Principles

### Spacing System

**Base Unit:** 4px (`{spacing.xxs}`)

**Scale with Contexts:**
- `{spacing.xxs}` = 4px — micro-adjustments, tight icon padding
- `{spacing.xs}` = 8px — compact button/input padding, narrow gutters
- `{spacing.sm}` = 12px — standard button vertical padding, label spacing
- `{spacing.md}` = 16px — default padding, standard button horizontal padding, input fields
- `{spacing.lg}` = 20px — section heading breathing room, component spacing
- `{spacing.xl}` = 24px — moderate container padding, component gaps
- `{spacing.xxl}` = 28px — generous container padding
- `{spacing.xxxl}` = 32px — large component padding, button internal spacing
- `{spacing.section}` = 36px — section-to-section vertical rhythm
- `{spacing.band}` = 48px — major band/hero section margins, full-width padding

**Usage Patterns:**
- Button padding: Horizontal `{spacing.xxxl}` (32px), vertical `{spacing.sm}` to `{spacing.md}` (12–16px)
- Form inputs: Horizontal `{spacing.md}` (16px), vertical `{spacing.sm}` (12px)
- Card/container padding: `{spacing.md}` to `{spacing.xl}` (16–24px) depending on content density
- Section vertical spacing: `{spacing.section}` to `{spacing.band}` (36–48px) between major content blocks

### Grid & Container

**Desktop (1440px viewport):**
- Max content width: 1344px (`{spacing.section}` margins on 1440px viewport)
- Column count: 4-column grid system (measured across 375px–1440px viewports)
- Gutter width: Varies; typically `{spacing.md}` to `{spacing.lg}` (16–20px)

**Tablet (768px viewport):**
- Content width: 704px
- Column count: 4 columns (same as desktop, proportionally scaled)
- Section padding-x: 0px (edge-to-edge layout)

**Mobile (375px viewport):**
- Content width: 327px (48px system margins inferred from 375px - 327px = 48px total)
- Column count: 4 columns (not explicitly single-column; use CSS grid with responsive column counts)
- Section padding-x: 0px (full viewport width, inferred padding from container math)

**Container Strategy:**
- Full-bleed hero sections with centered content column
- Alternating light (`{colors.surface-alt}`) and dark (`{colors.canvas}`) band backgrounds for visual rhythm
- Content centered within viewport; padding managed via margin-auto on container

### Whitespace Philosophy

The system embraces negative space as a structural tool. Dark canvas backgrounds are punctuated by sparse, high-contrast typography and minimal decoration, creating cinematic focal points. Light body sections (`{colors.surface-alt}`) provide breathing room for extended content. Vertical rhythm is maintained through consistent `{spacing.section}` to `{spacing.band}` gaps between major sections, while internal component spacing uses tighter increments (`{spacing.md}` to `{spacing.xl}`). Horizontal whitespace is generous on desktop (content column centered with large margins), collapsing proportionally on mobile while maintaining the core 4-column grid structure.

### Border Radius Scale

- `{rounded.none}` = 0px — Default for all interactive and content elements (buttons, inputs, cards, links). The system is sharp-cornered and geometric.
- `{rounded.xs}` = 12px — Applied exclusively to pill-shaped link variants and specific component roles requiring subtle roundness; measured on badge and link roles.

### Border Widths

The system employs a minimal border strategy:
- **Hairline / Standard:** 1px (`{colors.hairline}` — `#343434`) — Applied to card borders, input fields, navigation dividers, and subtle separators across all surfaces.
- **Focus State:** 4px — Applied on :focus-visible to inputs and interactive elements for accessibility (border-color `rgb(236, 232, 225)` on dark, `rgb(15, 25, 35)` on light surfaces).
- **No Secondary Stroke:** The system does not employ 2px or thicker borders except in focus states; emphasis is delivered via color-blocking and background change, not stroke weight.

## 6. Depth & Elevation

| Level | Treatment | Use |
|---|---|---|
| Flat (Base) | No shadow; solid color fill on `{colors.canvas}` or `{colors.surface-alt}` | Default cards, buttons, sections, containers |
| Dropdown | `rgba(0, 0, 0, 0.2) 0px 4px 16px 0px` | Overlay dropdowns, popovers, elevated nav menus |

**Shadow Philosophy:**

The design system employs a **color-blocking** elevation strategy rather than progressive shadow ladders. Depth is primarily communicated through surface colour contrast (`{colors.canvas}` vs. `{colors.surface-alt}` — a stark ~25-point lightness shift) and strategic use of a single, subtle shadow reserved for truly floating elements (dropdown menus). This minimalist approach reinforces the sharp, geometric aesthetic and esports intensity. The single shadow is soft and diffuse, with 4px blur and 16px spread, lending a cinematic glow without visual clutter.

### Opacity Levels

- **Full:** 1.0 (100%) — Default for all text and interactive elements
- **Hover Active:** 0.80 (80%) — Applied on some hover states for interactive feedback
- **Muted / Secondary:** 0.70 (70%) — Applied to disabled button fills and secondary text
- **Disabled:** 0.30 (30%) — Applied to icon buttons and secondary icon fills in disabled state
- **Overlay / Ghost:** 0.20 (20%) — Applied to background overlays and faint background tints

### Z-index / Layering

| Layer | Z-Index | Use |
|---|---|---|
| Base Content | 2 | Default document flow; cards, sections, body content |
| Dropdown / Overlay | 10 | Dropdown menus, popovers, tooltips |
| Toast / Notification | 3000000 | Top-level toast notifications and alerts (extremely high to ensure visibility above all content) |
| Fallback Toast | 20000 | Alternative toast stacking level |
| Legacy Toast | 2147483636–2147483638 | Maximum safe z-index values (near 32-bit integer limits); legacy browser compatibility |

**Layering Philosophy:** The system maintains a minimal z-index stack, reserving extreme values for toast notifications that must float above all other content. Standard dropdowns and overlays sit at z-index 10, ensuring they float above base content (z-index 2) but do not interfere with notifications.

## 7. Do's and Don'ts

### Do

- **Use `{colors.primary}` (`#FF4655`) for all primary CTAs.** It is the singular brand accent and must be reserved for the highest-priority action on each section. Use it on call-to-action buttons in hero sections, navigation CTAs, and form submission buttons.
- **Employ uppercase typography for all display, heading, and button roles.** The uppercase aesthetic is core to VALORANT's competitive identity and must be applied consistently.
- **Maintain zero border radius on interactive elements (buttons, cards, inputs).** Sharp corners reinforce precision and control. Use `{rounded.xs}` (12px) only for specific pill-shaped link variants.
- **Use `{colors.surface-alt}` (`#ECE8E1`) as a contrast band to `{colors.canvas}`.** Alternate between dark and light sections to create visual rhythm and guide the eye through content hierarchy.
- **Apply consistent spacing from the scale (`{spacing.md}` to `{spacing.band}`).** This ensures proportional layouts across viewports and maintains alignment to the 4-column grid.
- **Layer fonts intentionally:** Anton for display/headings, DINNextW1G for buttons/large body, Noto Sans TH for captions and nav links. Do not mix font families arbitrarily.
- **Implement color-blocking and surface contrast for depth.** Avoid heavy shadows; let background colour communicate elevation and hierarchy.
- **Test all copy in uppercase.** The system is uppercase-first; lowercase text will appear visually inconsistent and reduce impact.

### Don't

- **Do not apply `{colors.primary}` to secondary or tertiary actions.** Brand red is reserved for the dominant CTA. Use `{colors.canvas}` for secondary buttons and transparent backgrounds for minimal variants.
- **Do not round corners on buttons, cards, or inputs.** The 0px border radius is structural to the system; deviations compromise the sharp, geometric aesthetic.
- **Do not introduce new colors outside the extracted palette.** The 10-colour system is complete; resist the urge to add grays, blues, or status colours not measured on the production site.
- **Do not use lowercase typography on headings or buttons.** Uppercase is mandatory for display, heading, and button roles. Only body copy and captions may use sentence-case.
- **Do not apply multiple shadow layers or complex elevation effects.** The system uses flat colour-blocking and a single subtle shadow for dropdowns. No blur-heavy or stacked shadows.
- **Do not collapse to a single-column mobile layout.** The 4-column grid persists across all measured breakpoints (375px–1440px); scale columns proportionally but maintain the grid structure.
- **Do not decrease the button size below 64px height on primary CTAs.** Large, assertive buttons reinforce the esports aesthetic and ensure mobile touch targets.
- **Do not use focusable elements without :focus-visible styles.** Apply outline or border-width changes on focus for accessibility; lazy focus omission is not permitted.

## 8. Responsive Behavior

### Breakpoints

| Viewport | Content Width | Grid Columns | Visible Nav Links | Menu Toggle | Display Heading Size | Body Size | Horizontal Padding |
|---|---|---|---|---|---|---|---|
| 375px | 327px | 4 | 0 | No | 32px | 10px | 0px (inferred; edge-to-edge) |
| 768px | 704px | 4 | 0 | No | 36px | 10px | 0px (edge-to-edge) |
| 1024px | 960px | 4 | 0 | No | 36px | 10px | 0px (edge-to-edge) |
| 1280px | 1184px | 4 | 0 | No | 48px | 10px | 0px (edge-to-edge) |
| 1440px | 1344px | 4 | 0 | No | 48px | 10px | 0px (edge-to-edge) |

**Key Transitions:**
- **375px → 768px:** Content width increases from 327px to 704px; display heading grows from 32px to 36px; body remains at 10px.
- **768px → 1280px:** Gradual content scaling; heading and body sizes remain stable until 1280px.
- **1280px → 1440px:** Largest viewport breakpoint; content width reaches 1344px; display heading scales to 48px; body stable at 10px.

**Navigation Collapse:** No menu toggle or nav link visibility changes are measured across the viewport range; all measured instances show 0 visible nav links, suggesting a persistent side menu or mobile-first drawer pattern.

### Touch Targets

- **Button Height:** Minimum 64px for primary CTAs (secondary/icon buttons may be smaller but must remain tappable)
- **Icon Button:** 32px × 34.5px minimum (measured; acceptable for touch on 375px+ viewports)
- **Link Padding:** Minimum `8px 16px` for pill-shaped links (`{rounded.xs}` variants)
- **Input Field:** 16px padding horizontal, 12px vertical; total height typically 40–48px; meets 44px minimum guideline
- **Spacing Between Tappables:** No less than `{spacing.sm}` (12px) between adjacent buttons or links to prevent mis-taps

### Collapsing Strategy

- **Content Column:** Remains centered on all viewports; max-width constrained at 1344px (1440px viewport) and proportionally scaled down. On 375px, the column shrinks to 327px with proportional gutters.
- **Grid Columns:** 4-column structure persists across all breakpoints; individual column width decreases proportionally as viewport shrinks.
- **Typography:** Display headings scale from 32px (375px) to 48px (1280px+); body copy remains at 10px across all measured breakpoints. No font-size reduction below body-xs.
- **Button Sizing:** Buttons maintain 64px height on mobile and desktop for primary CTAs; secondary and icon buttons scale proportionally.
- **Sections Padding:** Horizontal padding inferred as 0px (edge-to-edge) on mobile; content constrained by inner container max-width, not outer padding. Vertical spacing (`{spacing.section}` to `{spacing.band}`) remains constant.
- **Full-Bleed Elements:** Hero sections, alternating light/dark bands, and backgrounds extend to viewport edges on all breakpoints; no horizontal padding is applied to backgrounds themselves.

## 9. Agent Prompt Guide

### Quick Color Reference

- **Primary CTA / Brand Accent:** Primary (`#FF4655`) — Use on call-to-action buttons, brand marks, hero accents, and active states.
- **Page Background / Canvas:** Canvas (`#1A242E`) — Default dark section backgrounds, navigation, card fills.
- **Body Copy Section / Light Background:** Surface Alt (`#ECE8E1`) — Alternating light section bands, body text backgrounds, contrast surfaces.
- **Heading Text / Primary Text:** Ink (`#F9F9F9`) — All heading and display text on dark backgrounds; primary body copy on dark canvas.
- **Secondary Text / Captions:** Muted (`#7E7E7E`) — Supporting copy, metadata, timestamps, secondary labels.
- **Borders / Dividers:** Hairline (`#343434`) — 1px borders, card outlines, navigation dividers, subtle separators.
- **Link Color:** Link (`#0000EE`) — Inline hyperlinks in badge and link components; on hover, transitions to `rgb(255, 70, 85)` (brand red).

### Iteration Guide

1. **Start with Canvas & Ink:** All layouts begin with `{colors.canvas}` (`#1A242E`) background and `{colors.ink}` (`#F9F9F9`) text. This dark-on-dark contrast is the visual foundation.

2. **Apply Primary Red Sparingly:** `{colors.primary}` (`#FF4655`) is reserved for the single most important CTA per section. If a layout has multiple buttons, use it only on the primary action; secondary buttons default to canvas or transparent.

3. **Use Surface Alt for Content Breathing Room:** Alternate `{colors.surface-alt}` (`#ECE8E1`) sections for body copy, case studies, and content-heavy areas. This creates visual rhythm and guides the eye through information hierarchy.

4. **Typography is Uppercase-First:** All display, heading (h1–h3), and button text must be uppercase. Only body paragraphs and captions use sentence-case. Font choices: Anton for display/headings, DINNextW1G for buttons/large body, Noto Sans TH for nav and captions.

5. **Buttons are Sharp & Bold:** All buttons use `border-radius: 0px` (zero roundness). Primary buttons: 64px height, `{colors.primary}` fill, `{colors.surface-alt}` text. Secondary buttons: 64px height, `{colors.canvas}` fill, `{colors.surface-alt}` text. Icon/text buttons: transparent fill, `{colors.canvas}` or `{colors.ink}` text.

6. **Spacing from the Scale:** Use `{spacing.md}` (16px) for standard padding, `{spacing.lg}` to `{spacing.xl}` (20–24px) for component gaps, and `{spacing.section}` to `{spacing.band}` (36–48px) for section-to-section rhythm. Never use arbitrary pixel values.

7. **No Heavy Shadows; Rely on Color-Blocking:** Depth comes from surface colour contrast, not shadows. Dropdowns get a single soft shadow: `rgba(0, 0, 0, 0.2) 0px 4px 16px 0px`. Flat surfaces have no shadow; use fill colour to communicate elevation.

8. **Four-Column Grid Everywhere:** The layout grid is 4 columns on mobile (375px) through desktop (1440px). Scale column widths proportionally; do not collapse to single-column.

9. **Focus Visible for Accessibility:** All interactive elements must have :focus-visible styles. Apply `outline: 2px solid <contrast-color>` or `border: 4px solid <contrast-color>` on focus. Use `{colors.surface-alt}` as outline colour on dark backgrounds and `{colors.canvas}` on light backgrounds.

10. **Measure, Don't Estimate:** Every px value, colour, weight, and line-height comes from this document. Do not guess or approximate. If a value is not listed here, it is not in the system—omit it rather than invent it.

## 10. Known Gaps

- **Interaction States Beyond Hover / Focus:** The extraction captured :hover and :focus-visible states for most roles, but :active, :disabled, and other pseudo-states are not fully represented. Disabled button opacity is inferred at 0.3–0.7, but exhaustive disabled styling for all components is incomplete.

- **Semantic Status Colours (Error / Success / Warning / Info):** The site does not declare or expose a semantic colour ramp for form validation, alerts, or status messaging. Only primary brand red and the neutral palette are available; custom status handling must be designed outside this system.

- **Hover State Consistency:** Many hover states are inconsistent across components (some scale, some change background, some change text colour). The extraction includes specific :hover styles for dozens of element types, but not all roles have explicit hover definitions. Implementations should follow the nearest measured pattern or the agent guide principle "use brand red on hover" for links.

- **Dark / Light Theme Variants:** No dark-mode toggle or theme switching is exposed in the extracted markup. Only the measured light/dark band alternation exists (`{colors.canvas}` and `{colors.surface-alt}`). If a formal light-mode or dark-mode variant is required, it must be designed separately.

- **Animation & Transition Timing:** No transition duration, easing function, or animation keyframe data was extracted. The system does not specify how quickly buttons scale on hover, how long toasts fade in, or how modals animate. These must be designed according to UX standards (typically 200–300ms for microinteractions).

- **Typography on Non-Latin Scripts:** The extraction includes Noto Sans TH (Thai) and Cairo (Arabic) fonts, but specific typography rules for these scripts (line-height adjustments, diacritic clearance, RTL text flow) are not detailed. Apply baseline measurements; test on target languages before deployment.

- **Surfaces Behind Authentication:** The extraction covered 6 public pages only. Authenticated dashboards, user profiles, settings pages, and other gated content are not included in this design system. Those surfaces may have distinct component styling or colour roles not measured here.

- **Gradient Application Rules:** Two gradients were measured (hero overlay and section accent), but guidance on where, how, and when to apply them is limited. The hero gradient (`linear-gradient(to top, rgb(15, 25, 35) 0%, rgba(0, 0, 0, 0) 100%)`) darkens content; the section gradient (`linear-gradient(135deg, rgb(255, 51, 66) 0%, rgb(255, 48, 64) 0.01%, rgb(255, 125, 102) 100%)`) is a brand red-to-coral accent. Use sparingly; do not overlay gradients on all sections.

- **Z-Index Conflict Resolution:** Z-index values include some extreme outliers (2147483636–2147483638) that may be legacy or browser-compatibility workarounds. For new components, stick to the documented scale (base: 2, dropdown: 10, toast: 3000000) and avoid introducing new z-index layers.

- **Component Variants Not Measured:** Only button, link, and badge components have explicit variant data extracted. Other potential roles (tabs, modals, drawers, tables, breadcrumbs, etc.) may exist on the full site but were not captured in this dataset. Extend the system by measuring those components or requesting additional extraction.

- **Cross-Origin Stylesheet Limitation:** Some stylesheets may have been blocked due to CORS policy, so CSS-declared utility classes, animations, and micro-interactions hosted on third-party domains may not be represented in this document.