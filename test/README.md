# Test Environment — Portfolio, Capabilities & CV Preview

Isolated staging environment for previewing updates before promoting them to production.

**Current test version: v1.3.6** (tracked in `version.json` and generated into `js/version-meta.js`)

## Isolation safeguards

- **Preferences**: Uses `klao:test:theme` (light/dark) and `klao:test:lang` (EN/TH) in `localStorage` so test preferences never affect production.
- **Indexing**: All HTML pages include `<meta name="robots" content="noindex, nofollow, noarchive">` and are excluded in root `robots.txt`.
- **Analytics**: `js/analytics.js` tags GA4 events and config with `environment: "test"` and `debug_mode: true`.
- **Security**: Strict CSP meta tags, zero inline scripts, zero inline styles in `cv/index.html`, and zero-script `404.html` (`script-src 'none'`).

## What’s in test

- **Bilingual toggle (EN / TH)** defaulting to browser locale (`navigator.languages` / `navigator.language`), with `?lang=en|th` URL override and cross-tab sync (`js/i18n.js`, `js/i18n-data.js`).
- **Action-oriented Thai localization** written without first-person pronouns (`ผม`), preserving technical terms, roles, tools, and metrics in English.
- **Localized Thai SVG diagrams** under `assets/capabilities/*-th.svg` swapped automatically when switching languages.
- **Interactive technical glossary bubbles / overlays** (`js/glossary.js`) explaining 24 terms (`RACI`, `L10n`, `MNP`, `CDN`, `PRD`, `UAT`, `RAG`, `ETL`, `CAC`, `LTV`, `ARPU`, `RFM`, `GA4`, `GTM`, `SOP`, `PII`, `WAF`, `CSP`, `HMAC-SHA256`, `SQLi`, `DR`, `P&L`, `3P Payment`, `Webhook`) in English and Thai using the native Popover API (`popover="hint"` with `beforetoggle` fallback) and CSS Anchor Positioning (`@supports (position-area: block-start)` and position-aware arrows via `@supports (container-type: anchored)`).
- **Bilingual Site Documents page** (`/test/docs/`, `js/docs.js`) documenting the tech stack, build workflow, Prod vs Test environment isolation matrix, and QA/release commands with footer links across all staging pages.

## Local preview & verification

From the repository root:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/test/` (and `/test/capabilities/`, `/test/docs/`, `/test/cv/`, `/test/404.html`).

Before pushing test changes:

```sh
node scripts/generate-version.js --test-only
node test/verify.js
node verify_prod.js
```

## Changelog

### v1.3.6
- Added bilingual EN/TH Site Documents page (`/test/docs/`, `js/docs.js`) covering the tech stack, localization and staging workflow, Prod vs Test comparison table, and QA/release commands.
- Added footer links to `Documents` across staging Portfolio, Capabilities, Documents (current-page indicator), and zero-script `404.html` while leaving production untouched.
- Extended `scripts/check-contracts.js` and `test/verify.js` to cover `test/docs/index.html` and `test/js/docs.js` (preview banner, security, i18n, and GA4 audits).
- Registered `test/README.md` in `scripts/text-budgets.json` and added the Test Docs link to root `README.md`.

### v1.3.5
- Rewrote Thai copy across Portfolio and Capabilities to remove `ผม` and lead with clear action words.
- Added bilingual EN/TH technical glossary popover bubbles (`js/glossary.js`) across Portfolio, Capabilities, and CV (including `RACI`, `L10n`, `MNP`, `CDN`, and 20 more terms).
- Updated localized Thai SVG diagrams (`assets/capabilities/*-th.svg`) and `404.html` for natural, concise Thai phrasing.
- Added `test/README.md` and extended `test/verify.js` with glossary coverage and zero-`ผม` checks.

### v1.3.4
- Added bilingual EN/TH toggle with browser locale detection, localized SVG diagrams, and scrollspy navigation in `/test/`.
