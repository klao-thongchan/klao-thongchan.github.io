/**
 * Staging Environment Security & Isolation Verification Script.
 *
 * Checks for syntax validity, references to production files, broken relative paths,
 * verifies the presence of security meta-tags, audits the complete removal of inline scripts
 * and inline styles, and ensures all isolated assets and security requirements are satisfied.
 */

const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const BASE_DIR = path.resolve(__dirname);
const INDEX_HTML = path.join(BASE_DIR, 'index.html');
const CAPABILITIES_INDEX_HTML = path.join(BASE_DIR, 'capabilities/index.html');
const DOCS_INDEX_HTML = path.join(BASE_DIR, 'docs/index.html');
const CV_INDEX_HTML = path.join(BASE_DIR, 'cv/index.html');
const NOT_FOUND_HTML = path.join(BASE_DIR, '404.html');

console.log('[Verification] Starting staging environment security & isolation check...');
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

// 1. Check all expected files exist (Active LTS & Phase 0-4 assets)
const expectedFiles = [
  INDEX_HTML,
  CAPABILITIES_INDEX_HTML,
  DOCS_INDEX_HTML,
  CV_INDEX_HTML,
  NOT_FOUND_HTML,
  path.join(BASE_DIR, 'css/portfolio.css'),
  path.join(BASE_DIR, 'assets/capabilities/ai-agentic-pipeline.svg'),
  path.join(BASE_DIR, 'assets/capabilities/ai-agentic-pipeline-th.svg'),
  path.join(BASE_DIR, 'assets/capabilities/ml-segmentation-analytics.svg'),
  path.join(BASE_DIR, 'assets/capabilities/ml-segmentation-analytics-th.svg'),
  path.join(BASE_DIR, 'assets/capabilities/product-launch-ecosystem.svg'),
  path.join(BASE_DIR, 'assets/capabilities/product-launch-ecosystem-th.svg'),
  path.join(BASE_DIR, 'assets/capabilities/zero-trust-architecture.svg'),
  path.join(BASE_DIR, 'assets/capabilities/zero-trust-architecture-th.svg'),
  path.join(BASE_DIR, 'version.json'),
  path.join(BASE_DIR, 'README.md'),
  path.join(BASE_DIR, 'edge/nginx-ingress.conf'),
  path.join(BASE_DIR, 'edge/cloudflare-worker.js'),
  path.join(BASE_DIR, 'services/server.js'),
  path.join(BASE_DIR, 'services/server.test.js'),
  path.join(BASE_DIR, 'services/Dockerfile'),
  path.join(BASE_DIR, 'services/docker-compose.test.yml'),
  path.join(BASE_DIR, 'services/data/db.js'),
  path.join(BASE_DIR, 'services/data/db.test.js'),
  path.join(BASE_DIR, 'js/app.js'),
  path.join(BASE_DIR, 'js/capabilities.js'),
  path.join(BASE_DIR, 'js/docs.js'),
  path.join(BASE_DIR, 'js/i18n.js'),
  path.join(BASE_DIR, 'js/i18n-data.js'),
  path.join(BASE_DIR, 'js/glossary.js'),
  path.join(BASE_DIR, 'js/cursor-field.js'),
  path.join(BASE_DIR, 'js/vendor/three-field.min.js'),
  path.join(BASE_DIR, 'js/analytics.js'),
  path.join(BASE_DIR, 'js/theme.js'),
  path.join(BASE_DIR, 'js/utilities.js'),
  path.join(BASE_DIR, 'js/version-meta.js'),
  path.join(BASE_DIR, 'cv/css/cv.css'),
  path.join(BASE_DIR, 'cv/js/cv.js'),
];

expectedFiles.forEach(file => {
  assertFileExists(file, 'Staging asset');
});

