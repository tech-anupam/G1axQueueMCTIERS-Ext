<div align="center">
  <img src="docs/screenshots/logo.png" alt="G1axQueueMCTIERS-Ext Logo" width="84" height="84" />
  <h1>G1axQueueMCTIERS-Ext</h1>
  <p><strong>Never miss an MCTiers queue again.</strong><br />A fast, clean, Discord-only browser extension that watches for <code>Join Queue</code> buttons and clicks them the instant they appear.</p>
  <p>
    <a href="https://github.com/tech-anupam/G1axQueueMCTIERS-Ext"><img alt="Discord Only" src="https://img.shields.io/badge/Discord-Only-4E46DC?style=flat-square" /></a>
    <img alt="Chromium MV3" src="https://img.shields.io/badge/Chrome%20%7C%20Brave%20%7C%20Edge%20%7C%20Opera-MV3-1F7F77?style=flat-square" />
    <img alt="React + Next.js" src="https://img.shields.io/badge/Built%20with-React%20%2B%20Next.js-C84B2F?style=flat-square" />
  </p>
  <p>
    Made by <a href="https://instagram.com/tech.anupam"><strong>@tech.anupam</strong> (Instagram)</a> ·
    <a href="https://github.com/tech-anupam"><strong>tech-anupam</strong> (GitHub)</a>
  </p>
</div>

---

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/main-popup.png" alt="Main Popup Controller" width="280" /><br />
      <sub><strong>Main Controller</strong> — Pick a preset, toggle guards & alerts, and hit Start</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/scope-dropdown.png" alt="Scope Dropdown" width="380" /><br />
      <sub><strong>Smart Scope Dropdown</strong> — Watch one channel, one server, or custom IDs</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/scope-overlay.png" alt="Floating Overlay Corner Picker" width="380" /><br />
      <sub><strong>Overlay Picker & Alerts</strong> — Visual corner anchor, sound, desktop & email alerts</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/logs-panel.png" alt="Activity and Logs Panel" width="380" /><br />
      <sub><strong>Activity & Logs</strong> — Live click stats, filters, pagination & JSON/CSV export</sub>
    </td>
  </tr>
</table>

---

## What Does It Do? (No Coding Needed)

If you used to paste a JavaScript script into Discord DevTools to auto-click **Join Queue**, this extension replaces that with something **way faster, safer, and easier to use**:

- **Clicks instantly at 0ms** — Reacts the moment a new Discord queue button pops up (zero artificial cooldown delay by default).
- **Won't accidentally leave your queue** — Built-in safety filters ignore buttons containing words like `Leave`, `Cancel`, `Exit`, `Quit`, `Unqueue`, or `Decline` (unless you pick **Classic Script (1:1)**).
- **Keeps going or auto-stops** — Continuous non-stop watching by default for MCTiers; turn on **Auto-Stop (1 click)** anytime you want it to pause after joining.
- **Hard-to-miss sound + repeating alarm** — 3 punchy synthesized sound packs (**Queue Alarm**, **Crisp Chime**, **Radar Ping**) that can keep hitting until you stop or silence!
- **Email & Discord Webhook alerts** — Sends desktop notifications, Web3Forms email alerts, or a zero-block Discord Webhook backup alert on real queue clicks.
- **Mini controller & styled Console banner** — Optional draggable floating pill inside Discord, plus a bold colored `G1axQueueMCTIERS-Ext LOADED` banner in DevTools Console (`F12`).

---

## Easy Installation (No Technical Experience Required)

Works on **Google Chrome**, **Brave**, **Microsoft Edge**, and **Opera**.

1. **Download the project**
   - Click the green **`<> Code`** button at the top of this page → **`Download ZIP`**.
   - Unzip the downloaded folder somewhere safe (for example, `Documents\G1axQueueMCTIERS-Ext`).
