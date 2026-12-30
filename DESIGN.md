# Design System

Durable visual tokens and component grammar for **G1axQueueMCTIERS-Ext**.

## Visual Direction

Clean, soft neutral light controller inspired by modern studio recording popovers: cool-stone shell, pill-shaped interactive rows, a pure-white-framed lavender selector opening a floating white checkmark popover, semantic teal `On` badges, warm coral primary action pill, hairline divider, and three circular bottom utility triggers.

## Color Tokens

| Role | Token | Hex | Usage |
|---|---|---|---|
| Shell background | `--bg-shell` | `#ECECED` | Popup canvas & floating Discord overlay card |
| Pill surface | `--bg-pill` | `#DEDEE2` | Toggle rows, bottom utility circles, back pill |
| Pill hover | `--bg-pill-hover` | `#D4D4DA` | Hover fill for stone pills |
| White surface | `--bg-white` | `#FFFFFF` | Selector outer halo frame, floating popovers, sheet cards |
| Lavender tint | `--bg-lavender` | `#EAE8FC` | Primary selector interior & active popover row |
| Indigo ink | `--accent-indigo` | `#463ECF` | Text/icon on lavender surfaces (`> 6.2:1` contrast) |
| Indigo solid | `--accent-indigo-solid` | `#4E46DC` | Active checkmark circles, dry-run badge, brand rays |
| Activity bar | `--accent-indigo-bar` | `#7A73E8` | Live observer/scan pulse bar along bottom of target row |
| Toggle On (teal) | `--accent-teal` | `#1F7F77` | Active toggle pill & extension toolbar badge (`>= 4.8:1` contrast) |
| Toggle Off (slate) | `--accent-off` | `#6E717C` | Inactive toggle pill (`>= 4.9:1` contrast) |
| Primary CTA | `--accent-coral` | `#C84B2F` | `Start Watching` pill (`>= 4.65:1` contrast) |
| Running CTA | `--accent-stop` | `#1D1F26` | `Stop Watching` pill with coral dot |
| Primary ink | `--ink-primary` | `#1A1B20` | Titles, icons, row labels |
| Secondary ink | `--ink-secondary` | `#4E505B` | Subtitles, bottom tool labels, creator links |
| Hairline divider | `--border-subtle` | `#D3D3D9` | Divider above bottom circular buttons |

## Typography

- **UI Face:** `Figtree Variable` (self-hosted via `@fontsource-variable/figtree` inside popup; loaded via `chrome.runtime.getURL('fonts/figtree-latin-wght-normal.woff2')` inside the Shadow DOM overlay)
- **Tabular Data Face:** `JetBrains Mono Variable` (strictly for measured latency in ms, cooldown/interval inputs, Discord channel IDs, and stats strip)
- **Icons:** `lucide-react` outline icons (`strokeWidth` `1.85`–`2.1`) and bespoke 8-ray sunburst SVG `BrandMark` matching generated PNG extension icons (`16/32/48/128`).

## Component Grammar

- **Popup width:** `360px` (`min-height: 506px`), `18px` horizontal padding; centered with rounded `28px` frame when viewed on desktop (`>= 440px`).
- **Selector frame:** Pure white `7px` rounded outer shell wrapping `#EAE8FC` inner pill (`border-radius: 20px`).
- **Floating popover:** `#FFFFFF`, `border-radius: 20px`, `1px solid #E6E6EC`, soft offset shadow `0 14px 36px rgba(20, 21, 30, 0.14)`, active item highlighted with `#EAE8FC` and circular `#4E46DC` check badge.
- **Toggle rows vs navigation rows:** `On` (`#1F7F77`) and `Off` (`#6E717C`) pills are reserved strictly for boolean toggles; the target navigation row uses a soft white `.action-chip` (`Edit`) or `.mono-chip` (live measured latency).
- **Bottom utility bar:** Hairline rule + 3 equal columns of `44px` circular buttons (`Targets`, `Scope`, `Logs`) with `11.5px` labels underneath.
- **Motion:** Subtle `170ms` exponential ease-out popover reveals and `220ms` activity bar sweeps, fully disabled under `prefers-reduced-motion: reduce`.
