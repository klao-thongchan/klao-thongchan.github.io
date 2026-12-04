const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const lock = require('./vendor-lock.json');
const args = process.argv.slice(2);
const help = `Usage: node scripts/rebuild-vendor.js [--dry-run | --check | --write | --help]
Default: --dry-run; prints the pinned rebuild plan without network or writes.
--check: offline integrity check of both entries, bundles and retained MIT licenses.
         Verifies recorded digests, not independent build reproducibility.
--write: installs pinned tools into a new OS temp directory, rebuilds both entries,
         and replaces both bundles only if their bytes match the recorded digest.
         Requires npm/network. Temporary build files are removed on completion.
Dependency versions and artifact digests: scripts/vendor-lock.json.
`;

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function checkManifest() {
  if (lock.schemaVersion !== 1 || lock.format !== 'esm' || lock.minify !== true) {
    throw new Error('Unsupported vendor lock format');
  }
  for (const pkg of ['three', 'esbuild']) {
    if (!/^\d+\.\d+\.\d+$/.test(lock.packages[pkg])) throw new Error(`Unpinned ${pkg} version`);
  }
  if (JSON.stringify(lock.directories) !== JSON.stringify(['js/vendor', 'test/js/vendor'])) {
    throw new Error('Vendor destinations must stay inside the two existing vendor directories');
  }
  for (const key of ['entrySha256', 'bundleSha256', 'licenseSha256']) {
    if (!/^[a-f0-9]{64}$/.test(lock[key])) throw new Error(`Invalid ${key}`);
  }
}

function checkFiles() {
  for (const directory of lock.directories) {
    for (const [name, key] of [
      ['three-field.entry.js', 'entrySha256'],
      ['three-field.min.js', 'bundleSha256'],
      ['THREE-LICENSE.txt', 'licenseSha256']
    ]) {
      const file = path.join(directory, name);
      if (sha256(path.join(root, file)) !== lock[key]) throw new Error(`Vendor integrity mismatch: ${file}`);
    }
  }
}

function run(command, argv, options = {}) {
  const result = spawnSync(command, argv, { cwd: root, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} exited ${result.status}`);
}

function rebuild() {
  checkFiles();
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'klao-vendor-'));
  try {
    const packages = Object.entries(lock.packages).map(([name, version]) => `${name}@${version}`);
    run('npm', ['install', '--prefix', temporary, '--no-audit', '--no-fund', '--ignore-scripts', '--no-save', ...packages]);
    for (const [name, version] of Object.entries(lock.packages)) {
      const installed = JSON.parse(fs.readFileSync(path.join(temporary, 'node_modules', name, 'package.json'), 'utf8'));
      if (installed.version !== version) throw new Error(`Installed ${name} does not match pinned version`);
    }
    const outputs = lock.directories.map((directory, index) => {
      const output = path.join(temporary, `bundle-${index}.js`);
      run(process.execPath, [path.join(temporary, 'node_modules/esbuild/bin/esbuild'),
        path.join(root, directory, 'three-field.entry.js'), '--bundle', '--minify', '--format=esm', `--outfile=${output}`],
      { env: { ...process.env, NODE_PATH: path.join(temporary, 'node_modules') } });
      if (sha256(output) !== lock.bundleSha256) throw new Error(`Rebuilt ${directory} differs from recorded artifact; no bundles replaced`);
      return { output, destination: path.join(root, directory, 'three-field.min.js') };
    });
    for (const { output, destination } of outputs) fs.copyFileSync(output, destination);
    checkFiles();
    console.log('Both pinned vendor builds reproduced recorded bytes.');
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

try {
  if (args.length > 1 || (args.length && !['--dry-run', '--check', '--write', '--help'].includes(args[0]))) {
    throw new Error(help);
  }
  if (args[0] === '--help') console.log(help);
  else {
    checkManifest();
    if (args[0] === '--check') {
      checkFiles();
      console.log('Vendor entries, bundles and licenses match recorded SHA-256 digests (offline).');
    } else if (args[0] === '--write') rebuild();
    else console.log(JSON.stringify({ packages: lock.packages, destinations: lock.directories,
      steps: ['install pinned tools into a new OS temp directory with lifecycle scripts disabled',
        'bundle each entry as minified ESM', 'require matching recorded digest before replacing either bundle', 'remove temporary files'] }, null, 2));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
