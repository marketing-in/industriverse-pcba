// The forms that make a product look like the real thing in 3D (rounded bodies, finishes, flex cables), from
// the agent's schema through the server's sanitiser to the data model, and the reference teardown that uses
// them all: the iPhone 15 laid out by hand in scripts/teardown-iphone15.mjs (no AI, no tokens).
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'rolldown';
import {sanitizeTeardown} from '../server/teardown/sanitize.mjs';
import {TEARDOWN_TOOL} from '../server/teardown/schema.mjs';
import {SYSTEM_PROMPT,BRIEF_PROMPT} from '../server/teardown/prompt.mjs';
import {modelKind} from '../src/partModels.js';

const cache=new URL('../node_modules/.cache/',import.meta.url).pathname;mkdirSync(cache,{recursive:true});
const dir=mkdtempSync(join(cache,'forms-test-'));
const bundle=async(src,name)=>{const file=join(dir,name);await build({input:new URL(src,import.meta.url).pathname,logLevel:'silent',output:{file,format:'esm'}});return import(pathToFileURL(file).href)};
const geo=await bundle('../src/teardown/lib/geometry.ts','geometry.mjs');
const as=await bundle('../src/teardown/lib/assemblies.ts','assemblies.mjs');
test.after(()=>rmSync(dir,{recursive:true,force:true}));

const base={id:'a',name:'A',category:'enclosure',shape:'box',size:[70,8,147],position:[0,0,0]};

test('the sanitiser keeps rounded corners, finishes and flex paths, and drops what is malformed',()=>{
 const t=sanitizeTeardown({product:{name:'x',dimensionsMm:[70,8,147]},parts:[
  {...base,round:10,finish:'glass',shapes:[{shape:'box',size:[10,1,10],offset:[0,0,0],round:3,finish:'metal'},{shape:'cylinder',size:[5,1,5],offset:[0,1,0],axis:'y',finish:'shiny'}]},
  {...base,id:'f',name:'Flex',category:'connector',size:[12,0.3,30],flex:{points:[[0,0,-15],[2,0,0],[6,0,15]],width:5,thickness:0.15,faceAxis:'y'}},
  {...base,id:'g',name:'Bad flex',flex:{points:[[0,0,0]],width:5},round:-4,finish:'chrome'},
 ]},'test');
 const [a,f,g]=t.parts;
 assert.equal(a.round,10);assert.equal(a.finish,'glass');assert.equal(a.shapes[0].round,3);assert.equal(a.shapes[0].finish,'metal');assert.equal(a.shapes[1].finish,undefined,'an unknown finish is dropped');
 assert.deepEqual(f.flex,{points:[[0,0,-15],[2,0,0],[6,0,15]],width:5,thickness:0.15,faceAxis:'y'});
 assert.equal(g.flex,undefined,'a flex needs two points');assert.equal(g.finish,undefined);assert.ok(g.round===undefined||g.round>=0.2,'a negative radius is not kept as it is');
 const many=sanitizeTeardown({product:{name:'x'},parts:Array.from({length:200},(_,i)=>({...base,id:'p'+i}))},'test');
 assert.equal(many.parts.length,160,'a dense product may have up to 160 part lines');
});

test('the agent is told about the forms, and to model a named real product as it is',()=>{
 const part=TEARDOWN_TOOL.input_schema.properties.parts.items.properties;
 assert.ok(part.round&&part.finish&&part.flex,'round, finish and flex are in the part schema');
 assert.deepEqual(part.finish.enum,['glass','metal','satin','gloss','matte','flex']);
 assert.deepEqual(part.flex.required,['points','width']);assert.ok(part.shapes.items.properties.round&&part.shapes.items.properties.finish);
 assert.match(SYSTEM_PROMPT,/names a product that exists/);assert.match(SYSTEM_PROMPT,/Do not replace it with a hobby design/);
 assert.match(SYSTEM_PROMPT,/Flex cables are parts too/);assert.match(SYSTEM_PROMPT,/80 to 140 for a dense one/);
 assert.match(BRIEF_PROMPT,/names a product that already exists/);assert.match(BRIEF_PROMPT,/Do not offer to rebuild it from development boards/);
});

test('the solids carry their corner radius and finish to the 3D view',()=>{
 const prims=geo.partPrims({...base,round:10});
 assert.equal(prims.length,1);assert.equal(prims[0].round,10);
 const lens=geo.partPrims({...base,shape:'cylinder',shapes:[{shape:'cylinder',axis:'y',size:[15.8,2,15.8],offset:[0,0,0],finish:'metal'},{shape:'box',size:[20,0.1,6],offset:[0,1,0],round:3,finish:'glass',color:'#000000'}]});
 assert.equal(lens[0].kind,'cyl');assert.equal(lens[0].finish,'metal');assert.equal(lens[1].round,3);assert.equal(lens[1].finish,'glass');
});

