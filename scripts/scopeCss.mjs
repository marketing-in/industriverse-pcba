// The Teardown Lab's stylesheet (src/teardown/*.css) was written for a page of its own: it styles :root,
// html, body and bare elements, names its own CSS variables and keyframes, and sizes in rem against a
// 16 px root. Inside Industriverse I to M (root 14 px, its own element styles) every rule is scoped to the
// Lab's wrapper (.td-app), :root / html / body become that wrapper, keyframes are renamed td-*, rem becomes
// a multiple of --td-rem (16 px), and the element types the site styles globally start from the browser's
// defaults inside the Lab, as they did on its own page. The Lab's class names that the site also uses are
// prefixed td- in its source. Run by vite.config.js on those files.
import postcss from 'postcss';

export const SCOPE='.td-app';
const ROOTS=/^(?::root|html|body)(?=$|[\s[:.#>+~])/;

export function scopeSelector(selector,scope=SCOPE){
 const s=selector.trim();
 if(!s)return s;
 if(s.startsWith(scope))return s;
 if(ROOTS.test(s))return s.replace(ROOTS,scope).replace(new RegExp('^('+scope.replace('.','\\.')+')\\s+(?:html|body)\\b'),'$1');
 return `${scope} ${s}`;
}

// The element types src/style.css styles without a class. Inside the Lab they revert to the browser's
// defaults; the Lab's own rules (more specific) then apply as on its own page.
export const SITE_ELEMENTS='button,input,select,textarea,a,h1,h2,h3,h4,p,small,strong,b,label,main,table,tr,th,td,kbd,dialog,code';
const REM=/(-?(?:\d+\.?\d*|\.\d+))rem\b/g;

export function scopeCss(css,{scope=SCOPE,prefix='td-',from,reset=true}={}){
 const root=postcss.parse(css,{from});
 root.walkDecls(d=>{if(REM.test(d.value)){REM.lastIndex=0;d.value=d.value.replace(REM,(_,n)=>`calc(${n} * var(--td-rem))`)}REM.lastIndex=0});
 const names=new Set();
 root.walkAtRules(/keyframes$/i,at=>{names.add(at.params.trim());at.params=prefix+at.params.trim()});
 root.walkRules(rule=>{
  if(rule.parent?.type==='atrule'&&/keyframes$/i.test(rule.parent.name))return;
  rule.selectors=rule.selectors.map(s=>scopeSelector(s,scope));
 });
 if(names.size)root.walkDecls(/^animation(-name)?$/i,d=>{d.value=d.value.replace(/[A-Za-z_][\w-]*/g,w=>names.has(w)?prefix+w:w)});
 if(reset)root.prepend(postcss.parse(`${scope}{--td-rem:16px;font-size:16px}\n${scope} :where(${SITE_ELEMENTS}){all:revert}`));
 return root.toString();
}
