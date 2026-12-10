import React,{useEffect,useState} from 'react';
import {LINES,SITE} from './brand.jsx';
import {IntroDoor} from './IntroHero.jsx';

// Front door: the intro (the pendulum hero, IntroHero.jsx) fills the first screen; under it, sign in, or create the
// admin account on first run. Without the local server sign-in is off and one button opens the workspace for this
// tab. Beside the form, the three lines drawn static: the product's real structure, not a claim.
const ABOUT={
 teardown:'The first step: describe a product and add its pictures; every part is named and placed.',
 engineering:'The full design (3D model, power, fit, firmware) and the boards in Board studio.',
 supply:'What it costs to make, priced with your suppliers, with stock, purchases and vendors.',
};

// auth.fixed: the host set one login (APP_USER, APP_PASSWORD): a user name instead of an email, and no sign-up.
function AdminPanel({auth,onSignedIn,onOpen}){
 const fixed=!!auth.fixed,first=auth.enabled&&!auth.admin&&!fixed;
 const [tab,setTab]=useState('in'),[form,setForm]=useState({name:'',email:'',password:''}),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const signup=!fixed&&(first||tab==='up');
 const set=k=>e=>setForm(f=>({...f,[k]:e.target.value}));
 const submit=async e=>{e.preventDefault();setBusy(true);setError('');
  try{const r=await fetch(signup?'/api/auth/signup':'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(signup?form:fixed?{name:form.email,password:form.password}:{email:form.email,password:form.password})});
   const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||`Sign-in failed. Check the ${fixed?'user name':'email'} and password, then try again.`);
   onSignedIn(j.user)}
  catch(err){setError(err.message)}finally{setBusy(false)}};
 if(!auth.enabled)return <section className="intro-admin" aria-label="Admin">
  <h1>Open the workspace</h1>
  <p className="muted">Sign-in is off on this server. Records stay in this browser.</p>
  <button type="button" className="button primary full" onClick={onOpen}>Open</button></section>;
 return <section className="intro-admin" aria-label="Admin">
  <h1>{first?'Create the admin account':signup?'Create an account':'Sign in'}</h1>
  {first&&<p className="muted">The first account is the admin. It can add and remove the team later.</p>}
  {fixed&&<p className="muted">This workspace is private. Sign in with the user name and password you were given.</p>}
  {auth.down&&<div className="notice" role="alert"><span><strong>The server did not answer.</strong> {auth.down} Try again.</span></div>}
  <form onSubmit={submit} className="intro-form">
   {signup&&<label>Name<input autoComplete="name" value={form.name} onChange={set('name')} required maxLength={60}/></label>}
   {fixed
    ?<label>User name<input autoComplete="username" autoCapitalize="none" spellCheck={false} value={form.email} onChange={set('email')} required maxLength={60}/></label>
    :<label>Email<input type="email" autoComplete={signup?'email':'username'} value={form.email} onChange={set('email')} required/></label>}
   <label>Password<input type="password" autoComplete={signup?'new-password':'current-password'} value={form.password} onChange={set('password')} required minLength={signup?10:1} aria-describedby={signup?'pw-rule':undefined}/>{signup&&<small id="pw-rule">At least 10 characters</small>}</label>
   {error&&<p className="intro-error" role="alert">{error}</p>}
   <button type="submit" className="button primary full" disabled={busy} aria-busy={busy||undefined}>{signup?(busy?'Creating the account…':'Create account'):(busy?'Signing in…':'Sign in')}</button>
  </form>
  {!first&&!fixed&&<button type="button" className="text-button intro-switch" onClick={()=>{setTab(signup?'in':'up');setError('')}}>{signup?'I have an account: sign in':'No account yet: create one'}</button>}
 </section>;
}

export default function Intro({auth,onSignedIn,onOpen}){
 useEffect(()=>{const t=document.title;document.title=SITE;return()=>{document.title=t}},[]);
 const cta=!auth.enabled?'Open the workspace':!auth.admin?'Create the admin account':'Sign in';
 return <div className="intro">
  <IntroDoor ctaLabel={cta}/>
  <div className="intro-grid" id="signin">
   <AdminPanel auth={auth} onSignedIn={onSignedIn} onOpen={onOpen}/>
   <section className="intro-route" aria-label="The three lines">
    <p className="intro-name">{SITE}</p>
    <ol>{LINES.map(l=><li key={l.id} id={'line-'+l.id} data-line={l.id}><span className="lane-mark" data-line={l.id}><l.icon size={24}/></span><div><strong>{l.label}</strong><p>{ABOUT[l.id]}</p></div></li>)}</ol>
   </section>
  </div>
 </div>;
}
