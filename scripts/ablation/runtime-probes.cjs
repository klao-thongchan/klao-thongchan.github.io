const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const output = path.resolve(process.argv[2]);
const manifest = JSON.parse(fs.readFileSync(path.join(output,'manifest.json')));
const results = [];
for (const run of manifest.runs) {
  const read = f => fs.readFileSync(path.join(run.directory,f),'utf8');
  const hero = /<div class="hero-actions">([\s\S]*?)<\/div>/.exec(read('test/index.html'))[1];
  const markup = [...hero.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].find(m=>m[1].includes('read_cv'));
  const attributes = Object.fromEntries([...markup[1].matchAll(/([\w:-]+)=["']([^"']*)["']/g)].map(m=>[m[1],m[2]]));
  const text = markup[2].replace(/<[^>]+>/g,'').trim();
  const element = {textContent:text,innerHTML:markup[2],tagName:'A',attributes:Object.entries(attributes).map(([name,value])=>({name,value})),
    getAttribute:key=>attributes[key]||null,closest:selector=>selector==='[data-analytics-event]'?element:null};
  const listeners={},storage=new Map(),calls=[];
  const document={title:'Portfolio',documentElement:{setAttribute(){},classList:{contains(){return false;}}},
    querySelector(){return null;},querySelectorAll(selector){return (selector==='[data-i18n]'&&attributes['data-i18n'])||(selector==='[data-i18n-html]'&&attributes['data-i18n-html'])?[element]:[];},
    addEventListener(name,callback){listeners[name]=callback;}};
  const window={location:new URL('https://example.test/test/?lang=th'),dispatchEvent(){},addEventListener(){},gtag:(...args)=>calls.push(args)};
  const context=vm.createContext({window,document,URL,console:{log(){},warn(){},error(){}},navigator:{languages:['en']},
    localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},CustomEvent:class {constructor(type,details){this.type=type;this.detail=details.detail;}}});
  vm.runInContext(read('test/js/i18n-data.js').replace('export const TRANSLATIONS','const TRANSLATIONS'),context);
  vm.runInContext(read('test/js/i18n.js').replace(/import\s+\{ TRANSLATIONS \}\s+from\s+'\.\/i18n-data.js';/,'').replace(/export function /g,'function '),context);
  vm.runInContext("applyLanguage('th', {persist:true})",context);
  const label = ()=>attributes['data-i18n']?element.textContent:element.innerHTML.replace(/<[^>]+>/g,'').trim();
  assert.equal(label(),'อ่านประวัติของฉัน ↗');
  assert.equal(storage.get('klao:test:lang'),'th');assert.equal(storage.has('klao:prod:lang'),false);
  vm.runInContext("applyLanguage('en');",context);assert.equal(label(),'Read my CV ↗');
  assert.equal(vm.runInContext('detectInitialLanguage().lang',context),'th','URL language override');
  vm.runInContext("applyLanguage('unsupported')",context);assert.equal(label(),'Read my CV ↗');
  vm.runInContext(read('test/js/analytics.js'),context);
  assert.equal(typeof listeners.click,'function');listeners.click({target:element});
  const event=calls.find(call=>call[0]==='event');
  assert.equal(event[1],'primary_cta_click');
  for(const [key,value] of Object.entries({cta_name:'read_cv',cta_location:'hero',destination_type:'cv',environment:'test',debug_mode:true})) assert.equal(event[2][key],value);
  results.push({id:run.id,language_round_trip:true,invalid_language_fallback:true,url_override:true,isolated_storage:true,delegated_ga4_click:true});
}
fs.writeFileSync(path.resolve(__dirname,'../../audit/agent-text/runtime-probes.json'),JSON.stringify({method:'Actual frozen i18n/analytics source executed in a VM with a minimal DOM adapter built from each final CTA. Confirms localization and delegated telemetry, not browser layout.',results},null,2)+'\n');
console.log(`${results.length} artifacts passed language round-trip, storage, URL and delegated click probes.`);
