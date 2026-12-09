// Records the Teardown Lab's 3D canvas at 2560x1440, 60 fps, following studio-tour-video-2k60 step 3:
// canvas-only full view over a dark backdrop, virtual time (rAF + performance.now + Date.now hijacked, so
// every frame is exactly 1/60 s), WebCodecs H.264 (avc1.640033, annexb). Run against the dev server
// (window.__tdStage is exposed in development builds). Writes footage/<shot>.h264 per shot.
import {chromium} from '@playwright/test';
import {writeFileSync,mkdirSync} from 'node:fs';
const DIR=new URL('./footage/',import.meta.url).pathname;mkdirSync(DIR,{recursive:true});
// SITE_URL: the running site (npm run dev). RECORD_EMAIL / RECORD_PASSWORD: an account on it, if sign-in is on.
const B=process.env.SITE_URL||'http://127.0.0.1:5173',W=2560,H=1440;
const only=process.argv[2]?process.argv[2].split(','):null;

const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=metal']});
const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:1});const page=await ctx.newPage();
page.on('pageerror',e=>console.log('pageerror',e.message));
await ctx.addInitScript(()=>{try{localStorage.setItem('semicobot-theme','dark')}catch{}});
await page.goto(B+'/');await page.waitForTimeout(1500);
if(await page.getByLabel('Password').count()){await page.getByLabel('Email').fill(process.env.RECORD_EMAIL||'');await page.getByLabel('Password').fill(process.env.RECORD_PASSWORD||'');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForTimeout(2000)}
await page.goto(B+'/#/teardown/teardowns');await page.waitForTimeout(1200);
await page.getByRole('button',{name:'Open in the Lab'}).first().click();
await page.waitForFunction(()=>window.__tdStage&&document.querySelector('.td-app .topbar-product'),null,{timeout:60000});await page.waitForTimeout(2000);

// The helper (the skill's, with the camera driven through the stage instead of synthetic drags).
await page.evaluate(()=>{const RV={};window.__RV=RV;
 const st=()=>window.__tdStage,canvas=()=>st().renderer.domElement,box=()=>canvas().parentElement;
 RV.full=(w,h)=>{let bg=document.getElementById('__bg');if(!bg){bg=document.createElement('div');bg.id='__bg';bg.style.cssText='position:fixed;inset:0;background:#05070c;z-index:2147482000';document.body.appendChild(bg)}
  box().style.cssText=`position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:2147483000;`;st().renderer.setClearColor(0x0a0e13,1);window.dispatchEvent(new Event('resize'))};
 RV.restore=()=>{box().style.cssText='';const bg=document.getElementById('__bg');bg&&bg.remove();st().renderer.setClearColor(0x000000,0);window.dispatchEvent(new Event('resize'))};
 const rRAF=window.requestAnimationFrame.bind(window),rCAF=window.cancelAnimationFrame.bind(window),rNow=performance.now.bind(performance),rDate=Date.now;
 let vt=rNow(),dOff=0,q=new Map(),id=1,on=false;
 RV.tInstall=()=>{if(on)return;on=true;vt=rNow();dOff=rDate()-vt;window.requestAnimationFrame=cb=>{const k=id++;q.set(k,cb);return k};window.cancelAnimationFrame=k=>q.delete(k);performance.now=()=>vt;Date.now=()=>Math.round(vt+dOff)};
 RV.tUninstall=()=>{if(!on)return;on=false;window.requestAnimationFrame=rRAF;window.cancelAnimationFrame=rCAF;performance.now=rNow;Date.now=rDate;const c=[...q.values()];q.clear();c.forEach(cb=>rRAF(cb))};
 RV.step=(ms=1000/60)=>{vt+=ms;const c=[...q.values()];q.clear();for(const cb of c){try{cb(vt)}catch(e){console.error(e)}}};
 // Orbit (azimuth, polar) and dolly about the controls' target.
 RV.orbit=(az,pol=0,dolly=1)=>{const s=st(),t=s.controls.target,p=s.camera.position;const x=p.x-t.x,y=p.y-t.y,z=p.z-t.z;let r=Math.hypot(x,y,z);
  let th=Math.atan2(x,z),ph=Math.acos(Math.min(1,Math.max(-1,y/r)));th+=az;ph=Math.min(Math.PI-0.2,Math.max(0.2,ph+pol));r*=dolly;
  p.set(t.x+r*Math.sin(ph)*Math.sin(th),t.y+r*Math.cos(ph),t.z+r*Math.sin(ph)*Math.cos(th));s.camera.lookAt(t);s.userMoved=true};
 RV.out=[];RV.frameCount=0;
 RV.encStart=(w,h,br)=>{RV.enc=new VideoEncoder({output:ch=>{const b=new Uint8Array(ch.byteLength);ch.copyTo(b);RV.out.push(b)},error:e=>{RV.err=String(e)}});
  RV.enc.configure({codec:'avc1.640033',width:w,height:h,bitrate:br,framerate:60,avc:{format:'annexb'},latencyMode:'quality'})};
 RV.grab=async key=>{const f=new VideoFrame(canvas(),{timestamp:Math.round(RV.frameCount*1e6/60),duration:16667});RV.enc.encode(f,{keyFrame:key});f.close();RV.frameCount++;if(RV.enc.encodeQueueSize>2)await new Promise(r=>RV.enc.addEventListener('dequeue',r,{once:true}))};
 // One shot: per frame, move, step virtual time (the Lab renders), grab at once (the drawing buffer is cleared
 // once the frame is composited), then let React settle. Returns the shot as base64.
 RV.shot=async(n,perFrame,record=true)=>{RV.out=[];for(let i=0;i<n;i++){const r=perFrame?perFrame(i,n):null;if(r&&r.then)await r;RV.step();if(record)await RV.grab(i===0||i%120===0);await new Promise(r=>setTimeout(r,0))}
  if(!record)return null;await RV.enc.flush();const blob=new Blob(RV.out);RV.out=[];const buf=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<buf.length;i+=0x8000)s+=String.fromCharCode.apply(null,buf.subarray(i,i+0x8000));return btoa(s)};
 RV.settle=ms=>new Promise(r=>setTimeout(r,ms));
 const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;RV.d=(f,n,tot,e=ease)=>tot*(e((f+1)/n)-e(f/n));
 RV.click=sel=>{const el=typeof sel==='function'?sel():document.querySelector(sel);if(!el)throw new Error('no '+sel);el.click()};
 RV.btn=t=>{const all=[...document.querySelectorAll('.td-app button')];const el=all.find(x=>(x.textContent||'').trim().replace(/\s+/g,' ').startsWith(t)||x.getAttribute('aria-label')===t);if(!el)throw new Error('no button '+t+' among: '+all.map(x=>(x.getAttribute('aria-label')||x.textContent||'').trim().slice(0,20)).join(' | '));return el};
 return 'ok'});

