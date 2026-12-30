# Setup Guide

Complete installation and usage guide for **G1axQueueMCTIERS-Ext**. Back to [README.md](README.md).

---

## 1. Requirements

- A desktop Chromium browser: **Google Chrome**, **Brave**, **Microsoft Edge**, or **Opera**
- **Node.js 18+** (only needed to build the `dist` folder from source)

## 2. Download & Build

```bash
git clone https://github.com/tech-anupam/G1axQueueMCTIERS-Ext.git
cd G1axQueueMCTIERS-Ext
npm install
npm run build
```

Prefer not to use `git`? Click **Code > Download ZIP** on GitHub, unzip the folder, open a terminal inside it, and run:

```bash
npm install
npm run build
```

When `npm run build` finishes, you will have a ready-to-load **`dist`** folder inside the project.

> **Updating later?** Pull the latest code or unzip the new download, run `npm run build`, then click **Reload** on the extension card inside your browser's Extensions page and refresh your Discord tab (`Ctrl+R`).

## 3. Load Into Your Browser

1. Open your browser's Extensions page:
   - Chrome: `chrome://extensions`
   - Brave: `brave://extensions`
   - Edge: `edge://extensions`
   - Opera: `opera://extensions`
2. Enable **Developer mode** (toggle in the top corner).
3. Click **Load unpacked**.
4. Select the **`dist`** folder inside `G1axQueueMCTIERS-Ext`.
5. Click the puzzle icon in your toolbar and pin **G1axQueueMCTIERS-Ext**.

## 4. First Run on Discord

1. Open [discord.com/app](https://discord.com/app) (or `ptb.discord.com` / `canary.discord.com`).
2. Press `Ctrl+R` once so the extension attaches to the tab.
3. Optional: Press `F12` and open **Console** to confirm the green `LOADED` banner appears.
4. Click the **G1axQueueMCTIERS-Ext** toolbar icon:
   - Open the top lavender dropdown and select a profile (`MCTiers Instant` is active by default at `0ms` continuous).
   - Tap **Scope** and click **Scan current channel (dry-run)** to highlight matching buttons without clicking.
   - Click **Start Watching** (or press **`Alt+Shift+Q`** on Discord).

The toolbar popup and the draggable floating pill inside Discord stay in sync when you start, stop, or silence alerts from either control.

## 5. Alerts Setup (Sound, Desktop, Email & Webhook)

Open **Scope & Alerts** (middle circular button at the bottom of the popup):

### Sound & Repeating Alarm
- Toggle **Chime on click** on or off.
- Pick a tone: **Queue Alarm**, **Crisp Chime**, or **Radar Ping**.
- Adjust volume and press **Test** to preview.
- Enable **Keep hitting alarm sound** to repeat the alert every `0.5s` to `15s` (default `1.2s`) until you click **Stop Watching** or the **Silence** button.

### Desktop Notification
- Turn **Desktop notification** on or off.
- Make sure notifications are allowed for your browser in your OS settings.

### Email Alert (Web3Forms) & Discord Webhook Backup
- A Web3Forms access key is pre-filled so email alerts can be tested immediately.
- To route emails to your own inbox, click **Get key** to create a free key at [web3forms.com](https://web3forms.com), paste it into **Access key**, and click **Send test alert**.
- **Cloudflare 403 note:** Web3Forms can block direct browser-extension requests with an HTTP `403` Cloudflare challenge. If **Send test alert** reports that error, paste a **Discord Webhook URL** (`https://discord.com/api/webhooks/...`) into the backup field right below for reliable instant alerts.
- Alerts fire only on **real queue clicks** (never on dry-run scans) and respect your **Cooldown (sec)** setting.

> **Security note:** Any Web3Forms key stored inside a client-side extension package is visible to anyone inspecting the code. You can replace or rotate the key at any time inside **Scope & Alerts**.

## 6. Customizing the Hotkey

The default shortcut is **`Alt+Shift+Q`** (works on active Discord tabs).

To change it:
1. Open `chrome://extensions/shortcuts` (or your browser's shortcuts page).
2. Find **G1axQueueMCTIERS-Ext**.
3. Click the pencil icon and press your preferred key combination.

## 7. Troubleshooting

| Issue | Fix |
|---|---|
| `Refresh Discord once to attach` | Press `Ctrl+R` on your Discord tab once after loading or reloading the extension. |
| `Extension context invalidated` after updating | Refresh the open Discord tab once; newer builds automatically shut down stale instances. |
| `Web3Forms blocked this extension request (HTTP 403)` | Add a Discord Webhook URL in **Scope & Alerts** for direct delivery without Cloudflare filtering. |
| No buttons match during dry-run | Open **Targets**, check your button label text and match mode (`Contains` vs `Exact`), or try `Classic Script (1:1)`. |
| Popup shows `Open Discord` | Switch to a `discord.com`, `ptb.discord.com`, or `canary.discord.com` tab. |
| Background tab seems slow | Keep **Detection engine** set to **Instant Observer** (microtask event-driven) instead of **Turbo Poll**. |

## 8. Privacy & Storage

- All settings, logs, and keys are saved locally in `chrome.storage.local`.
- Content scripts run strictly on `discord.com`, `ptb.discord.com`, and `canary.discord.com`.
- No analytics, ads, or third-party tracking.

## 9. Developer Notes

### Scripts
- `npm run dev` starts the Next.js UI preview at `http://localhost:3000`.
- `npm run typecheck` runs TypeScript checks (`tsc --noEmit`).
- `npm run icons` regenerates PNG icons (`16`, `32`, `48`, `128px`) into `public/icons/`.
- `npm run build` runs icon generation, `next build` static export, and `scripts/build-extension.mjs` (renames `_next` to `next`, extracts inline scripts into external JS files for MV3 CSP, copies Figtree and JetBrains Mono webfonts for Shadow DOM usage, bundles `background.js` and `content.js` via `esbuild`, and validates `dist/`).

### Project Layout
```text
extension/manifest.json       MV3 manifest (Discord-only scripts + Web3Forms permission)
src/extension/engine.ts       Scoped MutationObserver, Hybrid RAF, Poll & Classic 1:1 engine
src/extension/overlay.ts      Draggable Shadow DOM floating pill overlay inside Discord
src/extension/content.ts      Storage sync, invalidation cleanup, auto-resume & message router
src/extension/background.ts   Service worker (hotkey, badge, notifications, Web3Forms & webhook)
src/components/               QueuePopup, TargetsSheet, ScopeSheet, LogsSheet, SelectDropdown
src/shared/                   Types, defaults, presets, matcher, banner & Web Audio engine
scripts/                      Pure-Node PNG icon generator & MV3 CSP post-build bundler
docs/screenshots/             Images used in README.md
```
