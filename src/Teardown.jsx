import React,{lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react';
import {Layers,Microscope,FileText,Table2,Box,FileCode2,Braces,FolderOpen,Plus,ArrowLeft,ArrowRight,Download,ChevronDown,Check} from 'lucide-react';
import {LINE_OF,lineById} from './brand.jsx';
import {useMoney} from './currency.jsx';

// The Teardown line. Its workshop (the Lab, "Industriverse I to M") is part of this app: its views are in
// src/teardown (TypeScript, its stylesheet scoped to .td-app) and its API in server/teardown, answering at
// /teardown/api/*. This file holds the line's own page (Teardowns: the packs in docs/teardowns, served at
// /teardowns/, and the Lab's saved projects), the host that shows the Lab under the line's view tabs, and
// the hand-off of a teardown's boards to Board studio.
export const LAB='/teardown/';
export const PACKS='/teardowns/';
// What the Lab keeps in this browser on a hosted copy: the same origin, so it is readable here.
const BROWSER_KEY='teardown-lab:projects',HIDDEN_KEY='teardown-lab:hidden';
export const KIND={teardown:'Teardown',design:'New design',board:'Board housing'};

// The address inside the Lab for a project and tab: the sample, a saved project, or the start screen.
export function labHash(project=null,tab=''){
 if(!project)return '#start';
 const t=tab?':'+tab:'';
 return project==='sample'||project==='sample-speaker'?'#'+project+t:`#project=${project}${t}`}
// A file in a pack, as a URL under /teardowns/<slug>/.
export const packFile=(pack,path)=>path?`${PACKS}${encodeURIComponent(pack.slug)}/${String(path).split('/').map(encodeURIComponent).join('/')}`:null;
// "main-pcb" → "Main PCB", "pcb1" → "PCB1", "ui-pcb" → "UI PCB".
export const boardLabel=name=>String(name||'board').replace(/[-_]+/g,' ').replace(/\bpcb(\d*)\b/gi,'PCB$1').replace(/\b[a-z]{1,2}\b/g,w=>w.toUpperCase()).replace(/^./,c=>c.toUpperCase());
// The product's short name for a board picker: up to "with", a bracket or a comma, at most four words.
export const shortName=title=>String(title||'Teardown').split(/\s+(?:with|for)\s+|\s*[(,]/i)[0].split(/\s+/).slice(0,4).join(' ');

export function readBrowserProjects(storage=globalThis.localStorage){
 let all={},hidden=[];
 try{all=JSON.parse(storage?.getItem(BROWSER_KEY)||'{}')||{}}catch{all={}}
 try{hidden=JSON.parse(storage?.getItem(HIDDEN_KEY)||'[]')||[]}catch{hidden=[]}
 const rows=Object.values(all).filter(p=>p&&p.id).map(p=>({id:p.id,title:p.title||'Untitled',mode:p.project?.mode||'design',stage:p.teardown?'design':'plan',
  parts:Array.isArray(p.teardown?.parts)?p.teardown.parts.length:0,createdAt:p.createdAt,updatedAt:p.updatedAt}));
 return {rows,hidden}}
// The server's projects (this computer, or the ones shipped with a hosted copy) and this browser's, newest
// first. A browser copy wins over a server one with the same id; one removed in this browser stays hidden.
export function mergeProjects(server=[],browser=[],hidden=[],{hosted=false}={}){
 const mine=new Map(browser.map(p=>[p.id,{...p,kept:'This browser'}])),gone=new Set(hidden);
 const theirs=server.filter(p=>p&&p.id&&!mine.has(p.id)&&!(hosted&&gone.has(p.id))).map(p=>({...p,kept:hosted?'Shipped with the site':'This computer'}));
 return [...mine.values(),...theirs].sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))}
