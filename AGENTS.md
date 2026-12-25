# AGENTS.md — UI & Engineering Standards

Develop and verify UI changes inside `/test/` first, keeping root production web files untouched until explicit promotion. Run `npm test` after edits, and regenerate staging metadata with `node scripts/generate-version.js --test-only` only when `test/version.json` changes.

## Layout & Inline Flow
- Wrap prose inside any flex or grid container (`display: flex` / `grid`, e.g., `.diagram-steps li`) in a block element (`<p>` or `<span>`) so text, inline `<code>`, and `<button class="glossary-term">` flow horizontally instead of becoming stacked flex/grid items.
- Use direct-child selectors for structural card slots (`.diagram-steps li > p`, `.diagram-steps li > code`) so nested inline chips (`code.doc-code`) and ancestor prose rules (`.delivery-note p`) stay isolated.
- Keep card grids, step flows, and tables cleanly reflowable across desktop, tablet (`<= 1000px`), and mobile (`<= 760px`).

## Inline Controls & Glossary Popovers
- Style `.glossary-term` with `display: inline`, `text-align: inherit`, and baseline-anchored `text-decoration-line: underline; text-decoration-style: dotted; text-underline-offset: 2px; text-decoration-skip-ink: auto;` so underlines clear Thai diacritics and tall line heights cleanly.
- Keep interactive glossary triggers out of `a, button, summary, svg, h1–h3, [popover]`.
- Build tooltips/popovers with the native Popover API (`popover="hint"` with a `beforetoggle` fallback to `auto`), CSS Anchor Positioning gated under `@supports (position-area: block-start)`, anchored arrows under `@supports (container-type: anchored)`, and a fixed bottom-card fallback. Satisfy WCAG 1.4.13 (hoverable, Esc/light-dismissible, persistent).

## Diagrams & Visuals
- Use one visual representation per workflow or architecture concept: responsive semantic `<ol class="diagram-steps">` for text-heavy step flows (so Thai copy and glossary terms reflow cleanly) and standalone `.svg` diagrams inside `.showcase-figure`.

## Bilingual Copy (EN / TH) & Typography
- Keep English copy in semantic HTML and Thai translations in `js/i18n-data.js` using concise, natural, action-first Thai without `"ผม"`, preserving technical terms, tools, roles, and metrics in English.
- Initialize `initI18n()` before `initGlossary()`, and tune Thai line-height and heading tracking under `html[lang="th"]`.

## Security, Isolation & Print
- Maintain strict CSP (`script-src 'self'`, `style-src 'self'`, zero inline scripts, zero inline `style="..."` in CV, and a zero-script `404.html`).
- Keep `/test/` preferences isolated under `klao:test:*` (`klao:test:theme`, `klao:test:lang`).
- Strip interactive chrome and glossary underlines under `@media print`.
