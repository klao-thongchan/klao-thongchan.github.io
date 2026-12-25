const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {checkTextBudget}=require('./check-text-budget.js');
test('agent text cannot regrow through alternate rule locations',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'text-budget-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  assert.deepEqual(checkTextBudget(root),[]);
  for(const file of ['.cursor/rules/site.mdc','.cursorrules','.agents/skills/site/SKILL.md','docs/architecture.md','.codex/site.rules']) {
    const dest=path.join(root,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,'New instructions');
    assert(checkTextBudget(root).some(error=>error.startsWith(file+':')),file);fs.unlinkSync(dest);
  }
  fs.writeFileSync(path.join(root,'AGENTS.md'),'UI standards');assert.deepEqual(checkTextBudget(root),[]);
  fs.writeFileSync(path.join(root,'AGENTS.md'),'x'.repeat(3001));assert(checkTextBudget(root).some(error=>error.includes('exceeds')));
  fs.unlinkSync(path.join(root,'AGENTS.md'));
  fs.writeFileSync(path.join(root,'README.md'),'Public portfolio links');assert.deepEqual(checkTextBudget(root),[]);
  fs.writeFileSync(path.join(root,'README.md'),'x'.repeat(401));assert(checkTextBudget(root).some(error=>error.includes('exceeds')));
  fs.unlinkSync(path.join(root,'README.md'));fs.mkdirSync(path.join(root,'audit'));fs.writeFileSync(path.join(root,'audit','report.md'),'Evidence');assert.deepEqual(checkTextBudget(root),[]);
  fs.writeFileSync(path.join(root,'audit','AGENTS.md'),'Instructions disguised as evidence');
  assert(checkTextBudget(root).some(error=>error.startsWith('audit/AGENTS.md:')));
});
