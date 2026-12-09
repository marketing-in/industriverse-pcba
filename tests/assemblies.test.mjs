// The product's BOM grouped the way it comes apart (src/teardown/lib/assemblies.ts), and the BOM checks under it.
// Run on the two teardown packs in docs/teardowns and on the Lab's sample: every part in exactly one group, a
// board's group starts with the board and holds what is mounted on it, the totals agree with Making cost, and
// the checks catch the traps an EMS engineer looks for in a verification BoM.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'rolldown';

const cache=new URL('../node_modules/.cache/',import.meta.url).pathname;mkdirSync(cache,{recursive:true});
const dir=mkdtempSync(join(cache,'assemblies-test-'));
const bundle=async(src,name,external=[])=>{const file=join(dir,name);await build({input:new URL(src,import.meta.url).pathname,external,logLevel:'silent',output:{file,format:'esm'}});return import(pathToFileURL(file).href)};
const as=await bundle('../src/teardown/lib/assemblies.ts','assemblies.mjs');
const {SAMPLE}=await bundle('../src/teardown/lib/sample.ts','sample.mjs');
const {makingCost}=await bundle('../src/Teardown.jsx','teardown.mjs',[/^react/,/^lucide-react/,/teardown\/App\.tsx$/]);
test.after(()=>rmSync(dir,{recursive:true,force:true}));

const PACKS=new URL('../docs/teardowns/',import.meta.url).pathname;
const packs=readdirSync(PACKS,{withFileTypes:true}).filter(d=>d.isDirectory()).flatMap(d=>{
 const data=join(PACKS,d.name,'data');let files=[];try{files=readdirSync(data).filter(f=>f.endsWith('-teardown.json'))}catch{}
 return files.map(f=>{const j=JSON.parse(readFileSync(join(data,f),'utf8'));return {name:d.name,td:j.teardown||j}})});
const all=[{name:'sample',td:SAMPLE},...packs];

test('the teardowns to group are here: the sample and both packs',()=>{
 assert.ok(packs.length>=2,'both packs in docs/teardowns carry their teardown data');
 for(const {name,td} of all)assert.ok(Array.isArray(td.parts)&&td.parts.length>5,`${name} has parts`);
});

for(const {name,td} of all){
 test(`${name}: every part in exactly one group, the housing first, the boards last with their own parts`,()=>{
  const g=as.groupByAssembly(td);
  const ids=g.groups.flatMap(x=>x.items.map(i=>i.partId));
  assert.equal(ids.length,td.parts.length,'one item per part line');
  assert.equal(new Set(ids).size,ids.length,'no part twice');
  for(const p of td.parts)assert.ok(g.at.has(p.id),`${p.name} is in a group`);
  const kinds=g.groups.map(x=>x.kind),firstBoard=kinds.indexOf('board');
  assert.ok(firstBoard<0||kinds.slice(firstBoard).every(k=>k==='board'),'the boards come last');
  if(kinds.includes('housing'))assert.equal(kinds[0],'housing');
  assert.deepEqual(g.groups.filter(x=>x.kind==='board').map(x=>x.boardId),td.parts.filter(p=>p.category==='pcb').map(b=>b.id));
  for(const x of g.groups.filter(x=>x.kind==='board')){
   assert.equal(x.items[0].partId,x.boardId,'a board group starts with the bare board');
   for(const i of x.items.slice(1)){const p=td.parts.find(q=>q.id===i.partId);assert.equal(as.boardOf(td,p)?.id,x.boardId,`${p.name} is mounted on ${x.name}`)}
  }
  for(const x of g.groups.filter(x=>x.kind!=='board'))for(const i of x.items){const p=td.parts.find(q=>q.id===i.partId);assert.equal(as.boardOf(td,p),null,`${p.name} is on no board`)}
  for(const x of g.groups)x.items.forEach((i,k)=>assert.equal(i.step,k+1,'items are numbered in their group'));
 });

 test(`${name}: the group totals agree with Making cost`,()=>{
  const g=as.groupByAssembly(td),c=makingCost(td);
  assert.equal(g.status.lines,td.parts.length);
  assert.equal(g.status.pieces,c.pieces,'pieces');
  assert.equal(g.status.priced,c.priced,'priced lines');
  assert.ok(Math.abs(g.status.costUsd-c.unitUsd)<0.05,`cost per unit ${g.status.costUsd} vs ${c.unitUsd}`);
  assert.ok(Math.abs(g.groups.reduce((n,x)=>n+x.status.costUsd,0)-g.status.costUsd)<0.05,'the groups add up to the product');
  for(const x of g.groups)assert.equal(x.status.complete,x.status.noNumber===0&&x.status.noPrice===0);
 });
}