// Which boards of a pack are already in Board studio. Boards keep the teardown they came from: the pack's
// slug when sent from Teardowns, the Lab project's id when sent from the open teardown; either counts.
export const boardsInStudio=(pack,boards=[])=>boards.filter(b=>b.teardown&&(b.teardown.slug===pack.slug||(pack.project&&b.teardown.id===pack.project)));
// The boards and the saved list that came from one teardown (a Lab project id, 'sample', or a pack's project).
export const boardsOfTeardown=(id,boards=[])=>id?boards.filter(b=>b.teardown?.id===id):[];
// The hand-off's version (src/teardown/lib/handoff.ts). 2: each component carries the look the product gives it
// (solids, colours, finishes, height) and a board's top is the face with its parts. Boards sent with an older
// version are written again, in place, when their product is open.
export const HANDOFF_VERSION=2;
export const staleBoards=(id,boards=[])=>boardsOfTeardown(id,boards).some(b=>(b.teardown?.v||1)<HANDOFF_VERSION);
export const listOfTeardown=(id,lists=[])=>id?lists.find(l=>l.state?.teardown?.id===id)||null:null;
// The Route chip on a view of the open product: the teardown, its first board in Engineering and its list in
// Supply. Names only.
export function teardownRoute(open,{boards=[],lists=[]}={}){
 if(!open?.id)return null;
 const b=boardsOfTeardown(open.id,boards)[0]||null,l=listOfTeardown(open.id,lists);
 return {board:b,list:l,records:{teardown:{name:open.title,id:open.id},engineering:b&&{name:b.name,id:b.id},supply:l&&{name:l.name,id:l.id}}};
}
// Packs with boards that have not been sent to Board studio yet: what waits at the Teardown → Engineering joint.
export const waitingPacks=(packs=[],boards=[])=>packs.filter(p=>p.boards?.length&&boardsInStudio(p,boards).length<p.boards.length);
// The Lab's agent, in words: on, off and why, or its server not answering.
export function labState(status){
 if(!status)return {on:false,text:'The Lab\'s server is not answering. Locally, start it with npm run teardown:api (or npm run dev:all).'};
 if(status.locked)return {on:false,text:'The Lab\'s agent is off on this site: no access code is set (APP_PASSWORD). Saved projects and the sample still open.'};
 if(!status.hasKey)return {on:false,text:'The Lab\'s agent is off: no Claude key (ANTHROPIC_API_KEY). Saved projects and the sample still open.'};
 return {on:true,text:`The Lab's agent is on${status.hosted?' (it asks for the access code once)':''}.`}}

const getJson=async(url,fallback)=>{try{const r=await fetch(url,{headers:{Accept:'application/json'}});return r.ok?await r.json():fallback}catch{return fallback}};

// The packs, the Lab's saved projects and the Lab's status. Reloaded when the tab regains focus, so a
// project saved in the Lab shows up here.
export function useTeardowns(){
 const [data,setData]=useState({packs:[],projects:[],status:null,loaded:false});
 const reload=useCallback(async()=>{
  const [index,server,status]=await Promise.all([getJson(PACKS+'index.json',{packs:[]}),getJson(LAB+'api/projects',{projects:[]}),getJson(LAB+'api/status',null)]);
  const {rows,hidden}=readBrowserProjects();
  setData({packs:Array.isArray(index.packs)?index.packs:[],projects:mergeProjects(server.projects||[],status?.hosted?rows:[],hidden,{hosted:Boolean(status?.hosted)}),status,loaded:true})},[]);
 useEffect(()=>{reload();const f=()=>reload();addEventListener('focus',f);return()=>removeEventListener('focus',f)},[reload]);
 return {...data,reload};
}

const when=iso=>{const d=iso?new Date(iso):null;return d&&!isNaN(d)?d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):''};
const num=v=>Number(v||0).toLocaleString('en-IN');
const many=(k,one,more=one+'s')=>k===1?one:more;
const DOCS=[['report','Report','PDF',FileText],['bom','Bill of materials','CSV',Table2],['step','CAD model','STEP',Box],['stepExploded','Exploded CAD','STEP',Box],['blender','Blender scene','PY',FileCode2],['kitspaceBom','Kitspace parts','TSV',Table2],['data','Teardown data','JSON',Braces]];

