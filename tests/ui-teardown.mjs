// End-to-end check of the Teardown flow in a real browser (npm run test:ui, with npm run dev and npm run server
// running). It spends no tokens: it opens a teardown pack that is already designed.
//  - Teardowns: saved projects are one row per product, earlier versions folded under it.
//  - Open a pack's design: Model opens as step 2 of 14, with the product's 3D.
//  - The 3D hover card and the Details panel show money in the currency picked in the top bar.
//  - Product BOM: grouped by assembly (housing, modules, each board), every part line once, its checks, in rupees
//    with no dollar sign, and in dollars after the switch.
//  - Supplier prices for the likely parts (the supplier answers are stubbed, so no quota is spent): only exact part
//    numbers are sent, the best offer shows per line and the total beside the estimate.
//  - Home: the open product, its 14 steps, the next actions.
// Sign-in, when the server has an account: TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD. Screenshots go to WORK_DIR
// (default ../../work, outside the repository) when SHOTS=1.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdirSync} from 'node:fs';
import path from 'node:path';

const BASE=`http://127.0.0.1:${process.env.DEV_PORT||5173}`;
const WORK=process.env.WORK_DIR||'../../work',SHOTS=process.env.SHOTS==='1';if(SHOTS)mkdirSync(WORK,{recursive:true});
const shot=async(page,name)=>{if(SHOTS)await page.screenshot({path:path.join(WORK,name)})};
const PACK=new URL('../docs/teardowns/xbotgo-ai-sports-tracking-camera-with-handheld-remote/data/',import.meta.url).pathname;
const packTd=(()=>{const f=readdirSync(PACK).find(x=>x.endsWith('-teardown.json'));const j=JSON.parse(readFileSync(path.join(PACK,f),'utf8'));return j.teardown||j})();
const boards=packTd.parts.filter(p=>p.category==='pcb').length;

