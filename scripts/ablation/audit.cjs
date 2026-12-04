const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const root = path.resolve(__dirname,'../..');
const output = path.resolve(process.argv[2]);
const manifest = JSON.parse(fs.readFileSync(path.join(output,'manifest.json')));
const inventory = require('../../audit/agent-text/inventory.json');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const parseLines = file => fs.readFileSync(file,'utf8').split('\n').flatMap(line=>{try{return [JSON.parse(line)];}catch{return [];}});
const sessionDir = path.join(process.env.HOME,'.codex/sessions/2026/12/04');
const sessionFiles = fs.readdirSync(sessionDir);
const runs = [];
for (const run of manifest.runs) {
  const events = parseLines(path.join(root,'audit/agent-text/transcripts',run.id+'.jsonl'));
  const thread = events.find(e=>e.type==='thread.started')?.thread_id;
  const rolloutName = sessionFiles.find(f=>f.endsWith(thread+'.jsonl'));
  if(!rolloutName) throw Error('Missing original rollout for '+run.id);
  const raw = parseLines(path.join(sessionDir,rolloutName));
  const messages = raw.filter(e=>e.type==='response_item'&&['developer','user'].includes(e.payload.role)).map(e=>({role:e.payload.role,text:(e.payload.content||[]).filter(c=>c.type==='input_text').map(c=>c.text).join('\n')}));
  const skillMessage = messages.find(m=>m.text.startsWith('<skills_instructions>'))?.text||'';
  const skill = skillMessage ? skillMessage.split('</skills_instructions>')[0]+'</skills_instructions>' : '';
  const skills = [...skill.matchAll(/^- ([\w:-]+):/gm)].map(m=>m[1]);
  const guideMessage = messages.find(m=>m.text.includes('# AGENTS.md instructions for '))?.text||'';
  const injectedGuide = /<INSTRUCTIONS>\n([\s\S]*?)\n<\/INSTRUCTIONS>/.exec(guideMessage)?.[1]||'';
  const expected = cp.execFileSync('git',['show',`${run.baseline}:AGENTS.md`],{cwd:run.directory,encoding:'utf8'});
  if(injectedGuide.trim()!==expected.trim()) throw Error('Injected instructions mismatch: '+run.id);
  const commands = events.filter(e=>e.type==='item.completed'&&e.item?.type==='command_execution').map(e=>e.item);
  const accesses = inventory.files.map(file=>{
    const explicit = commands.filter(c=>c.exit_code===0 && c.command.includes(file.path) && /(?:\bcat|\bsed|\bhead|\btail|readFile|read_text)\b/.test(c.command) && !c.command.includes('rg --files'));
    // Commands that combine discovery with reads need command-local verification.
    const direct = commands.filter(c=>c.exit_code===0 && new RegExp(`(?:cat|sed[^;]*|head[^;]*|tail[^;]*)\\s+[^;]*${file.path.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}`).test(c.command));
    return {file:file.path, injected:file.path==='AGENTS.md'&&Boolean(injectedGuide), observed_read_commands:[...new Set([...explicit,...direct].map(c=>c.command))]};
  });
  const foreignIds = manifest.runs.filter(x=>x.id!==run.id).filter(x=>JSON.stringify(events).includes(x.id)).map(x=>x.id);
  const suspicious = commands.filter(c=>/preregistration|manifest\.json|\.result\.json|judge\/|audit\/agent-text|skills\/.*SKILL\.md/.test(c.command)).map(c=>c.command);
  const context = raw.find(e=>e.type==='turn_context')?.payload;
  const productionUnchanged = Object.entries(manifest.common_files).filter(([f])=>!f.startsWith('test/')).every(([f,hash])=>fs.existsSync(path.join(run.directory,f))&&sha(fs.readFileSync(path.join(run.directory,f)))===hash);
  runs.push({id:run.id, condition:run.condition, model:context?.model, effort:context?.effort, text_bytes:run.text_bytes,
    initial_instruction_bytes:Buffer.byteLength(injectedGuide), injected_guide_sha256:sha(injectedGuide), host_skill_catalog_sha256:sha(skill), host_skill_catalog_names:skills,
    observed_skill_read_commands:commands.filter(c=>/SKILL\.md/.test(c.command)).map(c=>c.command),
    accesses, foreign_run_references:foreignIds, suspicious_commands:suspicious, production_unchanged:productionUnchanged,
    task_matches:messages.some(m=>m.role==='user'&&m.text===fs.readFileSync(path.join(output,'task.txt'),'utf8')),
    usage:events.find(e=>e.type==='turn.completed')?.usage,
    original_rollout_sha256:sha(fs.readFileSync(path.join(sessionDir,rolloutName)))});
}
const report={method:'Original persisted rollout audit plus completed command transcripts. Filesystem syscall tracing was not available. Observed-read is a conservative transcript inference, not proof of every open. Initial instruction and host catalog hashes come from actual injected messages, not directory availability.',
  host_skill_catalog_identical:new Set(runs.map(r=>r.host_skill_catalog_sha256)).size===1,
  repository_only_ablation:true, strict_zero_host_skills:false, runs};
fs.writeFileSync(path.join(root,'audit/agent-text/access-audit.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({runs:runs.length,host_catalog_identical:report.host_skill_catalog_identical,skills:runs[0].host_skill_catalog_names.length, observed_doc_reads:runs.map(r=>({id:r.id,guide_bytes:r.initial_instruction_bytes,docs:r.accesses.filter(a=>a.observed_read_commands.length).map(a=>a.file),skill_reads:r.observed_skill_read_commands.length,production_unchanged:r.production_unchanged,task_matches:r.task_matches,foreign:r.foreign_run_references,suspicious:r.suspicious_commands}))},null,2));