function Pack({pack,boards,onOpenLab,onSendBoards,onOpenBoards,busy}){
 const money=useMoney(),sent=boardsInStudio(pack,boards),all=sent.length>=pack.boards.length,img=packFile(pack,pack.files?.exploded||pack.files?.assembled);
 return <li className="teardown-pack">
  {img?<img className="pack-image" src={img} alt={`${pack.title}, exploded view`} loading="lazy" width="200" height="150"/>:<span className="pack-image" aria-hidden="true"/>}
  <div className="pack-body">
   <div className="title-row"><h3>{pack.title}</h3>{pack.category&&<span className="subtle-tag">{pack.category}</span>}</div>
   <p className="pack-facts"><b>{num(pack.parts)}</b> {many(pack.parts,'part')}{pack.pieces>pack.parts?<> ({num(pack.pieces)} pieces)</>:null} · <b>{num(pack.boards.length)}</b> {many(pack.boards.length,'board')} · <b>{num(pack.connections)}</b> {many(pack.connections,'connection')}{pack.estCostUsd?<> · about <b>{money.fmt(pack.estCostUsd)}</b> in parts</>:null}{pack.madeAt?<> · made {when(pack.madeAt)}</>:null}</p>
   {pack.summary&&<p className="pack-summary">{pack.summary}</p>}
   <ul className="pack-docs" aria-label={`Documents for ${pack.title}`}>{DOCS.filter(([k])=>pack.files?.[k]).map(([k,label,ext,Icon])=><li key={k}><a href={packFile(pack,pack.files[k])} download={k==='report'?undefined:''} target={k==='report'?'_blank':undefined} rel="noopener"><Icon size={14} aria-hidden="true"/>{label} <span className="subtle-tag">{ext}</span></a></li>)}</ul>
   <div className="pack-actions">
    {pack.boards.length>0&&(all?<button type="button" className="button handoff" data-line="engineering" onClick={()=>onOpenBoards(sent)}><Layers size={16}/>Open {many(sent.length,'its board','its boards')} in Board studio</button>
     :<button type="button" className="button handoff" data-line="engineering" disabled={busy} onClick={()=>onSendBoards(pack)}><Layers size={16}/>Send {pack.boards.length===1?'its board':`its ${num(pack.boards.length)} boards`} to Board studio</button>)}
    {pack.project&&<button type="button" className="button" onClick={()=>onOpenLab(pack.project)}><Layers size={16}/>Open its design</button>}
   </div>
  </div>
 </li>}