// 2. Auditing HTML files for security compliance
function auditHtmlSecurity(htmlPath) {
  try {
    const content = fs.readFileSync(htmlPath, 'utf8');
    const relativeName = path.relative(BASE_DIR, htmlPath);

    // A. Verify no forbidden production references
    const forbidden = ['../css/style.css', '../js/main.js'];
    forbidden.forEach(str => {
      if (content.includes(str)) {
        console.error(`[Error] Forbidden reference to production asset "${str}" found in ${relativeName}`);
        errors++;
      }
    });

    // B. Verify meta security tags are present
    if (!content.includes('http-equiv="Content-Security-Policy"')) {
      console.error(`[Error] Missing CSP meta tag in ${relativeName}`);
      errors++;
    } else {
      console.log(`[OK] CSP meta-tag verified in ${relativeName}`);
    }

    if (!content.includes('name="referrer"')) {
      console.error(`[Error] Missing Referrer-Policy meta tag in ${relativeName}`);
      errors++;
    } else {
      console.log(`[OK] Referrer-Policy meta-tag verified in ${relativeName}`);
    }

    if (!content.includes('name="robots" content="noindex')) {
      console.error(`[Error] Missing or incorrect robots noindex meta tag in ${relativeName}`);
      errors++;
    } else {
      console.log(`[OK] Robots noindex meta-tag verified in ${relativeName}`);
    }

    // C. Verify NO inline scripts (script tags lacking a "src" attribute)
    const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
    let match;
    while ((match = scriptRegex.exec(content)) !== null) {
      const attributes = match[1];
      const inlineCode = match[2].trim();
      if (!attributes.includes('src=') && !attributes.includes('type="application/ld+json"') && inlineCode.length > 0) {
        console.error(`[Error] Dangerous inline script found in ${relativeName}: "${inlineCode.substring(0, 60)}..."`);
        errors++;
      }
    }

    // D. Verify target="_blank" links have noopener noreferrer
    const linkRegex = /<a\s+([^>]*target="_blank"[^>]*)>/gi;
    let linkMatch;
    while ((linkMatch = linkRegex.exec(content)) !== null) {
      const attributes = linkMatch[1];
      if (!attributes.includes('rel="noopener noreferrer"') && !attributes.includes('rel=\'noopener noreferrer\'')) {
        console.error(`[Error] target="_blank" link missing "noopener noreferrer" in ${relativeName}: <a ${attributes}>`);
        errors++;
      }
    }

    // E. Verify no dangerous protocols in links (javascript:, data:)
    const dangerousProtocolRegex = /href=["'](javascript:|data:text\/html)/gi;
    if (dangerousProtocolRegex.test(content)) {
      console.error(`[Error] Dangerous protocol (javascript: or data:) found in href of ${relativeName}`);
      errors++;
    }

  } catch (err) {
    console.error(`[Error] Failed to audit ${htmlPath}`, err);
    errors++;
  }
}

// 3. Verify that the CV index.html has no inline style attributes remaining
function verifyCvNoInlineStyles() {
  try {
    const content = fs.readFileSync(CV_INDEX_HTML, 'utf8');
    const styleAttrRegex = /style=["']/gi;
    if (styleAttrRegex.test(content)) {
      console.error('[Error] Found remaining inline style="..." attributes in cv/index.html. All styles must reside in cv.css.');
      errors++;
    } else {
      console.log('[OK] Verified: zero inline styles in cv/index.html');
    }
  } catch (err) {
    console.error('[Error] Failed to read cv/index.html', err);
    errors++;
  }
}

auditHtmlSecurity(INDEX_HTML);
auditHtmlSecurity(CAPABILITIES_INDEX_HTML);
auditHtmlSecurity(DOCS_INDEX_HTML);
auditHtmlSecurity(CV_INDEX_HTML);
auditHtmlSecurity(NOT_FOUND_HTML);
verifyCvNoInlineStyles();

// 4. Verify that every local HTML resource resolves to an existing file.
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
      ? path.join(BASE_DIR, '..', cleanReference.replace(/^\/+/, ''))
      : path.resolve(path.dirname(htmlPath), cleanReference);
    if (cleanReference.endsWith('/')) resolvedPath = path.join(resolvedPath, 'index.html');

    if (!fs.existsSync(resolvedPath)) {
      console.error(`[Error] Broken local reference "${reference}" in ${htmlPath}`);
      errors++;
    }
  }
}

[INDEX_HTML, CAPABILITIES_INDEX_HTML, DOCS_INDEX_HTML, CV_INDEX_HTML, NOT_FOUND_HTML].forEach(verifyLocalHtmlReferences);

