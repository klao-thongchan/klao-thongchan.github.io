const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const http = require('node:http');
const root = path.resolve(__dirname, '..');
const fixed = ['index.html', 'capabilities/index.html', 'docs/index.html', 'cv/index.html', '404.html', 'css/portfolio.css', 'cv/css/cv.css', 'cv/js/cv.js'];
const modules = ['app', 'capabilities', 'docs', 'i18n', 'i18n-data', 'glossary', 'analytics', 'cursor-field', 'theme', 'utilities'].map(name => `js/${name}.js`);
const diagrams = fs.readdirSync(path.join(root, 'test/assets/capabilities')).filter(name => name.endsWith('.svg')).map(name => `assets/capabilities/${name}`);
const matrix = [...fixed, ...modules, ...diagrams].map(destination => ({source:`test/${destination}`, destination}));
function run(command, args) {
  const result = cp.spawnSync(command, args, {cwd:root, stdio:'inherit'});
  if (result.error || result.status !== 0) throw result.error || Error(`${command} exited ${result.status}`);
}
function git(args) {return cp.execFileSync('git',['-c','core.fsmonitor=false',...args],{cwd:root,encoding:'utf8'}).trim();}
function preflight() {
  if (git(['branch','--show-current']) !== 'main') throw Error('Release preflight requires main');
  if (git(['status','--porcelain'])) throw Error('Release preflight requires a clean working tree');
  run('npm',['test']);
}
async function smoke() {
  const server=http.createServer((request,response)=>{
    const pathname=new URL(request.url,'http://localhost').pathname;
    const file=path.resolve(root,`.${pathname}`,pathname.endsWith('/')?'index.html':'');
    if (!file.startsWith(root+path.sep)) {response.writeHead(403);response.end();return;}
    try {response.end(fs.readFileSync(file));} catch {response.writeHead(404);response.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    for(const route of ['/','/capabilities/','/docs/','/cv/','/404.html']) {
      const response=await fetch(`http://127.0.0.1:${server.address().port}${route}`);
      const html=await response.text();
      if(response.status!==200 || /preview-bar|klao:test:/.test(html)) throw Error(`Production smoke failed: ${route}`);
    }
  } finally {await new Promise(resolve=>server.close(resolve));}
}
async function main() {
  const [mode,...extra]=process.argv.slice(2);
  if(extra.length) throw Error('Unexpected arguments');
  if (!mode || mode==='--plan') {
    console.log(JSON.stringify({matrix, excluded:['test/verify.js','test/version.json','test/js/version-meta.js','test/legacy_archive/','test/services/docker-compose.test.yml'], reviewSeparately:['edge/','services/'], gates:['--preflight','--backup','transform environment-specific metadata and preferences','--verify','review visual layout and factual content'], publishing:'Explicit git push remains an operator action'},null,2));
  } else if(mode==='--preflight') preflight();
  else if(mode==='--backup') {
    preflight();
    const version=JSON.parse(fs.readFileSync(path.join(root,'version.json'))).version;
    const tag=`backup/prod-v${version}-${new Date().toISOString().slice(0,10).replaceAll('-','')}`;
    if(git(['tag','--list',tag])) throw Error(`Backup tag already exists: ${tag}`);
    run('git',['tag','-a',tag,'-m',`Backup production v${version} before promotion`]);
    console.log(tag);
  } else if(mode==='--verify') {
    run(process.execPath,['scripts/generate-version.js']);
    run('npm',['test']);
    run(process.execPath,['scripts/rebuild-vendor.js','--check']);
    await smoke();
    console.log('Release artifact gates passed.');
  } else if(mode==='--help') console.log('Usage: node scripts/release.cjs [--plan|--preflight|--backup|--verify]\nDefault --plan is read-only. --backup requires clean main and passing tests, then creates an annotated local tag. --verify generates independent build metadata, runs all checks and serves HTTP smoke probes.');
  else throw Error('Unknown release mode; use --help');
}
if(require.main===module) main().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={matrix,smoke};
