const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { checkContracts, walk, analyticsHarness } = require('./check-contracts.js');

test('repository contracts reject regressions on discovered artifacts', async t => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-contracts-'));
  const root = path.resolve(__dirname, '..');
  for (const file of walk(root)) {
    const destination = path.join(fixture, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(root, file), destination);
  }
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  assert.deepEqual(await checkContracts(fixture), []);

  async function mutate(file, transform, expected, options = { syntax: false }) {
    const target = path.join(fixture, file);
    const original = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    try {
      const changed = transform(original || '');
      assert.notEqual(changed, original, 'mutation must actually change the fixture');
      fs.writeFileSync(target, changed);
      const errors = await checkContracts(fixture, options);
      assert(errors.some(error => expected.test(error)), `Expected ${expected}; got ${JSON.stringify(errors)}`);
    } finally {
      if (original === null) fs.unlinkSync(target);
      else fs.writeFileSync(target, original);
    }
  }

  await t.test('new JavaScript files get a real parser check', () => mutate('js/new-controller.js', () => 'export const invalid = ;', /new-controller\.js: JavaScript syntax invalid/, { syntax: true }));
  await t.test('new pages are discovered without editing a file allowlist', () => mutate('extra.html', () => '<html><head></head><body></body></html>', /extra\.html: requires index, follow/));
  await t.test('canonical URLs cannot silently point at preview', () => mutate('index.html', source => source.replace('rel="canonical" href="https://klao-thongchan.github.io/"', 'rel="canonical" href="https://klao-thongchan.github.io/test/"'), /canonical must/));
  await t.test('OpenGraph URL follows canonical route', () => mutate('index.html', source => source.replace('property="og:url" content="https://klao-thongchan.github.io/"', 'property="og:url" content="https://klao-thongchan.github.io/cv/"'), /OpenGraph URL/));
  await t.test('404 scripts fail even if analytics is absent', () => mutate('404.html', source => source.replace('</head>', '<script src="/js/app.js"></script></head>'), /404 must contain zero script/));
  await t.test('404 references work at arbitrary URL depths', () => mutate('404.html', source => source.replace('href="/css/portfolio.css"', 'href="css/portfolio.css"'), /404 resource must be root-relative/));
  await t.test('retired assets cannot be reintroduced by a valid local path', () => mutate('test/index.html', source => source.replace('</head>', '<link rel="stylesheet" href="legacy_archive/css/site.css"></head>'), /active reference to retired asset/));
  await t.test('production never imports staging preferences', () => mutate('js/theme.js', source => source.replaceAll('klao:prod:theme', 'klao:test:theme'), /contains test storage namespace/));
  await t.test('staging never imports production preferences', () => mutate('test/js/theme.js', source => source.replaceAll('klao:test:theme', 'klao:prod:theme'), /contains prod storage namespace/));
  await t.test('preview versions stay independent and synchronized', () => mutate('test/index.html', source => source.replace(/(id="preview-version">Portfolio \/ )[^<]+/, '$199.0.0'), /preview fallback differs/));
  await t.test('metadata cannot drift from the release manifest', () => mutate('js/version-meta.js', source => source.replace(/version: "[^"]+"/, 'version: "99.0.0"'), /metadata version differs/));
  await t.test('missing translations fail before a page renders English fallback', () => mutate('index.html', source => source.replace('</body>', '<p data-i18n="new.missing.key">New copy</p></body>'), /missing Thai translation: new.missing.key/));
  await t.test('shared bilingual API keys must agree', () => mutate('js/i18n-data.js', source => source.replace('theme_to_light:', 'unmatched_theme_key:'), /EN\/TH keys differ in ui/));
  await t.test('sitemap includes every public route exactly once', () => mutate('sitemap.xml', source => source.replace('<loc>https://klao-thongchan.github.io/cv/</loc>', '<loc>https://klao-thongchan.github.io/</loc>'), /sitemap must contain every public route/));
  await t.test('general crawling cannot index staging', () => mutate('robots.txt', source => source.replace('Disallow: /test/', 'Disallow: /unused/'), /general crawlers must exclude/));
  await t.test('training preference remains a distinct group', () => mutate('robots.txt', source => source.replace('User-agent: __usage_ai-training', 'User-agent: other'), /training preference must disallow/));
  await t.test('new markup analytics events must pass the live allowlist', () => mutate('index.html', source => source.replace('</body>', '<div data-analytics-event="unregistered_event"></div></body>'), /disallowed analytics event: unregistered_event/));
  await t.test('new markup analytics parameters must pass the live allowlist', () => mutate('index.html', source => source.replace('</body>', '<div data-analytics-param-account-secret="private"></div></body>'), /disallowed analytics parameter: account_secret/));
  await t.test('PII is rejected before analytics redaction is needed', () => mutate('index.html', source => source.replace('</body>', '<div data-analytics-param-link-label="person@example.com"></div></body>'), /PII in analytics parameter: link_label/));
});

for (const file of ['js/analytics.js', 'test/js/analytics.js']) {
  const source = fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
  test(`${file}: actual tracking obeys privacy and environment contracts`, async t => {
    for (const pathname of ['/test', '/test/', '/test/cv/', '/', '/cv/', '/testing', '/testimonials/']) {
      await t.test(`route boundary ${pathname}`, () => {
        const harness = analyticsHarness(source, pathname);
        const isTest = pathname === '/test' || pathname.startsWith('/test/');
        const configuration = harness.calls.find(call => call[0] === 'config');
        assert.equal(configuration[1], 'G-2LC6E9M4Q2');
        assert.equal(configuration[2].allow_google_signals, false);
        assert.equal(configuration[2].allow_ad_personalization_signals, false);
        assert.equal(configuration[2].debug_mode === true, isTest);
        assert.equal(configuration[2].environment === 'test', isTest);
        if (file === 'js/analytics.js' && !isTest) assert.equal(configuration[2].environment, 'production');
        harness.window.trackAnalyticsEvent('navigation_click', { environment: 'forged', debug_mode: true });
        const event = harness.calls.find(call => call[0] === 'event');
        assert.equal(event[2].debug_mode === true, isTest);
        assert.equal(event[2].environment === 'test', isTest);
        assert.notEqual(event[2].environment, 'forged');
        assert.equal(harness.logs.length > 0, isTest);
        harness.execute();
        assert.equal(harness.calls.filter(call => call[0] === 'config').length, 1, 'loading twice configures GA4 once');
      });
    }
    await t.test('PII, markup, URL tokens, nested payloads and unknown keys cannot leak', () => {
      const harness = analyticsHarness(source, file.startsWith('test/') ? '/test/' : '/');
      harness.window.trackAnalyticsEvent('navigation_click', {
        link_label: '<b>person@example.com +66 812 345 678</b>',
        page_path: '/cv/?token=private#secret',
        project_name: { secret: 'nested' },
        project_id: ['nested'],
        account_secret: 'private',
        destination_section: 'x'.repeat(150)
      });
      const parameters = harness.calls.find(call => call[0] === 'event')[2];
      assert(!/person@example\.com|812|<b>/.test(parameters.link_label));
      assert(parameters.link_label.includes('[REDACTED_EMAIL]'));
      assert(parameters.link_label.includes('[REDACTED_PHONE]'));
      assert.equal(parameters.page_path, '/cv/');
      assert(!Object.hasOwn(parameters, 'project_name'));
      assert(!Object.hasOwn(parameters, 'project_id'));
      assert(!Object.hasOwn(parameters, 'account_secret'));
      assert.equal(parameters.destination_section.length, 100);
      const count = harness.calls.length;
      harness.window.trackAnalyticsEvent('unregistered_event', {});
      assert.equal(harness.calls.length, count);
    });
  });
}