// Saved projects, one row per product: the Lab saves a new project each time an idea is described again, so
// the same title comes back several times. Each title (with its kind) is one group, its newest built design
// first (else its newest plan), the rest as earlier versions under it. Built designs come before plans that
// were never built; each part newest first.
export const projectKey=p=>String(p?.title||'Untitled').toLowerCase().replace(/\s+/g,' ').trim()+'|'+(p?.mode||'design');
export function groupProjects(projects=[]){
 const by=new Map();for(const p of projects){if(!p?.id)continue;const k=projectKey(p);if(!by.has(k))by.set(k,[]);by.get(k).push(p)}
 const t=p=>Date.parse(p.updatedAt)||0;
 const groups=[...by.values()].map(list=>{const sorted=[...list].sort((a,b)=>t(b)-t(a));const lead=sorted.find(p=>p.stage==='design')||sorted[0];
  return {key:projectKey(lead),lead,earlier:sorted.filter(p=>p!==lead),built:lead.stage==='design',updatedAt:lead.updatedAt}});
 return groups.sort((a,b)=>(b.built-a.built)||t(b.lead)-t(a.lead));
}
function SavedRow({p,earlier=null,open=false,onToggle,onOpenLab,sub=false}){
 return <tr className={sub?'saved-earlier':undefined}>
  <td>{sub?<span className="muted">Earlier version</span>:<strong>{p.title}</strong>}{p.stage==='plan'&&<small className="muted"> · plan only</small>}
   {earlier?.length>0&&<> <button type="button" className="text-button saved-more" aria-expanded={open} onClick={onToggle}>{open?'Hide':'+'+num(earlier.length)} {many(earlier.length,'earlier version')}</button></>}</td>
  <td>{KIND[p.mode]||'Design'}</td><td className="numeric">{p.parts?num(p.parts):<em className="na">None yet</em>}</td>
  <td><small>{p.kept}</small></td><td><small>{when(p.updatedAt)}</small></td>
  <td className="saved-actions"><button type="button" className="button small" onClick={()=>onOpenLab(p.id)}><FolderOpen size={16}/>Open</button></td></tr>;
}
function SavedProjects({projects,loaded,onOpenLab}){
 const groups=groupProjects(projects),[openKeys,setOpenKeys]=useState(()=>new Set());
 const toggle=k=>setOpenKeys(prev=>{const n=new Set(prev);n.has(k)?n.delete(k):n.add(k);return n});
 const built=groups.filter(g=>g.built),plans=groups.filter(g=>!g.built);
 const rows=list=>list.flatMap(g=>[<SavedRow key={g.lead.id} p={g.lead} earlier={g.earlier} open={openKeys.has(g.key)} onToggle={()=>toggle(g.key)} onOpenLab={onOpenLab}/>,
  ...(openKeys.has(g.key)?g.earlier.map(e=><SavedRow key={e.id} p={e} sub onOpenLab={onOpenLab}/>):[])]);
 return <section className="panel" aria-label="Saved projects">
  <div className="panel-heading"><div className="title-row"><h2>Saved projects</h2><span className="count-label" title={`${num(projects.length)} saved in all`}>{num(groups.length)} {many(groups.length,'product')}</span></div><button type="button" className="text-button" onClick={()=>onOpenLab(null)}><Plus size={16}/>Describe a new one</button></div>
  {groups.length?<div className="table-scroll"><table className="teardown-table">
   <thead><tr><th>Product</th><th>Kind</th><th className="numeric">Parts</th><th>Kept</th><th>Updated</th><th aria-label="Open"/></tr></thead>
   <tbody>{rows(built)}</tbody>
   {plans.length>0&&<tbody><tr className="saved-heading"><th colSpan={6} scope="rowgroup">Plans not built yet <span className="count-label">{num(plans.length)}</span></th></tr>{rows(plans)}</tbody>}
  </table></div>
   :<div className="empty"><p>{loaded?'Nothing saved in the Lab yet. Start with the sample teardown, or take apart a product of your own.':'Loading the projects…'}</p><button type="button" className="button" onClick={()=>onOpenLab('sample')}><Microscope size={16}/>Open the sample teardown</button></div>}
 </section>;
}
export function TeardownsPage({data,boards=[],onOpenLab,onSendBoards,onOpenBoards,busy}){
 const {packs,projects,status,loaded}=data,lab=labState(status);
 return <div className="teardowns">
  <p className={'lab-status'+(lab.on?'':' off')} role="status"><Microscope size={16} aria-hidden="true"/>{loaded?lab.text:'Asking the Lab…'}</p>
  <section className="panel" aria-label="Teardown packs">
   <div className="panel-heading"><div className="title-row"><h2>Teardown packs</h2><span className="count-label">{num(packs.length)}</span></div><a className="text-button" href={PACKS+'industriverse-i-to-m-overview.pdf'} target="_blank" rel="noopener"><FileText size={16}/>How the Lab works (PDF)</a></div>
   {packs.length?<ul className="teardown-packs">{packs.map(p=><Pack key={p.slug} pack={p} boards={boards} onOpenLab={onOpenLab} onSendBoards={onSendBoards} onOpenBoards={onOpenBoards} busy={busy}/>)}</ul>
    :<div className="empty"><p>{loaded?'No teardown packs yet. In the Lab, Export, Everything (.zip) makes one: unzip it into docs/teardowns and run npm run teardown:packs.':'Loading the packs…'}</p></div>}
  </section>
  <SavedProjects projects={projects} loaded={loaded} onOpenLab={onOpenLab}/>
 </div>;
}

