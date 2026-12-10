// Teardown packs: the "Everything" exports of the Teardown line, kept in docs/teardowns/<slug>/ (report PDF,
// pictures, STEP, Blender script, KiCad and Gerber per board, BOM CSV and the teardown JSON). This writes
// docs/teardowns/index.json, which the Teardowns page reads; the site serves the folder at /teardowns/.
// Run after adding or replacing a pack: npm run teardown:packs. The build runs it too.
import {readdirSync,readFileSync,writeFileSync,statSync,existsSync} from 'node:fs';
import {join,relative,sep} from 'node:path';

const files=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.name.startsWith('.')?[]:e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]);
const posix=p=>p.split(sep).join('/');

// The saved project a pack came from, by its product name; the speaker sample's pack opens the built-in speaker (#sample-speaker).
function projectFor(name,projects){
 if(/\(sample\)/i.test(name))return 'sample-speaker';
 const hit=projects.filter(p=>p.title===name).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
 return hit?hit.id:null}

export function readProjects(dir){
 if(!existsSync(dir))return [];
 return readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>{try{const p=JSON.parse(readFileSync(join(dir,f),'utf8'));return {id:p.id,title:p.title||'',updatedAt:p.updatedAt||''}}catch{return null}}).filter(Boolean)}

export function packOf(root,slug,projects=[]){
 const dir=join(root,slug),all=files(dir).map(f=>posix(relative(dir,f)));
 const find=re=>all.find(f=>re.test(f))||null;
 const data=find(/^data\/.*teardown\.json$/);if(!data)return null;
 const td=JSON.parse(readFileSync(join(dir,data),'utf8')),parts=Array.isArray(td.parts)?td.parts:[];
 const cost=parts.reduce((s,p)=>s+(Number(p.estCostUsd)||0)*(Number(p.qty)||1),0);
 const boards=all.filter(f=>/^pcb\/[^/]+\/[^/]+\.kicad_pcb$/.test(f)).map(f=>{const name=f.split('/')[1];
  return {name,kicad:f,gerbers:all.filter(g=>g.startsWith(`pcb/${name}/gerbers/`)&&!/README/i.test(g))}});
 const size=all.reduce((s,f)=>s+statSync(join(dir,f)).size,0);
 return {slug,title:td.product?.name||slug,category:td.product?.category||'',summary:td.product?.summary||'',
  dimensionsMm:td.product?.dimensionsMm||null,parts:parts.length,pieces:parts.reduce((s,p)=>s+(Number(p.qty)||1),0),
  connections:Array.isArray(td.connections)?td.connections.length:0,unknowns:Array.isArray(td.unknowns)?td.unknowns.length:0,
  estCostUsd:Math.round(cost*100)/100,madeAt:td.meta?.createdAt||null,project:projectFor(td.product?.name||'',projects),boards,bytes:size,
  files:{report:find(/-report\.pdf$/),assembled:find(/^images\/.*assembled\.(jpe?g|png)$/),exploded:find(/^images\/.*exploded\.(jpe?g|png)$/),
   bom:find(/^bom\/.*\.csv$/),step:find(/^cad\/(?!.*exploded).*\.step$/),stepExploded:find(/^cad\/.*exploded\.step$/),
   blender:find(/^render\/.*\.py$/),kitspaceBom:find(/^pcb\/1-click-bom\.tsv$/),data}}}

export function packIndex(root,projectsDir){
 if(!existsSync(root))return {packs:[]};
 const projects=readProjects(projectsDir);
 const packs=readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()&&!e.name.startsWith('.')).map(e=>packOf(root,e.name,projects)).filter(Boolean)
  .sort((a,b)=>String(b.madeAt).localeCompare(String(a.madeAt)));
 return {packs}}

if(import.meta.url===`file://${process.argv[1]}`){
 const root=new URL('../docs/teardowns/',import.meta.url).pathname,projects=new URL('../data/teardown/projects/',import.meta.url).pathname;
 const index=packIndex(root,projects);
 writeFileSync(join(root,'index.json'),JSON.stringify(index,null,1)+'\n');
 console.log(`docs/teardowns/index.json: ${index.packs.length} pack(s): ${index.packs.map(p=>`${p.slug} (${p.parts} parts, ${p.boards.length} boards${p.project?', project '+p.project:''})`).join('; ')}`)}