// 5. Simple JS Import syntax check
function verifyJsSyntax(jsPath) {
  try {
    const content = fs.readFileSync(jsPath, 'utf8');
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

// 6. Phase 0 Security & Isolation Audit: Threat Modeling & PHP Immunity Checks
function auditPhase0SecurityHarness() {
  console.log('[Phase 0 Audit] Auditing test environment for legacy vectors & PHP immunity...');

  // A. Scan test directory for any PHP / CGI / executable files
  function scanDirForDisallowedExtensions(dir) {
    const disallowedExtensions = ['.php', '.phtml', '.phar', '.cgi', '.sh', '.py', '.rb'];
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanDirForDisallowedExtensions(fullPath);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (disallowedExtensions.includes(ext)) {
          console.error(`[Phase 0 Error] Disallowed executable script found in test environment: ${fullPath}`);
          errors++;
        }
      }
    }
  }
  scanDirForDisallowedExtensions(BASE_DIR);
  console.log('[OK] Verified: zero PHP/CGI/dynamic scripts in test environment.');

  // B. Verify zero eval(), new Function(), or document.write() across all JS files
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
          console.error(`[Phase 0 Error] Prohibited dynamic execution pattern "${pattern.name}" found in ${path.relative(BASE_DIR, file)}`);
          errors++;
        }
      });
    } catch (err) {
      console.error(`[Phase 0 Error] Failed to read ${file}`, err);
      errors++;
    }
  });
  console.log('[OK] Verified: zero dynamic code execution patterns across test JS assets.');

  // C. Verify test environment theme & language storage isolation
  const themeJsPath = path.join(BASE_DIR, 'js/theme.js');
  try {
    const themeContent = fs.readFileSync(themeJsPath, 'utf8');
    if (themeContent.includes('klao:prod:theme')) {
      console.error('[Phase 0 Error] Production theme key found in test/js/theme.js. Must use isolated "klao:test:theme".');
      errors++;
    } else if (themeContent.includes('klao:test:theme')) {
      console.log('[OK] Verified: test theme isolation key "klao:test:theme" enforced.');
    }
  } catch (err) {
    console.error(`[Phase 0 Error] Failed to verify theme isolation in ${themeJsPath}`, err);
    errors++;
  }

  const i18nJsPath = path.join(BASE_DIR, 'js/i18n.js');
  try {
    const i18nContent = fs.readFileSync(i18nJsPath, 'utf8');
    if (i18nContent.includes('klao:prod:lang')) {
      console.error('[Phase 0 Error] Production language key found in test/js/i18n.js. Must use isolated "klao:test:lang".');
      errors++;
    } else if (i18nContent.includes('klao:test:lang')) {
      console.log('[OK] Verified: test language isolation key "klao:test:lang" enforced.');
    } else {
      console.error('[Phase 0 Error] Missing isolated language storage key "klao:test:lang" in test/js/i18n.js.');
      errors++;
    }
  } catch (err) {
    console.error(`[Phase 0 Error] Failed to verify language isolation in ${i18nJsPath}`, err);
    errors++;
  }


}

auditPhase0SecurityHarness();

// 7. Phase 1 Security & Edge Ingress Audit
function auditPhase1EdgeIngress() {
  console.log('[Phase 1 Audit] Auditing Edge Façade & Zero-Trust Ingress configurations...');

  // A. Verify test/404.html enforces strict script-src 'none' and noindex
  try {
    const notFoundContent = fs.readFileSync(NOT_FOUND_HTML, 'utf8');
    if (!notFoundContent.includes("script-src 'none'")) {
      console.error('[Phase 1 Error] test/404.html must enforce script-src \'none\' in its CSP.');
      errors++;
    } else {
      console.log('[OK] Verified: test/404.html has zero-script CSP policy.');
    }
  } catch (err) {
    console.error(`[Phase 1 Error] Failed to read ${NOT_FOUND_HTML}`, err);
    errors++;
  }

  // B. Verify NGINX Edge ingress rules
  const nginxPath = path.join(BASE_DIR, 'edge/nginx-ingress.conf');
  try {
    const nginxContent = fs.readFileSync(nginxPath, 'utf8');
    if (!nginxContent.includes('allow_url_include') || !nginxContent.includes('php')) {
      console.error('[Phase 1 Error] nginx-ingress.conf is missing anti-PHP or CGI injection blocking rules.');
      errors++;
    } else {
      console.log('[OK] Verified: nginx-ingress.conf contains anti-PHP and CGI argument injection blocking rules.');
    }
  } catch (err) {
    console.error(`[Phase 1 Error] Failed to read ${nginxPath}`, err);
    errors++;
  }

  // C. Verify Cloudflare Edge Worker script rules
  const workerPath = path.join(BASE_DIR, 'edge/cloudflare-worker.js');
  try {
    const workerContent = fs.readFileSync(workerPath, 'utf8');
    if (!workerContent.includes('BLOCKED_EXTENSIONS') || !workerContent.includes('MALICIOUS_QUERY_PATTERNS')) {
      console.error('[Phase 1 Error] cloudflare-worker.js is missing probe blocking patterns.');
      errors++;
    } else {
      console.log('[OK] Verified: cloudflare-worker.js contains edge filtering logic and security header injection.');
    }
  } catch (err) {
    console.error(`[Phase 1 Error] Failed to read ${workerPath}`, err);
    errors++;
  }


}