2. **Build the extension folder** *(if `dist` isn't already there)*
   - Follow the 2-command step under [Developer Setup](#for-developers-build-from-source) below.
3. **Open your browser's Extensions page**
   - Chrome: `chrome://extensions`
   - Brave: `brave://extensions`
   - Edge: `edge://extensions`
   - Opera: `opera://extensions`
4. **Turn on Developer Mode**
   - Flip the **Developer mode** switch (usually in the top-right corner).
5. **Load the extension**
   - Click **`Load unpacked`**.
   - Select the **`dist`** folder inside the unzipped project folder.
6. **Pin it & open Discord**
   - Click the puzzle-piece icon in your browser toolbar and pin **G1axQueueMCTIERS-Ext**.
   - Open or refresh [discord.com/app](https://discord.com/app) (also works on PTB & Canary).

---

## How to Use

1. **Open your MCTiers queue channel** in Discord.
2. **Click the G1axQueue icon** in your browser toolbar (or use the floating pill inside Discord).
3. **Choose a profile** from the lavender dropdown at the top:
   - **MCTiers Instant** — Best for MCTiers (`0ms` microtask Observer, continuous no-auto-stop, `Join Queue`, repeating Queue Alarm!).
   - **Classic Script (1:1)** — Exact replica of the original console script (`document.querySelectorAll("button")` exact `Join Queue` match, `1ms` poll, `0ms` cooldown, no auto-stop, no exclude filters).
   - **Turbo Hybrid** — Extra-aggressive `0ms` Observer + animation-frame sweep for `Join Queue` and `Accept`.
   - **Safe Single-Shot** — Exact text match only with `1-click` auto-stop and cooldown guard.
   - **Multi-Queue Match** — Watches `Join Queue`, `Enter Queue`, `Accept`, and `Ready`.
   - **Dry-Run Test** — Highlights matching buttons in purple *without clicking* so you can safely test first!
4. **Check your toggles** (`Auto-Stop`, `Sound & Alerts`) — or tap **Targets**, **Scope**, or **Logs** at the bottom to tweak every option.
5. **Click the orange `Start Watching` button** (or press **`Alt+Shift+Q`** on Discord).

> **Tip:** Run **`Scan current channel (dry-run)`** inside **Scope** first to double-check that your server's button label matches cleanly before an actual queue opens.

---

## Every Feature Included

| Feature | What it does |
|---|---|
| **Start Profiles** | One-click presets (`MCTiers Instant`, `Turbo Hybrid`, `Safe Single-Shot`, `Multi-Queue Match`, `Dry-Run Test`, `Custom`) |
| **3 Speed Engines** | `Instant Observer` (fastest, 0ms event-driven), `Hybrid (Obs + RAF)`, and `Turbo Poll` |
| **Custom Button Labels** | Click `Join Queue`, `Accept`, `Ready`, or any custom button label (`Contains`, `Exact`, or `Regex`) |
| **Safety Exclude Words** | Blocks accidental clicks on `Leave`, `Cancel`, `Exit`, `Quit`, `Unqueue`, `Decline` |
| **Cooldown & Auto-Stop** | Stops double-clicking the same button and pauses automatically after your click limit |
| **Only New Buttons** | Ignores old queue messages already sitting on screen before you hit Start |
| **Smart Channel Lock** | Lock to the current channel, entire server, any Discord channel, or an allowlist of channel IDs |
| **Floating Discord Pill** | Draggable, collapsible mini controller inside Discord with a visual 4-corner picker |
| **Sound Chime** | Soft built-in audio chime (works offline) with volume slider and test button |
| **Desktop Notification** | System popup showing which button was clicked, which channel, and reaction speed |
| **Email Alerts (Web3Forms)** | Pre-integrated email alerts on real queue joins with editable key, reply-to email, cooldown, and test button |
| **Live Activity & Logs** | Color-coded stats (Clicks, Avg speed, Fastest), search, status filter tabs, pagination, and JSON/CSV export |
| **Hotkey & Auto-Resume** | Press `Alt+Shift+Q` to toggle Start/Stop, and optionally resume automatically if Discord reloads |

---

## Setting Up Alerts & Email (Web3Forms)

All alerts live under **Scope → Alerts** (and quick toggles are right under the **Bell** icon at the top):

- **Sound chime** — Adjust volume and tap **Test** to preview.
- **Desktop notification** — Make sure browser notifications are allowed for Chrome/Brave/Edge on your PC.
- **Email alert (Web3Forms) + Discord Webhook backup** — Comes with a Web3Forms access key pre-integrated.
  - Want emails sent to **your own inbox**? Click **`Get key`** to create a free access key at [web3forms.com](https://web3forms.com), paste it into **Access key**, and press **`Send test alert`**.
  - **Heads-up on Cloudflare 403:** Web3Forms sometimes blocks direct browser-extension requests with Cloudflare's `403 Just a moment...` page. If `Send test alert` reports that, paste a **Discord Webhook URL** (`https://discord.com/api/webhooks/...`) in the field right below for guaranteed instant delivery (with zero Cloudflare blocking!).
  - **Anti-spam cooldown** (default `15s`) prevents flooding your inbox/webhook if continuous mode clicks multiple times.
  - External alerts **only fire on real queue clicks** (never during dry-run tests).

> **Note:** A Web3Forms access key stored in a client-side browser extension is visible to anyone inspecting the code or package. That's normal for Web3Forms public keys, and you can swap or rotate your key anytime inside **Scope & Alerts**.

---

## Frequently Asked Questions

**Q: Why doesn't it work on other websites?**
It is intentionally built for **Discord only** (`discord.com`, `ptb.discord.com`, and `canary.discord.com`). Outside Discord, it doesn't run or inject anything.

**Q: It says "Refresh Discord once to attach." What do I do?**
Just reload your Discord tab (`Ctrl+R` / `F5`) once after installing or updating the extension.

**Q: Could it accidentally click "Leave Queue"?**
No — safety exclude words block `Leave`, `Cancel`, `Exit`, `Quit`, `Unqueue`, and `Decline` by default, and **Auto-Stop (1 click)** pauses right after joining.

**Q: How do I change the `Alt+Shift+Q` hotkey?**
Go to `chrome://extensions/shortcuts` (or your browser's equivalent) and set any shortcut you prefer for **G1axQueueMCTIERS-Ext**.

**Q: Where is my data stored?**
All settings, logs, and keys are saved locally inside your browser (`chrome.storage.local`). There are no accounts, ads, or analytics trackers.

**Q: Will this work on Firefox or mobile?**
Right now it targets desktop Chromium browsers (Chrome, Brave, Edge, Opera) using Manifest V3.

---

<details>
<summary><strong>For Developers (Build from Source)</strong></summary>

### Requirements
- Node.js `18+` and `npm`

### Build Commands
```bash
npm install
npm run build
```

What `npm run build` does:
1. `scripts/generate-icons.mjs` — Generates crisp `16`, `32`, `48`, and `128px` PNG toolbar icons in `public/icons/`.
2. `next build` — Exports the React + Next.js static popup UI into `out/`.
3. `scripts/build-extension.mjs` — Renames `_next` → `next`, extracts Next.js inline `<script>` tags into external JS files for strict MV3 CSP compliance, copies bundled **Figtree** and **JetBrains Mono** webfonts for the Shadow DOM overlay, bundles `background.js` and `content.js` with `esbuild`, and validates `dist/`.

### Tech Stack
- **Popup UI:** React 19 + Next.js 16 (static export) + TypeScript
- **Typography & Icons:** Figtree Variable + JetBrains Mono Variable + Lucide React + custom SVG brand/social marks
- **Extension Engine:** Manifest V3 service worker + scoped `MutationObserver` content script + Shadow DOM overlay bundled via `esbuild`

### Folder Structure
```text
extension/manifest.json       # MV3 manifest (Discord-only scripts + Web3Forms API host permission)
src/extension/engine.ts       # High-speed scoped MutationObserver / Hybrid RAF / Poll engine
src/extension/overlay.ts      # Draggable Shadow DOM floating pill overlay inside Discord
src/extension/content.ts      # Storage sync, auto-resume, hotkey & message bridge
src/extension/background.ts   # Service worker (hotkey command, badge, OS notifications, Web3Forms POST)
src/components/               # QueuePopup, TargetsSheet, ScopeSheet, LogsSheet, SelectDropdown, icons
src/shared/                   # Types, defaults, presets, matcher & Web Audio chime synthesizer
scripts/                      # PNG icon generator & MV3 CSP-compliant post-build bundler
docs/screenshots/             # Screenshots used in this README
```

### Local UI Preview
```bash
npm run dev
```
Open `http://localhost:3000` to preview the popup UI (live clicking runs only after loading `dist/` in a Chromium browser on Discord).

</details>

---

## Credits & Contact

Created by **tech.anupam**
- Instagram: [@tech.anupam](https://instagram.com/tech.anupam)
- GitHub: [github.com/tech-anupam](https://github.com/tech-anupam)
- Repository: [G1axQueueMCTIERS-Ext](https://github.com/tech-anupam/G1axQueueMCTIERS-Ext)

*Please use responsibly and follow the rules of the Discord servers you join.*