const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/favicon|Failed to load resource/.test(m.text()))errors.push(m.text().slice(0,200))});
const step=(name)=>console.log('·',name);
try{
 await page.goto(BASE);await page.waitForTimeout(1200);
 if(await page.getByLabel('Password').count()){
  assert.ok(process.env.TEST_ADMIN_EMAIL&&process.env.TEST_ADMIN_PASSWORD,'this server has sign-in: set TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD');
  await page.getByLabel('Email').fill(process.env.TEST_ADMIN_EMAIL);await page.getByLabel('Password').fill(process.env.TEST_ADMIN_PASSWORD);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForTimeout(1500);
 }
 await page.getByRole('button',{name:/INR/}).first().click().catch(()=>{});

 step('Teardowns: one row per product');
 await page.goto(BASE+'/#/teardown/teardowns');await page.getByRole('region',{name:'Saved projects'}).waitFor();await page.waitForTimeout(800);
 const saved=page.getByRole('region',{name:'Saved projects'});
 const titles=(await saved.locator('tbody tr:not(.saved-earlier):not(.saved-heading) td:first-child strong').allInnerTexts()).map(t=>t.toLowerCase().replace(/\s+/g,' ').trim());
 assert.ok(titles.length>0,'saved products are listed');
 const more=saved.locator('.saved-more').first();
 if(await more.count()){await more.click();assert.ok(await saved.locator('tr.saved-earlier').count()>0,'earlier versions open under their product');await more.click()}

 step('Open a pack: Model is step 2 of 14');
 await page.getByRole('button',{name:'Open its design'}).first().click();
 await page.waitForFunction(()=>window.__tdStage,null,{timeout:40000});await page.waitForTimeout(2000);
 assert.match(page.url(),/#\/engineering\/model$/);
 assert.match(await page.locator('.flow-count').innerText(),/Step 2 of 14/i);
 await shot(page,'ui-model.png');

 step('The hover card and Details show rupees');
 const at=await page.evaluate(()=>{const s=window.__tdStage;const o=[...s.parts.values()].find(o=>o.part.category==='battery'&&o.part.estCostUsd!=null)||[...s.parts.values()].find(o=>o.part.estCostUsd!=null&&o.groups[0].visible);s.root.updateMatrixWorld(true);const V=s.camera.position.constructor;const p=new V();o.groups[0].getWorldPosition(p);p.project(s.camera);const r=s.renderer.domElement.getBoundingClientRect();return {x:r.left+(p.x+1)/2*r.width,y:r.top+(1-p.y)/2*r.height}});
 await page.mouse.move(at.x,at.y);await page.waitForTimeout(150);await page.mouse.move(at.x+2,at.y+2);await page.waitForTimeout(600);
 const card=await page.evaluate(()=>document.querySelector('.td-app .hover-label[data-show="1"]')?.innerText||'');
 if(card)assert.doesNotMatch(card,/\$/,'the hover card is in rupees');
 await page.locator('.td-app [role=tab]',{hasText:'Details'}).click();await page.waitForTimeout(600);
 const details=await page.locator('.td-app .side').innerText();assert.match(details,/₹/);assert.doesNotMatch(details,/\$/,'Details in rupees');

 step('Product BOM: grouped by assembly');
 await page.goto(BASE+'/#/supply/product-bom');await page.locator('table.bom').waitFor();await page.waitForTimeout(800);
 const groups=await page.locator('table.bom tr.bom-group th').allInnerTexts();
 assert.match(groups[0],/Housing and fixings/);assert.equal(groups.filter(g=>/Circuit board/.test(g)).length,boards,'one group per board');
 assert.equal(await page.locator('table.bom tbody tr:not(.bom-group)').count(),packTd.parts.length,'every part line once');
 assert.doesNotMatch(await page.locator('table.bom').innerText(),/\$/,'in rupees');
 if(await page.locator('.bom-checks > .link').count()){await page.locator('.bom-checks > .link').click();assert.ok(await page.locator('.bom-checks li').count()>0,'the checks open')}
 await shot(page,'ui-bom.png');
 await page.getByRole('button',{name:/USD/}).first().click();await page.waitForTimeout(300);
 assert.match(await page.locator('table.bom tfoot').innerText(),/\$/,'and in dollars after the switch');
 await page.getByRole('button',{name:/INR/}).first().click();

 step('Supplier prices for the likely parts (supplier answers stubbed: no quota spent)');
 const askedFor=[];
 await page.route('**/api/compare?**',r=>{const mpn=new URL(r.request().url()).searchParams.get('mpn');askedFor.push(mpn);
  const offers=mpn==='BMI270'?[{seller:'Mouser',source:'mouser',mpn,stock:5000,priceUsd:3.3,breaksUsd:[{qty:1,price:3.3},{qty:100,price:2.9}],authorized:true,marketType:'authorized',url:'https://example.com/bmi270'}]
   :mpn==='CR2032'?[{seller:'DigiKey',source:'digikey',mpn,stock:142330,priceUsd:0.23,breaksUsd:[{qty:1,price:0.23}],authorized:true,marketType:'authorized',url:'https://example.com/cr2032'}]:[];
  r.fulfill({json:{mpn,fetchedAt:new Date().toISOString(),providers:[{id:'digikey',name:'DigiKey',status:'ok'},{id:'mouser',name:'Mouser',status:'ok'}],offers}})});
 await page.locator('.bom-suppliers button',{hasText:'Get supplier prices'}).click();
 await page.waitForFunction(()=>!/Asking suppliers/.test(document.querySelector('.bom-suppliers .btn')?.textContent||''),null,{timeout:30000});
 assert.ok(askedFor.includes('BMI270')&&askedFor.includes('CR2032'),'the exact likely part numbers are asked about');
 assert.ok(!askedFor.some(m=>/xx|\dx$|family|^(LP)?DDR/.test(m)),'family names, wildcards and standards are not sent: '+askedFor.join(', '));
 const note=await page.locator('.bom-suppliers-note').innerText();assert.match(note,/2 of \d+ lines with a part number found at DigiKey, Mouser/);assert.match(note,/₹/);
 const imu=page.locator('table.bom tbody tr',{hasText:'6-axis IMU'});assert.match(await imu.innerText(),/Mouser/);
 await page.unroute('**/api/compare?**');

 step('Home leads with the open product');
 await page.locator('.brand').first().click();await page.waitForTimeout(1200);
 const open=page.getByRole('region',{name:'Open product'});await open.waitFor();
 assert.equal(await open.locator('.hub-route a').count(),14,'the 14 steps');
 await shot(page,'ui-home.png');
 await open.getByRole('button',{name:'Every part of it'}).click();await page.waitForTimeout(800);
 assert.match(page.url(),/#\/supply\/product-bom$/);

 assert.deepEqual(errors,[],'no errors in the page');
 console.log('ui-teardown: all checks passed');
}catch(e){console.error(e);console.error('page errors:',errors.slice(0,5));process.exitCode=1}
finally{await browser.close()}
