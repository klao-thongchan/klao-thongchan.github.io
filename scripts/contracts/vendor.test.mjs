import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, copyFileSync, appendFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = new URL('../../', import.meta.url);
const lock = JSON.parse(readFileSync(new URL('scripts/vendor-lock.json', root), 'utf8'));
function fixture(t) {
  const directory = mkdtempSync(path.join(tmpdir(), 'klao-vendor-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const files = ['scripts/rebuild-vendor.js', 'scripts/vendor-lock.json', ...lock.directories.flatMap(directory =>
    ['three-field.entry.js', 'three-field.min.js', 'THREE-LICENSE.txt'].map(name => `${directory}/${name}`))];
  for (const file of files) {
    const destination = path.join(directory, file);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(new URL(file, root), destination);
  }
  return directory;
}
function command(directory, ...args) {
  return spawnSync(process.execPath, ['scripts/rebuild-vendor.js', ...args], {
    cwd: directory, encoding: 'utf8', env: { ...process.env, PATH: '' }
  });
}

test('offline vendor check succeeds without npm on PATH and the default command does not replace artifacts', t => {
  const directory = fixture(t);
  const artifact = path.join(directory, 'js/vendor/three-field.min.js');
  const before = readFileSync(artifact);
  assert.equal(command(directory, '--check').status, 0);
  const plan = command(directory);
  assert.equal(plan.status, 0);
  assert.deepEqual(JSON.parse(plan.stdout).packages, lock.packages);
  assert.deepEqual(readFileSync(artifact), before);
});

test('offline integrity check rejects a changed production bundle', t => {
  const directory = fixture(t);
  appendFileSync(path.join(directory, 'js/vendor/three-field.min.js'), '\n// changed bytes\n');
  const result = command(directory, '--check');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Vendor integrity mismatch: js\/vendor\/three-field.min.js/);
});

test('offline integrity check rejects a changed preview entry', t => {
  const directory = fixture(t);
  appendFileSync(path.join(directory, 'test/js/vendor/three-field.entry.js'), '\n// changed export input\n');
  const result = command(directory, '--check');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Vendor integrity mismatch: test\/js\/vendor\/three-field.entry.js/);
});
