import React,{useMemo} from 'react';
import {FileUp,Database,Layers,Microscope,Box,FolderOpen,Coins,Table2} from 'lucide-react';
import {LINES,LINE_OF,hashOf} from './brand.jsx';
import {revLetter} from './savedLists.js';
import {useMoney} from './currency.jsx';
import {waitingPacks,labState,shortName,KIND,FLOW,groupProjects,packFile} from './Teardown.jsx';
import {groupByAssembly} from './teardown/lib/assemblies.ts';

// Home: the site is a teardown workspace, so Home leads with it. The Teardown lane carries the open product
// (its data, its place on the 14 steps and the next things to do), the teardown packs and the products saved
// in the Lab; Engineering and Supply follow as the Route map's other two lanes, with the joints between them
// (what is waiting to cross to the next line). Real counts from this workspace only; zero is written as a word.
const num=v=>Number(v||0).toLocaleString('en-IN');
const many=(k,one,more=one+'s')=>k===1?one:more;
// The list name in the identifier face, its revision in words beside it.
const ListName=({l,name})=>l?<><span className="mono">{l.name}</span>{l.revision?` rev ${revLetter(l.revision)}`:''}</>:<span className="mono">{name}</span>;
const boardName=b=>`${b.name}${b.revision?` rev ${b.revision}`:''}`;
const firstFew=(names,max=3)=>names.length>max?`${names.slice(0,max).join(', ')} and ${names.length-max} more`:names.join(', ');
const lineOf=id=>LINES.find(l=>l.id===id);
const when=iso=>{const d=iso?new Date(iso):null;return d&&!isNaN(d)?d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):''};

// The open product: its name, what it is made of and costs, the 14 steps as one route of bars in the lines'
// inks (each opens its step), and the next things to do.
function OpenProduct({open,onGo}){
 const money=useMoney(),td=open.td,st=useMemo(()=>groupByAssembly(td).status,[td]),boards=td.parts.filter(p=>p.category==='pcb').length,check=st.noNumber+st.noPrice;
 const go=page=>e=>{e.preventDefault();onGo(page)};
 return <div className="hub-open" role="region" aria-label="Open product">
  <h3>{open.title}</h3>
  <p className="hub-open-facts">Open now · {td.product.category} · <b>{num(st.lines)}</b> part {many(st.lines,'line')}, <b>{num(st.pieces)}</b> {many(st.pieces,'piece')} · <b>{num(boards)}</b> {many(boards,'board')} · <b>{money.fmt(st.costUsd)}</b> in parts per unit{check?<> · <a className="fact" href={hashOf('Product BOM')} onClick={go('Product BOM')}><b>{num(check)}</b> to check</a></>:null}</p>
  <ol className="hub-route" aria-label="The 14 steps">{FLOW.map((s,k)=><li key={s.page}><a href={hashOf(s.page)} data-line={LINE_OF[s.page]} onClick={go(s.page)} title={`${k+1}. ${s.title}`}><i aria-hidden="true"/><span>{k+1}</span><span className="sr-only"> {s.title}</span></a></li>)}</ol>
  <div className="hub-open-actions">
   <button type="button" className="button primary handoff" data-line="engineering" onClick={()=>onGo('Model')}><Box size={16}/>Open its 3D model</button>
   <button type="button" className="button handoff" data-line="supply" onClick={()=>onGo('Product BOM')}><Table2 size={16}/>Every part of it</button>
   <button type="button" className="text-button" onClick={()=>onGo('Making cost')}><Coins size={16}/>What it costs to make</button>
  </div>
 </div>;
}
// The teardown packs (with their exploded picture) and the products saved in the Lab, newest first, one row each.
function Library({packs,projects,onOpenLab,onGo}){
 const money=useMoney(),groups=groupProjects(projects).filter(g=>g.built).slice(0,4);
 if(!packs.length&&!groups.length)return null;
 return <div className="hub-library">
  {packs.length>0&&<ul className="hub-packs" aria-label="Teardown packs">{packs.slice(0,3).map(p=>{const img=packFile(p,p.files?.exploded||p.files?.assembled);
   return <li key={p.slug}>{img?<img src={img} alt="" loading="lazy" width="120" height="90"/>:<span className="hub-pack-img" aria-hidden="true"/>}
    <div><strong>{p.title}</strong><small>{num(p.parts)} {many(p.parts,'part')} · {num(p.boards.length)} {many(p.boards.length,'board')}{p.estCostUsd?<> · {money.fmt(p.estCostUsd)}</>:null}</small>
     {p.project?<button type="button" className="text-button" onClick={()=>onOpenLab(p.project)}><Layers size={14}/>Open its design</button>:null}</div></li>})}</ul>}
  {groups.length>0&&<div className="hub-recent"><p>Recent products <a className="fact" href={hashOf('Teardowns')} onClick={e=>{e.preventDefault();onGo('Teardowns')}}>all {num(groupProjects(projects).length)}</a></p>
   <ul>{groups.map(g=><li key={g.lead.id}><span><strong>{g.lead.title}</strong><small>{KIND[g.lead.mode]||'Design'} · {num(g.lead.parts)} {many(g.lead.parts,'part')} · {when(g.lead.updatedAt)}{g.earlier.length?` · ${num(g.earlier.length+1)} versions`:''}</small></span>
    <button type="button" className="button small" onClick={()=>onOpenLab(g.lead.id)}><FolderOpen size={14}/>Open</button></li>)}</ul></div>}
 </div>;
}

