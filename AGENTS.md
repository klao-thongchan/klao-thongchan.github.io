# Repository Guide for AI Agents

This is a static GitHub Pages portfolio site (`main` branch publishes repository root directly via `.nojekyll` and `.github/workflows/pages.yml`).

- **Production:** repository root (`index.html`, `capabilities/`, `cv/`, `404.html`, `js/`, `css/`, `assets/`, `edge/`, `services/`, `specs/`, `version.json`).
- **Staging:** `test/` (`test/index.html`, `test/capabilities/`, `test/cv/`, `test/404.html`, `test/js/`, `test/css/`, `test/assets/`, `test/version.json`).

## Task Routing

- **Promote `test/` to production, audit GA4 tags, or cut a release:** Read [`docs/PROMOTE_TEST_TO_PROD_SOP.md`](docs/PROMOTE_TEST_TO_PROD_SOP.md) before editing any files and satisfy every verification gate before committing or pushing `main`.
- **Edit `test/` only:** Run `node scripts/generate-version.js --test-only` and `node test/verify.js`; keep `test/` isolated (`noindex`, `preview-bar`, `klao:test:*`, `/test/`).
- **Edit production or shared configs:** Run `node scripts/generate-version.js`, `node verify_prod.js`, and `node test/verify.js`.
