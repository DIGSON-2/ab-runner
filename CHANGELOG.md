# Changelog

## [Unreleased]

### Added

- Response viewer: search, JSON tree, pretty/raw, download, size/time and redirect info.
- Query and path parameter editors (`:id`) with encoding and environment values.
- CSV/JSONL Runner data, JSON/CSV run reports and failed-only rerun.
- Context menus, `Ctrl+K` command palette and undo bar.
- Session cookie jar, redirect control, proxy and mTLS/CA settings.
- `pm.test` assertions and `pm.expect` helpers.
- Parallel Runner (up to 10 requests), scripts in parallel, and stop-on-error.
- Improved auth presets (401 refresh, SDEK, bearer, status assertion, save token).
- Secrets encryption at rest (`safeStorage`) and masking in details/history/reports.
- Diagnostics log with rotation and diagnostics export.
- Postman v2.1 collection export and OpenAPI/Swagger import (JSON/YAML).
- Lazy tree rendering, `content-visibility` and bounded result/history tables.
- WebSocket client and gRPC unary client.
- RU/EN switch, status bar and accessibility layer (ARIA dialogs, focus trap, skip-link).
- Portable Windows build, winget manifest generator and beta update channel.
- Whole Runner item in body via `{{$item}}` / `{{$item.path}}`.
- In-app screen-recorded tutorials with cursor and step captions, searchable reference, welcome screen polish.
- Faster release script: winCodeSign cache reuse and disabled npm rebuild.
- History details show Runner data, original request body (with placeholders) and sent body separately.
- Large request bodies moved to `bodies/` files; history bodies deduplicated in `history-bodies/`.
- Editor adaptive modes: plain CodeMirror for large text and file-backed mode for bodies over 1 MB.
- History pages use lightweight summaries; full entries load on demand; large detail blocks expand on click.
- Release script uses parallel asset upload, SHA256 verification, retry on transient upload errors, latest-only-after-verification, and `-SkipPortable`.

### Changed

- Auto-update moved to a floating banner and checked on every launch.
- Collapsed folders no longer build child DOM until expanded.
- Tree search is debounced; large result tables are capped.

### Fixed

- Large numeric IDs are kept as strings instead of losing precision.
- Auto-update checks handle GitHub rate limits and missing `latest.yml`.
- Report file names no longer contain repeated dashes.

## [1.1.20]

- Previous public release.
- Auto-update reliability, safe JSON number handling, hotkeys and initial response improvements.

## [1.1.19]

- Previous public release.