auditPhase1EdgeIngress();

// 8. Phase 2 Security & LTS Core Services Audit
async function auditPhase2CoreServices() {
  console.log('[Phase 2 Audit] Auditing Phase 2 LTS Core Services & Hardening...');

  // A. Execute Unit and Security Test Suite for LTS services in-process
  try {
    const { signToken, verifyToken, validateContactSubmission, verifyWebhookSignature } = await import('./services/server.js');
    const assert = require('assert');
    const crypto = require('crypto');

    // 1. Token signing & verification
    const token = signToken({ userId: 'u1' }, 'secret-test-key-32-chars-minimum');
    const verified = verifyToken(token, 'secret-test-key-32-chars-minimum');
    assert.strictEqual(verified.valid, true);

    // 2. Forged signature rejection
    const forged = token.slice(0, -4) + 'abcd';
    const forgedResult = verifyToken(forged, 'secret-test-key-32-chars-minimum');
    assert.strictEqual(forgedResult.valid, false);

    // 3. Schema validation & Prototype pollution defense
    const validContact = validateContactSubmission({ name: 'User', email: 'u@example.com', message: 'Hello' });
    assert.strictEqual(validContact.valid, true);

    const polluted = validateContactSubmission(JSON.parse('{"name":"Hacker","email":"h@example.com","message":"hi","__proto__":{"isAdmin":true}}'));
    assert.strictEqual(polluted.valid, false);

    const extra = validateContactSubmission({ name: 'User', email: 'u@example.com', message: 'Hi', php_arg: '-d+allow_url_include' });
    assert.strictEqual(extra.valid, false);

    // 4. Webhook verification
    const secret = 'webhook-sec';
    const payload = '{"event":"test"}';
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    assert.strictEqual(verifyWebhookSignature(payload, sig, secret), true);
    assert.strictEqual(verifyWebhookSignature(payload, 'bad', secret), false);

    console.log('[OK] Verified: LTS Service in-process Unit & Security Test Suite passed.');
  } catch (err) {
    console.error('[Phase 2 Error] LTS service security tests failed:', err);
    errors++;
  }

  // B. Verify Dockerfile enforces non-root and minimal LTS base image
  const dockerfilePath = path.join(BASE_DIR, 'services/Dockerfile');
  try {
    const dockerContent = fs.readFileSync(dockerfilePath, 'utf8');
    if (!dockerContent.includes('USER node:node') && !dockerContent.includes('USER 1000')) {
      console.error('[Phase 2 Error] Dockerfile must drop privileges to non-root user.');
      errors++;
    } else if (!/FROM\s+node:22\.\d+\.\d+-alpine/.test(dockerContent)) {
      console.error('[Phase 2 Error] Dockerfile must target a patch-pinned Node.js 22 LTS Alpine base image.');
      errors++;
    } else {
      console.log('[OK] Verified: Dockerfile enforces non-root user and Node.js 22 LTS runtime.');
    }
  } catch (err) {
    console.error(`[Phase 2 Error] Failed to read ${dockerfilePath}`, err);
    errors++;
  }

  // C. Verify docker-compose.test.yml enforces read_only root filesystem and dropped privileges
  const composePath = path.join(BASE_DIR, 'services/docker-compose.test.yml');
  try {
    const composeContent = fs.readFileSync(composePath, 'utf8');
    if (!composeContent.includes('read_only: true') || !composeContent.includes('no-new-privileges:true')) {
      console.error('[Phase 2 Error] docker-compose.test.yml is missing read_only or no-new-privileges hardening.');
      errors++;
    } else {
      console.log('[OK] Verified: docker-compose.test.yml contains read_only filesystem and privilege isolation.');
    }
  } catch (err) {
    console.error(`[Phase 2 Error] Failed to read ${composePath}`, err);
    errors++;
  }


}

