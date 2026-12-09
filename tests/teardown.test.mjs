// The Teardown line: links into the Lab, the pack index built from docs/teardowns, the merge of the Lab's
// saved projects, what waits at the Teardown → Engineering joint, the view tabs, the scoped stylesheet and
// the API path on Vercel.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'rolldown';
import {packIndex,readProjects} from '../scripts/teardown-packs.mjs';
import {teardownUrl} from '../teardownApi.mjs';
import {parseBlueprint} from '../src/blueprint.js';
import {scopeCss,scopeSelector} from '../scripts/scopeCss.mjs';

const cache=new URL('../node_modules/.cache/',import.meta.url).pathname;mkdirSync(cache,{recursive:true});
const dir=mkdtempSync(join(cache,'teardown-test-'));
const file=join(dir,'teardown.mjs');
await build({input:new URL('../src/Teardown.jsx',import.meta.url).pathname,external:[/^react/,/^lucide-react/,/teardown\/App\.tsx$/],logLevel:'silent',output:{file,format:'esm'}});
const td=await import(pathToFileURL(file).href);
test.after(()=>rmSync(dir,{recursive:true,force:true}));
const PACKS=new URL('../docs/teardowns/',import.meta.url).pathname,PROJECTS=new URL('../data/teardown/projects/',import.meta.url).pathname;

test('links into the Lab: the start screen, the sample and a saved project, on a tab',()=>{
 assert.equal(td.labHash(),'#start');
 assert.equal(td.labHash('sample'),'#sample');assert.equal(td.labHash('sample','bom'),'#sample:bom');
 assert.equal(td.labHash('p-mwj96jxa-3agl0e'),'#project=p-mwj96jxa-3agl0e');assert.equal(td.labHash('p-mwj96jxa-3agl0e','board'),'#project=p-mwj96jxa-3agl0e:board');
 assert.equal(td.packFile({slug:'a b'},'images/x y.jpg'),'/teardowns/a%20b/images/x%20y.jpg');assert.equal(td.packFile({slug:'a'},null),null);
});

test('boards from a teardown are named after the product and the board',()=>{
 assert.equal(td.boardLabel('main-pcb'),'Main PCB');assert.equal(td.boardLabel('pcb1'),'PCB1');assert.equal(td.boardLabel('ui-pcb'),'UI PCB');
 assert.equal(td.shortName('XbotGo AI sports tracking camera with handheld remote'),'XbotGo AI sports tracking');
 assert.equal(td.shortName('Portable Bluetooth speaker (sample)'),'Portable Bluetooth speaker');
});

test('the pack index reads every pack in docs/teardowns and finds the Lab project it came from',()=>{
 const {packs}=packIndex(PACKS,PROJECTS);
 assert.ok(packs.length>=2);
 const cam=packs.find(p=>/XbotGo/.test(p.title)),spk=packs.find(p=>/speaker \(sample\)/.test(p.title));
 assert.ok(cam&&spk,'both packs from Downloads are in docs/teardowns');
 assert.equal(cam.project,'p-mwj96jxa-3agl0e','the camera pack opens its saved project');assert.equal(spk.project,'sample','the speaker pack opens the built-in sample');
 assert.equal(cam.parts,40);assert.equal(cam.boards.length,4);assert.equal(spk.boards.length,2);
 for(const p of packs){
  for(const [k,f] of Object.entries(p.files))if(f)assert.ok(existsSync(join(PACKS,p.slug,f)),`${p.slug}: ${k} exists`);
  for(const b of p.boards){assert.ok(existsSync(join(PACKS,p.slug,b.kicad)),`${p.slug}: ${b.name} has its KiCad board`);
   const model=parseBlueprint(readFileSync(join(PACKS,p.slug,b.kicad),'utf8'),b.kicad.split('/').pop());
   assert.ok(model.parts.length>0,`${p.slug}: ${b.name} opens in Board studio with its components`)}
  assert.ok(p.files.report&&p.files.bom&&p.files.data,`${p.slug} has its report, BOM and data`);
 }
 const committed=JSON.parse(readFileSync(join(PACKS,'index.json'),'utf8'));
 assert.deepEqual(committed.packs.map(p=>p.slug).sort(),packs.map(p=>p.slug).sort(),'docs/teardowns/index.json is up to date (npm run teardown:packs)');
 assert.ok(readProjects(PROJECTS).some(p=>p.id==='p-mwj96jxa-3agl0e'));
});

