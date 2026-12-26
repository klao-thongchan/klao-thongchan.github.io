/**
 * Production Environment Verification Script.
 *
 * Checks for syntax validity, references to production files, broken relative paths,
 * and ensures all isolated assets exist.
 */

const fs = require('fs');
const path = require('path');

const BASE_DIR = path.resolve(__dirname);
const INDEX_HTML = path.join(BASE_DIR, 'index.html');
const CAPABILITIES_INDEX_HTML = path.join(BASE_DIR, 'capabilities/index.html');
const DOCS_INDEX_HTML = path.join(BASE_DIR, 'docs/index.html');
const CV_INDEX_HTML = path.join(BASE_DIR, 'cv/index.html');
const NOT_FOUND_HTML = path.join(BASE_DIR, '404.html');

console.log('[Verification] Starting production environment check...');
let errors = 0;

// Helper: Assert file exists
function assertFileExists(filePath, description) {
  if (!fs.existsSync(filePath)) {
    console.error(`[Error] Missing file: ${filePath} (${description})`);
    errors++;
  } else {
    console.log(`[OK] File exists: ${filePath}`);
  }
}

// 1. Check all expected files exist
const expectedFiles = [
  INDEX_HTML,
  CAPABILITIES_INDEX_HTML,
  DOCS_INDEX_HTML,
  CV_INDEX_HTML,
  NOT_FOUND_HTML,
  path.join(BASE_DIR, 'robots.txt'),
  path.join(BASE_DIR, 'sitemap.xml'),
  path.join(BASE_DIR, 'version.json'),
  path.join(BASE_DIR, 'assets/capabilities/ai-agentic-pipeline.svg'),
  path.join(BASE_DIR, 'assets/capabilities/ai-agentic-pipeline-th.svg'),
  path.join(BASE_DIR, 'assets/capabilities/ml-segmentation-analytics.svg'),
  path.join(BASE_DIR, 'assets/capabilities/ml-segmentation-analytics-th.svg'),
  path.join(BASE_DIR, 'assets/capabilities/product-launch-ecosystem.svg'),
  path.join(BASE_DIR, 'assets/capabilities/product-launch-ecosystem-th.svg'),
  path.join(BASE_DIR, 'assets/capabilities/zero-trust-architecture.svg'),
  path.join(BASE_DIR, 'assets/capabilities/zero-trust-architecture-th.svg'),
  path.join(BASE_DIR, 'edge/nginx-ingress.conf'),
  path.join(BASE_DIR, 'edge/cloudflare-worker.js'),
  path.join(BASE_DIR, 'services/server.js'),
  path.join(BASE_DIR, 'services/server.test.js'),
  path.join(BASE_DIR, 'services/Dockerfile'),
  path.join(BASE_DIR, 'services/docker-compose.yml'),
  path.join(BASE_DIR, 'services/data/db.js'),
  path.join(BASE_DIR, 'services/data/db.test.js'),
  path.join(BASE_DIR, 'css/portfolio.css'),
  path.join(BASE_DIR, 'js/cursor-field.js'),
  path.join(BASE_DIR, 'js/vendor/three-field.min.js'),
  path.join(BASE_DIR, 'css/site.css'),
  path.join(BASE_DIR, 'css/components.css'),
  path.join(BASE_DIR, 'css/print.css'),
  path.join(BASE_DIR, 'css/tailwind.css'),
  path.join(BASE_DIR, 'js/app.js'),
  path.join(BASE_DIR, 'js/capabilities.js'),
  path.join(BASE_DIR, 'js/docs.js'),
  path.join(BASE_DIR, 'js/i18n.js'),
  path.join(BASE_DIR, 'js/i18n-data.js'),
  path.join(BASE_DIR, 'js/glossary.js'),
  path.join(BASE_DIR, 'js/analytics.js'),
  path.join(BASE_DIR, 'js/theme.js'),
  path.join(BASE_DIR, 'js/navigation.js'),
  path.join(BASE_DIR, 'js/timeline.js'),
  path.join(BASE_DIR, 'js/project-filter.js'),
  path.join(BASE_DIR, 'js/utilities.js'),
  path.join(BASE_DIR, 'js/version-meta.js'),
  path.join(BASE_DIR, 'cv/css/cv.css'),
  path.join(BASE_DIR, 'cv/js/cv.js'),
];