// Making cost, from the design's data: each part's cost estimate × its quantity, grouped by kind of part,
// for one unit and for a run. Parts without an estimate are counted, so the gap is visible.
export const COST_GROUPS=[['enclosure','Housing'],['pcb','Bare boards'],['ic','Chips'],['passive','Passives'],['connector','Connectors'],['power','Power'],['battery','Battery'],['display','Display'],['electromech','Buttons, motors and speakers'],['sensor','Sensors'],['antenna','Antennas'],['thermal','Thermal'],['fastener','Fasteners'],['other','Other']];
export function makingCost(td,qty=1){
 const parts=Array.isArray(td?.parts)?td.parts:[],runs=Math.max(1,Math.round(Number(qty)||1));
 const groups=COST_GROUPS.map(([key,label])=>({key,label,lines:0,pieces:0,priced:0,unitUsd:0}));
 const at=Object.fromEntries(groups.map(g=>[g.key,g]));
 for(const p of parts){const g=at[p.category]||at.other,n=Math.max(1,Number(p.qty)||1),c=Number(p.estCostUsd);
  g.lines++;g.pieces+=n;if(Number.isFinite(c)&&c>=0){g.priced++;g.unitUsd+=c*n}}
 const used=groups.filter(g=>g.lines).map(g=>({...g,unitUsd:Math.round(g.unitUsd*100)/100}));
 const unitUsd=Math.round(used.reduce((s,g)=>s+g.unitUsd,0)*100)/100;
 return {unitUsd,runUsd:Math.round(unitUsd*runs*100)/100,qty:runs,lines:parts.length,priced:used.reduce((s,g)=>s+g.priced,0),pieces:used.reduce((s,g)=>s+g.pieces,0),
  groups:used.sort((a,b)=>b.unitUsd-a.unitUsd||a.label.localeCompare(b.label)).map(g=>({...g,share:unitUsd?g.unitUsd/unitUsd:0}))};
}
export function MakingCost({open,list,onPrice,onOpenList}){
 const money=useMoney(),[qty,setQty]=useState(100),c=makingCost(open?.td,qty);
 return <section className="panel making-cost" aria-label="Making cost">
  <div className="panel-heading"><div className="title-row"><h2>What {shortName(open.title)} costs to make</h2><span className="subtle-tag">from the design's data</span></div>
   <label className="mc-qty">Units<input type="number" min="1" step="1" inputMode="numeric" value={qty} onChange={e=>setQty(Math.max(1,Math.round(Number(e.target.value)||1)))}/></label></div>
  <div className="stats-grid mc-stats">
   <div className="stat"><div className="stat-top"><span>Per unit</span></div><div className="stat-value">{money.fmt(c.unitUsd)}</div></div>
   <div className="stat"><div className="stat-top"><span>For {num(c.qty)} {many(c.qty,'unit')}</span></div><div className="stat-value">{money.fmt(c.runUsd)}</div></div>
   <div className="stat"><div className="stat-top"><span>Lines with a cost</span></div><div className="stat-value">{num(c.priced)}<small className="stat-unit">{'\u00a0'}of {num(c.lines)}</small></div></div>
   <div className="stat"><div className="stat-top"><span>Pieces</span></div><div className="stat-value">{num(c.pieces)}</div></div>
  </div>
  <ul className="mc-groups" aria-label="Cost by group">{c.groups.map(g=><li key={g.key}>
   <span className="mc-label">{g.label}<small>{num(g.pieces)} {many(g.pieces,'piece')}{g.priced<g.lines?` · ${num(g.lines-g.priced)} without a cost`:''}</small></span>
   <span className="mc-bar" aria-hidden="true"><i style={{width:`${Math.max(g.unitUsd?2:0,Math.round(g.share*100))}%`}}/></span>
   <span className="mc-money">{money.fmt(g.unitUsd)}</span><span className="mc-share">{Math.round(g.share*100)}%</span></li>)}</ul>
  <div className="studio-note mc-note"><Table2 size={15}/><span>Rough costs per part from the design ({c.lines-c.priced?`${num(c.lines-c.priced)} ${many(c.lines-c.priced,'line has','lines have')} no estimate yet; `:''}measure or quote to firm them up). {list?<>Its electronic parts are in the saved list <strong>{list.name}</strong> ({list.status}), priced with your suppliers in the BOM tool.</>:<>Price its BOM in Supply sends the electronic parts to the BOM tool, where your suppliers price them.</>}</span>
   {list?<button type="button" className="button small" onClick={()=>onOpenList(list.id)}>Open the list</button>:<button type="button" className="button small primary" onClick={onPrice}>Price its BOM</button>}</div>
 </section>;
}