test('a flat flex connector on a board is a low body with no pins through the board',()=>{
 const kind=o=>modelKind({type:'connector',pads:[{x:0,y:0,w:1,h:1}],...o});
 assert.equal(kind({package:'TeardownLab:J2',value:'Board-to-board flex connectors (display, battery)'}),'smdconn');
 assert.equal(kind({package:'TeardownLab:J1',value:'nano-SIM card reader'}),'smdconn');
 assert.equal(kind({package:'PinHeader_1x08_P2.54mm',pads:[{x:0,y:0,w:1,h:1,hole:1}]}),'header','a through-hole header keeps its pins');
});

test('the reference iPhone 15: real outside size, rounded glass and aluminium, cameras with lenses, ten flex cables',()=>{
 const file=new URL('../data/teardown/projects/p-iphone-15-128gb.json',import.meta.url);
 assert.ok(existsSync(file),'run node scripts/teardown-iphone15.mjs');
 const doc=JSON.parse(readFileSync(file,'utf8')),td=doc.teardown,by=new Map(td.parts.map(p=>[p.id,p]));
 assert.equal(doc.title,'iPhone 15 (128 GB)');assert.equal(td.meta.source,'reference','it says it is a reference model, not an AI result');
 assert.deepEqual(td.product.dimensionsMm,[71.6,7.8,147.6]);assert.match(td.product.summary,/Nothing here was measured/);
 assert.ok(td.parts.length>=60,'a dense product');assert.ok(td.connections.length>=45);
 // The outside: everything stays within the published size, apart from the camera bump on the back and the buttons.
 const frame=by.get('frame');assert.equal(frame.shape,'shell');assert.ok(frame.round>=9);assert.equal(frame.finish,'satin');
 for(const p of td.parts){const sticksOut=/^(lens-trims|flash|rear-mic|camera-plateau|cam-|btn-|switch-ring|sim-tray)/.test(p.id);
  for(const c of [p.position,...(p.copies||[])]){
   assert.ok(Math.abs(c[0])+p.size[0]/2<=35.8+(sticksOut?0.6:0.05),`${p.id} is inside the width`);
   assert.ok(Math.abs(c[2])+p.size[2]/2<=73.8+0.05,`${p.id} is inside the height`);
   assert.ok(c[1]-p.size[1]/2>=-3.9-0.06,`${p.id} is not in front of the glass`);
   if(!sticksOut)assert.ok(c[1]+p.size[1]/2<=3.9+0.05,`${p.id} is not behind the back glass`)}}
 assert.equal(by.get('display').finish,'glass');assert.ok(by.get('display').shapes.some(s=>s.round&&s.size[0]>20&&s.size[0]<21),'the Dynamic Island pill');
 assert.ok(by.get('back-glass').round>9&&by.get('camera-plateau').round>9);
 assert.equal(by.get('lens-trims').qty,2);assert.ok(by.get('lens-trims').shapes.filter(s=>s.finish==='glass').length>=2,'each lens has glass in a metal ring');
 // The cameras are on the side-button side, behind the plateau.
 assert.ok(by.get('cam-main').position[0]>0&&by.get('btn-side').position[0]>0&&by.get('btn-vol-up').position[0]<0);
 // Flex cables: bent ribbons with at least three points, each ending near the logic board or running along a wall.
 const flexes=td.parts.filter(p=>p.flex);assert.equal(flexes.length,10);
 for(const f of flexes){assert.ok(f.flex.points.length>=3,`${f.id} bends`);assert.ok(f.flex.width>=2&&f.flex.width<=8);assert.equal(f.finish,'flex');assert.equal(f.category,'connector')}
 // The logic board carries its chips; the ones widely reported are named.
 const board=by.get('logic-board');assert.equal(board.category,'pcb');
 const onBoard=td.parts.filter(p=>p.parentId==='logic-board');assert.ok(onBoard.length>=18);
 for(const p of onBoard){assert.ok(p.refDes,`${p.id} has a designator`);for(const c of [p.position,...(p.copies||[])]){assert.ok(Math.abs(c[0]-board.position[0])+p.size[0]/2<=board.size[0]/2+0.01&&Math.abs(c[2]-board.position[2])+p.size[2]/2<=board.size[2]/2+0.01,`${p.id} is on the board`)}}
 assert.deepEqual(by.get('soc').candidates,['APL1W10']);assert.deepEqual(by.get('modem').candidates,['SDX70M']);
 assert.equal(by.get('pmic-main').confidence,'assumed','what is not reported is marked assumed');
 assert.ok(td.parts.every(p=>p.confidence!=='observed'),'nothing is observed: no unit was opened');
 // No two chips on the board overlap.
 const rects=onBoard.flatMap(p=>[p.position,...(p.copies||[])].map(c=>({id:p.id,x0:c[0]-p.size[0]/2,x1:c[0]+p.size[0]/2,z0:c[2]-p.size[2]/2,z1:c[2]+p.size[2]/2})));
 for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j];assert.ok(a.x1<=b.x0+0.01||b.x1<=a.x0+0.01||a.z1<=b.z0+0.01||b.z1<=a.z0+0.01,`${a.id} and ${b.id} do not overlap`)}
 // The BOM groups and the checks run on it; duplicate designators would be flagged.
 const g=as.groupByAssembly(td);assert.equal(g.status.lines,td.parts.length);assert.ok(g.groups.some(x=>x.kind==='board'&&x.items.length>=19));
 assert.equal(as.bomChecks(td).filter(c=>c.kind==='duplicate'||c.kind==='qty').length,0,'designators and quantities are consistent');
 assert.ok(g.status.costUsd>300&&g.status.costUsd<500,'the rough parts cost is in the range public estimates give');
 // Every connection joins parts that exist; controls name real parts.
 for(const c of td.connections){assert.ok(by.has(c.from)&&by.has(c.to),`${c.id}: ${c.from} to ${c.to}`)}
 for(const c of td.controls)assert.ok(by.has(c.partId));
});

