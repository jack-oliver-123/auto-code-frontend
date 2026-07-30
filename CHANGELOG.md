# Changelog

All notable changes to this project will be documented in this file.

## [0.1.0.0] - 2026-07-30

### Added

- Create, inspect, edit, generate, preview, and deploy applications from authenticated owner workspaces.
- Browse featured applications and manage applications and chat history from responsive administrator views.
- Restore server-backed conversations with cursor pagination, sanitized Markdown, and reproducible browser QA coverage.

### Changed

- Redesign the public home, authenticated library, authentication shell, navigation, and administration surfaces for desktop and mobile workflows.
- Harden generated-preview isolation, generation lifecycle handling, request race protection, and high-volume rendering behavior.

### Fixed

- Handle terminal SSE `error` events as generation failures while preserving safe messages, partial output, and the previous preview instead of reporting premature EOF.
- Prevent failed or in-progress first-generation attempts from being mistaken for deployable drafts after reload.

### Removed

- Remove the unused starter counter store.
