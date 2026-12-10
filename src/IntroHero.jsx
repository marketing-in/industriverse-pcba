import React,{useEffect} from 'react';
import PendulumWipeHero from '@/components/ui/pendulum-wipe-hero';
import {SITE,hashOf} from './brand.jsx';

// The intro of Industriverse I to M (idea to manufacturing), on the pendulum hero (src/components/ui): a chip on a
// cord swings over the page and wipes it between the question (ink) and the answer (paper).
//  - IntroDoor: the top of the front door (Intro.jsx). The lines scroll to their descriptions, the call to action
//    to the sign-in.
//  - IntroPage: inside the workspace at #/intro, and once on a browser's first visit. The lines open their first
//    pages, Search opens Search and jump, the bag is the saved lists.

const QUESTIONS=['GOT AN\nIDEA?','WHAT’S\nINSIDE IT?','WHAT WILL\nIT COST?'];
const ANSWERS=['READY TO\nMAKE.','TAKEN\nAPART.','PRICED\nPART BY PART.'];
const TAGLINE='Describe a product, or show one you have. Industriverse I to M takes it apart, designs its boards and prices it to make: idea to manufacturing.';
const CHARM='/intro/charm-chip.svg';
// The ink face is the site's hub ink; the paper face a cool bone that sits with Benchlight's steel neutrals.
const INK='#131B23',PAPER='#E9ECEA';

const INTRO_SEEN='iverse-intro-seen';
export const introSeen=()=>{try{return localStorage.getItem(INTRO_SEEN)==='1'}catch{return true}};
const markSeen=()=>{try{localStorage.setItem(INTRO_SEEN,'1')}catch{}};

export function IntroDoor({ctaLabel='Sign in'}){
 useEffect(markSeen,[]);
 return <PendulumWipeHero height="100svh" brand={SITE} brandHref="#signin"
  links={[{label:'Teardown',href:'#line-teardown'},{label:'Engineering',href:'#line-engineering'},{label:'Supply',href:'#line-supply'}]}
  questions={QUESTIONS} answers={ANSWERS} tagline={TAGLINE} ctaLabel={ctaLabel} ctaHref="#signin"
  showSearch={false} showBag={false} charm={CHARM} ink={INK} paper={PAPER}/>;
}

export function IntroPage({lists=0,onSearch}){
 useEffect(()=>{markSeen();const t=document.title;document.title=SITE;const o=document.body.style.overflow;document.body.style.overflow='hidden';
  return()=>{document.title=t;document.body.style.overflow=o}},[]);
 return <div className="intro-page">
  <PendulumWipeHero height="100svh" brand={SITE} brandHref="#/"
   links={[{label:'Teardown',href:hashOf('Describe')},{label:'Engineering',href:hashOf('Model')},{label:'Supply',href:hashOf('Making cost')}]}
   questions={QUESTIONS} answers={ANSWERS} tagline={TAGLINE} ctaLabel="Start with an idea" ctaHref={hashOf('Describe')}
   bagCount={lists} bagLabel="Saved lists" onBag={()=>{location.hash=hashOf('Saved lists')}} onSearch={onSearch}
   charm={CHARM} ink={INK} paper={PAPER}/>
 </div>;
}
