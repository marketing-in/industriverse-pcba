import test from 'node:test';
import assert from 'node:assert/strict';
import {handleHosted} from '../hosted.mjs';
import {loginGate,signedIn,siteLogin} from '../siteLogin.mjs';

// The hosted site behind one login (APP_USER + APP_PASSWORD). Made-up names and passwords; nothing leaves the test.
const SITE='https://example-site.vercel.app';
const post=(path,body,cookie='')=>new Request(SITE+path,{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body)});
const get=(path,cookie='')=>new Request(SITE+path,{headers:cookie?{cookie}:{}});
const cookieOf=r=>(r.headers.get('set-cookie')||'').split(';')[0];
const offline=async()=>new Response('{}',{status:599});
const envFor=(user,password='pass-9',extra={})=>({REQUIRE_SIGNIN:'0',APP_USER:user,APP_PASSWORD:password,SESSION_SECRET:'test-secret-'+user,...extra});

test('the login is on only when both a user name and a password are set',()=>{
 assert.equal(siteLogin({}),null);
 assert.equal(siteLogin({APP_PASSWORD:'pass-9'}),null,'the agent code alone keeps the site open');
 assert.equal(siteLogin({APP_USER:'ada'}),null);
 const l=siteLogin({APP_USER:' Ada ',APP_PASSWORD:' pass-9 ',SESSION_SECRET:'s'});
 assert.deepEqual({name:l.name,display:l.display,password:l.password,secret:l.secret},{name:'ada',display:'Ada',password:'pass-9',secret:'s'});
 assert.notEqual(siteLogin({APP_USER:'ada',APP_PASSWORD:'a'}).secret,siteLogin({APP_USER:'ada',APP_PASSWORD:'b'}).secret,'without SESSION_SECRET a new password signs everyone out');
});

test('an open site stays open when only the agent code is set',async()=>{
 const r=await handleHosted(get('/api/auth/state'),{REQUIRE_SIGNIN:'0',APP_PASSWORD:'pass-9'},offline);
 assert.deepEqual(await r.json(),{enabled:false,admin:false,user:null});
});

test('with the login on, nothing but the status check answers before signing in',async()=>{
 const env=envFor('ada');
 assert.deepEqual(await (await handleHosted(get('/api/auth/state'),env,offline)).json(),{enabled:true,admin:true,user:null,fixed:true});
 assert.equal((await handleHosted(get('/api/status'),env,offline)).status,200);
 for(const path of ['/api/fx','/api/compare?mpn=NE555DR','/api/search?provider=digikey&mpn=NE555DR','/api/partmaster','/api/inventory'])
  assert.equal((await handleHosted(get(path),env,offline)).status,401,path);
});

test('the user name and password sign in; anything else is refused',async()=>{
 const env=envFor('grace');
 const wrongPass=await handleHosted(post('/api/auth/login',{name:'grace',password:'nope'}),env,offline);
 assert.equal(wrongPass.status,401);
 assert.equal((await wrongPass.json()).error,'Wrong user name or password.');
 assert.equal(cookieOf(wrongPass),'');
 assert.equal((await handleHosted(post('/api/auth/login',{name:'someone',password:'pass-9'}),env,offline)).status,401,'right password, wrong name');
 assert.equal((await handleHosted(post('/api/auth/signup',{name:'x',email:'x@example.com',password:'0123456789'}),env,offline)).status,403,'no sign-up');
 const ok=await handleHosted(post('/api/auth/login',{name:' Grace ',password:'pass-9'}),env,offline);
 assert.equal(ok.status,200,'the name is not case-sensitive and spaces are trimmed');
 assert.deepEqual((await ok.json()).user,{name:'grace',email:'grace',role:'member'});
 const setCookie=ok.headers.get('set-cookie');
 assert.match(setCookie,/^sc_session=[^;]+; Path=\/; HttpOnly; SameSite=Strict; Max-Age=\d+; Secure$/);
 const cookie=cookieOf(ok);
 assert.deepEqual((await (await handleHosted(get('/api/auth/state',cookie),env,offline)).json()).user,{name:'grace',email:'grace',role:'member'});
 assert.notEqual((await handleHosted(get('/api/fx',cookie),env,offline)).status,401,'signed in, the workspace answers');
 assert.equal((await handleHosted(get('/api/auth/users',cookie),env,offline)).status,403,'no team to manage');
 // The old email form field still works for the same login.
 assert.equal((await handleHosted(post('/api/auth/login',{email:'grace',password:'pass-9'}),env,offline)).status,200);
 // A session made under another secret, or for another password without SESSION_SECRET, is not accepted.
 assert.equal((await handleHosted(get('/api/fx',cookie),{...env,SESSION_SECRET:'other'},offline)).status,401);
 const logout=await handleHosted(post('/api/auth/logout',{},cookie),env,offline);
 assert.match(logout.headers.get('set-cookie'),/^sc_session=; .*Max-Age=0/);
});

test('five wrong tries lock the login for 15 minutes, even for the right password',async()=>{
 const env=envFor('lin');
 for(let i=0;i<5;i++)assert.equal((await handleHosted(post('/api/auth/login',{name:'lin',password:'wrong'+i}),env,offline)).status,401);
 const locked=await handleHosted(post('/api/auth/login',{name:'lin',password:'pass-9'}),env,offline);
 assert.equal(locked.status,429);
 assert.equal(cookieOf(locked),'');
});

test("the Lab's server takes the same session, answers its status openly, and marks a sign-in refusal",async()=>{
 const env=envFor('ken'),login=siteLogin(env);
 const ok=await handleHosted(post('/api/auth/login',{name:'ken',password:'pass-9'}),env,offline);
 const cookie=cookieOf(ok);
 assert.equal(await signedIn(cookie,login),true);
 assert.equal(await signedIn('',login),false);
 assert.equal(await signedIn(cookie,siteLogin(envFor('ken','pass-9',{SESSION_SECRET:'rotated'}))),false);
 assert.equal(await signedIn(cookie,siteLogin(envFor('other'))),false,'a session for another name');
 const run=(path,cookieHeader)=>new Promise((resolve,reject)=>{
  const out={status:200,headers:{},body:null,next:false};
  const req={path,headers:cookieHeader?{cookie:cookieHeader}:{}};
  const res={set(k,v){out.headers[k]=v;return res},status(s){out.status=s;return res},json(b){out.body=b;resolve({out,req})}};
  loginGate(login)(req,res,err=>err?reject(err):(out.next=true,resolve({out,req})));
 });
 const open=await run('/api/status','');
 assert.equal(open.out.next,true);
 const refused=await run('/api/brief','');
 assert.equal(refused.out.next,false);
 assert.equal(refused.out.status,401);
 assert.equal(refused.out.headers['x-signin'],'required');
 const signed=await run('/api/brief',cookie);
 assert.equal(signed.out.next,true);
 assert.equal(signed.req.signedIn,true,'a signed-in visitor skips the agent code');
 const off=await new Promise(resolve=>loginGate(null)({path:'/api/brief',headers:{}},{},()=>resolve(true)));
 assert.equal(off,true,'no login set: the gate does nothing');
});
