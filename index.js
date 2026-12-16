// FOXY BOT loader - downloads the current FOXY BOT build from the FOXY
// gateway and runs it in-process. No license key needed: just pair, set
// SESSION_ID (+ OWNER_NUMBER) and deploy.
import {createHash} from 'node:crypto';import {execFile} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';import AdmZip from 'adm-zip';
const R=path.dirname(fileURLToPath(import.meta.url));
const NEST=['.foxy','a1','b2','c3','d4','e5','f6','g7','h8','i9','j0','k1','l2','m3','n4','o5','p6','q7','r8','s9','t0','u1','v2','w3','x4','y5','z6','a7','b8','c9','main'];
const M=path.join(R,...NEST),D=path.join(R,'.foxy-data');
const PRESERVE=['mysettings.json','blocked_users.json','group.json','data','session','sessions','auth','database.db','bot.db','.env'];
const fail=m=>{console.error('[foxy-loader] '+m);process.exit(1);};
// Load a local .env (if any) without overriding real environment variables.
try{for(const line of fs.readFileSync(path.join(R,'.env'),'utf8').split(/\r?\n/)){const m=line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);if(m&&!(m[1] in process.env))process.env[m[1]]=m[2].replace(/^["']|["']$/g,'');}}catch{}
if(!process.env.SESSION_ID)fail('SESSION_ID is not set. Pair your number at https://foxy.pairsite.space, then set SESSION_ID (and OWNER_NUMBER) in your host environment/config vars and redeploy.');
const _p=["AAAAAAAhNg8lDjpp", "B10fODoNSgpeIBwo", "HkUzRitYADtmGwUn", "IF0gRx1hKQMfJlot"],_k='foxy-loader-v2';
const _d=()=>{const b=Buffer.from(_p.join(''),'base64');return [...b].map((c,i)=>String.fromCharCode(c^_k.charCodeAt(i%_k.length))).join('');};
const GW=(process.env.FOXY_GATEWAY_URL||'https://deploy.litfoxy.space').replace(/\/+$/,'');
const KEY=process.env.FOXY_DOWNLOAD_KEY||_d();
async function download(){let r;try{r=await fetch(GW+'/download',{headers:{authorization:'Bearer '+KEY,accept:'application/zip','user-agent':'foxy-bot-loader/2.0'},redirect:'follow'});}catch{fail('Could not reach the FOXY gateway at '+GW+'. Try again shortly.');}
if(r.status===401||r.status===403)fail('Gateway rejected the download key. Redeploy the latest loader from https://github.com/littlefoxy067/foxy-bot-loader');
if(!r.ok)fail('Gateway returned HTTP '+r.status+'. The bot was not downloaded; try again shortly.');
const buf=Buffer.from(await r.arrayBuffer()),exp=r.headers.get('x-foxy-sha256');
if(exp&&createHash('sha256').update(buf).digest('hex')!==exp.toLowerCase())fail('Downloaded file failed its integrity check (sha256 mismatch). Not running it; try redeploying.');
return buf;}
function extract(buf){let zip;try{zip=new AdmZip(buf);}catch{fail('Downloaded file is not a valid zip. Try redeploying.');}
const entries=zip.getEntries().filter(e=>!e.isDirectory);if(!entries.length)fail('Downloaded zip was empty. Try redeploying.');
const first=entries[0].entryName,slash=first.indexOf('/');
const prefix=slash>0&&entries.every(e=>e.entryName.startsWith(first.slice(0,slash+1)))?first.slice(0,slash+1):'';
// Preserve runtime data from the previous install across updates.
fs.mkdirSync(D,{recursive:true});
for(const n of PRESERVE){const s=path.join(M,n);if(fs.existsSync(s))fs.cpSync(s,path.join(D,n),{recursive:true,force:true});}
fs.rmSync(M,{recursive:true,force:true});fs.mkdirSync(M,{recursive:true});
for(const e of entries){const rel=e.entryName.slice(prefix.length);if(!rel)continue;
const dest=path.resolve(M,rel);if(!dest.startsWith(M+path.sep))continue; // zip-slip guard
fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,e.getData());}
let hadEnv=false;
for(const n of PRESERVE){const s=path.join(D,n);if(fs.existsSync(s)){fs.cpSync(s,path.join(M,n),{recursive:true,force:true});if(n==='.env')hadEnv=true;}}
// Copy the deployer's .env in, unless preserved data already provided one.
const rootEnv=path.join(R,'.env');
if(!hadEnv&&fs.existsSync(rootEnv))fs.copyFileSync(rootEnv,path.join(M,'.env'));
if(!fs.existsSync(path.join(M,'index.js')))fail('Downloaded build has no index.js. Contact FOXY tech.');}
// --- Missing-dependency install -------------------------------------------
// Panels run `npm install` against the LOADER's package.json, but the bot
// resolves node_modules upward from the extracted build to the panel root.
// Any bot dependency the loader does not declare (e.g. wolfbtns) is therefore
// missing at boot. Detect those and install ONLY the missing packages, with
// low-memory flags, into the extracted build. Failure never blocks startup:
// optional bot features fall back to plain text.
const NATIVE_PKGS=new Set(['better-sqlite3','canvas','sharp','ffmpeg-static','protobufjs','wolfsocket','node-webpmux','@discordjs/opus','sodium-native','bufferutil','utf-8-validate']);
function installedVersion(name){
  // Node resolution from the build dir upward, stopping after the loader root.
  let dir=M;
  while(true){
    const p=path.join(dir,'node_modules',...name.split('/'),'package.json');
    try{return JSON.parse(fs.readFileSync(p,'utf8')).version||'0.0.0';}catch{}
    if(dir===R)break;
    const up=path.dirname(dir);if(up===dir)break;dir=up;
  }
  return null;
}
function missingDeps(){
  let pkg;try{pkg=JSON.parse(fs.readFileSync(path.join(M,'package.json'),'utf8'));}catch{return[];}
  const want={...(pkg.dependencies||{}),...(pkg.optionalDependencies||{})};
  const out=[];
  for(const[name,spec]of Object.entries(want)){
    if(!/^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/.test(name))continue;
    if(typeof spec!=='string'||/^(file:|link:|workspace:|git\+|github:|https?:)/.test(spec))continue;
    const have=installedVersion(name);
    // Present is fine for ranges; an exact pin must match exactly.
    if(have&&(!/^\d+\.\d+\.\d+/.test(spec)||have===spec))continue;
    out.push({name,spec});
  }
  return out;
}
function installMissing(missing){
  return new Promise(resolve=>{
    const targets=missing.map(d=>d.name+'@'+d.spec);
    const args=['install','--no-save','--package-lock=false','--omit=dev','--no-audit','--no-fund','--prefer-offline','--progress=false','--maxsockets='+(missing.length>3?'8':'2'),'--loglevel=error'];
    // Skip install scripts unless a native package actually needs them.
    if(!missing.some(d=>NATIVE_PKGS.has(d.name)))args.push('--ignore-scripts');
    args.push(...targets);
    console.log('[foxy-loader] Installing missing bot dependencies: '+targets.join(', '));
    const env={...process.env,FOXY_LOADER:'1',NODE_OPTIONS:((process.env.NODE_OPTIONS||'')+' --max-old-space-size=256').trim()};
    const npm=process.platform==='win32'?'npm.cmd':'npm';
    execFile(npm,args,{cwd:M,env,timeout:5*60*1000,maxBuffer:4*1024*1024},(err,stdout,stderr)=>{
      if(err){
        const detail=String(stderr||stdout||err.message||'').trim().split(/\r?\n/).slice(-5).join('\n');
        console.error('[foxy-loader] Dependency install failed ('+(err.killed?'timed out/killed, likely low memory':err.message)+'). Starting FOXY BOT anyway; optional features may fall back.'+(detail?'\n'+detail:''));
      }else console.log('[foxy-loader] Missing dependencies installed.');
      resolve();
    });
  });
}
console.log('[foxy-loader] Downloading the latest FOXY BOT build...');
extract(await download());
process.env.FOXY_LOADER='1';
const missing=missingDeps();
if(missing.length)await installMissing(missing);
console.log('[foxy-loader] Starting FOXY BOT...');
process.chdir(M);
const mod=await import(pathToFileURL(path.join(M,'index.js')).href);
if(typeof mod.default==='function')await mod.default();
