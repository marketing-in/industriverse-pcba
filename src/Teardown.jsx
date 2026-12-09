import React,{lazy,Suspense,useCallback,useEffect,useState} from 'react';
import {Layers,Microscope,FileText,Table2,Box,FileCode2,Braces,FolderOpen,Plus} from 'lucide-react';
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
 return project==='sample'?'#sample'+t:`#project=${project}${t}`}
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
export const listOfTeardown=(id,lists=[])=>id?lists.find(l=>l.state?.teardown?.id===id)||null:null;
// The Route chip on a Teardown view: this teardown, its first board in Engineering, its list in Supply and
// the job that list became. Names only.
export function teardownRoute(open,{boards=[],lists=[],jobs=[]}={}){
 if(!open?.id)return null;
 const b=boardsOfTeardown(open.id,boards)[0]||null,l=listOfTeardown(open.id,lists),j=l?.jobId?jobs.find(x=>x.id===l.jobId)||null:null;
 return {board:b,list:l,job:j,records:{teardown:{name:open.title,id:open.id},engineering:b&&{name:b.name,id:b.id},supply:l&&{name:l.name,id:l.id},production:j&&{name:`${j.customer}, ${j.board} × ${j.qty}`,id:j.id}}};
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
    {pack.project&&<button type="button" className="button" onClick={()=>onOpenLab(pack.project)}><Microscope size={16}/>Open in the Lab</button>}
   </div>
  </div>
 </li>}

export function TeardownsPage({data,boards=[],onOpenLab,onSendBoards,onOpenBoards,busy}){
 const {packs,projects,status,loaded}=data,lab=labState(status);
 return <div className="teardowns">
  <p className={'lab-status'+(lab.on?'':' off')} role="status"><Microscope size={16} aria-hidden="true"/>{loaded?lab.text:'Asking the Lab…'}</p>
  <section className="panel" aria-label="Teardown packs">
   <div className="panel-heading"><div className="title-row"><h2>Teardown packs</h2><span className="count-label">{num(packs.length)}</span></div><a className="text-button" href={PACKS+'industriverse-i-to-m-overview.pdf'} target="_blank" rel="noopener"><FileText size={16}/>How the Lab works (PDF)</a></div>
   {packs.length?<ul className="teardown-packs">{packs.map(p=><Pack key={p.slug} pack={p} boards={boards} onOpenLab={onOpenLab} onSendBoards={onSendBoards} onOpenBoards={onOpenBoards} busy={busy}/>)}</ul>
    :<div className="empty"><p>{loaded?'No teardown packs yet. In the Lab, Export, Everything (.zip) makes one: unzip it into docs/teardowns and run npm run teardown:packs.':'Loading the packs…'}</p></div>}
  </section>
  <section className="panel" aria-label="Saved projects">
   <div className="panel-heading"><div className="title-row"><h2>Saved projects</h2><span className="count-label">{num(projects.length)}</span></div><button type="button" className="text-button" onClick={()=>onOpenLab(null)}><Plus size={16}/>New in the Lab</button></div>
   {projects.length?<div className="table-scroll"><table className="teardown-table">
    <thead><tr><th>Project</th><th>Kind</th><th className="numeric">Parts</th><th>Kept</th><th>Updated</th><th aria-label="Open"/></tr></thead>
    <tbody>{projects.map(p=><tr key={p.id}>
     <td><strong>{p.title}</strong>{p.stage==='plan'&&<small className="muted"> · plan only</small>}</td>
     <td>{KIND[p.mode]||'Design'}</td><td className="numeric">{p.parts?num(p.parts):<em className="na">None yet</em>}</td>
     <td><small>{p.kept}</small></td><td><small>{when(p.updatedAt)}</small></td>
     <td className="saved-actions"><button type="button" className="button small" onClick={()=>onOpenLab(p.id)}><FolderOpen size={16}/>Open</button></td></tr>)}</tbody></table></div>
    :<div className="empty"><p>{loaded?'Nothing saved in the Lab yet. Start with the sample teardown, or take apart a product of your own.':'Loading the projects…'}</p><button type="button" className="button" onClick={()=>onOpenLab('sample')}><Microscope size={16}/>Open the sample teardown</button></div>}
  </section>
 </div>;
}

// The line's view tabs and the Lab's view ids, both ways.
export const LAB_TAB={'Teardown model':'view','Teardown design':'design','Teardown operate':'run','Teardown blocks':'arch','Teardown board':'board','Teardown fit':'fit','Teardown power':'power','Teardown params':'sim','Teardown bom':'bom','Teardown code':'firmware','Teardown make':'make'};
export const PAGE_OF_TAB=Object.fromEntries(Object.entries(LAB_TAB).map(([page,tab])=>[tab,page]));
export const isLabPage=page=>Boolean(LAB_TAB[page]);

// The Lab itself, loaded on first use (three.js and the exports are large). It is mounted the first time a
// view tab opens and then kept, hidden on other pages with its state intact, so the open teardown, its
// edits and a running build survive moving to Board studio and back.
const Lab=lazy(()=>import('./teardown/App.tsx'));
export function LabHost({request,tab,tabKey,onTab,onOpen,active}){
 return <section className="lab-panel" hidden={!active} aria-label="Teardown">
  <div className="td-app"><Suspense fallback={<div className="board-placeholder">Loading the Lab…</div>}><Lab request={request} tab={tab} tabKey={tabKey} onTab={onTab} onOpen={onOpen} active={active}/></Suspense></div>
 </section>;
}