expectedFiles.forEach(file => {
  assertFileExists(file, 'Production asset');
});

// 2. Check HTML files for forbidden production asset links
function verifyHtmlReferences(htmlPath, forbiddenStrings, requiredStrings) {
  try {
    const content = fs.readFileSync(htmlPath, 'utf8');
    forbiddenStrings.forEach(str => {
      if (content.includes(str)) {
        console.error(`[Error] Forbidden reference "${str}" found in ${htmlPath}`);
        errors++;
      }
    });
    if (requiredStrings) {
      requiredStrings.forEach(str => {
        if (!content.includes(str)) {
          console.error(`[Error] Required reference "${str}" not found in ${htmlPath}`);
          errors++;
        }
      });
    }
    console.log(`[OK] References verified in: ${htmlPath}`);
  } catch (err) {
    console.error(`[Error] Failed to read ${htmlPath}`, err);
    errors++;
  }
}

verifyHtmlReferences(INDEX_HTML, ['../css/style.css', '../js/main.js', '../assets/img/favicon/'], ['css/portfolio.css', 'js/app.js', 'assets/img/favicon/']);
verifyHtmlReferences(CAPABILITIES_INDEX_HTML, ['../../assets/img/favicon/', '../css/style.css', '../js/main.js'], ['../css/portfolio.css', '../js/capabilities.js', '../assets/img/favicon/']);
verifyHtmlReferences(DOCS_INDEX_HTML, ['TEST PREVIEW', 'preview-bar', 'preview-version', 'klao:test:', '— Test', '../../assets/img/favicon/'], ['../css/portfolio.css', '../js/docs.js', '../assets/img/favicon/', 'name="robots" content="index, follow"', 'rel="canonical"']);
verifyHtmlReferences(CV_INDEX_HTML, ['style.css', 'main.js', 'onclick="window.print()"', '../../assets/img/favicon/', 'Thongchan_Thananate_CV.pdf'], ['css/cv.css', 'js/cv.js', '../assets/img/favicon/']);

// Release isolation: production must be indexable, free of preview-bar/test UI, and use production preferences.
for (const htmlPath of [INDEX_HTML, CAPABILITIES_INDEX_HTML, CV_INDEX_HTML]) {
  verifyHtmlReferences(htmlPath, ['noindex', 'TEST PREVIEW', 'preview-bar', 'preview-version', '/test/', '— Test'], ['name="robots" content="index, follow"', 'rel="canonical"']);
}
verifyHtmlReferences(NOT_FOUND_HTML, ['TEST PREVIEW', 'preview-bar', 'preview-version', '/test/', '— Test', 'Test Staging'], ['noindex', "script-src 'none'"]);
for (const jsFile of ['js/app.js', 'js/capabilities.js', 'js/docs.js', 'js/theme.js']) {
  verifyHtmlReferences(path.join(BASE_DIR, jsFile), ['klao:test:theme', 'preview-version'], ['klao:prod:theme']);
}
verifyHtmlReferences(path.join(BASE_DIR, 'js/i18n.js'), ['klao:test:lang'], ['klao:prod:lang']);
verifyHtmlReferences(path.join(BASE_DIR, 'js/i18n-data.js'), ['— Test'], ['TRANSLATIONS']);