test('saved projects: this browser wins, a hosted copy lists the shipped ones, removed ones stay hidden',()=>{
 const server=[{id:'p-aaaaaa',title:'A',updatedAt:'2026-11-01'},{id:'p-bbbbbb',title:'B',updatedAt:'2026-11-03'}];
 const browser=[{id:'p-aaaaaa',title:'A edited',updatedAt:'2026-11-05'},{id:'p-cccccc',title:'C',updatedAt:'2026-11-02'}];
 const local=td.mergeProjects(server,[],[]);
 assert.deepEqual(local.map(p=>[p.id,p.kept]),[['p-bbbbbb','This computer'],['p-aaaaaa','This computer']]);
 const hosted=td.mergeProjects(server,browser,['p-bbbbbb'],{hosted:true});
 assert.deepEqual(hosted.map(p=>[p.title,p.kept]),[['A edited','This browser'],['C','This browser']]);
 assert.deepEqual(td.mergeProjects(server,[],[],{hosted:true}).map(p=>p.kept),['Shipped with the site','Shipped with the site']);
 const mem={getItem:k=>({'teardown-lab:projects':JSON.stringify({'p-dddddd':{id:'p-dddddd',title:'D',project:{mode:'teardown'},teardown:{parts:[1,2]},updatedAt:'x'}}),'teardown-lab:hidden':'["p-bbbbbb"]'})[k]??null};
 const got=td.readBrowserProjects(mem);
 assert.deepEqual(got.rows.map(r=>[r.id,r.mode,r.parts,r.stage]),[['p-dddddd','teardown',2,'design']]);assert.deepEqual(got.hidden,['p-bbbbbb']);
 assert.deepEqual(td.readBrowserProjects({getItem:()=>'{broken'}),{rows:[],hidden:[]},'broken storage reads as empty');
});

test('the Teardown → Engineering joint lists packs whose boards are not in Board studio yet',()=>{
 const packs=[{slug:'cam',boards:[{name:'a'},{name:'b'}]},{slug:'spk',boards:[{name:'c'}]},{slug:'none',boards:[]}];
 assert.deepEqual(td.waitingPacks(packs,[]).map(p=>p.slug),['cam','spk']);
 const boards=[{teardown:{slug:'cam'}},{teardown:{slug:'cam'}},{teardown:{slug:'spk'}},{name:'other'}];
 assert.deepEqual(td.waitingPacks(packs,boards),[],'every board sent: nothing waits');
 assert.equal(td.boardsInStudio(packs[0],boards.slice(0,1)).length,1);assert.deepEqual(td.waitingPacks(packs,boards.slice(0,1)).map(p=>p.slug),['cam','spk']);
});

test('the Lab\'s agent is described in words, with the reason when it is off',()=>{
 assert.equal(td.labState(null).on,false);assert.match(td.labState(null).text,/not answering/);
 assert.match(td.labState({hasKey:true,locked:true,hosted:true}).text,/APP_PASSWORD/);
 assert.match(td.labState({hasKey:false}).text,/ANTHROPIC_API_KEY/);
 assert.equal(td.labState({hasKey:true,locked:false}).on,true);
});

test('on Vercel the Lab\'s API is handed the path it answers to',()=>{
 assert.equal(teardownUrl('/api/teardown?__path=projects/p-mwj96jxa-3agl0e'),'/api/projects/p-mwj96jxa-3agl0e');
 assert.equal(teardownUrl('/api/teardown?__path=status&x=1'),'/api/status?x=1');
 assert.equal(teardownUrl('/api/teardown?__path=/brief'),'/api/brief');
 assert.equal(teardownUrl('/api/status'),'/api/status','a direct path is left as it is');
});

test('the line\'s view tabs are the Lab\'s views, both ways',()=>{
 assert.equal(td.LAB_TAB['Teardown model'],'view');assert.equal(td.LAB_TAB['Teardown code'],'firmware');assert.equal(td.LAB_TAB['Teardown params'],'sim');
 for(const [page,tab] of Object.entries(td.LAB_TAB))assert.equal(td.PAGE_OF_TAB[tab],page);
 assert.equal(td.isLabPage('Teardowns'),false,'Teardowns is the line\'s own page, not a view');assert.equal(td.isLabPage('Teardown bom'),true);
 assert.equal(td.PAGE_OF_TAB.guide,undefined,'the Lab\'s guide is covered by Help, not a tab');
 assert.equal(td.PAGE_OF_TAB.plan,undefined,'a plan opens from the Lab\'s Brainstorm step, not a tab');
});

