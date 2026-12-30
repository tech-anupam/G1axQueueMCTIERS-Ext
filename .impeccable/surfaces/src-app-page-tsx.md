---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: []
---

# Surface Brief — Popup Controller

Mode: Operate (`360px` Chrome MV3 extension popup + matching compact Shadow DOM Discord floating pill overlay).
Audience & Job: MCTiers / Discord players configuring target labels, engine speed, safety guards, scope lock, alerts, and presets, then starting/stopping ultra-fast queue clicking with minimal friction.
Constraints: Discord-only MV3 CSP (no inline scripts, no remote CDNs, bundled webfonts and Lucide icons). Zero invented metrics or fake click logs.

## Direction contract

THESIS: Replace the cramped neon-galaxy console panel with a calm, tactile studio-grade pill controller where starting a queue session feels as immediate and trustworthy as starting a screen recording—all power tucked one tap below the surface.
OWN-WORLD: Soft cool-neutral stone shell (`#ECECED`) with `#DEDEE2` rounded pill controls, a pure-white-framed lavender selector pill (`#EAE8FC` / `#463ECF`) opening a floating white popover card (`#FFFFFF`, soft offset shadow, solid indigo circular checkmark), `#1F7F77` teal `On` badges, a warm coral-orange primary pill CTA (`#C84B2F`), hairline `#D3D3D9` rule, three `44px` circular bottom utility triggers (`Targets`, `Scope`, `Logs`), Figtree geometric sans + tabular JetBrains Mono strictly for measured ms/IDs, and crisp `1.8px` Lucide outline icons.
STORY: The user immediately sees whether Discord is connected, picks a start preset or detection engine from the primary popover, toggles key guards (`Auto-Stop`, `Alerts`) or checks the active target row with live scan bar, presses `Start Watching`, and taps `Targets`, `Scope`, or `Logs` to configure every advanced option or inspect real latency history before or during a run.
FIRST VIEWPORT: Header bar (`28px` geometric sunburst brand mark + `G1axQueueMCTIERS-Ext`, right `Bell` alerts + `MoreHorizontal` menu) -> white-framed lavender selector pill (opens floating white preset/engine dropdown) -> compact stone pill row for target/scope with live subtle lavender bottom activity strip -> `Auto-Stop` pill toggle row -> `Sound & Alerts` pill toggle row -> full-width coral `Start Watching` pill -> hairline divider -> 3 circular icon buttons (`Targets`, `Scope`, `Logs`) -> subtle creator line (`by tech.anupam · GitHub`).
FORM: `seed: none (pinned)` — "clean ui like this with proper fonting iconing etc" alongside the uploaded Loom-style light pill-and-popover reference screenshot.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
