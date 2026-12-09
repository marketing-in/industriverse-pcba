// npm run dev: the whole site on this computer in one command — the API (server.mjs: sign-in, suppliers and the
// Lab's agent at /teardown/api, port API_PORT, default 5174) and the Vite dev server (port DEV_PORT, default
// 5173, which proxies /api and /teardown/api to it). If an API is already listening (npm run server in another
// terminal), it is used as it is. Ctrl C stops both. npm run dev:web starts the site alone.
import {spawn} from 'node:child_process';
import net from 'node:net';
import {existsSync} from 'node:fs';

const API_PORT=Number(process.env.API_PORT||process.env.PORT)||5174;
const root=new URL('..',import.meta.url).pathname;
const listening=port=>new Promise(done=>{const s=net.connect({host:'127.0.0.1',port},()=>{s.destroy();done(true)});s.on('error',()=>done(false));s.setTimeout(800,()=>{s.destroy();done(false)})});
const children=[];
const run=(name,cmd,args)=>{const c=spawn(cmd,args,{cwd:root,stdio:'inherit',env:{...process.env,API_PORT:String(API_PORT)}});children.push(c);
 c.on('exit',code=>{if(code&&code!==130&&code!==143)console.error(`[dev] ${name} stopped (exit ${code}).`)});return c};

if(await listening(API_PORT))console.log(`[dev] An API is already running on port ${API_PORT}; using it.`);
else{const args=existsSync(new URL('../.env',import.meta.url))?['--env-file=.env','server.mjs']:['server.mjs'];run('API','node',args)}
const vite=run('site','npx',['vite','--host','127.0.0.1']);
const stop=()=>{for(const c of children)if(!c.killed)c.kill('SIGTERM');setTimeout(()=>process.exit(0),300)};
process.on('SIGINT',stop);process.on('SIGTERM',stop);
vite.on('exit',code=>{for(const c of children)if(c!==vite&&!c.killed)c.kill('SIGTERM');process.exit(code||0)});