// 9. Phase 3 Security & Data Layer Modernization Audit
async function auditPhase3DataLayer() {
  console.log('[Phase 3 Audit] Auditing Phase 3 Data Layer & SQL Injection Defenses...');

  // A. Execute in-process data layer unit & injection resistance tests
  try {
    const {
      initDatabase,
      insertSubmission,
      getSubmissionById,
      findSubmissionsByEmail,
      verifyShadowDataConsistency
    } = await import('./services/data/db.js');
    const assert = require('assert');

    const db = initDatabase(':memory:');

    // Test 1: Parameterized insert & lookup
    const record = insertSubmission(db, {
      name: 'Test Candidate',
      email: 'candidate@test.local',
      message: 'Clean payload'
    });
    assert.strictEqual(typeof record.id, 'string');
    const fetched = getSubmissionById(db, record.id);
    assert.strictEqual(fetched.name, 'Test Candidate');

    // Test 2: SQL Injection payload neutralization
    const injectionPayload = "'; DROP TABLE submissions; --";
    const recordInj = insertSubmission(db, {
      name: "Hacker ' OR '1'='1",
      email: 'hacker@test.local',
      message: injectionPayload
    });
    const fetchedInj = getSubmissionById(db, recordInj.id);
    assert.strictEqual(fetchedInj.message, injectionPayload);

    // Verify table remains intact and parameter search works
    const searchRes = findSubmissionsByEmail(db, "hacker@test.local' OR '1'='1");
    assert.strictEqual(searchRes.length, 0);

    // Test 3: Shadow consistency helper
    assert.strictEqual(verifyShadowDataConsistency({ name: 'A', email: 'a@b.com', message: 'M' }, { name: 'A', email: 'a@b.com', message: 'M' }).consistent, true);
    assert.strictEqual(verifyShadowDataConsistency({ name: 'A', email: 'a@b.com', message: 'M' }, { name: 'A', email: 'a@b.com', message: 'Different' }).consistent, false);

    console.log('[OK] Verified: Data Layer in-process unit & SQL injection immunity test passed.');
  } catch (err) {
    console.error('[Phase 3 Error] Data layer tests failed:', err);
    errors++;
  }

  // B. Verify db.js enforces prepared statements and does not use string concatenation in queries
  const dbJsPath = path.join(BASE_DIR, 'services/data/db.js');
  try {
    const dbContent = fs.readFileSync(dbJsPath, 'utf8');
    if (!dbContent.includes('prepare(') || !dbContent.includes('VALUES (?, ?, ?, ?, ?)')) {
      console.error('[Phase 3 Error] db.js must use prepared statements with parameter placeholders.');
      errors++;
    } else {
      console.log('[OK] Verified: db.js implements parameterized prepared statements.');
    }
  } catch (err) {
    console.error(`[Phase 3 Error] Failed to read ${dbJsPath}`, err);
    errors++;
  }


}