test('the Lab\'s stylesheet is scoped to .td-app: no rule, variable or keyframe reaches the site',()=>{
 assert.equal(scopeSelector(':root'),'.td-app');assert.equal(scopeSelector('body'),'.td-app');assert.equal(scopeSelector('html'),'.td-app');
 assert.equal(scopeSelector(':root[data-x]'),'.td-app[data-x]');assert.equal(scopeSelector('.btn:hover'),'.td-app .btn:hover');assert.equal(scopeSelector('*::before'),'.td-app *::before');
 const out=scopeCss(':root{--ink:#fff}body{font-size:1rem}h1,.x{margin:0 .5rem}@keyframes spin{to{rotate:1turn}}.y{animation:spin 1s}@media (max-width:720px){.z{gap:2rem}}');
 assert.match(out,/^\.td-app\{--td-rem:16px;font-size:16px\}/,'the Lab sizes against 16 px, whatever the site\'s root size');
 assert.match(out,/\.td-app :where\([^)]*\bmain\b[^)]*\)\{all:revert\}/,'the site\'s element styles give way inside the Lab');
 assert.match(out,/\.td-app\{--ink:#fff\}/);assert.match(out,/\.td-app h1,\s*\.td-app \.x\{margin:0 calc\(\.5 \* var\(--td-rem\)\)\}/);
 assert.match(out,/@keyframes td-spin/);assert.match(out,/animation:td-spin 1s/);assert.match(out,/@media \(max-width:720px\)\{\.td-app \.z\{gap:calc\(2 \* var\(--td-rem\)\)\}\}/);
 assert.doesNotMatch(out.replace(/\.td-app[^{]*\{/g,''),/(^|\})\s*(:root|body|html|h1|\.x)\s*\{/,'no unscoped rule left');
 // The real stylesheet: every rule lands inside .td-app, and none of the class names the site also styles is used bare.
 const lab=scopeCss(readFileSync(new URL('../src/teardown/styles.css',import.meta.url),'utf8')).replace(/\/\*[\s\S]*?\*\//g,'');
 const selectors=[...lab.matchAll(/(?:^|\})\s*([^@{}][^{}]*)\{/g)].map(m=>m[1].trim()).filter(x=>!/^(@|from|to|\d+%)/.test(x));
 const topLevel=sel=>{const out=[];let depth=0,cur='';for(const ch of sel){if(ch==='('||ch==='[')depth++;if(ch===')'||ch===']')depth--;if(ch===','&&!depth){out.push(cur);cur=''}else cur+=ch}return [...out,cur]};
 assert.ok(selectors.length>200);for(const sel of selectors)for(const one of topLevel(sel))assert.ok(one.trim().startsWith('.td-app'),`scoped: ${one.trim()}`);
 const site=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');
 for(const c of ['topbar','panel','chip','num','muted','empty','inspector','menu','lamp']){assert.match(site,new RegExp('\\.'+c+'\\b'),`the site styles .${c}`);assert.doesNotMatch(readFileSync(new URL('../src/teardown/styles.css',import.meta.url),'utf8'),new RegExp('\\.'+c+'(?![\\w-])'),`the Lab does not use .${c}`)}
});

// The hand-offs from an open teardown, run on the Lab's built-in sample (src/teardown/lib/sample.ts).
const hoFile=join(dir,'handoff.mjs');
await build({input:new URL('./teardown-handoff-entry.mjs',import.meta.url).pathname,logLevel:'silent',output:{file:hoFile,format:'esm'}});
const ho=await import(pathToFileURL(hoFile).href);

test('an open teardown hands its boards to Engineering as KiCad files Board studio opens',()=>{
 const files=ho.boardFiles(ho.SAMPLE);
 assert.equal(files.length,ho.SAMPLE.parts.filter(p=>p.category==='pcb').length,'one file per circuit board');
 for(const f of files){assert.match(f.fileName,/\.kicad_pcb$/);const m=parseBlueprint(f.text,f.fileName);assert.ok(m.parts.length>0,`${f.label} has components in Board studio`);assert.ok(m.width>0&&m.height>0)}
});

test('an open teardown hands its electronic parts to Supply as BOM rows, part numbers first',()=>{
 const rows=ho.bomRows(ho.SAMPLE);
 assert.ok(rows.length>0);
 const kinds=new Set(rows.map(r=>r.type));for(const k of ['enclosure','pcb','fastener'])assert.ok(!kinds.has(k),`no ${k} line: Supply prices components only`);
 for(const r of rows){assert.ok(r.mpn&&r.qty>=1&&Array.isArray(r.refs)&&Array.isArray(r.offers));assert.equal(r.source,'auto')}
 const withCandidate=ho.SAMPLE.parts.find(p=>ho.SUPPLY_CATEGORIES.includes(p.category)&&p.candidates?.length);
 if(withCandidate)assert.ok(rows.some(r=>r.mpn===withCandidate.candidates[0]),'the first candidate part number is the MPN');
 assert.equal(rows.reduce((n,r)=>n+r.qty,0),ho.SAMPLE.parts.filter(p=>ho.SUPPLY_CATEGORIES.includes(p.category)).reduce((n,p)=>n+Math.max(1,p.qty||1),0),'every piece is counted');
});

test('the Route chip on a teardown view follows it to its board, list and job',()=>{
 const open={id:'p-cam001',title:'Camera'};
 assert.equal(td.teardownRoute(null),null);
 const empty=td.teardownRoute(open);assert.equal(empty.records.teardown.name,'Camera');assert.equal(empty.records.engineering,null);assert.equal(empty.records.supply,null);
 const boards=[{id:'b1',name:'Camera · Main PCB',teardown:{id:'p-cam001'}},{id:'b2',name:'Other'}];
 const lists=[{id:'l1',name:'Camera teardown',jobId:'j1',state:{teardown:{id:'p-cam001'}}}];const jobs=[{id:'j1',customer:'Acme',board:'Main',qty:50}];
 const r=td.teardownRoute(open,{boards,lists,jobs});
 assert.equal(r.records.engineering.name,'Camera · Main PCB');assert.equal(r.records.supply.name,'Camera teardown');assert.equal(r.records.production.name,'Acme, Main × 50');
 assert.equal(td.boardsInStudio({slug:'cam',project:'p-cam001',boards:[{},{}]},boards).length,1,'a board sent from the open teardown counts for its pack');
});