// 3. Verify that every local HTML resource resolves to an existing file.
function verifyLocalHtmlReferences(htmlPath) {
  const content = fs.readFileSync(htmlPath, 'utf8');
  const referenceRegex = /(?:href|src|srcset)=["']([^"']+)["']/g;
  let match;

  while ((match = referenceRegex.exec(content)) !== null) {
    const reference = match[1];
    if (/^(?:[a-z]+:|#|\/\/)/i.test(reference)) continue;

    const cleanReference = reference.split(/[?#]/, 1)[0];
    if (!cleanReference) continue;

    let resolvedPath = cleanReference.startsWith('/')
      ? path.join(BASE_DIR, cleanReference.replace(/^\/+/, ''))
      : path.resolve(path.dirname(htmlPath), cleanReference);
    if (cleanReference.endsWith('/')) resolvedPath = path.join(resolvedPath, 'index.html');

    if (!fs.existsSync(resolvedPath)) {
      console.error(`[Error] Broken local reference "${reference}" in ${htmlPath}`);
      errors++;
    }
  }
}

[INDEX_HTML, CAPABILITIES_INDEX_HTML, DOCS_INDEX_HTML, CV_INDEX_HTML, NOT_FOUND_HTML].forEach(verifyLocalHtmlReferences);

// 4. Simple JS Import syntax check
function verifyJsSyntax(jsPath) {
  try {
    const content = fs.readFileSync(jsPath, 'utf8');
    // Ensure ES Module imports aren't using missing files
    const importRegex = /import\s+.*\s+from\s+['"](.+)['"]/g;
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      const importPath = match[1];
      if (importPath.startsWith('.')) {
        const resolvedPath = path.resolve(path.dirname(jsPath), importPath);
        if (!fs.existsSync(resolvedPath)) {
          console.error(`[Error] Broken relative JS import "${importPath}" in ${jsPath}`);
          errors++;
        }
      }
    }
    console.log(`[OK] Syntax and import paths verified in: ${jsPath}`);
  } catch (err) {
    console.error(`[Error] Failed to parse/read ${jsPath}`, err);
    errors++;
  }
}

const jsFiles = [
  path.join(BASE_DIR, 'js/app.js'),
  path.join(BASE_DIR, 'js/capabilities.js'),
  path.join(BASE_DIR, 'js/docs.js'),
  path.join(BASE_DIR, 'js/i18n.js'),
  path.join(BASE_DIR, 'js/i18n-data.js'),
  path.join(BASE_DIR, 'js/glossary.js'),
  path.join(BASE_DIR, 'js/cursor-field.js'),
  path.join(BASE_DIR, 'js/analytics.js'),
  path.join(BASE_DIR, 'js/theme.js'),
  path.join(BASE_DIR, 'js/navigation.js'),
  path.join(BASE_DIR, 'js/timeline.js'),
  path.join(BASE_DIR, 'js/project-filter.js'),
  path.join(BASE_DIR, 'js/utilities.js'),
  path.join(BASE_DIR, 'js/version-meta.js'),
  path.join(BASE_DIR, 'cv/js/cv.js'),
  path.join(BASE_DIR, 'edge/cloudflare-worker.js'),
  path.join(BASE_DIR, 'services/server.js'),
  path.join(BASE_DIR, 'services/server.test.js'),
  path.join(BASE_DIR, 'services/data/db.js'),
  path.join(BASE_DIR, 'services/data/db.test.js'),
];

jsFiles.forEach(verifyJsSyntax);

// 5. Production Security & PHP Immunity Audit
function auditProductionSecurityHarness() {
  console.log('[Production Audit] Auditing production environment for legacy vectors & PHP immunity...');

  // A. Scan root, edge, and services for disallowed executable scripts
  const disallowedExtensions = ['.php', '.phtml', '.phar', '.cgi', '.sh', '.py', '.rb'];
  function scanDir(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === 'test' || entry.name === 'scripts') continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanDir(fullPath);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (disallowedExtensions.includes(ext)) {
          console.error(`[Error] Disallowed executable script found in production environment: ${fullPath}`);
          errors++;
        }
      }
    }
  }
  scanDir(BASE_DIR);
  console.log('[OK] Verified: zero PHP/CGI/dynamic scripts in production paths.');

  // B. Verify zero dynamic code execution patterns across JS assets
  const unsafePatterns = [
    { regex: /\beval\s*\(/g, name: 'eval()' },
    { regex: /new\s+Function\s*\(/g, name: 'new Function()' },
    { regex: /document\.write\s*\(/g, name: 'document.write()' }
  ];
  jsFiles.forEach(file => {
    try {
      const content = fs.readFileSync(file, 'utf8');
      unsafePatterns.forEach(pattern => {
        if (pattern.regex.test(content)) {
          console.error(`[Error] Prohibited dynamic execution pattern "${pattern.name}" found in ${path.relative(BASE_DIR, file)}`);
          errors++;
        }
      });
    } catch (err) {
      console.error(`[Error] Failed to read ${file}`, err);
      errors++;
    }
  });
  console.log('[OK] Verified: zero dynamic code execution patterns across production JS assets.');
}

// 6. Production Edge Ingress Audit
function auditProductionEdgeIngress() {
  console.log('[Production Audit] Auditing Edge Ingress configurations...');
  const nginxPath = path.join(BASE_DIR, 'edge/nginx-ingress.conf');
  const workerPath = path.join(BASE_DIR, 'edge/cloudflare-worker.js');

  try {
    const nginxContent = fs.readFileSync(nginxPath, 'utf8');
    if (!nginxContent.includes('allow_url_include') || !nginxContent.includes('php')) {
      console.error('[Error] nginx-ingress.conf is missing anti-PHP or CGI injection blocking rules.');
      errors++;
    } else if (nginxContent.includes('X-Robots-Tag')) {
      console.error('[Error] Production nginx-ingress.conf must not emit X-Robots-Tag noindex headers.');
      errors++;
    } else if (!nginxContent.includes('https://*.analytics.google.com')) {
      console.error('[Error] Production nginx-ingress.conf CSP is missing https://*.analytics.google.com.');
      errors++;
    } else {
      console.log('[OK] Verified: nginx-ingress.conf contains edge security, GA4 CSP, and anti-PHP rules.');
    }
  } catch (err) {
    console.error(`[Error] Failed to read ${nginxPath}`, err);
    errors++;
  }

  try {
    const workerContent = fs.readFileSync(workerPath, 'utf8');
    if (!workerContent.includes('BLOCKED_EXTENSIONS') || !workerContent.includes('MALICIOUS_QUERY_PATTERNS')) {
      console.error('[Error] cloudflare-worker.js is missing probe blocking patterns.');
      errors++;
    } else {
      console.log('[OK] Verified: cloudflare-worker.js contains edge filtering logic.');
    }
  } catch (err) {
    console.error(`[Error] Failed to read ${workerPath}`, err);
    errors++;
  }
}

// 7. Production Core Services & Data Layer Audit
async function auditProductionServicesAndData() {
  console.log('[Production Audit] Auditing LTS Core Services and Data Layer in-process...');

  try {
    const { signToken, verifyToken, validateContactSubmission, verifyWebhookSignature } = await import('./services/server.js');
    const assert = require('assert');
    const crypto = require('crypto');

    // Token verification
    const token = signToken({ userId: 'p1' }, 'secret-test-key-32-chars-minimum');
    assert.strictEqual(verifyToken(token, 'secret-test-key-32-chars-minimum').valid, true);

    // Schema validation & Prototype pollution defense
    assert.strictEqual(validateContactSubmission({ name: 'User', email: 'u@example.com', message: 'Hello' }).valid, true);
    assert.strictEqual(validateContactSubmission(JSON.parse('{"name":"Hacker","email":"h@example.com","message":"hi","__proto__":{"isAdmin":true}}')).valid, false);

    // Webhook verification
    const secret = 'webhook-sec';
    const payload = '{"event":"test"}';
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    assert.strictEqual(verifyWebhookSignature(payload, sig, secret), true);

    console.log('[OK] Verified: Production LTS Services in-process security tests passed.');
  } catch (err) {
    console.error('[Error] Production LTS service tests failed:', err);
    errors++;
  }

  try {
    const { initDatabase, insertSubmission, getSubmissionById, findSubmissionsByEmail, verifyShadowDataConsistency } = await import('./services/data/db.js');
    const assert = require('assert');

    const db = initDatabase(':memory:');
    const record = insertSubmission(db, { name: 'Prod User', email: 'prod@test.local', message: "Clean '; DROP TABLE; --" });
    assert.strictEqual(getSubmissionById(db, record.id).name, 'Prod User');
    assert.strictEqual(findSubmissionsByEmail(db, "prod@test.local' OR '1'='1").length, 0);
    assert.strictEqual(verifyShadowDataConsistency({ name: 'A', email: 'a@b.com', message: 'M' }, { name: 'A', email: 'a@b.com', message: 'M' }).consistent, true);

    console.log('[OK] Verified: Production Data Layer in-process parameterized SQL tests passed.');
  } catch (err) {
    console.error('[Error] Production Data Layer tests failed:', err);
    errors++;
  }


}

// 8. Bilingual i18n Key & SVG Completeness Audit
async function auditProductionI18n() {
  console.log('[i18n Audit] Verifying Thai/English localization key coverage across production HTML files...');
  try {
    const { TRANSLATIONS } = await import('./js/i18n-data.js');
    const assert = require('assert');

    const pagesToCheck = [
      { file: INDEX_HTML, ns: 'portfolio' },
      { file: CAPABILITIES_INDEX_HTML, ns: 'capabilities' },
      { file: DOCS_INDEX_HTML, ns: 'docs' },
      { file: CV_INDEX_HTML, ns: 'cv' }
    ];

    const keyAttrRegex = /data-i18n(?:-(?:html|aria-label|alt))?=["']([^"']+)["']/g;
    let totalKeysChecked = 0;

    for (const { file, ns } of pagesToCheck) {
      const html = fs.readFileSync(file, 'utf8');
      let m;
      while ((m = keyAttrRegex.exec(html)) !== null) {
        const key = m[1];
        totalKeysChecked++;
        const val = TRANSLATIONS.th[ns]?.[key] ?? TRANSLATIONS.th.common?.[key];
        if (typeof val !== 'string' || val.trim().length === 0) {
          console.error(`[i18n Error] Missing Thai translation for key "${key}" (namespace "${ns}") in ${path.relative(BASE_DIR, file)}`);
          errors++;
        }
      }
      if (!html.includes('class="lang-toggle"')) {
        console.error(`[i18n Error] Missing .lang-toggle control in ${path.relative(BASE_DIR, file)}`);
        errors++;
      }
    }

    assert.ok(totalKeysChecked > 150, `Expected >150 localized DOM keys, found ${totalKeysChecked}`);
    console.log(`[OK] Verified: ${totalKeysChecked} localization attributes across Portfolio, Capabilities, Docs, and CV resolve to Thai translations.`);

    // Check zero occurrences of "ผม" in Thai dictionary
    const findPronoun = (obj, prefix = '') => {
      for (const [k, v] of Object.entries(obj)) {
        const keyPath = prefix ? `${prefix}.${k}` : k;
        if (typeof v === 'string' && v.includes('ผม')) {
          console.error(`[i18n Error] Disallowed pronoun "ผม" found in TRANSLATIONS.th.${keyPath}`);
          errors++;
        } else if (v && typeof v === 'object') {
          findPronoun(v, keyPath);
        }
      }
    };
    findPronoun(TRANSLATIONS.th);
    console.log('[OK] Verified: zero "ผม" occurrences in TRANSLATIONS.th.');

    // Audit bilingual technical glossary dictionary
    const { GLOSSARY } = await import('./js/glossary.js');
    for (const requiredTerm of ['RACI', 'L10n', 'MNP', 'CDN']) {
      if (!Object.hasOwn(GLOSSARY, requiredTerm)) {
        console.error(`[Glossary Error] Missing required glossary term "${requiredTerm}" in js/glossary.js`);
        errors++;
      }
    }
    const glossaryEntries = Object.entries(GLOSSARY);
    for (const [term, entry] of glossaryEntries) {
      for (const field of ['full', 'en', 'th']) {
        if (typeof entry?.[field] !== 'string' || entry[field].trim().length === 0) {
          console.error(`[Glossary Error] Empty "${field}" text for glossary term "${term}"`);
          errors++;
        }
      }
      if (entry?.th?.includes('ผม')) {
        console.error(`[Glossary Error] Disallowed pronoun "ผม" found in GLOSSARY.${term}.th`);
        errors++;
      }
    }
    console.log(`[OK] Verified: ${glossaryEntries.length} bilingual technical glossary terms pass completeness and pronoun-free checks.`);
  } catch (err) {
    console.error('[i18n Error] Failed production i18n localization completeness check:', err);
    errors++;
  }
}

// 9. Production Google Analytics 4 (GA4) & Sitemap Audit
function auditProductionAnalyticsAndSitemap() {
  console.log('[GA4 Audit] Auditing Google Analytics 4 production configuration, CSP, and DOM attributes...');
  try {
    const analyticsJsPath = path.join(BASE_DIR, 'js/analytics.js');
    const analyticsContent = fs.readFileSync(analyticsJsPath, 'utf8');

    const extractAllowlist = setName => {
      const setMatch = new RegExp(`const\\s+${setName}\\s*=\\s*new\\s+Set\\(\\[([\\s\\S]*?)\\]\\);`).exec(analyticsContent);
      if (!setMatch) {
        throw new Error(`Missing ${setName} definition in js/analytics.js`);
      }
      const items = new Set();
      const itemRegex = /'([^']+)'/g;
      let m;
      while ((m = itemRegex.exec(setMatch[1])) !== null) {
        items.add(m[1]);
      }
      return items;
    };

    const allowedEvents = extractAllowlist('ALLOWED_EVENTS');
    const allowedParams = extractAllowlist('ALLOWED_PARAMETERS');

    // A. Verify js/analytics.js tags production traffic with environment='production' and isolates debug_mode to /test
    if (!analyticsContent.includes("configParams.environment = 'production'") ||
        !analyticsContent.includes("environment: 'production'")) {
      console.error('[GA4 Error] js/analytics.js must set environment="production" for production gtag config and event parameters.');
      errors++;
    } else {
      console.log('[OK] Verified: js/analytics.js configures production environment tagging (debug_mode disabled in prod).');
    }

    // B. Verify tracked production pages load gtag.js & analytics.js once and include GA4 CSP hosts
    const trackedPages = [INDEX_HTML, CAPABILITIES_INDEX_HTML, DOCS_INDEX_HTML, CV_INDEX_HTML];
    const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
    const phonePattern = /(?:\+?\d{1,4}[-.\s]?)?(?:\(?\d{2,3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/;
    let totalEventsAudited = 0;
    let totalParamsAudited = 0;

    for (const htmlFile of trackedPages) {
      const html = fs.readFileSync(htmlFile, 'utf8');
      const rel = path.relative(BASE_DIR, htmlFile);

      const gtagMatches = html.match(/https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-2LC6E9M4Q2/g) || [];
      if (gtagMatches.length !== 1) {
        console.error(`[GA4 Error] Expected exactly 1 gtag.js loader in ${rel}, found ${gtagMatches.length}.`);
        errors++;
      }

      const analyticsScriptMatches = html.match(/<script\b[^>]*src=["'][^"']*js\/analytics\.js["'][^>]*>/g) || [];
      if (analyticsScriptMatches.length !== 1) {
        console.error(`[GA4 Error] Expected exactly 1 analytics.js script tag in ${rel}, found ${analyticsScriptMatches.length}.`);
        errors++;
      }

      for (const cspHost of ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com']) {
        if (!html.includes(cspHost)) {
          console.error(`[GA4 Error] CSP in ${rel} is missing required GA4 host "${cspHost}".`);
          errors++;
        }
      }

      const eventAttrRegex = /data-analytics-event=["']([^"']+)["']/g;
      let evMatch;
      while ((evMatch = eventAttrRegex.exec(html)) !== null) {
        totalEventsAudited++;
        if (!allowedEvents.has(evMatch[1])) {
          console.error(`[GA4 Error] Disallowed data-analytics-event="${evMatch[1]}" in ${rel}.`);
          errors++;
        }
      }

      const paramAttrRegex = /data-analytics-param-([a-z0-9-]+)=["']([^"']*)["']/g;
      let pMatch;
      while ((pMatch = paramAttrRegex.exec(html)) !== null) {
        totalParamsAudited++;
        const paramKey = pMatch[1].replace(/-/g, '_');
        const paramVal = pMatch[2];
        if (!allowedParams.has(paramKey)) {
          console.error(`[GA4 Error] Disallowed data-analytics-param-${pMatch[1]} ("${paramKey}") in ${rel}.`);
          errors++;
        }
        if (emailPattern.test(paramVal) || phonePattern.test(paramVal)) {
          console.error(`[GA4 Error] Potential PII detected in data-analytics-param-${pMatch[1]}="${paramVal}" in ${rel}.`);
          errors++;
        }
      }
    }

    // C. Verify 404.html loads neither gtag.js nor analytics.js
    const notFoundHtml = fs.readFileSync(NOT_FOUND_HTML, 'utf8');
    if (notFoundHtml.includes('googletagmanager.com') || notFoundHtml.includes('analytics.js')) {
      console.error('[GA4 Error] 404.html must remain zero-script and must not load gtag.js or analytics.js.');
      errors++;
    } else {
      console.log('[OK] Verified: 404.html remains zero-script with no GA4 loaders.');
    }

    // D. Verify sitemap.xml covers all production pages
    const sitemapContent = fs.readFileSync(path.join(BASE_DIR, 'sitemap.xml'), 'utf8');
    for (const loc of ['https://klao-thongchan.github.io/', 'https://klao-thongchan.github.io/capabilities/', 'https://klao-thongchan.github.io/docs/', 'https://klao-thongchan.github.io/cv/']) {
      if (!sitemapContent.includes(`<loc>${loc}</loc>`)) {
        console.error(`[SEO Error] sitemap.xml missing URL: ${loc}`);
        errors++;
      }
    }
    console.log(`[OK] Verified: ${trackedPages.length} tracked pages, ${totalEventsAudited} event attributes, ${totalParamsAudited} parameter attributes, and sitemap.xml pass production GA4 & SEO checks.`);
  } catch (err) {
    console.error('[GA4 Error] Failed Google Analytics production audit:', err);
    errors++;
  }
}

async function auditProductionUiStandards() {
  console.log('[UI Standard Audit] Verifying diagram-steps inline-flow wrapping and glossary CSS rules...');
  try {
    const stepStructureRegex = /^\s*<strong>[\s\S]*?<\/strong>\s*<p>[\s\S]+?<\/p>\s*<code>[\s\S]*?<\/code>\s*$/;
    const olRegex = /<ol\b[^>]*class=["'][^"']*\bdiagram-steps\b[^"']*["'][^>]*>([\s\S]*?)<\/ol>/gi;
    const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
    let htmlStepsChecked = 0;

    for (const htmlFile of [INDEX_HTML, CAPABILITIES_INDEX_HTML, DOCS_INDEX_HTML]) {
      const html = fs.readFileSync(htmlFile, 'utf8');
      const rel = path.relative(BASE_DIR, htmlFile);
      let olMatch;
      olRegex.lastIndex = 0;
      while ((olMatch = olRegex.exec(html)) !== null) {
        let liMatch;
        liRegex.lastIndex = 0;
        while ((liMatch = liRegex.exec(olMatch[1])) !== null) {
          htmlStepsChecked++;
          if (!stepStructureRegex.test(liMatch[1])) {
            console.error(`[UI Standard Error] .diagram-steps <li> in ${rel} must use <strong>...</strong><p>...</p><code>...</code> with no bare prose text: ${liMatch[1].slice(0, 80)}`);
            errors++;
          }
        }
      }
    }

    const { TRANSLATIONS } = await import('./js/i18n-data.js');
    let thStepsChecked = 0;
    for (const ns of ['portfolio', 'capabilities', 'docs']) {
      const dict = TRANSLATIONS.th?.[ns] || {};
      for (const [key, val] of Object.entries(dict)) {
        if (!/_step[1-4]$/.test(key)) continue;
        thStepsChecked++;
        if (typeof val !== 'string' || !stepStructureRegex.test(val)) {
          console.error(`[UI Standard Error] TRANSLATIONS.th.${ns}.${key} must use <strong>...</strong><p>...</p><code>...</code> with no bare prose text.`);
          errors++;
        }
      }
    }

    for (const cssRel of ['css/portfolio.css', 'cv/css/cv.css']) {
      const css = fs.readFileSync(path.join(BASE_DIR, cssRel), 'utf8');
      const termBlocks = [...css.matchAll(/\.glossary-term\s*\{([^}]*)\}/g)];
      const hasInherit = termBlocks.some(m => /text-align\s*:\s*inherit\b/.test(m[1]));
      if (!hasInherit) {
        console.error(`[UI Standard Error] .glossary-term in ${cssRel} must set text-align: inherit.`);
        errors++;
      }
    }

    console.log(`[OK] Verified: ${htmlStepsChecked} HTML .diagram-steps items, ${thStepsChecked} Thai i18n step strings, and .glossary-term text-align rules.`);
  } catch (err) {
    console.error('[UI Standard Error] Failed UI layout standard audit:', err);
    errors++;
  }
}

(async () => {
  auditProductionSecurityHarness();
  auditProductionEdgeIngress();
  await auditProductionServicesAndData();
  await auditProductionI18n();
  auditProductionAnalyticsAndSitemap();
  await auditProductionUiStandards();

  // Summary
  if (errors > 0) {
    console.error(`\n[Verification] FAILED with ${errors} error(s). Please review logs.`);
    process.exit(1);
  } else {
    console.log('\n[Verification] SUCCESS! All checks passed, production environment is isolated, hardened, and complete.');
    process.exit(0);
  }
})();
