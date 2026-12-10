// A product's board in Board studio looks as it does in the product (src/teardown/lib/handoff.ts partLooks,
// src/partModels.js): a board's top is the face that carries its parts, even when the board stands on edge with
// its parts towards −n (a motherboard in a tower), and each component reaches Board studio with its solids,
// colours, finishes and real height instead of a body guessed from its footprint name.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'rolldown';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {parseKicadPcb,partPads} from '../src/blueprint.js';
import {buildBody} from '../src/partModels.js';

const cache=new URL('../node_modules/.cache/',import.meta.url).pathname;mkdirSync(cache,{recursive:true});
const dir=mkdtempSync(join(cache,'board-look-test-'));
const bundle=async(src,name)=>{const file=join(dir,name);await build({input:new URL(src,import.meta.url).pathname,logLevel:'silent',output:{file,format:'esm'}});return import(pathToFileURL(file).href)};
const {boardFiles,withLooks}=await bundle('../src/teardown/lib/handoff.ts','handoff.mjs');
const {boards}=await bundle('../src/teardown/lib/board.ts','board.mjs');
test.after(()=>rmSync(dir,{recursive:true,force:true}));

// A made-up tower motherboard: the board stands on edge (normal along x) at x = 10, its parts on the −x face.
const part=(o)=>({qty:1,confidence:'inferred',material:'',function:'',explode:[0,0,0],shape:'box',color:'#202224',...o});
const TD={
 product:{name:'Test tower PC',summary:'',category:'computer',dimensionsMm:[100,100,100]},
 meta:{source:'sample'},
 parts:[
  part({id:'mobo',name:'Motherboard PCB',category:'pcb',size:[1.6,80,60],position:[10,0,0],color:'#101114'}),
  part({id:'cpu',refDes:'U1',name:'Processor',category:'ic',parentId:'mobo',size:[1.2,10,10],position:[8.6,-20,10],color:'#2a2d31'}),
  part({id:'slot',refDes:'J1',name:'Expansion slot',category:'connector',parentId:'mobo',size:[4,12,8],position:[7.25,15,-10],
   shapes:[{shape:'box',size:[3.5,12,8],offset:[0.25,0,0],color:'#1b1b1d'},{shape:'box',size:[0.5,12,8],offset:[-1.75,0,0],color:'#c0c3c7',finish:'metal'}]}),
  part({id:'cap',refDes:'C1',name:'Bulk capacitor',category:'passive',parentId:'mobo',shape:'cylinder',axis:'x',size:[8,6,6],position:[5.2,25,20],copies:[[5.2,30,20]],color:'#1d2c4f'}),
  part({id:'res',refDes:'R1',name:'Sense resistor',category:'passive',parentId:'mobo',size:[0.5,2,1],position:[11.05,0,-20]}),
 ],
 connections:[],
};

test('a board on edge with its parts towards −n takes that face as its top, and is not drawn mirrored',()=>{
 const [b]=boards(TD);
 assert.equal(b.axes.sn,-1,'the parts sit on the −x face');
 const side=Object.fromEntries(b.footprints.map(f=>[f.ref,f.side]));
 assert.deepEqual(side,{U1:'top',J1:'top',C1:'top','C1.2':'top',R1:'bottom'});
 // Seen from the top side the board is not a mirror image: x × (sv·v) points out of the top face.
 const e=i=>[0,1,2].map(k=>k===i?1:0),cross=(a,c)=>[a[1]*c[2]-a[2]*c[1],a[2]*c[0]-a[0]*c[2],a[0]*c[1]-a[1]*c[0]];
 const {n,u,v,sv,sn}=b.axes;
 assert.deepEqual(cross(e(u),e(v).map(x=>x*sv)).map(x=>x+0),e(n).map(x=>x*sn+0));
});

test('a board read from a file keeps the file\'s top side',()=>{
 const td={...TD,parts:TD.parts.map(p=>p.id==='cpu'?{...p,pads:[{x:0,y:0,w:1,h:1}]}:p)};
 assert.equal(boards(td)[0].axes.sn,1);
});

test('each component reaches Board studio with its solids, colours, finish and real height',()=>{
 const [f]=boardFiles(TD);
 const slot=f.looks.J1;
 assert.ok(slot,'the slot has a look');
 assert.equal(slot.prims.length,2);
 assert.equal(slot.h,4,'height above the board is the part\'s size along the board normal');
 const [body,shell]=slot.prims;
 assert.deepEqual(body.s,[12,3.5,8],'board x, height, board depth');
 assert.equal(shell.color,'#c0c3c7');assert.equal(shell.finish,'metal');
 assert.ok(shell.c[1]>body.c[1],'the metal shell is on the outer side, away from the board');
 const cap=f.looks.C1;
 assert.equal(cap.prims[0].k,'cyl');assert.equal(cap.prims[0].axis,1,'a can standing on the board runs along Board studio\'s up axis');
 assert.equal(cap.h,8);

 // Board studio reads the KiCad file and gives every part (copies too) its look and height.
 const model=parseKicadPcb(f.text,f.fileName);
 const parts=withLooks(model.parts,f.looks);
 const by=Object.fromEntries(parts.map(p=>[p.ref,p]));
 assert.equal(by.J1.side,'top');assert.equal(by.R1.side,'bottom');
 assert.equal(by['C1.2'].look,f.looks.C1,'a copy shares its part\'s look');
 assert.equal(by.J1.h,4);
});

test('Board studio builds a look as the product 3D does: every solid, its colour and finish, on an unseen hit box',()=>{
 const [f]=boardFiles(TD);
 const p=withLooks(parseKicadPcb(f.text,f.fileName).parts,f.looks).find(x=>x.ref==='J1');
 const s=0.1,mat=(color,metalness=.1,roughness=.6)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
 const body=buildBody(THREE,p,s,{mat,partPads,RoundedBox:RoundedBoxGeometry});
 assert.ok(Math.abs(body.h-0.4)<1e-9,'height in scene units');
 assert.equal(body.mesh.material.visible,false,'the root is only a hit box');
 const solids=[];body.look.traverse(o=>{if(o.isMesh)solids.push(o)});
 assert.equal(solids.length,2);
 const shell=solids.find(m=>m.material.color.getHexString()==='c0c3c7');
 assert.ok(shell,'the shell keeps its colour');
 assert.equal(shell.material.metalness,1,'and its metal finish');
 body.mesh.geometry.computeBoundingBox();
 const size=new THREE.Vector3();body.mesh.geometry.boundingBox.getSize(size);
 assert.ok(Math.abs(size.y-0.4)<1e-6&&Math.abs(size.x-1.2)<1e-6&&Math.abs(size.z-0.8)<1e-6,'the hit box covers the whole body');
});
