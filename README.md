<div align="center">
  <img src="docs/screenshots/logo.png" alt="G1axQueueMCTIERS-Ext logo" width="80" height="80" />
  <h1>G1axQueueMCTIERS-Ext</h1>
  <p>Fast Discord-only browser extension that watches for MCTiers <code>Join Queue</code> buttons and clicks them instantly.</p>
  <p>
    <a href="https://github.com/tech-anupam/G1axQueueMCTIERS-Ext/releases"><img alt="Version" src="https://img.shields.io/badge/version-1.0.0-4E46DC?style=flat-square" /></a>
    <img alt="Platform" src="https://img.shields.io/badge/platform-Discord%20Web-5865F2?style=flat-square&logo=discord&logoColor=white" />
    <img alt="Manifest V3" src="https://img.shields.io/badge/extension-Manifest%20V3-1F7F77?style=flat-square&logo=googlechrome&logoColor=white" />
    <img alt="Browsers" src="https://img.shields.io/badge/browsers-Chrome%20%7C%20Brave%20%7C%20Edge%20%7C%20Opera-2B2D38?style=flat-square" />
    <img alt="Stack" src="https://img.shields.io/badge/stack-React%20%2B%20Next.js%20%2B%20TS-C84B2F?style=flat-square&logo=nextdotjs&logoColor=white" />
  </p>
  <p>
    <a href="SETUP.md"><strong>Setup Guide</strong></a> ·
    <a href="https://instagram.com/tech.anupam"><strong>Instagram @tech.anupam</strong></a> ·
    <a href="https://github.com/tech-anupam"><strong>GitHub tech-anupam</strong></a>
  </p>
</div>

---

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/main-popup.png" alt="Main popup controller" width="265" /><br />
      <sub><strong>Main Controller</strong></sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/scope-dropdown.png" alt="Scope dropdown" width="380" /><br />
      <sub><strong>Scope Dropdown</strong></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/scope-overlay.png" alt="Floating overlay corner picker" width="380" /><br />
      <sub><strong>Overlay Corner Picker & Alerts</strong></sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/logs-panel.png" alt="Activity and logs panel" width="380" /><br />
      <sub><strong>Activity & Logs</strong></sub>
    </td>
  </tr>
</table>

## Highlights

- **0ms event-driven engine:** Uses a scoped `MutationObserver` on Discord's active message list instead of slow full-page polling.
- **Safety guards:** Ignores `Leave`, `Cancel`, `Exit`, `Quit`, `Unqueue`, and `Decline` by default, with optional cooldown and click limits.
- **Start profiles:** Pick `MCTiers Instant` (0ms continuous), `Classic Script (1:1)`, `Turbo Hybrid`, `Safe Single-Shot`, `Multi-Queue Match`, or `Dry-Run Test`.
- **In-page floating pill:** Draggable, collapsible Shadow DOM overlay inside Discord synced live with the toolbar popup.
- **Alerts:** 3 synthesized sound packs (`Queue Alarm`, `Crisp Chime`, `Radar Ping`) with optional repeating alarm until silenced, desktop notifications, Web3Forms email alerts, and Discord Webhook backup.
- **Telemetry & logs:** Real reaction latency (ms), color-coded stats, search, status filters, pagination, and JSON/CSV export.
- **Discord only:** Runs strictly on `discord.com`, `ptb.discord.com`, and `canary.discord.com`. Global toggle hotkey: `Alt+Shift+Q`.

## Profiles

| Profile | Engine | Auto-Stop | Cooldown | Notes |
|---|---|---|---|---|
| **MCTiers Instant** | Observer | Off | `0ms` | Continuous watching with repeating alarm |
| **Classic Script (1:1)** | Poll (`1ms`) | Off | `0ms` | Exact original `Join Queue` script behavior |
| **Turbo Hybrid** | Observer + RAF | Off | `0ms` | Watches `Join Queue` and `Accept` non-stop |
| **Safe Single-Shot** | Observer | On (`1`) | `2500ms` | Exact label match, stops after 1 click |
| **Multi-Queue Match** | Hybrid | On (`1`) | `1200ms` | Watches `Join Queue`, `Enter Queue`, `Accept`, `Ready` |
| **Dry-Run Test** | Observer | Off | `800ms` | Highlights matches without clicking |

## Quick Start

1. Follow the step-by-step instructions in **[SETUP.md](SETUP.md)** to build and load the `dist` folder in Chrome, Brave, Edge, or Opera.
2. Open Discord, pick a profile in the popup, and press **Start Watching** (or `Alt+Shift+Q`).

## Credits

Created by **tech.anupam** ([Instagram](https://instagram.com/tech.anupam) · [GitHub](https://github.com/tech-anupam)).

*Use responsibly and follow the rules of the Discord servers you participate in.*
