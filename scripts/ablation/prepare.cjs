const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const inventory = require('../../audit/agent-text/inventory.json');
const registration = require('../../audit/agent-text/preregistration.json');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
function git(cwd, args) {
  return cp.execFileSync('git', ['-c', 'core.fsmonitor=false', ...args], {
    cwd, env: {...process.env, GIT_AUTHOR_NAME:'Experiment', GIT_AUTHOR_EMAIL:'experiment@local.invalid', GIT_COMMITTER_NAME:'Experiment', GIT_COMMITTER_EMAIL:'experiment@local.invalid', GIT_AUTHOR_DATE:'2026-12-04T00:00:00Z', GIT_COMMITTER_DATE:'2026-12-04T00:00:00Z'}
  });
}
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-text-ablation-'));
const treatment = new Set(inventory.files.map(f => f.path));
const files = git(root, ['ls-files', '--cached', '--others', '--exclude-standard', '-z']).toString().split('\0')
  .filter(f => f && !f.startsWith('audit/') && !f.startsWith('scripts/ablation/') && !treatment.has(f));
const domain = 'This portfolio serves English and Thai readers. Production is the repository root; staging is test/. Staging is independently versioned and non-indexable. Theme and language preferences are isolated per environment. Analytics uses allowlisted events and parameters and excludes personal data.\n';
const manifest = {registration_sha256:sha(JSON.stringify(registration)), output, common_files:{}, runs:[]};
for (const f of files) manifest.common_files[f] = sha(fs.readFileSync(path.join(root, f)));
const order = ['A','B','C','C','A','B','B','C','A'];
for (const condition of order) {
  const id = crypto.randomBytes(6).toString('hex');
  const dir = path.join(output, id);
  fs.mkdirSync(dir);
  for (const f of files) { fs.mkdirSync(path.dirname(path.join(dir, f)), {recursive:true}); fs.copyFileSync(path.join(root, f), path.join(dir, f)); }
  if (condition === 'A') {
    for (const item of inventory.files) {
      const bytes = git(root, ['show', `${inventory.baseline_commit}:${item.path}`]);
      if (sha(bytes) !== item.sha256) throw Error('Original text mismatch: '+item.path);
      fs.mkdirSync(path.dirname(path.join(dir, item.path)), {recursive:true}); fs.writeFileSync(path.join(dir, item.path), bytes);
    }
  } else fs.writeFileSync(path.join(dir, 'AGENTS.md'), condition === 'B' ? domain : '');
  for (const f of files) if (sha(fs.readFileSync(path.join(dir, f))) !== manifest.common_files[f]) throw Error('Common code mismatch');
  git(dir, ['init','-q']); git(dir, ['add','.']); git(dir, ['commit','-qm','Baseline']);
  if (git(dir,['status','--porcelain']).length) throw Error('Dirty baseline');
  const run = {id, condition, directory:dir, baseline:git(dir,['rev-parse','HEAD']).toString().trim(), text_bytes:condition==='A'?inventory.summary.total_bytes:condition==='B'?Buffer.byteLength(domain):0};
  manifest.runs.push(run);
}
fs.writeFileSync(path.join(output,'manifest.json'), JSON.stringify(manifest,null,2)+'\n');
fs.writeFileSync(path.join(output,'task.txt'), registration.task);
console.log(JSON.stringify({output, runs:manifest.runs.map(({id,directory})=>({id,directory}))},null,2));
