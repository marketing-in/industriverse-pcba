import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {cpSync,createReadStream,existsSync,statSync} from 'node:fs';
import {join,normalize,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {scopeCss} from './scripts/scopeCss.mjs';
// Ports come from plain (non-VITE_) environment variables read here in Node only; nothing is exposed to the client.
// DEV_PORT: the dev server (default 5173). API_PORT: where npm run server listens (default 5174).
// strictPort stops Vite from silently moving onto the API port when DEV_PORT is taken.
const DEV_PORT=Number(process.env.DEV_PORT)||5173,API_PORT=Number(process.env.API_PORT)||5174;
// The Teardown line's packs live in docs/teardowns and are served at /teardowns/: straight from the folder
// while developing, copied into dist/teardowns by the build.
const PACKS=new URL('./docs/teardowns/',import.meta.url).pathname;
const TYPES={'.json':'application/json','.pdf':'application/pdf','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.csv':'text/csv; charset=utf-8','.tsv':'text/tab-separated-values; charset=utf-8'};
const teardownPacks=()=>({name:'teardown-packs',
 configureServer(server){server.middlewares.use('/teardowns',(req,res,next)=>{let rel;try{rel=normalize(decodeURIComponent((req.url||'/').split('?')[0])).replace(/^(\.\.[/\\])+/,'')}catch{return next()}
  const file=join(PACKS,rel);if(!file.startsWith(PACKS)||!existsSync(file)||!statSync(file).isFile())return next();
  res.setHeader('Content-Type',TYPES[extname(file).toLowerCase()]||'application/octet-stream');createReadStream(file).pipe(res)})},
 writeBundle(opts){if(existsSync(PACKS))cpSync(PACKS,join(opts.dir||'dist','teardowns'),{recursive:true,filter:f=>!/\.DS_Store$/.test(f)})}});
// The Teardown Lab's stylesheet is scoped to its wrapper (.td-app) before Vite reads it: see scripts/scopeCss.mjs.
const LAB_CSS=/[/\\]src[/\\]teardown[/\\].*\.css$/;
const labCss=()=>({name:'teardown-lab-css',enforce:'pre',transform(code,id){const file=id.split('?')[0];return LAB_CSS.test(file)?{code:scopeCss(code,{from:file}),map:null}:null}});
// '@/…' is src/…, as in a shadcn project: components copied from shadcn or 21st.dev live in src/components/ui and
// import each other as '@/components/ui/…'.
export default defineConfig({plugins:[react(),teardownPacks(),labCss()],
 resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},
 optimizeDeps:{entries:['index.html']},
 server:{host:'127.0.0.1',port:DEV_PORT,strictPort:true,watch:{ignored:['**/docs/**','**/data/**']},
  proxy:{'/api':'http://127.0.0.1:'+API_PORT,'/teardown/api':'http://127.0.0.1:'+API_PORT}},
 build:{chunkSizeWarningLimit:1600}});