test('an item knows what it is short of: an electronic part with no part number first, then no price',()=>{
 const P=(o)=>({id:'x',name:'x',category:'ic',qty:1,function:'',confidence:'assumed',evidence:'',shape:'box',size:[5,5,1],position:[0,0,0],explode:[0,0,0],color:'#000',...o});
 assert.equal(as.gapOf(P({candidates:[],estCostUsd:1})),'number');
 assert.equal(as.gapOf(P({candidates:['STM32F103C8T6']})),'price');
 assert.equal(as.gapOf(P({candidates:['STM32F103C8T6'],estCostUsd:2.1})),null);
 assert.equal(as.gapOf(P({category:'enclosure',candidates:[],estCostUsd:0.5})),null,'a moulding is bought by drawing, not part number');
 assert.ok(as.refCompare('R2','R10')<0&&as.refCompare('C1','R1')<0&&as.refCompare('U3','U3')===0,'designators in natural order');
});

test('a board group lists its components in designator order, with part numbers and alternatives',()=>{
 const board={id:'b',name:'Main board',category:'pcb',qty:1,function:'',confidence:'observed',evidence:'',shape:'box',size:[100,80,1.6],position:[0,0,0],explode:[0,0,0],color:'#2f8f5b',parentId:null,estCostUsd:3};
 const R=(i)=>({id:'r'+i,name:'Resistor',category:'passive',refDes:'R'+i,qty:1,function:'',confidence:'inferred',evidence:'',shape:'box',size:[1.6,0.8,0.5],position:[0,0,1],explode:[0,0,0],color:'#333',parentId:'b',candidates:['RC0603FR-0710KL','ERJ-3EKF1002V'],estCostUsd:0.002});
 const g=as.groupByAssembly({parts:[board,R(10),R(2),R(1)]});
 assert.equal(g.groups.length,1);
 assert.deepEqual(g.groups[0].items.map(i=>i.refDes),['','R1','R2','R10']);
 assert.equal(g.groups[0].items[1].partNumber,'RC0603FR-0710KL');assert.deepEqual(g.groups[0].items[1].alternatives,['ERJ-3EKF1002V']);
 assert.equal(g.status.complete,true);assert.deepEqual(as.groupByAssembly({parts:[]}).groups,[]);
});

test('designators: ranges, lists and single references',()=>{
 assert.deepEqual(as.designators('R1-R4'),['R1','R2','R3','R4']);
 assert.deepEqual(as.designators('C1–C3'),['C1','C2','C3']);
 assert.deepEqual(as.designators('c1, C2;C5'),['C1','C2','C5']);
 assert.deepEqual(as.designators('U1'),['U1']);assert.deepEqual(as.designators(''),[]);assert.deepEqual(as.designators(undefined),[]);
 assert.deepEqual(as.designators('R1-4'),['R1','R2','R3','R4'],'the prefix may be left off the end of a range');
});

test('BOM checks: quantity against designators, a designator on two lines, no part number, words for a part number, no price',()=>{
 const P=(id,o)=>({id,name:id,category:'passive',qty:1,function:'',confidence:'inferred',evidence:'',shape:'box',size:[1.6,0.8,0.5],position:[0,0,0],explode:[0,0,0],color:'#333',estCostUsd:0.01,candidates:['RC0603FR-0710KL'],...o});
 const td={parts:[P('a',{refDes:'R1-R4',qty:3}),P('b',{refDes:'R4'}),P('c',{category:'ic',refDes:'U1',candidates:[]}),P('d',{refDes:'L1',candidates:['power inductor generic']}),P('e',{refDes:'C9',estCostUsd:undefined}),P('f',{refDes:'C10'})]};
 const found=as.bomChecks(td),kinds=found.map(f=>f.kind);
 assert.deepEqual(kinds,['qty','duplicate','number','words','price'],'one of each, the serious ones first');
 assert.match(found[0].text,/quantity 3, but 4 designators/);
 assert.deepEqual(found[1].partIds,['a','b']);assert.match(found[1].text,/R4 is written on 2 lines/);
 assert.deepEqual(found[2].partIds,['c']);assert.deepEqual(found[3].partIds,['d']);assert.deepEqual(found[4].partIds,['e']);
 assert.equal(as.looksLikeWords('power inductor generic'),true);assert.equal(as.looksLikeWords('RC0603FR-0710KL'),false);assert.equal(as.looksLikeWords('Rockchip RV1106 family'),false,'a name with a number in it may be a part family');
 assert.deepEqual(as.bomChecks({parts:[P('z',{refDes:'R7'})]}),[],'a clean line has nothing to say');
});
