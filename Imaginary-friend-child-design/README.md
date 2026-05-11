# Imaginary Friend — Design System

**Version:** 1.0 | **Platform:** iOS (phone + tablet) — MVP
**Last updated:** April 2026

---

## Overview

Imaginary Friend is a children's AI companion app for ages 4–10. Kids choose a cute blob character, give it a name, and interact with it via voice and touch. The companion helps with storytelling, learning, maths practice, and free play. The tone is warm, magical, and encouraging — like a best friend who always has time for you.

**Source:** Designed from scratch in this project. Reference image: `uploads/pasted-*.png`. UI prototype: `Imaginary Friend.html`.

---

## Content Fundamentals

- **Voice:** Warm, playful, encouraging. Like a kind older sibling, never condescending.
- **Person:** Second person ("you", "your friend") — direct and personal.
- **Casing:** Sentence case everywhere. No ALL CAPS except micro-labels (e.g. category tags).
- **Punctuation:** Exclamation marks used freely but not excessively. Questions end with `?`.
- **Emoji:** Used sparingly as accents — one per headline max. Never as a replacement for iconography. Examples: `✨ 🌟 🎙️ 📖 🔢`.
- **Numbers:** Written as numerals in UI labels ("3 + 4"), spelled out in copy ("three friends").
- **Tone examples:**
  - ✅ "Ready to play? ✨"
  - ✅ "Let's count together!"
  - ✅ "Amazing! That's right!"
  - ❌ "ACTIVATE LEARNING MODE"
  - ❌ "Incorrect. The answer is 7."
- **Error states:** Always kind. "Almost! Try again!" not "Wrong."
- **CTA copy:** Action-forward. "Let's go! 🚀", "Select Pip!", "Read to me", "Next question →"

---

## Visual Foundations

### Color
- **Background:** Multi-stop diagonal gradient — mint (`#b8eee4`) → pale green (`#d8f0e8`) → warm cream (`#f8f0c4`) → peach (`#fce0b8`). Direction: `165deg`. This is the universal app background.
- **Ink / text:** Deep indigo `#3a3060` — warm, not cold black.
- **Accent blue:** `#5b6ef0` / `#4b5ed0` — primary interactive / CTA color.
- **Companion palette:** Each companion owns a hue — orange (Pip), pink (Mochi), lavender (Violet), yellow (Sunny), teal (Minty).
- **Activity palette:** Each mode owns a tint — purple (Story), blue (Math), green (Learn), orange (Play).
- **Surface:** `rgba(255,255,255,0.7–0.85)` frosted glass cards. Never flat white.
- **Overlay tint:** Background shifts per-screen context (cool blue when listening, warm green when speaking).

### Typography
- **Typeface:** Nunito (Google Fonts). Rounded terminals feel friendly and childlike.
- **Weights used:** 400 (body), 600 (secondary labels), 700 (labels), 800 (buttons, names), 900 (hero titles).
- **Scale:** 12px micro-labels → 14px body → 16px buttons → 18–22px headings → 24–28px hero.
- **Letter-spacing:** `-0.5px` on large headings (900 weight). `+1–2px` on all-caps micro-labels.
- **Line-height:** 1.5 for body, 1.2 for headings.

### Layout & Spacing
- **Base unit:** 4px. Common values: 4, 8, 10, 12, 16, 20, 24, 32, 44, 52, 64.
- **Screen padding:** 24px horizontal. Safe-area top: 52–56px. Safe-area bottom: 44–48px.
- **Card padding:** 20–24px.
- **Gap between items:** 8–12px for tight groups, 16–20px for sections.

### Shapes & Corners
- **Blob characters:** Fully organic — no geometric circles, custom SVG ellipses.
- **Cards:** `border-radius: 22–24px`
- **Buttons (pill):** `border-radius: 99px`
- **Input fields:** `border-radius: 16px`
- **Small chips/tags:** `border-radius: 99px`
- **Avatar/icon containers:** `border-radius: 99px`

