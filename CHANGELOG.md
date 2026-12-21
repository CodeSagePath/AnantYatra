# Changelog

All notable changes to this project will be documented in this file.
Format: https://keepachangelog.com/en/1.1.0/ · Versions: https://semver.org/

## [Unreleased]

## [1.1.0] - 2026-12-21
### Added
- Regional routing coverage across India and neighbouring countries, coverage API, and `/api/data/osm` ODbL offer (feat-001)
- Worldwide India-first place search with Photon typeahead and Nominatim fallback (feat-002 Part A)
- Smart initial map view, viewport memory, locate button, configurable tile URL, and km/miles unit switch (feat-003)
- Monthly Valhalla road-data refresh, probe gate, and one-command rollback scripts (feat-004)
- Alternative routes, avoid tolls/highways/ferries toggles, and Scooter mode (feat-005)
- Calibrated arrival time ranges with India speed caps and `no live traffic` disclaimer (feat-006 Part A)
- Turn-by-turn directions panel with multi-language support and opt-in device voice guidance (feat-007)
- Share links control: private toggle, expiry dates, token regeneration, and WhatsApp/Telegram OpenGraph previews (feat-008)
- GPX/KML navigation export, Open in Google Maps links, and offline saved-trips cache (feat-009)
- Privacy policy page, data & attribution page, SEO/OpenGraph tags, `robots.txt`, `sitemap.xml`, sample trip link, and DB-backed `/api/health` check (feat-011)

### Changed
- Automatic check-in is off by default and recorded check-ins are pruned after 30 days (fix-003)

### Security
- Added public endpoint rate limits, Valhalla localhost binding & resource caps, admin role hardening, safe error responses, strict CORS/body caps, automated SQLite backups & migrations, and owner-email redaction on shared links (fix-001…fix-011)

## [1.0.0] - 2026-08-05
- Initial public release of AnantYatra route planner.