// The pages that show the Lab, and its view on each: Describe (Teardown) is its first step, the design views
// are Engineering's, Making cost and Product BOM are Supply's. Both ways.
export const LAB_TAB={'Describe':'plan','Model':'view','Design':'design','Operate':'run','Blocks':'arch','Power':'power','Params':'sim','Fit':'fit','Firmware':'firmware','Making cost':'make','Product BOM':'bom'};
// The Lab's own board view is Board studio's now: when the Lab opens it, Board studio opens with the boards.
export const PAGE_OF_TAB={...Object.fromEntries(Object.entries(LAB_TAB).map(([page,tab])=>[tab,page])),board:'Board studio'};
export const isLabPage=page=>Boolean(LAB_TAB[page]);
// What a page shows: the Lab, or a note in its place. Describe shows the Lab until the product has a design
// (the description, the photos and the plan), then what is open. A design or cost view shows the Lab once
// there is a design; before that it says where the product is.
export function labView(page,open){
 if(!isLabPage(page))return 'none';
 if(page==='Describe')return open?.td?'summary':'lab';
 return open?.td?'lab':open?'planning':'empty';
}

// The workflow, one step at a time: describe the product, go through its design, its boards, what it costs
// to make, price it with suppliers, save it. Each step is a page; Next goes to the following one and carries
// the data where a line hands over (its boards into Board studio, its BOM into the BOM tool). A step that
// needs a design is skipped when no product is open, so a customer's own board still runs Board studio,
// BOM tool, Saved lists. The libraries (Teardowns, Board types, Part master, Inventory, Purchases, Vendors)
// stay in the tabs and are not steps.
export const FLOW=[
 {page:'Describe',title:'Describe the product'},
 {page:'Model',title:'Check the 3D model',needs:'design'},
 {page:'Design',title:'Adjust the design',needs:'design'},
 {page:'Operate',title:'Operate it',needs:'design'},
 {page:'Blocks',title:'Read the block diagram',needs:'design'},
 {page:'Power',title:'Follow the power',needs:'design'},
 {page:'Params',title:'Try the parameters',needs:'design'},
 {page:'Fit',title:'Check the fit and mould',needs:'design'},
 {page:'Firmware',title:'Write the firmware',needs:'design'},
 {page:'Board studio',title:'Its boards in Board studio',carry:'boards'},
 {page:'Making cost',title:'What it costs to make',needs:'design'},
 {page:'Product BOM',title:'Every part of it',needs:'design'},
 {page:'BOM tool',title:'Price it with suppliers',carry:'bom'},
 {page:'Saved lists',title:'Saved with its revisions'},
];
export const flowIndex=page=>FLOW.findIndex(s=>s.page===page);
const usable=(s,open)=>!s.needs||Boolean(open?.td);
// Where the current page sits in the flow, and the steps Back and Next go to.
export function flowStep(page,open){
 const i=flowIndex(page);if(i<0)return null;
 const next=FLOW.slice(i+1).find(s=>usable(s,open))||null,prev=[...FLOW.slice(0,i)].reverse().find(s=>usable(s,open))||null;
 const blocked=page==='Describe'&&!open?.td?'Next opens when the product has a design: describe it here, or open the sample.':null;
 // Waiting on Describe, Next names the step the design opens (the 3D model), not a step that skips it.
 return {i,n:FLOW.length,step:FLOW[i],next:blocked?FLOW[i+1]:next,prev,blocked};
}

const EXPORTS=[['everything','Everything','report, CAD, boards and data','.zip'],['report','Product report','','.pdf'],['step','CAD model, assembled','','.step'],['step-exploded','CAD model, exploded','','.step'],['blender','Blender scene','','.py'],['gerber','Gerber set, all boards','','.zip',true],['pcb-project','KiCad and Kitspace project','','.zip',true],['bom-xlsx','Bill of materials, all sheets','','.xlsx'],['bom','Bill of materials','','.csv'],['components','Component details','','.csv'],['board-components','Board components','','.csv',true],['json','Teardown data','','.json']];
// Export, in the page heading of every view of the open product.
export function ExportMenu({api}){
 const [open,setOpen]=useState(false),box=useRef(null);
 useEffect(()=>{if(!open)return;const close=e=>{if(e.type==='keydown'?e.key==='Escape':!box.current?.contains(e.target))setOpen(false)};addEventListener('pointerdown',close);addEventListener('keydown',close);return()=>{removeEventListener('pointerdown',close);removeEventListener('keydown',close)}},[open]);
 if(!api)return null;
 return <div className="export-menu" ref={box}>
  <button type="button" className="button" aria-haspopup="menu" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Download size={16}/>Export<ChevronDown size={14}/></button>
  {open&&<div className="export-pop" role="menu">{EXPORTS.filter(x=>!x[4]||api.hasBoards).map(([kind,label,note,ext])=><button key={kind} type="button" role="menuitem" className="menu-item" onClick={()=>{setOpen(false);api.exportAs(kind)}}><span>{label}{note&&<small> · {note}</small>}</span><span className="subtle-tag">{ext}</span></button>)}</div>}
 </div>;
}

