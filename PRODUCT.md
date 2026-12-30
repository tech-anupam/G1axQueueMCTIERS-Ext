# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Next.js (static export patched for Chrome/Chromium Manifest V3 CSP compliance) with TypeScript, `esbuild` for the MV3 background service worker and Discord Shadow DOM content script, `lucide-react` icons, and locally bundled webfonts.

## Users

Minecraft PvP / MCTiers players and Discord queue participants using Chromium browsers (`Chrome`, `Brave`, `Edge`, `Opera`) on `discord.com`, `ptb.discord.com`, and `canary.discord.com` who want to join fast-filling queues reliably without manually spamming clicks or running DevTools console scripts.

## Product Purpose

`G1axQueueMCTIERS-Ext` converts a manual browser-console auto-clicker script into a fast, Discord-only MV3 browser extension. Success means sub-millisecond DOM reaction to matching queue buttons, zero accidental double-clicks or `Leave Queue` misclicks, and a clean popup + optional in-page floating pill controller where every feature can be configured before pressing Start.

## Positioning

Unlike naive `setInterval(..., 1)` console scripts that scan every button on the page and break on Discord re-renders or spam `Leave Queue`, `G1axQueueMCTIERS-Ext` scopes a `MutationObserver` directly to Discord's active message list with microtask reaction, configurable cooldown/exclude guards, live latency measurement, channel/guild locking, and selectable start profiles.

## Operating Context

- Runs exclusively on Discord web (`https://discord.com/*`, `https://ptb.discord.com/*`, `https://canary.discord.com/*`).
- Used primarily via the extension toolbar popup (`360px` wide) plus an optional collapsible floating pill overlay inside Discord rendered in an isolated Shadow DOM.
- Frequently kept ready in the background alongside Minecraft; supports keyboard hotkey (`Alt+Shift+Q`), Web Audio chime, desktop notifications, and auto-resume after Discord reloads.

## Capabilities and Constraints

- Chrome/Chromium Manifest V3 extension (`dist/` loadable unpacked). No remote scripts, no inline scripts, no external CDN dependencies at runtime.
- Detection engines: `Instant (Observer)`, `Hybrid (Observer + RAF)`, and `Turbo Poll` (configurable interval ms).
- Safety & targeting: custom button labels, exact/contains/regex matching, exclude keywords (`Leave`, `Cancel`, `Quit`, `Decline`, etc.), cooldown guard per button element, auto-stop after N clicks, ignore pre-existing buttons (`Only New Buttons`), optional synthetic pointer+mouse dispatch, dry-run `Scan Now` highlight.
- Scope locking: current channel, current server, any Discord channel, or custom channel ID allowlist.
- Feedback & automation: Web Audio chime, Chrome desktop notification, click history log with measured reaction latency (ms) and JSON/CSV export, extension badge indicator, global hotkey, auto-resume across Discord reloads, and optional in-page floating pill overlay.
- All options are selectable/configurable inside the popup before launching a session (plus quick start presets).
- Note: must never modify or leak styles into Discord's native DOM; floating overlay uses an isolated Shadow DOM.

## Brand Commitments

- Name: `G1axQueueMCTIERS-Ext` (parent origin: G1axServices). Drop the old `SOLWCE SERVICES` footer.
- Creator attribution: by `tech.anupam` (Instagram: `https://instagram.com/tech.anupam`) / `tech-anupam` (GitHub: `https://github.com/tech-anupam`).
- Binding visual direction supplied by user screenshot: clean, soft neutral light surface, generous rounded pill geometry, white-framed soft lavender primary selector with floating white checkmark popover, stone-gray toggle pill rows with teal `On` badges, subtle bottom lavender activity bar, warm coral-orange pill CTA, hairline divider, and three circular bottom utility buttons with crisp outline icons and geometric sans typography.

## Evidence on Hand

- Original user-supplied console script (G1axServices MCTiers Queue Clicker) matching `button.textContent === "Join Queue"` on `setInterval(clickButton, 1)`.
- User-uploaded UI reference screenshot establishing the clean light pill-and-popover visual language.
- No existing codebase files, testimonials, benchmarks, or marketing claims exist in the repo; demo/empty states must never invent historical clicks.

## Product Principles

1. **Speed without recklessness:** Microtask DOM observation beats brute-force polling while cooldowns, exclude words, and auto-stop prevent misclicks.
2. **Discord-only footprint:** Tight host permissions and Shadow DOM isolation keep the extension lightweight and invisible outside Discord.
3. **Calm at rest, complete on demand:** Keep the main controller uncluttered while making every advanced setting one tap away before Start.
4. **Honest telemetry:** Report real measured detection-to-click latency and never fabricate history or claim unverified wins.

## Accessibility & Inclusion

- Minimum 4.5:1 text contrast across light neutral surfaces, lavender selector, teal badges, and coral CTA.
- Full keyboard navigation for dropdown popovers, toggles, sheet tabs, and Start/Stop controls, with visible focus rings and `aria-pressed`/`aria-expanded` states.
- Respect `prefers-reduced-motion`.
