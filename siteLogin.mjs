// One login for the whole hosted site: APP_USER (a user name, not an email) with APP_PASSWORD, the same code
// that unlocks the Lab's agent. Set both in the hosting settings and every API answers only to a signed-in
// visitor; leave APP_USER unset and the site stays open, the agent still asking for its code.
// The session is the site's own sign-in cookie (api.mjs), so the Lab's server reads the same cookie.
// SESSION_SECRET signs it; without one the secret comes from the login itself, and changing the password
// then signs everyone out.
import {readSession} from './api.mjs';

export const SESSION_COOKIE='sc_session';

export function siteLogin(env={}){
 const name=String(env.APP_USER||'').trim(),password=String(env.APP_PASSWORD||'').trim();
 if(!name||!password)return null;
 return {name:name.toLowerCase(),display:name,password,secret:String(env.SESSION_SECRET||'').trim()||`site-login\0${name}\0${password}`};
}

// The account store api.mjs signs in against: one fixed account, nothing to save, no sign-up, no team.
export function fixedAuth(login){
 const state={secret:login.secret,users:[{name:login.display,email:login.name,role:'member'}]};
 return {fixed:{name:login.name,password:login.password},load:async()=>state,save:async()=>{throw new Error('This site has one fixed login.')}};
}

const cookieValue=(header,name)=>{for(const part of String(header||'').split(/;\s*/)){const i=part.indexOf('=');if(i>0&&part.slice(0,i)===name)return part.slice(i+1)}return ''};

export async function signedIn(cookieHeader,login){
 if(!login)return false;
 const s=await readSession(login.secret,cookieValue(cookieHeader,SESSION_COOKIE));
 return s?.e===login.name;
}

// Express middleware for the Lab's server: every route but the open ones needs the session. A sign-in
// refusal carries x-signin: required, so the page shows the sign-in screen instead of asking for a code.
export function loginGate(login,open=['/api/status']){
 return (req,res,next)=>{
  if(!login||open.includes(req.path))return next();
  signedIn(req.headers?.cookie,login).then(ok=>{
   if(ok){req.signedIn=true;return next()}
   res.set('x-signin','required').status(401).json({error:'Sign in to use the workspace.'});
  },next);
 };
}
