# Changelog

This document records all notable updates by version.

## Format

Each version should follow this structure:

```markdown
## [version] - YYYY-MM-DD

### Added
- Feature description

### Fixed
- Issue description

### Optimized
- Improvement description
```

## [1.2.0] - 2026-11-06

### Added
- Added configuration backup, export, import validation, restore point history, and restore workflows in System Tools.
- Added configuration operation results with service restart details, rollback feedback, and an explicit unconfirmed-result state when the final response is unavailable.
- Added an Audit Log page with operation log queries and filtering.
- Added IEC 61850 channel parameters, report configuration, and point mapping validation and CSV support.
- Added topology realtime point displays and device status indicators, with product point selection for node bindings.

### Fixed
- Prevented navigation and conflicting actions during configuration import, restore, and service restart operations, and invalidated cached topology data after configuration changes.
- Improved topology normalization, connection handling, drag-and-drop validation, and product image matching.
- Fixed existing TypeScript errors and updated outdated unit tests, including table request and pagination assertions.
- Corrected signed updater artifact handling, including macOS update bundles, in the release pipeline.

### Optimized
- Unified channel and device point tables with shared editing, filtering, pagination, CSV import/export, and realtime value handling.
- Refined visual modeling and rule chain editors with shared toolbars, clearer connection hints, and consistent card forms and styling.
- Renamed MQTT settings to Cloud Link and refined reporting, certificate, storage, firmware upgrade, and confirmation dialog interactions.

## [1.1.0] - 2026-08-27

### Added
- Implemented the visual modeling module foundation, including model list management, a canvas-based editor, custom node types, edge editing, undo/redo, auto layout, fullscreen mode, and JSON/PNG import/export support.
- Added persisted visual modeling store/types and supporting dependencies for node resizing and canvas image export to prepare the new modeling workflow.
- Added instance sync API support and history service configuration API/types to extend device and storage related backend integration.
- Added rule trigger configuration, execution history, and visual execution-flow details for easier troubleshooting.
- Added role-based page and operation permission checks.

### Fixed
- Added loading states to channel, device, publish, execute, and user operation dialogs to reduce duplicate submissions during asynchronous actions.
- Corrected MQTT status wording from "Prodict SN" to "Product SN" and aligned several submit/apply flows with safer request lifecycle handling.
- Improved request and login error handling so failure messages remain readable in exceptional cases.
- Added validation for custom components and bindings in topology containers before persistence.

### Optimized
- Refactored MQTT and storage configuration pages into collapsible sections with clearer left-right layouts, sticky status panels, and improved action placement.
- Extended system configuration forms with `modsrv_url`, history service settings, and subscribe pattern interval controls for more complete service-side configuration.
- Enhanced shared UI components such as `IconButton` and `LightCollapseCard` to support loading feedback and footer actions for more consistent interaction behavior.
- Upgraded Element Plus and unified the light-theme styling for tables, forms, dialogs, pagination, navigation, and layout components.
- Hidden the ID column in channel, model, and rule main lists to reduce redundant information.

## [0.2.0] - 2026-04-20

### Added
- Released the first internal beta version, providing a more complete and stable closed-test experience.

### Fixed
- Systematically fixed historical issues reported in previous versions and resolved known blockers that affected daily usage.
- Addressed accumulated defects across core workflows to improve overall reliability and consistency.

### Optimized
- Refined overall interaction details and upgrade experience to make the product easier to use during internal testing.

## [0.1.15] - 2026-04-10

### Added
- Added a dedicated CAN parameter form and default channel settings to improve CAN channel setup consistency.
- Added full CAN point and mapping support across table columns, validation, and CSV import/export workflows.

### Fixed
- Fixed device point table subscription reuse and cleanup issues to prevent stale realtime updates during fast view switching.

### Optimized
- Unified request error handling and update/install progress feedback for clearer user-facing status messages.

## [0.1.13] - 2026-02-09

### Optimized
- Added initialization configuration functionality.

## [0.1.12] - 2026-02-06

### Optimized
- Updated front-end operation page styling.

## [0.1.9] - 2025-12-16

### Fixed
- Improved multi-platform packaging behavior.

---

## [0.1.8] - 2025-12-16

### Fixed
- Resolved title display issue.

---

## [0.1.7] - 2025-01-XX

### Added
- Added changelog support.
- Supported displaying update notes in automatic update prompts.

### Fixed
- Fixed incorrect version naming in package file names.
- Fixed ARM64 build path issues.

### Optimized
- Optimized build flow to extract version from git tag automatically.
- Improved error handling and debug information.

---

## [0.1.0] - 2025-01-XX

### Added
- Initial release.
- Basic PC management features.
