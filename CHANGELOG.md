# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-13

### Added

- First version of the Windhager myComfort integration, created from the Gladys JavaScript template.
- Boiler device read from the myComfort gateway (Digest authentication): boiler temperature, setpoint, output, burner, alarm, burner starts and operating time.
- Scene triggers `burner_state_changed` and `boiler_alarm_changed`, scene action `refresh_boiler`, dashboard widget `boiler_status`.
- "Test the connection" button in the Configuration screen.
- Manifest texts and documentation in English, French, German and Spanish.

### Changed

- Checked the SDK: `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The demonstration devices, weather provider, scenes and widget of the template.

[Unreleased]: https://github.com/gboulvin/gladys-windhager-mycomfort/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-windhager-mycomfort/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-windhager-mycomfort/releases/tag/v1.1.0
