# Auto Tab Discard (Fork)
- Remotes: `origin` = `silidev/auto-tab-discard`, `upstream` = `rNeomy/auto-tab-discard`; active Edge target is `v3/`.
- Reload URL in user's Edge: `edge://extensions/?id=cgkigoccdmpmbhnhobappdbebohakgpk` (give this URL to the user after code changes so they can reload immediately).
- Windows 10 taskbar quirks: `Segoe UI` lacks non-BMP glyphs (e.g. `💤` `U+1F4A4` renders as two broken boxes) — use ASCII (`[z] `) in window titles; Windows taskbar always shows the Edge icon, so custom tab favicons only appear inside Edge's tab bar.
- User's fork customizations:
  - `v3/worker/plugins/blank/blank.js`: title `[z] <title>` (fallback `blank_header`) + red `#dc2626` `ZZ` SVG data-URI favicon.
  - Defaults in `v3/worker/core/prefs.mjs`, `v3/worker/modes/number.mjs`, `v3/data/options/index.js`: `number: 0`, `period: 360` (6 min), `exclude-active: true` (background tabs only; `chrome.storage.local` overrides defaults if options were saved).
- `blank` plugin (`v3/worker/plugins/blank/core.mjs`) only runs on manual menu/popup actions, not the auto timer, and cannot discard single-tab PWA (`app`) windows.
- Tests: `node --test tests/blank-visibility.test.cjs` (`tests/media-inactivity.test.cjs` fails upstream due to unmocked `chrome.commands`).
