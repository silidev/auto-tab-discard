# Auto Tab Discard (Fork)

- Fork of `rNeomy/auto-tab-discard` (`upstream` remote) owned by `silidev` (`origin` remote).
- Active browser extension target for Microsoft Edge / Chrome is `v3/` (Manifest V3).
- Fork customization in `v3/worker/plugins/blank/blank.js`: sets discarded-window placeholder title to `[z] <tab-title>` (falling back to localized `blank_header` if `title` is empty) and replaces the placeholder favicon with a red `ZZ` SVG sleep icon so Windows taskbar buttons and tabs remain identifiable.
- Fork defaults (`v3/worker/core/prefs.mjs`, `v3/worker/modes/number.mjs`, `v3/data/options/index.js`): `number: 0` (discard starting from 0 tabs) and `period: 360` (6 minutes), background tabs only (`exclude-active: true`).
- Run blank placeholder tests with `node --test tests/blank-visibility.test.cjs`.