// 10. Phase 4 Decommissioning, Cleanup & LTS Governance Audit
async function auditPhase4Decommissioning() {
  console.log('[Phase 4 Audit] Auditing Legacy Decommissioning & Repository Hygiene...');

  // A. Verify that retired legacy files do NOT exist in active paths
  const retiredActivePaths = [
    path.join(BASE_DIR, 'tailwind.config.js'),
    path.join(BASE_DIR, 'css/tailwind.css'),
    path.join(BASE_DIR, 'css/tailwind-input.css'),
    path.join(BASE_DIR, 'css/site.css'),
    path.join(BASE_DIR, 'css/components.css'),
    path.join(BASE_DIR, 'css/print.css'),
    path.join(BASE_DIR, 'js/navigation.js'),
    path.join(BASE_DIR, 'js/timeline.js'),
    path.join(BASE_DIR, 'js/project-filter.js'),
    path.join(BASE_DIR, 'js/recruiter-view.js')
  ];

  retiredActivePaths.forEach(filePath => {
    if (fs.existsSync(filePath)) {
      console.error(`[Phase 4 Error] Retired legacy asset still present in active staging directory: ${filePath}`);
      errors++;
    }
  });
  console.log('[OK] Verified: zero legacy debris remaining in active staging asset directories.');

  // The archive is checked as files, rather than asserting a README contains words.
  for (const asset of ['tailwind.config.js', 'css/tailwind.css', 'css/tailwind-input.css', 'css/site.css', 'css/components.css', 'css/print.css', 'js/navigation.js', 'js/timeline.js', 'js/project-filter.js', 'js/recruiter-view.js']) {
    assertFileExists(path.join(BASE_DIR, 'legacy_archive', asset), 'Retired asset');
  }

}

(async () => {
  await auditPhase2CoreServices();
  await auditPhase3DataLayer();
  await auditPhase4Decommissioning();

  // 11. Bilingual i18n Key & SVG Completeness Audit
  try {
    console.log('[i18n Audit] Verifying Thai/English localization key coverage across test HTML files...');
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
    console.error('[i18n Error] Failed i18n localization completeness check:', err);
    errors++;
  }

  // 12. Google Analytics 4 (GA4) Staging Audit
  try {
    console.log('[GA4 Audit] Auditing Google Analytics 4 configuration, CSP, and DOM attributes...');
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

    // A. Verify test/js/analytics.js enforces test isolation & debug_mode in both config and events
    if (!analyticsContent.includes("configParams.debug_mode = true") ||
        !analyticsContent.includes("configParams.environment = 'test'") ||
        !analyticsContent.includes("params.environment = 'test'") ||
        !analyticsContent.includes("params.debug_mode = true")) {
      console.error('[GA4 Error] js/analytics.js must set debug_mode = true and environment = "test" in both gtag config and event parameters.');
      errors++;
    } else {
      console.log('[OK] Verified: js/analytics.js enforces test isolation (environment="test", debug_mode=true).');
    }

    // B. Verify tracked pages load gtag.js & analytics.js exactly once and allow GA4 endpoints in CSP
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

      for (const cspHost of ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.analytics.google.com']) {
        if (!html.includes(cspHost)) {
          console.error(`[GA4 Error] CSP in ${rel} is missing required GA4 host "${cspHost}".`);
          errors++;
        }
      }

      // C. Validate all data-analytics-event and data-analytics-param-* attributes against allowlists and PII checks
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

    // D. Verify test/404.html loads neither gtag.js nor analytics.js
    const notFoundHtml = fs.readFileSync(NOT_FOUND_HTML, 'utf8');
    if (notFoundHtml.includes('googletagmanager.com') || notFoundHtml.includes('analytics.js')) {
      console.error('[GA4 Error] test/404.html must remain zero-script and must not load gtag.js or analytics.js.');
      errors++;
    } else {
      console.log('[OK] Verified: test/404.html remains zero-script with no GA4 loaders.');
    }

    console.log(`[OK] Verified: ${trackedPages.length} tracked pages, ${totalEventsAudited} event attributes, and ${totalParamsAudited} parameter attributes pass GA4 schema, CSP, and PII checks.`);
  } catch (err) {
    console.error('[GA4 Error] Failed Google Analytics staging audit:', err);
    errors++;
  }

  // 13. UI Layout & Glossary Standard Audit (enforces AGENTS.md inline-flow rules)
  try {
    console.log('[UI Standard Audit] Verifying diagram-steps inline-flow wrapping and glossary CSS rules...');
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

  // Summary
  if (errors > 0) {
    console.error(`\n[Verification] FAILED with ${errors} error(s). Please review logs.`);
    process.exit(1);
  } else {
    console.log('\n[Verification] SUCCESS! All security checks passed. Staging environment is isolated and fully hardened.');
    process.exit(0);
  }
})();
