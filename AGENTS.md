# Auto Tab Discard (Fork)

- Fork of `rNeomy/auto-tab-discard` (`upstream` remote) owned by `silidev` (`origin` remote).
- Active browser extension target for Microsoft Edge / Chrome is `v3/` (Manifest V3).
- Fork customization in `v3/worker/plugins/blank/blank.js`: sets discarded-window placeholder title to `[z] <tab-title>` (falling back to localized `blank_header` if `title` is empty) so Windows taskbar buttons show the window's page title instead of truncating after `(Discarded Window)`.
- Run blank placeholder tests with `node --test tests/blank-visibility.test.cjs`.
