// Supplier prices for the product's likely parts (src/teardown/lib/supplierPrices.ts): which part numbers are
// worth asking a distributor about, the offer kept for a build quantity (the BOM tool's recommend: the cheapest
// authorised offer with enough stock, at the price break for the quantity), the next likely part when the first
// is not found, and the totals beside the teardown's estimate. No supplier is called: the answers are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'rolldown';

const cache=new URL('../node_modules/.cache/',import.meta.url).pathname;mkdirSync(cache,{recursive:true});
const dir=mkdtempSync(join(cache,'supplier-prices-test-'));
const file=join(dir,'supplier-prices.mjs');
await build({input:new URL('../src/teardown/lib/supplierPrices.ts',import.meta.url).pathname,logLevel:'silent',output:{file,format:'esm'}});
const sp=await import(pathToFileURL(file).href);
test.after(()=>rmSync(dir,{recursive:true,force:true}));

const item=(partNumber,alternatives=[],o={})=>({partId:'p',partNumber,alternatives,pieces:1,lineUsd:null,...o});

test('only exact part numbers are asked about: no families, wildcards, packages, sizes or plain words',()=>{
 assert.deepEqual(sp.mpnCandidates(item('Bosch BMI270',['InvenSense ICM-426xx','ST LSM6DS family'])),['BMI270']);
 assert.deepEqual(sp.mpnCandidates(item('CR2032')),['CR2032']);
 assert.deepEqual(sp.mpnCandidates(item('TI BQ2588x / BQ2589x family',['Injoinic / Southchip charger'])),[],'a trailing x is a family wildcard');
 assert.deepEqual(sp.mpnCandidates(item('Rockchip RV11xx / RK35xx family')),[]);
 assert.deepEqual(sp.mpnCandidates(item('0402 / 0603')),[],'package sizes are not part numbers');
 assert.deepEqual(sp.mpnCandidates(item('1 to 2.2 uH, 3 A')),[]);
 assert.deepEqual(sp.mpnCandidates(item('eMMC 5.1, 32 to 64 GB')),[]);
 assert.deepEqual(sp.mpnCandidates(item('LPDDR4 / LPDDR4X 2 to 4 GB')),[],'memory standards are not part numbers');
 assert.deepEqual(sp.mpnCandidates(item('STM32F103C8T6',['GD32F103C8T6','STM32F103C8T6'])),['STM32F103C8T6','GD32F103C8T6'],'each once, in the teardown order');
 assert.deepEqual(sp.mpnCandidates(item('LM1117MPX-3.3, AMS1117-3.3 or AP2112K-3.3TRG1')),['LM1117MPX-3.3','AMS1117-3.3','AP2112K-3.3TRG1']);
 assert.deepEqual(sp.mpnCandidates(item('A1 B2 C3 D4 E5 F6')).length,0,'two-character words are too short');
 assert.equal(sp.mpnCandidates(item('AAA111 BBB222 CCC333 DDD444 EEE555')).length,4,'four at most');
 assert.deepEqual(sp.mpnCandidates(item('',[])),[]);
});

const L=(mpn,offers,fetchedAt='2026-12-09T10:00:00Z')=>({mpn,fetchedAt,offers,providers:[{id:'digikey',name:'DigiKey',status:'ok'}]});
const offer=(seller,stock,price,breaks=[],o={})=>({seller,source:seller.toLowerCase(),stock,priceUsd:price,breaksUsd:breaks,authorized:true,marketType:'authorized',url:'https://example.com/'+seller,...o});

test('the offer kept is the cheapest authorised one with enough stock, at the break for the build quantity',()=>{
 const lookups=new Map([['BMI270',L('BMI270',[offer('DigiKey',5000,3.5,[{qty:1,price:3.5},{qty:100,price:2.9}]),offer('Mouser',181,3.3,[{qty:1,price:3.3}])])]]);
 const r=sp.resultFor(item('BMI270',[],{pieces:2}),lookups,100);
 assert.equal(r.status,'found');assert.equal(r.seller,'DigiKey','Mouser has 181, the build needs 200');assert.equal(r.unitUsd,2.9,'the 100+ break');assert.equal(r.short,false);
 const small=sp.resultFor(item('BMI270'),lookups,10);
 assert.equal(small.seller,'Mouser','for 10 the cheaper distributor has enough');assert.equal(small.unitUsd,3.3);
 const short=sp.resultFor(item('BMI270'),new Map([['BMI270',L('BMI270',[offer('Mouser',50,3.3)])]]),100);
 assert.equal(short.status,'found');assert.equal(short.short,true,'nobody has enough: marked short');
});

test('a line tries its next likely part when the first is not found, and says so when none is',()=>{
 const lookups=new Map([['GD32F103C8T6',L('GD32F103C8T6',[])],['STM32F103C8T6',L('STM32F103C8T6',[offer('Mouser',900,4.1)])]]);
 const r=sp.resultFor(item('GD32F103C8T6',['STM32F103C8T6']),lookups,1);
 assert.equal(r.status,'found');assert.equal(r.mpn,'STM32F103C8T6');assert.deepEqual(r.tried,['GD32F103C8T6','STM32F103C8T6']);
 const none=sp.resultFor(item('GD32F103C8T6'),lookups,1);assert.equal(none.status,'none');
 assert.equal(sp.resultFor(item('XC7A35T-1CSG324C'),lookups,1).status,'none','a part number not asked yet has no price');assert.equal(sp.resultFor(item('ST LSM6DS family'),lookups,1).status,'skipped','a family name is not asked about');
 assert.equal(sp.resultFor(item('Rockchip RV11xx'),lookups,1).status,'skipped','nothing exact to ask');
});

test('totals per product unit over the lines a supplier priced, beside the estimate for the same lines',()=>{
 const results=new Map([['a',{status:'found',mpn:'X1',seller:'DigiKey',unitUsd:0.21,stock:10,short:false,reason:'',url:'',fetchedAt:'',tried:['X1']}],
  ['b',{status:'found',mpn:'Y2',seller:'Mouser',unitUsd:3.3,stock:5,short:true,reason:'',url:'',fetchedAt:'',tried:['Y2']}],
  ['c',{status:'none',tried:['Z3'],fetchedAt:''}],['d',{status:'skipped'}]]);
 const t=sp.supplierTotals([{partId:'a',pieces:2,lineUsd:0.3},{partId:'b',pieces:1,lineUsd:1.2},{partId:'c',pieces:1,lineUsd:5},{partId:'d',pieces:1,lineUsd:9}],results);
 assert.deepEqual(t,{looked:3,priced:2,short:1,supplierUsd:3.72,estimateUsd:1.5,sellers:['DigiKey','Mouser']});
});

test('what is kept of an offer in the browser is what pricing at any quantity needs',()=>{
 const o=sp.trimOffer({...offer('DigiKey',5,1,[{qty:1,price:1}]),description:'long text',image:'x.png',compliance:{rohs:true}});
 assert.deepEqual(Object.keys(o).sort(),['authorized','breaksUsd','manufacturer','marketType','moq','mpn','mult','priceUsd','seller','source','stock','url']);
});