// ---- The team build, run offline with a stand-in for Claude (canned tool calls, no tokens).
import {swarmBuild} from '../server/teardown/swarm.mjs';
import {DETAIL_STANDARD} from '../server/teardown/prompt.mjs';

test('every role of a build is held to the level of detail, and the finisher adds what runs between sub-assemblies',async()=>{
 assert.match(SYSTEM_PROMPT,/The level of detail every product gets/);assert.ok(SYSTEM_PROMPT.includes(DETAIL_STANDARD));
 assert.match(DETAIL_STANDARD,/a model made of plain boxes is a failed answer/);assert.match(DETAIL_STANDARD,/25 to 45 part lines for a simple product/);
 const box=(id,o={})=>({id,name:id,category:'enclosure',shape:'box',size:[40,10,60],position:[0,0,0],function:'x',confidence:'assumed',...o});
 const asked=[];
 const answers={
  record_layout:{product:{name:'Tester',summary:'s',dimensionsMm:[80,20,120]},zones:[{id:'housing',name:'Housing',brief:'b',center:[0,0,0],size:[80,20,120]},{id:'board',name:'Board',brief:'b',center:[0,0,0],size:[60,10,80]}]},
  record_parts:z=>z==='housing'?{parts:[box('housing-shell',{shape:'shell',open:'-y',wall:2})],connections:[]}:{parts:[box('board-pcb',{category:'pcb',size:[50,1.6,70]}),box('board-conn',{category:'connector',size:[5,1,2],parentId:'board-pcb',refDes:'J1'})],connections:[]},
  record_finish:{parts:[{id:'flex-display',name:'Display flex',category:'connector',shape:'box',size:[10,1,20],position:[0,-3,10],finish:'flex',flex:{points:[[0,0,-10],[2,0,0],[0,0,10]],width:6}},{id:'housing-shell',name:'duplicate of an existing part',category:'enclosure',size:[1,1,1],position:[0,0,0]}],
   looks:[{id:'housing-shell',round:8,finish:'satin',color:'#aabbcc'},{id:'board-pcb',size:[1,1,1],position:[9,9,9],finish:'matte'},{id:'no-such-part',round:3}]},
  record_wiring:{connections:[{id:'w1',from:'link-flex-display',to:'board-conn',kind:'signal',label:'Display',confidence:'assumed'}],controls:[],unknowns:[],verifySteps:[],safety:[]},
 };
 const client={messages:{stream:(req)=>({finalMessage:async()=>{const tool=req.tools[0].name;asked.push({tool,system:req.system,text:req.messages[0].content});
  const zone=/YOUR sub-assembly: \w+ \((\w+)\)/.exec(req.messages[0].content)?.[1];const input=typeof answers[tool]==='function'?answers[tool](zone):answers[tool];
  return {content:[{type:'tool_use',name:tool,input}],usage:{input_tokens:1,output_tokens:1},model:'stand-in',stop_reason:'tool_use'}}})}};
 const events=[];
 const {result}=await swarmBuild({client,model:'stand-in',effort:'medium',description:'A tester',emit:e=>events.push(e)});
 const td=result.teardown,by=new Map(td.parts.map(p=>[p.id,p]));
 assert.deepEqual(asked.map(a=>a.tool),['record_layout','record_parts','record_parts','record_finish','record_wiring'],'architect, builders, finisher, integrator');
 for(const a of asked)assert.ok(a.system.includes(DETAIL_STANDARD),`${a.tool} is given the level of detail`);
 assert.match(asked[3].text,/housing-shell \| housing-shell \| enclosure \| shell/,'the finisher sees every part with its form');
 assert.match(asked[4].text,/link-flex-display \| Display flex/,'the integrator can wire through the new cables');
 assert.ok(by.has('link-flex-display'),'the cable between sub-assemblies is added');assert.equal(by.get('link-flex-display').flex.points.length,3);
 assert.equal(td.parts.filter(p=>p.id.includes('housing-shell')).length,1,'an existing part is not added twice');
 assert.equal(by.get('housing-shell').round,8);assert.equal(by.get('housing-shell').finish,'satin');assert.equal(by.get('housing-shell').color,'#aabbcc');
 assert.deepEqual(by.get('board-pcb').size,[50,1.6,70],'a look never resizes a part');assert.deepEqual(by.get('board-pcb').position,[0,0,0],'or moves it');assert.equal(by.get('board-pcb').finish,'matte');
 assert.deepEqual(result.swarm.finish,{parts:1,looks:2,failed:false});
 assert.ok(events.some(e=>e.type==='zone-done'&&e.id==='finish'&&e.parts.length===1),'the page is told as the finishing parts arrive');
 assert.ok(td.connections.some(c=>c.from==='link-flex-display'));
 // A finisher that fails does not lose the build.
 const failing={messages:{stream:(req)=>({finalMessage:async()=>{const tool=req.tools[0].name;if(tool==='record_finish')throw new Error('boom');const zone=/YOUR sub-assembly: \w+ \((\w+)\)/.exec(req.messages[0].content)?.[1];
  return {content:[{type:'tool_use',name:tool,input:typeof answers[tool]==='function'?answers[tool](zone):answers[tool]}],usage:{},model:'stand-in',stop_reason:'tool_use'}}})}};
 const again=await swarmBuild({client:failing,model:'stand-in',effort:'medium',description:'A tester',emit:()=>{}});
 assert.equal(again.result.swarm.finish.failed,true);assert.equal(again.result.teardown.parts.length,3,'the builders\' parts are kept');
});

