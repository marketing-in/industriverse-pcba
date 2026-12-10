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
 assert.equal(td.labHash('sample'),'#sample');assert.equal(td.labHash('sample-speaker','bom'),'#sample-speaker:bom');assert.equal(td.labHash('sample','bom'),'#sample:bom');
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
 assert.equal(cam.project,'p-mwj96jxa-3agl0e','the camera pack opens its saved project');assert.equal(spk.project,'sample-speaker','the speaker pack opens the built-in sample');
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

test('the Lab\'s views are pages of the three lines: Describe in Teardown, the design in Engineering, the cost in Supply',()=>{
 assert.equal(td.LAB_TAB.Describe,'plan');assert.equal(td.LAB_TAB.Model,'view');assert.equal(td.LAB_TAB.Firmware,'firmware');assert.equal(td.LAB_TAB.Params,'sim');
 assert.equal(td.LAB_TAB['Making cost'],'make');assert.equal(td.LAB_TAB['Product BOM'],'bom');
 for(const [page,tab] of Object.entries(td.LAB_TAB))assert.equal(td.PAGE_OF_TAB[tab],page);
 assert.equal(td.PAGE_OF_TAB.board,'Board studio','the Lab\'s board view opens Board studio');
 assert.equal(td.isLabPage('Teardowns'),false,'Teardowns is the library, not a view');assert.equal(td.isLabPage('Board studio'),false);assert.equal(td.isLabPage('Making cost'),true);
 assert.equal(td.PAGE_OF_TAB.guide,undefined,'the Lab\'s guide is covered by Help, not a page');
 // What each page shows: the Lab, or a note in its place.
 const design={id:'p-1',title:'Camera',td:{parts:[]}},planning={id:'p-2',title:'Robot',td:null};
 assert.equal(td.labView('Describe',null),'lab','nothing open: Describe is the start screen');
 assert.equal(td.labView('Describe',planning),'lab','being planned: Describe shows the plan');
 assert.equal(td.labView('Describe',design),'summary','designed: Describe says what is open');
 assert.equal(td.labView('Model',design),'lab');assert.equal(td.labView('Making cost',design),'lab');
 assert.equal(td.labView('Model',null),'empty');assert.equal(td.labView('Making cost',planning),'planning');
 assert.equal(td.labView('Inventory',design),'none');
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

test('a board is written as seen from its top side, never mirrored, whichever way it lies in the product',()=>{
 // KiCad's view from the top: x right, y down. A chip at +x, and towards the viewer's "down" on the board
 // (+z for a board lying in x–z with its top up +y; −y for a board in x–y with its top up +z).
 const pcb=ho.SAMPLE.parts.find(p=>p.category==='pcb'),chip=ho.SAMPLE.parts.find(p=>p.category==='ic');
 const product=(size,at)=>({...ho.SAMPLE,connections:[],parts:[
  {...pcb,id:'b',refDes:'PCB1',parentId:undefined,size,position:[0,0,0],explode:[0,0,0]},
  {...chip,id:'u',refDes:'U1',parentId:'b',qty:1,size:[6,6,6].map((v,i)=>size[i]<2?1:v),position:at,explode:[0,0,0]}]});
 for(const [size,at] of [[[70,1.6,60],[20,1.3,10]],[[70,60,1.6],[20,-10,1.3]]]){
  const [f]=ho.boardFiles(product(size,at));const m=parseBlueprint(f.text,f.fileName);const u1=m.parts.find(p=>p.ref==='U1');
  assert.equal(u1.side,'top',`board ${size}: the chip is on the top side`);
  assert.ok(Math.abs(u1.x-20)<.01&&Math.abs(u1.y-10)<.01,`board ${size}: U1 at (20, 10) from the centre, not mirrored; got (${u1.x}, ${u1.y})`);
 }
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

test('the Route chip on a view of the open product follows it to its board and list',()=>{
 const open={id:'p-cam001',title:'Camera'};
 assert.equal(td.teardownRoute(null),null);
 const empty=td.teardownRoute(open);assert.equal(empty.records.teardown.name,'Camera');assert.equal(empty.records.engineering,null);assert.equal(empty.records.supply,null);
 const boards=[{id:'b1',name:'Camera · Main PCB',teardown:{id:'p-cam001'}},{id:'b2',name:'Other'}];
 const lists=[{id:'l1',name:'Camera teardown',state:{teardown:{id:'p-cam001'}}}];
 const r=td.teardownRoute(open,{boards,lists});
 assert.equal(r.records.engineering.name,'Camera · Main PCB');assert.equal(r.records.supply.name,'Camera teardown');assert.deepEqual(Object.keys(r.records),['teardown','engineering','supply'],'three lines, no job');
 assert.equal(td.boardsInStudio({slug:'cam',project:'p-cam001',boards:[{},{}]},boards).length,1,'a board sent from the open teardown counts for its pack');
});

test('making cost comes from the design\'s data: estimate × quantity, grouped, for one unit and a run',()=>{
 const tdx={parts:[{category:'enclosure',qty:2,estCostUsd:1.5},{category:'pcb',qty:1,estCostUsd:6},{category:'ic',qty:1,estCostUsd:4},{category:'ic',qty:1},{category:'fastener',qty:8,estCostUsd:0.05},{category:'mystery',qty:1,estCostUsd:1}]};
 const c=td.makingCost(tdx,100);
 assert.equal(c.unitUsd,3+6+4+0.4+1,'every estimate counts, times its quantity');assert.equal(c.runUsd,1440);assert.equal(c.qty,100);
 assert.equal(c.lines,6);assert.equal(c.priced,5,'a line without an estimate is counted as such');assert.equal(c.pieces,14);
 assert.deepEqual(c.groups.map(g=>g.label),['Bare boards','Chips','Housing','Other','Fasteners'],'largest first; an unknown kind is Other');
 assert.equal(c.groups.find(g=>g.key==='ic').lines-c.groups.find(g=>g.key==='ic').priced,1);
 assert.ok(Math.abs(c.groups.reduce((s,g)=>s+g.share,0)-1)<1e-9);
 assert.deepEqual(td.makingCost(null).groups,[]);assert.equal(td.makingCost({parts:[]},0).qty,1,'at least one unit');
});

test('the workflow runs one step at a time: describe, design, boards, making cost, priced BOM, saved',()=>{
 assert.deepEqual(td.FLOW.map(s=>s.page),['Describe','Model','Design','Operate','Blocks','Power','Params','Fit','Firmware','Board studio','Making cost','Product BOM','BOM tool','Saved lists']);
 const open={id:'p-1',title:'Camera',td:{parts:[]}};
 const walk=o=>{const seen=['Describe'];let f=td.flowStep('Describe',o);while(f&&f.next&&!f.blocked){seen.push(f.next.page);f=td.flowStep(f.next.page,o)}return seen};
 assert.deepEqual(walk(open),td.FLOW.map(s=>s.page),'with a design, Next visits every step in order');
 assert.equal(td.flowStep('Saved lists',open).next,null,'the last step ends the flow');
 assert.equal(td.flowStep('Model',open).prev.page,'Describe');assert.equal(td.FLOW.length,14);
 const none=td.flowStep('Describe',null);assert.ok(none.blocked,'Describe waits for a design');assert.equal(none.next.page,'Model','and names the step the design opens');
 assert.equal(td.flowStep('Board studio',null).next.page,'BOM tool','without a product the design and cost steps are skipped');
 assert.equal(td.flowStep('BOM tool',null).prev.page,'Board studio');
 assert.equal(td.flowStep('Inventory',open),null,'libraries are not steps');
 assert.equal(td.FLOW.find(s=>s.page==='Board studio').carry,'boards');assert.equal(td.FLOW.find(s=>s.page==='BOM tool').carry,'bom');
 assert.equal(td.flowStep('Firmware',open).next.page,'Board studio');assert.equal(td.flowStep('Product BOM',open).next.page,'BOM tool');
});

test('saved projects: one row per product, its newest built design first, earlier versions under it, plans last',()=>{
 const P=(id,title,stage,updatedAt,mode='design')=>({id,title,stage,updatedAt,mode});
 const list=[P('a1','Desktop rover','design','2026-11-16'),P('a2','Desktop  Rover ','plan','2026-12-09'),P('a3','Desktop rover','design','2026-12-01'),
  P('b1','Small robot','plan','2026-12-09'),P('b2','Small robot','plan','2026-11-16'),P('c1','Camera','design','2026-11-20','teardown'),P('c2','Camera','design','2026-11-21','design')];
 const g=td.groupProjects(list);
 assert.deepEqual(g.map(x=>x.lead.id),['a3','c2','c1','b1'],'built designs first, newest first; the same title of another kind is another product');
 assert.deepEqual(g[0].earlier.map(x=>x.id),['a2','a1'],'a newer plan of a built product is an earlier version under its design');
 assert.equal(g[3].built,false);assert.deepEqual(g[3].earlier.map(x=>x.id),['b2']);
 assert.equal(g.reduce((n,x)=>n+1+x.earlier.length,0),list.length,'every saved project is in exactly one group');
 assert.deepEqual(td.groupProjects([]),[]);assert.deepEqual(td.groupProjects([{title:'x'}]),[],'a project without an id is skipped');
});
