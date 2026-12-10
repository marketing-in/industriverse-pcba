// How a part's surface takes the light, shared by the product 3D of the Teardown line
// (src/teardown/components/Viewer3D.tsx) and Board studio's component bodies (src/partModels.js), so a part looks the
// same in both: the same metal, plastic, glass and flex film. Pure, no three.js import. (src/partLook.js is another
// thing: a component's drawing family, value and markings for PartImage.jsx.)

/** Metalness, roughness and clearcoat from the part's material note, else its category.
 *  @param {{material?: string, category?: string}} part
 *  @returns {{metalness: number, roughness: number, clearcoat: number}} */
export function surfaceOf(part){
 const t=String(part.material??'').toLowerCase();
 const has=(...k)=>k.some(x=>t.includes(x));
 if(has('steel','stainless','nickel','zinc','chrome','tin','alumin','copper','brass','gold'))return {metalness:1,roughness:.34,clearcoat:0};
 if(has('rubber','silicone','tpe','tpu','foam','paper','fabric'))return {metalness:0,roughness:.92,clearcoat:0};
 if(has('gloss','polished','glass','acrylic'))return {metalness:0,roughness:.12,clearcoat:.6};
 switch(part.category){
  case 'pcb':return {metalness:0,roughness:.6,clearcoat:.15};
  case 'fastener':case 'connector':case 'thermal':return {metalness:.9,roughness:.36,clearcoat:0};
  case 'ic':case 'power':return {metalness:0,roughness:.55,clearcoat:0};
  case 'battery':return {metalness:.2,roughness:.38,clearcoat:.3};
  case 'display':return {metalness:0,roughness:.15,clearcoat:.7};
  default:return {metalness:0,roughness:.5,clearcoat:0};
 }
}

/** The finish to draw when the data names none: from the material note, the part's name, or its kind.
 *  @param {{finish?: string, material?: string, name?: string, flex?: unknown, category?: string}} part
 *  @returns {'glass'|'metal'|'satin'|'gloss'|'matte'|'flex'|undefined} */
export function finishOf(part){
 if(part.finish)return /** @type {any} */(part.finish);
 const t=`${part.material??''} ${part.name??''}`.toLowerCase();
 if(part.flex||/\b(flex|fpc|ffc)\b/.test(t))return 'flex';
 if(/glass|sapphire|\blens\b|acrylic window/.test(t)||part.category==='display')return 'glass';
 if(/anodi[sz]ed|brushed|bead.?blast|satin/.test(t))return 'satin';
 if(/polished|chrome|mirror|stainless/.test(t))return 'metal';
 return undefined;
}

/** A named finish on a physical material: glass, polished and satin metal, glossy and matte plastic, flex film.
 *  @template {{metalness: number, roughness: number, clearcoat?: number, clearcoatRoughness?: number, envMapIntensity?: number}} M
 *  @param {M} m @param {string|undefined} finish @returns {M} */
export function applyFinish(m,finish){
 switch(finish){
  case 'glass':m.metalness=0;m.roughness=.05;m.clearcoat=1;m.clearcoatRoughness=.02;m.envMapIntensity=1.5;break;
  case 'metal':m.metalness=1;m.roughness=.2;m.clearcoat=0;m.envMapIntensity=1.3;break;
  case 'satin':m.metalness=.55;m.roughness=.46;m.clearcoat=0;break;
  case 'gloss':m.metalness=0;m.roughness=.16;m.clearcoat=.7;m.clearcoatRoughness=.1;break;
  case 'matte':m.metalness=0;m.roughness=.9;m.clearcoat=0;break;
  case 'flex':m.metalness=.1;m.roughness=.42;m.clearcoat=.4;m.clearcoatRoughness=.3;break;
  default:break;
 }
 return m;
}

/** The radius of the eased edges on a box: real parts catch the light along their edges. A part that names its
 *  own corner radius (a phone's rounded frame) keeps it.
 *  @param {number[]} size @param {number|undefined} round */
export function easedRadius(size,round){
 const small=Math.min(...size);
 if((round??0)>.2)return Math.min(round,small/2-.001);
 return Math.min(.9,small*.16);
}
