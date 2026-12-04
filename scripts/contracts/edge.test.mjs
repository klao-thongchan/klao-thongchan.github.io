import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const headers = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload'
};
const extensions = ['php', 'php3', 'php4', 'php5', 'php7', 'php8', 'phtml', 'phar', 'cgi', 'pl', 'asp', 'aspx', 'jsp'];
const paths = ['/wp-admin', '/wp-content', '/wp-includes', '/xmlrpc.php', '/core/install.php', '/phpmyadmin', '/pma', '/adminer', '/.env', '/.git'];
const signatures = ['-d+allow_url_include', '-d+auto_prepend_file', 'allow_url_include', 'auto_prepend_file', 'php://input', 'php://filter'];

for (const source of ['edge/cloudflare-worker.js', 'test/edge/cloudflare-worker.js']) {
  const text = readFileSync(new URL(`../../${source}`, import.meta.url), 'utf8');
  const worker = (await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`)).default;
  test(source, async t => {
    let originCalls = 0;
    let originRequest;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async request => {
      originRequest = request;
      originCalls++;
      return new Response('origin body', { status: 201, statusText: 'Created', headers: { 'X-Origin': 'retained', 'X-Frame-Options': 'SAMEORIGIN' } });
    };
    t.after(() => { globalThis.fetch = originalFetch; });
    const checkHeaders = response => {
      for (const [key, expected] of Object.entries(headers)) assert.equal(response.headers.get(key), expected, key);
      if (source.startsWith('test/')) assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow, noarchive');
      else assert.equal(response.headers.get('X-Robots-Tag'), null);
    };
    for (const extension of extensions) {
      await t.test(`blocks .${extension} before origin`, async () => {
        const before = originCalls;
        const response = await worker.fetch(new Request(`https://example.test/probe.${extension.toUpperCase()}`), {}, {});
        assert.equal(response.status, 404);
        assert.equal(originCalls, before);
        checkHeaders(response);
      });
    }
    for (const pathname of paths) {
      await t.test(`blocks ${pathname} before origin`, async () => {
        const before = originCalls;
        const response = await worker.fetch(new Request(`https://example.test${pathname}`), {}, {});
        assert.equal(response.status, 404);
        assert.equal(originCalls, before);
        checkHeaders(response);
      });
    }
    for (const signature of signatures) {
      await t.test(`rejects query ${signature} before origin`, async () => {
        const before = originCalls;
        const response = await worker.fetch(new Request(`https://example.test/?probe=${signature}`), {}, {});
        assert.equal(response.status, 403);
        assert.equal(originCalls, before);
        checkHeaders(response);
      });
    }
    for (const query of [
      'allow%5Furl%5Finclude=1',
      'auto%5fprepend%5Ffile=1',
      'probe=php%3A%2F%2Finput',
      'probe=php%3a%2f%2ffilter',
      'probe=pHp%3A%2f%2FFiLtEr',
      'probe=%70%68%70%3a%2f%2finput',
      '%ZZ&allow%5Furl%5Finclude=1',
      'invalid=%E0%A4%A&probe=php%3A%2F%2Finput'
    ]) {
      await t.test(`rejects once-decoded malicious query ${query}`, async () => {
        const before = originCalls;
        const response = await worker.fetch(new Request(`https://example.test/?${query}`), {}, {});
        assert.equal(response.status, 403);
        assert.equal(originCalls, before);
        checkHeaders(response);
      });
    }
    for (const query of ['role=product', 'q=price%25', 'q=%E0%A4%A', 'q=%ZZ', 'q=100%', 'q=allow%255Furl%255Finclude']) {
      await t.test(`forwards safe query unchanged ${query}`, async () => {
        const request = new Request(`https://example.test/capabilities/?${query}`, { headers: { 'X-Request': 'retained' } });
        const before = originCalls;
        const response = await worker.fetch(request, {}, {});
        assert.equal(originCalls, before + 1);
        assert.equal(originRequest, request);
        assert.equal(originRequest.url, request.url);
        assert.equal(originRequest.headers.get('X-Request'), 'retained');
        assert.equal(response.status, 201);
        assert.equal(await response.text(), 'origin body');
        assert.equal(response.headers.get('X-Origin'), 'retained');
        checkHeaders(response);
      });
    }
    await t.test('preserves safe origin status, body and unrelated headers while overriding security headers', async () => {
      const before = originCalls;
      const response = await worker.fetch(new Request('https://example.test/capabilities/?role=product'), {}, {});
      assert.equal(originCalls, before + 1);
      assert.equal(response.status, 201);
      assert.equal(response.statusText, 'Created');
      assert.equal(await response.text(), 'origin body');
      assert.equal(response.headers.get('X-Origin'), 'retained');
      checkHeaders(response);
    });
  });
}