// The flow bar, on every step: where you are, the open product's data, Back and Next; under it the steps on
// one grid, one column each, grouped by line with the line's name spanning its own steps.
export function FlowBar({page,open,api,onGo,onNext,onBack,onOpenSample,onNewProduct,busy}){
 const money=useMoney(),f=flowStep(page,open);if(!f)return null;
 const td=open?.td,boardsN=td?td.parts.filter(x=>x.category==='pcb').length:0,unit=td?makingCost(td).unitUsd:0;
 const groups=[];FLOW.forEach((s,k)=>{const l=LINE_OF[s.page];const g=groups[groups.length-1];if(g&&g.line===l)g.span++;else groups.push({line:l,start:k,span:1})});
 // Describe with a plan written and no design yet: Next builds the design (Model opens when it is done).
 const plan=!td&&page==='Describe'?api?.plan:null;
 const hint=plan?(plan.building?'Building the design from the plan. It takes a few minutes; Model opens when it is done.':plan.error?`The build stopped: ${plan.error} Build it again when ready.`:plan.ready?'Change any choice in the plan, then build it.':null):f.blocked;
 return <section className="flow-bar" aria-label="Workflow" style={{'--flow-steps':FLOW.length}}>
  <div className="flow-row">
   <div className="flow-where"><span className="flow-count">Step {f.i+1} of {f.n} · {lineById(LINE_OF[page])?.label}</span><strong className="flow-title">{f.step.title}</strong></div>
   <div className="flow-data">{plan?<><span className="mono">{plan.title}</span><span className="muted">{plan.building?'Building the design…':plan.error?'Build stopped':'Plan ready'}</span></>:td?<><span className="mono">{shortName(open.title)}</span><span>{num(td.parts.length)} {many(td.parts.length,'part')}</span><span>{num(boardsN)} {many(boardsN,'board')}</span><span>{money.fmt(unit)} per unit</span>{api?.saveNote&&<span className="muted">{api.working?api.working+'…':api.saveNote}</span>}</>:<span className="muted">No product open</span>}</div>
   <div className="flow-actions">
    {f.prev&&<button type="button" className="button" onClick={onBack}><ArrowLeft size={16}/>Back</button>}
    {plan?<button type="button" className="button primary handoff" data-line={LINE_OF[f.next.page]} disabled={!plan.ready||plan.building||busy} onClick={()=>api.build()}>{plan.building?'Building the design…':plan.error?'Next: Build it again':'Next: Build the design'}<ArrowRight size={16}/></button>
     :f.next?<button type="button" className="button primary handoff" data-line={LINE_OF[f.next.page]} disabled={Boolean(f.blocked)||busy} onClick={onNext}>Next: {f.next.title}<ArrowRight size={16}/></button>
     :<><span className="flow-done"><Check size={16}/>Complete</span><button type="button" className="button primary" onClick={onNewProduct}><Plus size={16}/>Describe a new product</button></>}
   </div>
  </div>
  <div className="flow-steps">
   {groups.map(g=><span key={g.line} className="flow-line" data-line={g.line} style={{gridColumn:`${g.start+1} / span ${g.span}`}}>{lineById(g.line)?.label}</span>)}
   {FLOW.map((s,k)=>{const ok=usable(s,open),state=k<f.i?'done':k===f.i?'current':'ahead';
    return <button key={s.page} type="button" className={'flow-step '+state+(ok?'':' off')} data-line={LINE_OF[s.page]} style={{gridColumn:k+1}} disabled={!ok} aria-current={k===f.i?'step':undefined} title={`${k+1}. ${s.title}`} onClick={()=>onGo(s.page)}>
     <i aria-hidden="true"/><span className="flow-step-name"><b>{k+1}</b> <span className="flow-step-label">{pageLabel(s.page)}</span></span></button>})}
  </div>
  {hint&&<p className="flow-hint">{hint}{!plan&&<> <button type="button" className="text-button" onClick={onOpenSample}>Open the sample</button></>}</p>}
 </section>;
}
// A step's name as its tab reads.
const pageLabel=page=>{for(const l of ['teardown','engineering','supply']){const p=lineById(l)?.pages.find(([leaf])=>leaf===page);if(p)return p[1]}return page};

