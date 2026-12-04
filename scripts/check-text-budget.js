const fs = require('node:fs');
const path = require('node:path');
const budgets = require('./text-budgets.json');

function checkTextBudget(root) {
  const errors = [];
  function visit(directory = '') {
    for (const entry of fs.readdirSync(path.join(root, directory), {withFileTypes:true})) {
      if (['.git','node_modules'].includes(entry.name)) continue;
      const file = path.posix.join(directory, entry.name);
      if(entry.isDirectory()) {visit(file);continue;}
      if(!/\.(?:md|mdc|mdx|rules)$/i.test(file) && !/(?:^|\/)\.cursorrules$/.test(file)) continue;
      const activeInstructions = /(?:^|\/)(?:AGENTS|CLAUDE|SKILL)\.md$|\.(?:mdc|rules)$|(?:^|\/)\.cursorrules$|(?:^|\/)\.(?:agents|cursor)\//i.test(file);
      if(file.startsWith(budgets.excluded_evidence_directory) && !activeInstructions) continue;
      const budget = budgets.files[file];
      const bytes = fs.statSync(path.join(root,file)).size;
      if(!budget) errors.push(`${file}: no approved text budget; replace rules with executable checks or register new ablation evidence`);
      else if(bytes>budget.max_bytes) errors.push(`${file}: ${bytes} bytes exceeds ${budget.max_bytes}`);
    }
  }
  visit();return errors;
}
if(require.main===module) {
  const errors=checkTextBudget(path.resolve(__dirname,'..'));
  errors.forEach(error=>console.error(error));
  console.log(`[Text budget] ${errors.length?'FAIL':'PASS'}`);
  process.exitCode=errors.length?1:0;
}
module.exports={checkTextBudget};