test('the level-of-detail check passes the reference iPhone and says what a plain design is missing',async()=>{
 const v=await bundle('../src/teardown/lib/validate.ts','validate.mjs');
 const read=id=>JSON.parse(readFileSync(new URL(`../data/teardown/projects/${id}.json`,import.meta.url),'utf8')).teardown;
 const phone=read('p-iphone-15-128gb'),d=v.detailLevel(phone);
 assert.deepEqual(d.missing,[],'the reference model meets the standard');assert.equal(d.flexes,10);assert.ok(d.finished>=20&&d.formed>=20);
 assert.equal(v.validate(phone).find(c=>c.id==='detail').status,'pass');
 const P=(id,category,o={})=>({id,name:id,category,qty:1,function:'',confidence:'assumed',evidence:'',shape:'box',size:[30,10,40],position:[0,0,0],explode:[0,0,0],color:'#888888',...o});
 const plain={product:{name:'x',category:'',summary:'',dimensionsMm:[50,20,60]},connections:[],unknowns:[],verifySteps:[],safety:[],meta:{source:'claude',createdAt:''},
  parts:[P('shell','enclosure'),P('pcb','pcb'),P('lcd','display'),P('cell','battery'),P('motor','electromech'),...Array.from({length:8},(_,i)=>P('u'+i,'ic',{parentId:'pcb'}))]};
 const m=v.detailLevel(plain).missing.join(' | ');
 assert.match(m,/no cables: 3 parts off the board/);assert.match(m,/square corners/);assert.match(m,/no surface has a finish/);assert.match(m,/plain boxes/);assert.match(m,/only 13 part lines/);
 const check=v.validate(plain).find(c=>c.id==='detail');assert.equal(check.status,'warn');assert.match(check.detail,/Ask the agent/);
 assert.equal(v.validate({...plain,meta:{source:'board',createdAt:''}}).some(c=>c.id==='detail'),false,'a board read from a file is not judged on its looks');
});
