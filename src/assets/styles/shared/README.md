# Shared EMS theme snapshot

This directory mirrors the `ems-color-tokens` shared theme repository.

Source version: `@monarch/ems-color-tokens` 0.2.0, commit `c60f810`.

- `patterns.css` and `element-plus/` are the shared layer.
- `../ems-colors.css` and `../ems-components.css` are the matching shared color and component tokens.
- `../patterns.css`, `../element/ele-page-header.scss`, and `../element/ele-card.scss` remain edge configuration app styles.
- Legacy duplicate Element Plus adapters stay in `../element/` for reference but are no longer included by the active shared entry.

When syncing the shared theme, update the snapshot files together and keep app-specific rules in the local extension files. The shared Element Plus entry and variables load after the vendor CSS.