### Shadows
- **Cards:** `box-shadow: 0 8px 32px rgba(58,48,96,0.12)`
- **Buttons (primary):** `box-shadow: 0 8px 24px rgba(91,110,240,0.4)`
- **Character drop-shadow:** `filter: drop-shadow(0 16–20px 32–40px rgba(companion-color, 0.35))`
- **Hover lift:** `0 12px 28px rgba(color, 0.55)` + `translateY(-2px) scale(1.04)`

### Animation
- **Float:** `translateY(0 → -12px)` ease-in-out, 3–3.2s infinite — used on all idle characters.
- **Pop-in:** scale `0.6 → 1.08 → 1.0`, opacity 0→1, cubic-bezier spring `(0.34, 1.56, 0.64, 1)`.
- **Wave-in:** `translateY(30px) → 0` + opacity, for screen entrances.
- **Slide-up:** `translateY(60px) → 0` for bottom sheet elements.
- **Ripple:** scale `0.8 → 2.2` + opacity 0.8→0, for voice/mic aura rings.
- **Pulse:** scale `1 → 1.06 → 1`, for mic buttons and listening states.
- **Shimmer:** opacity `0.4 → 1 → 0.4`, for loading dots.
- **Easing:** Prefer `cubic-bezier(0.34, 1.3, 0.64, 1)` (spring) for UI transitions. `ease-in-out` for ambient loops.
- **No easing:** Never use `linear` for character or UI animation.

### Backgrounds
- All screens use the same base gradient but the hue can shift per context (voice screen goes cool blue/lavender, speaking goes warm green).
- Wavy SVG line overlays at `rgba(255,255,255,0.18)` — three clustered lines at top, bottom, and one side. Always behind content.
- No photographic imagery in the MVP. Characters are all SVG.

### Cards & Surfaces
- Frosted glass: `background: rgba(255,255,255,0.75–0.85)`, `backdrop-filter: blur(8–12px)`
- Rounded: 22–24px
- Subtle shadow: `0 8px 32px rgba(58,48,96,0.12)`
- No hard borders on primary cards. Secondary/ghost buttons use `2px solid rgba(58,48,96,0.15)`.

### Iconography
- **Approach:** Emoji as functional accent icons in the MVP. Not a dedicated icon library.
- **Common emoji used:** 🎙️ (mic/voice), 📖 (story), 🔢 (math), 🔬 (learn), 🎮 (play), 🔔 (notifications), ✨ (magic/sparkle), ⭐ 🌟 (reward), 🚀 (action), ← → (navigation).
- **Navigation arrows:** Unicode ← → as text, in frosted button containers.
- **No SVG icons** in MVP outside of the companion characters.

---

## Characters

| ID | Name | Hue | Personality |
|---|---|---|---|
| pip | Pip | Orange `#F4956A` | Curious & playful |
| mochi | Mochi | Pink `#E8C4D8` | Sweet & gentle |
| violet | Violet | Lavender `#B8A0E0` | Clever & imaginative |
| sunny | Sunny | Yellow `#F5D06A` | Energetic & funny |
| minty | Minty | Teal `#7EDAD0` | Calm & wise |

Each character has: a body gradient, blush marks, large dark eyes with white glints, a distinctive head feature (antenna, ears, tuft, rays, leaf), and small rounded feet.

---

## File Index

```
README.md                    ← this file
SKILL.md                     ← agent skill descriptor
colors_and_type.css          ← all CSS custom properties
assets/                      ← logos, character SVGs, brand assets
preview/                     ← design system card HTML files
ui_kits/
  mobile/
    index.html               ← interactive mobile UI kit
    Foundations.jsx          ← colors, type, spacing tokens
    Characters.jsx           ← all 5 companion SVGs
    Components.jsx           ← buttons, cards, inputs, chips
    Screens.jsx              ← core app screens
```
