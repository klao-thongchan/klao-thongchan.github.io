# SOP: Promoting `test/` to Production

Run this procedure in order whenever promoting validated changes from `test/` to production (repository root). Every step ends on a checkable gate.

---

## 1. Pre-Flight & Backup

1. Confirm a clean working tree on `main` (`git status` reports zero uncommitted changes).
2. Run baseline checks to confirm staging and current production pass before any edits:
   ```sh
   node test/verify.js
   node verify_prod.js
   ```
3. Snapshot the live production state with an annotated backup tag (replace `<current>` and `<YYYYMMDD>` from `version.json` and today's UTC/local date):
   ```sh
   git tag -a backup/prod-v<current>-<YYYYMMDD> -m "Backup production v<current> before promoting test"
   ```
   **Gate:** Backup tag appears in `git tag -l "backup/*"` and both baseline scripts exit `0`.

---

## 2. File Promotion Matrix

Promote validated files from `test/` to root while keeping test-only artifacts isolated inside `test/`.

| Promote (`test/` → root) | Keep Isolated (do NOT copy to root) |
| --- | --- |
| `test/index.html` → `index.html` | `test/verify.js` (prod uses `verify_prod.js`) |
| `test/capabilities/index.html` → `capabilities/index.html` | `test/version.json`, `test/js/version-meta.js` |
| `test/cv/index.html` → `cv/index.html` | `test/legacy_archive/` |
| `test/404.html` → `404.html` | `test/services/docker-compose.test.yml` (prod uses `services/docker-compose.yml`) |
| `test/css/portfolio.css` → `css/portfolio.css` | `test/phase*-spec.json` (prod specs live in `specs/`) |
| `test/cv/css/cv.css` → `cv/css/cv.css` | |
| `test/cv/js/cv.js` → `cv/js/cv.js` | |
| `test/assets/capabilities/*.svg` → `assets/capabilities/*.svg` | |
| `test/js/{app,capabilities,i18n,i18n-data,analytics,cursor-field,theme,utilities}.js` → `js/` | |

Check `diff -rq` on `edge/` and `services/` as well; sync production-applicable security or CSP updates while keeping production hostnames (`klao-thongchan.github.io`), `root /var/www/html`, and indexability (zero `X-Robots-Tag: noindex`).

---

## 3. De-Staging Transformations (Mandatory Edits on Promoted Files)

Apply every transformation below to the root production files:

1. **Remove preview UI and references:**
   - Remove `<div class="preview-bar">...</div>` from `index.html`, `capabilities/index.html`, and `404.html`.
   - Remove `import { BUILD_META } from './version-meta.js';` and `#preview-version` DOM assignments from `js/app.js` and `js/capabilities.js`.
2. **Enforce production storage namespaces:**
   - Replace `klao:test:theme` with `klao:prod:theme` in `js/app.js`, `js/capabilities.js`, and `js/theme.js`.
   - Replace `klao:test:lang` with `klao:prod:lang` in `js/i18n.js`.
3. **Strip test titles & staging copy:**
   - Remove ` — Test` from `<title>` in `index.html` and `capabilities/index.html`.
   - Remove ` — Test` from all four title keys in `js/i18n-data.js` (`en.meta.portfolio_title`, `en.meta.capabilities_title`, `th.meta.portfolio_title`, `th.meta.capabilities_title`).
   - Replace staging wording in `404.html` (`Test Environment`, `Test Staging`, `Return to test overview`) with production wording.
4. **Fix relative asset depths & `404.html` root-relative URLs:**
   - `index.html` favicon: `../assets/img/favicon/favicon.svg` → `assets/img/favicon/favicon.svg`.
   - `capabilities/index.html` favicon: `../../assets/img/favicon/favicon.svg` → `../assets/img/favicon/favicon.svg`.
   - `cv/index.html` favicons/icons: `../../assets/img/favicon/...` → `../assets/img/favicon/...`.
   - `404.html`: use root-relative paths (`/assets/img/favicon/favicon.svg`, `/css/portfolio.css`, `/`, `/capabilities/`, `/cv/`) so error pages resolve from any nested route.
5. **Apply production SEO & indexing metadata:**
   - `index.html`, `capabilities/index.html`, `cv/index.html`: set `<meta name="robots" content="index, follow">`, set `<link rel="canonical" href="https://klao-thongchan.github.io/...">`, and ensure OpenGraph `og:url` / `og:title` / `og:description` match production URLs.
   - `404.html`: keep `<meta name="robots" content="noindex, nofollow, noarchive">` and `script-src 'none'`.
   - `sitemap.xml`: include every public production route (`/`, `/capabilities/`, `/cv/`) with updated `<lastmod>` (`YYYY-MM-DD`).
   - `robots.txt`: verify `Disallow: /test/` and `__usage_ai-training` rules remain intact.

**Gate:** `grep -rnE "preview-bar|preview-version|TEST PREVIEW|klao:test:|— Test" index.html capabilities/ cv/ 404.html js/` returns zero matches.

---

## 4. Google Analytics 4 (GA4) Production Audit

Audit both `js/analytics.js` and every HTML page before release:

1. **Tagging & environment isolation (`js/analytics.js`):**
   - Confirm `MEASUREMENT_ID` matches the production GA4 property (`G-2LC6E9M4Q2`).
   - Confirm `configParams` and `getCurrentEnvironmentParameters()` explicitly set `environment: 'production'` on non-`/test` paths.
   - Confirm `debug_mode: true` and console telemetry logging fire only when `isTestEnvironment()` (`/test`) is true.
   - Keep privacy flags (`allow_google_signals: false`, `allow_ad_personalization_signals: false`) and PII redaction active.
2. **HTML script tags & CSP parity:**
   - Every tracked production page (`index.html`, `capabilities/index.html`, `cv/index.html`) loads `gtag.js?id=G-2LC6E9M4Q2` once and `js/analytics.js` once.
   - CSP `<meta>` tags and `edge/nginx-ingress.conf` include `https://www.googletagmanager.com`, `https://*.google-analytics.com`, `https://*.analytics.google.com`, and `https://*.googletagmanager.com`.
   - `404.html` loads zero scripts (`script-src 'none'`, zero `gtag.js`, zero `analytics.js`).
3. **Event & parameter schema audit:**
   - Every `data-analytics-event` value exists in `ALLOWED_EVENTS`.
   - Every `data-analytics-param-*` attribute (with `-` → `_`) exists in `ALLOWED_PARAMETERS` and contains zero PII (emails or phone numbers).

**Gate:** `verify_prod.js` GA4 audit reports zero disallowed events, zero disallowed parameters, zero PII, and `environment="production"` verified.

---

## 5. Version, Build Metadata, Verification Coverage & Docs

1. Update `version.json` to the promoted release version (e.g. `1.3.3`).
2. Increment `test/version.json` to the next preview version (e.g. `1.3.4`) and update static fallback version text in `test/index.html` and `test/capabilities/index.html` `.preview-bar` spans so staging stays independent.
3. Generate build metadata for both environments:
   ```sh
   node scripts/generate-version.js
   ```
   (Updates `js/version-meta.js` and `test/js/version-meta.js` with version, UTC date, and `HEAD` SHA.)
4. Update `verify_prod.js` whenever promoted files add new pages, scripts, SVGs, i18n keys, or GA4 events/parameters so production checks match `test/verify.js` coverage.
5. Update `README.md`:
   - Current production release version and date at the top.
   - Live links list and `What’s in the portfolio` summary.
   - `Structure` table for any newly promoted files/directories.
   - New entry under `## Version History`.

---

## 6. Final Verification & Release

Run the full verification suite after all edits:

```sh
node scripts/generate-version.js
node verify_prod.js
node test/verify.js
node --check js/app.js js/capabilities.js js/i18n.js js/i18n-data.js js/analytics.js js/theme.js js/utilities.js js/cursor-field.js cv/js/cv.js
node --test services/server.test.js services/data/db.test.js
```

Perform a local HTTP smoke check (`python3 -m http.server`) verifying HTTP `200` on `/`, `/capabilities/`, `/cv/`, and `/404.html`, and confirming rendered HTML contains zero `preview-bar` or `klao:test:` strings.

Commit all changes on `main`, push `main` and the backup tag (`git push origin main` and `git push origin backup/prod-v<current>-<YYYYMMDD>`), and verify `git status` is clean.

---

## 7. Rollback Procedure

If a production regression is discovered after pushing:

1. Identify the pre-promotion backup tag (`git tag -l "backup/*"`).
2. Restore the root production paths from that tag without clobbering newer `test/` work if needed, or revert the promotion commit (`git revert <promotion-sha>`), regenerate version metadata (`node scripts/generate-version.js`), run `node verify_prod.js`, and push `main`.