const save=async(name,fn)=>{const t=Date.now();const b64=await page.evaluate(fn);if(b64){const buf=Buffer.from(b64,'base64');writeFileSync(DIR+name+'.h264',buf);console.log(`${name}: ${(buf.length/1e6).toFixed(1)} MB in ${((Date.now()-t)/1000).toFixed(0)} s`)}};
const real=async fn=>page.evaluate(async src=>{__RV.tUninstall();await (0,eval)(src)();},`async()=>{${fn}}`);
const pre=(az,pol,dolly)=>`__RV.full(${W},${H});await __RV.settle(700);__RV.tInstall();await __RV.shot(60,(i,k)=>__RV.orbit(__RV.d(i,k,${az}),__RV.d(i,k,${pol}),${dolly}),false);await __RV.shot(30,null,false);`;
const want=n=>!only||only.includes(n);

await page.evaluate(()=>{__RV.full(2560,1440);__RV.encStart(2560,1440,14e6)});
await page.waitForTimeout(1500);

// s1: the camera, assembled, see-through housing; slow linear orbit, gentle push-in.
await real(`const s=__tdStage;s.controls.autoRotate=false;`);
await page.evaluate(new Function(`return (async()=>{${pre(-0.55,0.02,0.996)}})()`));
if(want('s1'))await save('s1',()=>__RV.shot(450,(i,n)=>__RV.orbit(__RV.d(i,n,0.7,t=>t),0,0.99975)));
// s2: explodes at frame 90; eased orbit back, slight push-in.
await page.evaluate(new Function(`return (async()=>{${pre(0.45,-0.06,1.002)}})()`));
if(want('s2'))await save('s2',()=>__RV.shot(510,(i,n)=>{if(i===90)__RV.click(()=>__RV.btn('Explode'));__RV.orbit(__RV.d(i,n,-0.35),0,0.9998)}));
// s3: the wiring and boards up close: orbit with a tilt down, push-in.
await page.evaluate(new Function(`return (async()=>{${pre(-0.4,-0.12,0.996)}})()`));
if(want('s3'))await save('s3',()=>__RV.shot(540,(i,n)=>__RV.orbit(__RV.d(i,n,0.3,t=>t),__RV.d(i,n,0.1),0.99965)));
// s4: the main board selected (violet outline); eased orbit, slight tilt.
await real(`const pb=()=>document.querySelector('.td-app button[title="Show or hide the parts list"]');if(!document.querySelector('.td-app .tray-parts'))pb().click();await __RV.settle(800);const row=[...document.querySelectorAll('.td-app .partrow')].find(r=>/Main processor board/.test(r.textContent));if(!row)throw new Error('no main board row');row.click();await __RV.settle(800);pb().click();await __RV.settle(600);`);
await page.evaluate(new Function(`return (async()=>{${pre(0.55,-0.14,1.0065)}})()`));
if(want('s4'))await save('s4',()=>__RV.shot(510,(i,n)=>__RV.orbit(__RV.d(i,n,-0.6),__RV.d(i,n,0.05),0.99985)));
// s5: the sample speaker, exploded: linear orbit, slow push-in.
await real(`__RV.restore();__RV.btn('New project').click();await __RV.settle(1500);__RV.btn('Open the sample').click();const t0=Date.now();while(!/sample/i.test(document.querySelector('.td-app .topbar-product')?.textContent||'')&&Date.now()-t0<10000)await __RV.settle(200);await __RV.settle(2500);__tdStage.controls.autoRotate=false;const e=[...document.querySelectorAll('.td-app button')].find(x=>x.getAttribute('aria-label')==='Explode');if(e){e.click();await __RV.settle(2200)}else await __RV.settle(1500);`);
await page.evaluate(new Function(`return (async()=>{${pre(0.35,0.12,0.9935)}})()`));
if(want('s5'))await save('s5',()=>__RV.shot(330,(i,n)=>__RV.orbit(__RV.d(i,n,-0.4,t=>t),0,0.99975)));
// s6: the same, eased orbit with a tilt and a push-in for the end card.
await page.evaluate(new Function(`return (async()=>{${pre(-0.25,-0.06,1.002)}})()`));
if(want('s6'))await save('s6',()=>__RV.shot(300,(i,n)=>__RV.orbit(__RV.d(i,n,0.2),__RV.d(i,n,0.14),0.9991)));
await page.evaluate(()=>{__RV.tUninstall();__RV.restore()});
console.log('frames',await page.evaluate(()=>__RV.frameCount),'err',await page.evaluate(()=>__RV.err||'none'));
process.exit(0);
