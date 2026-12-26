const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const vm = require('node:vm');

const ORIGIN = 'https://klao-thongchan.github.io';
const SKIP = new Set(['.git', 'node_modules', 'audit', 'eval', 'legacy_archive']);

function walk(root, directory = '', skip = SKIP) {
  return fs.readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap(entry => {
    if (entry.name.startsWith('.') || skip.has(entry.name)) return [];
    const file = path.posix.join(directory, entry.name);
    return entry.isDirectory() ? walk(root, file, skip) : [file];
  });
}

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
    .map(match => [match[1].toLowerCase(), match[2] ?? match[3]]));
}

function tags(html, name) {
  return [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))]
    .map(match => attributes(match[0]));
}

function localPath(root, file, reference) {
  const clean = reference.split(/[?#]/)[0];
  if (!clean || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(clean)) return null;
  const absolute = clean.startsWith('/') ? path.resolve(root, `.${clean}`) : path.resolve(root, path.dirname(file), clean);
  return clean.endsWith('/') ? path.join(absolute, 'index.html') : absolute;
}

async function moduleObject(source, name) {
  return (await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`))[name];
}

function analyticsHarness(source, pathname) {
  const calls = [];
  const logs = [];
  const location = new URL(pathname, ORIGIN);
  const window = { location, gtag: (...args) => calls.push(args) };
  const document = { title: 'Contract probe', addEventListener() {} };
  const context = vm.createContext({ window, document, URL, console: {
    log: (...args) => logs.push(args), warn() {}, error: (...args) => logs.push(args)
  } });
  const execute = () => vm.runInContext(source, context, { timeout: 1000 });
  execute();
  return { window, calls, logs, execute };
}

async function checkContracts(root, { syntax = true } = {}) {
  root = path.resolve(root);
  const errors = [];
  const fail = (file, message) => errors.push(`${file}: ${message}`);
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const files = walk(root);
  const htmlFiles = files.filter(file => file.endsWith('.html') && !file.startsWith('scripts/') && /<html\b/i.test(read(file)));
  const analytics = new Map();
  const routes = [];

  for (const file of htmlFiles) {
    const html = read(file);
    const staging = file.startsWith('test/');
    const notFound = /(?:^|\/)404\.html$/.test(file);
    const metas = tags(html, 'meta');
    const analyticsFile = `${staging ? 'test/' : ''}js/analytics.js`;
    if (!analytics.has(analyticsFile)) analytics.set(analyticsFile, analyticsHarness(read(analyticsFile), staging ? '/test/' : '/'));
    const harness = analytics.get(analyticsFile);
    const meta = (key, attribute = 'name') => metas.find(item => item[attribute]?.toLowerCase() === key)?.content;
    const robots = meta('robots') || '';
    if (staging || notFound) {
      if (!['noindex', 'nofollow', 'noarchive'].every(token => robots.split(/\s*,\s*/).includes(token))) fail(file, 'requires noindex, nofollow, noarchive');
    } else {
      if (robots !== 'index, follow') fail(file, 'requires index, follow');
      if (/preview-bar|preview-version|TEST PREVIEW|klao:test:|— Test|\/test\//.test(html)) fail(file, 'production contains staging markers');
      const route = file === 'index.html' ? '/' : file.endsWith('/index.html') ? `/${path.posix.dirname(file)}/` : `/${file}`;
      routes.push(route);
      const canonical = tags(html, 'link').filter(item => item.rel === 'canonical');
      if (canonical.length !== 1 || canonical[0].href !== ORIGIN + route) fail(file, `canonical must be ${ORIGIN + route}`);
      const ogUrl = meta('og:url', 'property');
      if (ogUrl !== undefined && ogUrl !== ORIGIN + route) fail(file, 'OpenGraph URL differs from canonical route');
      if (ogUrl !== undefined && (!meta('og:title', 'property') || !meta('og:description', 'property'))) fail(file, 'OpenGraph title and description required with URL');
    }

    if (notFound) {
      if (tags(html, 'script').length) fail(file, '404 must contain zero script tags');
      if (!/(?:^|;)\s*script-src\s+'none'\s*(?:;|$)/.test(meta('content-security-policy', 'http-equiv') || '')) fail(file, '404 CSP requires script-src none');
    }
    for (const tag of tags(html, '(?:a|link|script|img|source|iframe|video|audio)')) {
      for (const key of ['href', 'src', 'poster', 'srcset']) {
        if (!tag[key]) continue;
        // Commas in data URLs are part of the resource, not a srcset delimiter.
        const references = key === 'srcset' && !tag[key].startsWith('data:')
          ? tag[key].split(',').map(value => value.trim().split(/\s+/)[0]) : [tag[key]];
        for (const reference of references) {
          const absolute = localPath(root, file, reference);
          if (!absolute) continue;
          if (!absolute.startsWith(root + path.sep)) fail(file, `reference escapes repository: ${reference}`);
          else if (!fs.existsSync(absolute)) fail(file, `missing local resource: ${reference}`);
          if (absolute.includes(`${path.sep}legacy_archive${path.sep}`)) fail(file, `active reference to retired asset: ${reference}`);
          if (!staging && absolute.startsWith(path.join(root, 'test') + path.sep)) fail(file, `production references staging: ${reference}`);
          if (notFound && !staging && !reference.startsWith('/')) fail(file, `404 resource must be root-relative: ${reference}`);
        }
      }
    }
    for (const tag of tags(html, '[a-z][a-z0-9:-]*')) {
      const event = tag['data-analytics-event'];
      if (event) {
        const count = harness.calls.length;
        harness.window.trackAnalyticsEvent(event, {});
        if (!harness.calls.slice(count).some(call => call[0] === 'event' && call[1] === event)) fail(file, `disallowed analytics event: ${event}`);
      }
      for (const [attribute, value] of Object.entries(tag).filter(([key]) => key.startsWith('data-analytics-param-'))) {
        const key = attribute.slice('data-analytics-param-'.length).replaceAll('-', '_');
        const count = harness.calls.length;
        harness.window.trackAnalyticsEvent('navigation_click', { [key]: 'contract-probe' });
        const parameters = harness.calls.slice(count).find(call => call[0] === 'event')?.[2];
        if (!parameters || parameters[key] !== 'contract-probe') fail(file, `disallowed analytics parameter: ${key}`);
        if (/[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\d ().-]{7,}\d)/i.test(value)) fail(file, `PII in analytics parameter: ${key}`);
      }
    }
  }

  for (const prefix of ['', 'test/']) {
    const environment = prefix ? 'test' : 'prod';
    const other = prefix ? 'prod' : 'test';
    const environmentFiles = files.filter(file => file.startsWith(prefix + 'js/') || file.startsWith(prefix + 'cv/js/'));
    for (const file of environmentFiles.filter(file => file.endsWith('.js') && !file.includes('/vendor/'))) {
      if (!prefix && file.startsWith('test/')) continue;
      const source = read(file);
      if (new RegExp(`klao:${other}:`).test(source)) fail(file, `contains ${other} storage namespace`);
      if (!prefix && /preview-version|preview-bar|— Test/.test(source)) fail(file, 'production contains staging markers');
      for (const match of source.matchAll(/(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) {
        const reference = match[1] ?? match[2];
        if (reference.startsWith('.') && !fs.existsSync(path.resolve(root, path.dirname(file), reference))) fail(file, `missing JS import: ${reference}`);
      }
    }
    for (const file of ['js/app.js', 'js/capabilities.js', 'js/docs.js', 'js/theme.js', 'js/i18n.js']) {
      const key = file.endsWith('i18n.js') ? 'lang' : 'theme';
      if (!read(prefix + file).includes(`klao:${environment}:${key}`)) fail(prefix + file, `missing isolated ${key} namespace`);
    }
    const version = JSON.parse(read(prefix + 'version.json')).version;
    if (!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version)) fail(prefix + 'version.json', 'invalid semantic release version');
    try {
      const metadata = await moduleObject(read(prefix + 'js/version-meta.js'), 'BUILD_META');
      if (metadata.version !== version) fail(prefix + 'js/version-meta.js', 'metadata version differs from version.json');
      if (metadata.environment !== (prefix ? 'Test' : 'Production')) fail(prefix + 'js/version-meta.js', 'incorrect metadata environment');
      if (!/^\d{4}\.\d{2}\.\d{2}$/.test(metadata.date) || !/^(?:[a-f\d]{7,40}|unknown)$/.test(metadata.commit)) fail(prefix + 'js/version-meta.js', 'invalid metadata date or commit');
    } catch (error) { fail(prefix + 'js/version-meta.js', error.message); }
    if (prefix) {
      for (const file of ['index.html', 'capabilities/index.html', 'docs/index.html']) {
        const html = read(prefix + file);
        if (!/class=["'][^"']*\bpreview-bar\b/.test(html)) fail(prefix + file, 'missing preview banner');
        const fallback = /id=["']preview-version["'][^>]*>([^<]*)/.exec(html)?.[1];
        if (!fallback?.includes(version)) fail(prefix + file, 'preview fallback differs from version.json');
      }
    }
    try {
      const dictionary = await moduleObject(read(prefix + 'js/i18n-data.js'), 'TRANSLATIONS');
      // English page copy lives in HTML. Shared programmatic namespaces exist in both languages.
      for (const namespace of Object.keys(dictionary.en)) {
        const english = Object.keys(dictionary.en[namespace]).sort();
        const thai = Object.keys(dictionary.th[namespace] || {}).sort();
        if (JSON.stringify(english) !== JSON.stringify(thai)) fail(prefix + 'js/i18n-data.js', `EN/TH keys differ in ${namespace}`);
      }
      for (const file of htmlFiles.filter(file => file.startsWith('test/') === Boolean(prefix) && !file.endsWith('404.html'))) {
        const namespace = file.includes('/cv/') || file.startsWith('cv/') ? 'cv' : file.includes('capabilities/') ? 'capabilities' : file.includes('docs/') ? 'docs' : 'portfolio';
        for (const tag of tags(read(file), '[a-z][a-z0-9:-]*')) {
          for (const attribute of ['data-i18n', 'data-i18n-html', 'data-i18n-aria-label', 'data-i18n-alt']) {
            const key = tag[attribute];
            if (key && typeof (dictionary.th[namespace]?.[key] ?? dictionary.th.common?.[key]) !== 'string') fail(file, `missing Thai translation: ${key}`);
          }
          if (tag['data-i18n-svg']) {
            const translated = tag['data-i18n-svg'].replace(/\.svg$/, '-th.svg');
            const absolute = localPath(root, file, translated);
            if (absolute && !fs.existsSync(absolute)) fail(file, `missing localized SVG: ${translated}`);
          }
        }
      }
    } catch (error) { fail(prefix + 'js/i18n-data.js', error.message); }
  }

  const sitemap = read('sitemap.xml');
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]).sort();
  if (JSON.stringify(locations) !== JSON.stringify(routes.map(route => ORIGIN + route).sort())) fail('sitemap.xml', 'sitemap must contain every public route exactly once');
  for (const entry of sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    if (!/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(entry[1])) fail('sitemap.xml', 'route requires ISO lastmod date');
  }
  const robotGroups = read('robots.txt').replace(/#.*$/gm, '').trim().split(/\n\s*\n/);
  if (!robotGroups.some(group => /User-agent:\s*\*\s*$/im.test(group) && /Disallow:\s*\/test\/\s*$/im.test(group))) fail('robots.txt', 'general crawlers must exclude /test/');
  if (!robotGroups.some(group => /User-agent:\s*__usage_ai-training\s*$/im.test(group) && /Disallow:\s*\/\s*$/im.test(group))) fail('robots.txt', 'training preference must disallow /');

  if (syntax) {
    for (const file of files.filter(file => /\.(?:js|cjs|mjs)$/.test(file))) {
      const source = read(file);
      // Explicit parsing also avoids Node's ambiguous-.js syntax detection swallowing errors.
      const moduleType = file.endsWith('.cjs') ? 'commonjs' : 'module';
      const result = spawnSync(process.execPath, ['--check', `--input-type=${moduleType}`], { input: source, encoding: 'utf8' });
      if (result.status !== 0) fail(file, `JavaScript syntax invalid: ${result.stderr?.trim() || result.error?.message}`);
    }
  }
  return errors;
}

module.exports = { checkContracts, walk, analyticsHarness };

if (require.main === module) {
  checkContracts(path.resolve(__dirname, '..')).then(errors => {
    errors.forEach(error => console.error(error));
    console.log(`[Contracts] ${errors.length ? 'FAIL' : 'PASS'} (${errors.length} errors)`);
    process.exitCode = errors.length ? 1 : 0;
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