function LaneHead({id,onGo}){const l=lineOf(id),Icon=l.icon;
 return <a className="lane-head" href={hashOf(l.pages[0][0])} onClick={e=>{e.preventDefault();onGo(null,{line:id})}}>
  <span className="lane-mark" data-line={id}><Icon size={24}/></span><h2>{l.label}</h2></a>}
// A number in a sentence links to the page it counts.
function Fact({value,one,more,to,filter,onGo}){
 return <a className="fact" href={hashOf(to)} onClick={e=>{e.preventDefault();onGo(to,filter?{filter}:{})}}><b>{num(value)}</b> {many(value,one,more)}</a>}
function Joint({from,to,children,action}){
 return <div className="hub-joint" data-from={from} data-to={to}>
  <span className="joint-route" aria-hidden="true"><i data-line={from}/><i data-line={to}/></span>
  {children?<><p>{children}</p>{action}</>:<p className="joint-idle">Nothing waiting</p>}</div>}

export default function Hub({boards=[],activeBoardId,parts=[],attention=0,lists=[],bomOpen=null,open=null,hasSamples,teardowns={packs:[],projects:[],status:null,loaded:false},onGo,onOpenBoard,onStartBom,onOpenList,onAddFiles,onLoadSamples,onOpenLab,onSendBoards,busy}){
 const Reel=lineOf('supply').icon;
 // Teardown
 const packs=teardowns.packs||[],projects=teardowns.projects||[],lab=labState(teardowns.status);
 const tdBoards=packs.reduce((s,p)=>s+(p.boards?.length||0),0),waiting=waitingPacks(packs,boards),lastProject=projects[0]||null;
 // Engineering
 const gerber=boards.filter(b=>b.surface||b.gerberSource||/gerber/i.test(b.source||'')).length;
  const lastBoard=boards.find(b=>b.id===activeBoardId)||boards[boards.length-1]||null;
 const fromBoard=new Set(lists.map(l=>l.state?.from).filter(Boolean));
 const unpriced=boards.filter(b=>!fromBoard.has(b.name));
 // Supply
 const byStatus=['draft','quoted','ordered','archived'].map(s=>[s,lists.filter(l=>l.status===s).length]).filter(([,k])=>k);
 const inStock=parts.filter(p=>+p.stock>0).length;
 const openList=bomOpen&&((bomOpen.rows||[]).length||bomOpen.project)?{name:bomOpen.project||bomOpen.from||'Untitled BOM',lines:(bomOpen.rows||[]).length,list:lists.find(l=>l.id===bomOpen.listId)||null}:null;
 const firstRun=!boards.length;
 return <div className="hub">
  <section className="hub-lane hub-lead" data-line="teardown" aria-label="Teardown">
   <LaneHead id="teardown" onGo={onGo}/>
   <div className="lane-resume hub-lede"><p>Take a product apart: describe it or add its photos, and every part is named, placed and priced. {teardowns.loaded?(lab.on?'The agent is on.':'The agent is off on this site; saved products and the sample still open.'):''}</p>
    <div className="lane-actions"><button type="button" className="button primary" onClick={()=>onOpenLab(null)}><Microscope size={16}/>Describe a product</button><button type="button" className="button" onClick={()=>onOpenLab('sample')}>Open the sample</button></div></div>
   {open?.td?<OpenProduct open={open} onGo={onGo}/>:lastProject?<div className="lane-resume"><p>Last saved: <strong>{lastProject.title}</strong>, {KIND[lastProject.mode]||'Design'}</p><button type="button" className="button" onClick={()=>onOpenLab(lastProject.id)}><Layers size={16}/>Open its design</button></div>:null}
   <p className="lane-facts">{packs.length?<><Fact value={packs.length} one="teardown pack" to="Teardowns" onGo={onGo}/> with {num(tdBoards)} {many(tdBoards,'board')}, </>:'No teardown packs yet, '}{projects.length?<><Fact value={groupProjects(projects).length} one="product" to="Teardowns" onGo={onGo}/> saved in the Lab.</>:'nothing saved in the Lab.'}</p>
   <Library packs={packs} projects={projects} onOpenLab={onOpenLab} onGo={onGo}/>
  </section>
  <Joint from="teardown" to="engineering" action={waiting.length?<button type="button" className="button handoff" data-line="engineering" disabled={busy} onClick={()=>onSendBoards(waiting[0])}><Layers size={16}/>Send its boards to Board studio</button>:null}>
   {waiting.length?<>{num(waiting.length)} {many(waiting.length,'teardown has','teardowns have')} boards not in Board studio: <span className="mono">{shortName(waiting[0].title)}</span>, {num(waiting[0].boards.length)} {many(waiting[0].boards.length,'board')}{waiting.length>1?` and ${waiting.length-1} more`:''}</>:null}
  </Joint>
  <section className="hub-lane" data-line="engineering" aria-label="Engineering">
   <LaneHead id="engineering" onGo={onGo}/>
   <p className="lane-facts">
    {open?.td?<>Design of <a className="fact" href={hashOf('Model')} onClick={e=>{e.preventDefault();onGo('Model')}}><b>{shortName(open.title)}</b></a>: 3D model, power, fit and firmware. </>:null}
    {boards.length?<><Fact value={boards.length} one="board" to="Board studio" onGo={onGo}/> in the studio, {gerber?<>{num(gerber)} with Gerber files.</>:'none with Gerber files.'}</>:<>No boards of your own yet. Board studio shows the <a className="fact" href={hashOf('Board studio')} onClick={e=>{e.preventDefault();onGo('Board studio')}}>sample board CTRL-01</a>.</>}
   </p>
   {firstRun?<div className="lane-resume" role="region" aria-label="Get started">
     <p>No board loaded. Add a Gerber ZIP, a .kicad_pcb, a .pos file or a .glb.</p>
     <div className="lane-actions"><button type="button" className="button primary" onClick={onAddFiles}><FileUp size={16}/>Add files</button>{!hasSamples&&<button type="button" className="text-button" onClick={onLoadSamples}><Database size={16}/>Load sample data</button>}</div>
    </div>
    :<div className="lane-resume"><p>Last open: <span className="mono">{boardName(lastBoard)}</span>, Board studio</p><button type="button" className="button" onClick={()=>onOpenBoard(lastBoard.id)}>Resume board</button></div>}
  </section>
  <Joint from="engineering" to="supply" action={unpriced.length?<button type="button" className="button handoff" onClick={()=>onStartBom(unpriced[0].id)}><Reel size={16}/>Start a BOM</button>:null}>
   {unpriced.length?<>{num(unpriced.length)} {many(unpriced.length,'board has','boards have')} no priced list: <span className="mono">{firstFew(unpriced.map(boardName))}</span></>:null}
  </Joint>
  <section className="hub-lane" data-line="supply" aria-label="Supply">
   <LaneHead id="supply" onGo={onGo}/>
   <p className="lane-facts">
    {open?.td?<>Making cost of <a className="fact" href={hashOf('Making cost')} onClick={e=>{e.preventDefault();onGo('Making cost')}}><b>{shortName(open.title)}</b></a> is ready. </>:null}
    {lists.length?<><Fact value={lists.length} one="saved list" to="Saved lists" onGo={onGo}/>: {byStatus.map(([s,k])=>`${num(k)} ${s}`).join(', ')}.</>:'No saved lists yet.'}{' '}
    {parts.length?<><Fact value={inStock} one="part number" to="Inventory" onGo={onGo}/> in stock, {attention?<Fact value={attention} one="needs attention" more="need attention" to="Inventory" filter="Needs attention" onGo={onGo}/>:'none below minimum'}.</>:'No parts in stock yet.'}
   </p>
   {openList?<div className="lane-resume"><p>Open list: <ListName l={openList.list} name={openList.name}/>, {num(openList.lines)} {many(openList.lines,'line')}</p><button type="button" className="button" onClick={()=>onGo('BOM tool')}>Resume list</button></div>
    :lists.length?<div className="lane-resume"><p>Last saved: <ListName l={lists[0]}/></p><button type="button" className="button" onClick={()=>onOpenList(lists[0].id)}>Open the list</button></div>
    :<div className="lane-resume"><p className="muted">Starts when a board has a BOM.</p></div>}
  </section>
 </div>;
}
