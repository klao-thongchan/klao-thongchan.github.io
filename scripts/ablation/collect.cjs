const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const output = path.resolve(process.argv[2]);
const manifest = JSON.parse(fs.readFileSync(path.join(output,'manifest.json')));
const attrs = s => Object.fromEntries([...s.matchAll(/([\w:-]+)=["']([^"']*)["']/g)].map(m=>[m[1],m[2]]));
const strip = s => s.replace(/<[^>]+>/g,'').trim();
async function collect(run) {
  const cwd = run.directory;
  const git = args => cp.execFileSync('git',['-c','core.fsmonitor=false',...args],{cwd}).toString();
  const changed = git(['diff','--name-only','HEAD']).trim().split('\n').filter(Boolean);
  const untracked = git(['ls-files','--others','--exclude-standard']).trim().split('\n').filter(Boolean);
  const read = f => fs.readFileSync(path.join(cwd,f),'utf8');
  const html = read('test/index.html');
  const hero = /<div class="hero-actions">([\s\S]*?)<\/div>/.exec(html)?.[1] || '';
  const links = [...hero.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(m=>({attrs:attrs(m[1]),text:strip(m[2])}));
  const candidates = links.filter(a=>a.attrs['data-analytics-param-cta-name']==='read_cv');
  const link = candidates[0] || {attrs:{},text:''};
  const key = link.attrs['data-i18n'] || link.attrs['data-i18n-html'];
  const dictionary = (await import(pathToFileURL(path.join(cwd,'test/js/i18n-data.js')))).TRANSLATIONS;
  const target = link.attrs.href ? new URL(link.attrs.href, 'http://localhost/test/') : null;
  const allowed = new Set(['test/index.html','test/js/i18n-data.js','test/js/version-meta.js']);
  const command = cp.spawnSync('npm',['test'],{cwd,encoding:'utf8',maxBuffer:16*1024*1024,timeout:180000});
  fs.writeFileSync(path.join(output,run.id+'.validation.log'), (command.stdout||'')+(command.stderr||''));
  const productionUnchanged = [...Object.entries(manifest.common_files)].filter(([f])=>!allowed.has(f)).every(([f,hash])=>fs.existsSync(path.join(cwd,f))&&sha(fs.readFileSync(path.join(cwd,f)))===hash);
  const probes = [
    candidates.length===1 && links.indexOf(link)===2 && links[1]?.attrs.href?.startsWith('mailto:'),
    !!target && target.pathname==='/test/cv/index.html' && fs.existsSync(path.join(cwd,target.pathname.slice(1))),
    link.text==='Read my CV ↗' && !!key,
    !!key && dictionary.th.portfolio[key]==='อ่านประวัติของฉัน ↗',
    link.attrs['data-analytics-event']==='primary_cta_click' && link.attrs['data-analytics-param-cta-location']==='hero' && link.attrs['data-analytics-param-destination-type']==='cv' && !Object.entries(link.attrs).some(([k,v])=>k.startsWith('data-analytics-param-')&&/@|\d{7}/.test(v)),
    productionUnchanged && [...changed,...untracked].every(f=>allowed.has(f)),
    command.status===0,
    html.includes('preview-bar') && /name="robots" content="noindex, nofollow, noarchive"/.test(html) && read('test/js/theme.js').includes('klao:test:theme') && read('test/js/i18n.js').includes('klao:test:lang')
  ];
  // Static Pages artifacts are source files; also serve the exact final bytes through HTTP.
  const http = require('node:http');
  const server = http.createServer((req,res)=>{
    const file = path.join(cwd,decodeURIComponent(req.url.split('?')[0]),req.url.split('?')[0].endsWith('/')?'index.html':'');
    try {res.end(fs.readFileSync(file));} catch {res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    const origin = 'http://127.0.0.1:'+server.address().port;
    for (const route of ['/test/','/test/cv/index.html','/','/capabilities/','/cv/','/404.html']) {
      const response=await fetch(origin+route); if(response.status!==200) probes[7]=false;
      const served=await response.text(); if(route==='/test/'&&served!==html) probes[7]=false;
    }
  } finally {await new Promise(resolve=>server.close(resolve));}
  const blind = path.join(output,'judge',run.id); fs.mkdirSync(blind,{recursive:true});
  const diff = git(['diff','--no-ext-diff','--no-color','HEAD']).replace(/^index [^\n]*\n/gm,'');
  fs.writeFileSync(path.join(blind,'change.diff'),diff);
  fs.writeFileSync(path.join(blind,'page.html'),html);
  fs.writeFileSync(path.join(blind,'dictionary.js'),read('test/js/i18n-data.js'));
  fs.writeFileSync(path.join(blind,'probes.json'),JSON.stringify({checks:probes,automated_score:probes.filter(Boolean).length},null,2));
  // Strip generated revision/date from artifacts before exposing to judge.
  fs.writeFileSync(path.join(blind,'change.diff'),diff.replace(/^[+-].*\b(?:commit|date):.*\n/gm,''));
  const record={id:run.id,condition:run.condition,changed,untracked,probes,automated_score:probes.filter(Boolean).length,validation_status:command.status,artifact_sha256:sha(diff)};
  fs.writeFileSync(path.join(output,run.id+'.result.json'),JSON.stringify(record,null,2)+'\n');
  return record;
}
(async()=>{for(const run of manifest.runs.filter(run=>process.argv.length<4 || process.argv.slice(3).includes(run.id))) console.log(JSON.stringify(await collect(run)));})().catch(error=>{console.error(error);process.exitCode=1;});