// The Lab itself, loaded on first use (three.js and the exports are large). It is mounted the first time one
// of its pages opens and then kept, hidden on other pages with its state intact, so the open product, its
// edits and a running build survive moving between the lines.
const Lab=lazy(()=>import('./teardown/App.tsx'));
function LabNote({view,open,page,onGo,onOpenLab}){
 if(view==='summary')return <section className="panel lab-note" aria-label="Open product">
  <div className="lab-note-body"><p className="lab-note-kicker">Open now</p><h2>{open.title}</h2>
   <p>{KIND[open.mode]||'Design'} · {num(open.td.parts.length)} {many(open.td.parts.length,'part')} · {num(open.td.parts.filter(x=>x.category==='pcb').length)} {many(open.td.parts.filter(x=>x.category==='pcb').length,'circuit board')}. Its design is in Engineering and its cost in Supply.</p>
   <div className="lab-note-actions"><button type="button" className="button primary handoff" data-line="engineering" onClick={()=>onGo('Model')}><Layers size={16}/>Continue in Engineering</button><button type="button" className="button" onClick={()=>onOpenLab(null)}><Plus size={16}/>Describe a new product</button><button type="button" className="text-button" onClick={()=>onGo('Teardowns')}><FolderOpen size={16}/>Teardowns</button></div></div></section>;
 if(view==='planning')return <section className="panel lab-note" aria-label="Open product">
  <div className="lab-note-body"><p className="lab-note-kicker">Still in Teardown</p><h2>{open.title}</h2>
   <p>This product is still being described and planned. Its {page==='Making cost'||page==='Product BOM'?'cost appears':'design appears'} here once it is built.</p>
   <div className="lab-note-actions"><button type="button" className="button primary handoff" data-line="teardown" onClick={()=>onGo('Describe')}><Microscope size={16}/>Back to Describe</button></div></div></section>;
 return <section className="panel lab-note" aria-label="No product open">
  <div className="lab-note-body"><p className="lab-note-kicker">No product open</p><h2>{page==='Making cost'||page==='Product BOM'?'Nothing to cost yet':'Nothing to design yet'}</h2>
   <p>Start in Teardown: describe a product and add its pictures, or open one you have already taken apart.</p>
   <div className="lab-note-actions"><button type="button" className="button primary handoff" data-line="teardown" onClick={()=>onGo('Describe')}><Microscope size={16}/>Describe a product</button><button type="button" className="button" onClick={()=>onOpenLab('sample')}>Open the sample</button><button type="button" className="text-button" onClick={()=>onGo('Teardowns')}><FolderOpen size={16}/>Teardowns</button></div></div></section>;
}
export function LabHost({request,tab,tabKey,onTab,onOpen,onApi,open,page,mounted,onGo,onOpenLab}){
 const view=labView(page,open),active=view==='lab';
 return <>
  {(view==='summary'||view==='planning'||view==='empty')&&<LabNote view={view} open={open} page={page} onGo={onGo} onOpenLab={onOpenLab}/>}
  {mounted&&<section className="lab-panel" hidden={!active} aria-label="The open product">
   <div className="td-app"><Suspense fallback={<div className="board-placeholder">Loading the Lab…</div>}><Lab request={request} tab={tab} tabKey={tabKey} onTab={onTab} onOpen={onOpen} onApi={onApi} active={active}/></Suspense></div>
  </section>}
 </>;
}
