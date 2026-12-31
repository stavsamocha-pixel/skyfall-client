'use strict';
// Keeps the program itself new (the game needs none of this: it is always the live page). It asks the public downloads for
// latest.json, fetches a newer version in the background, checks it, and puts it in place at the next start, before the window
// opens. No Electron in here, so tests/client.cjs can run it. See notes/client.md.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {once}=require('node:events');
const REPO='https://github.com/stavsamocha-pixel/skyfall-client/releases';
const NAMES={'darwin-arm64':'Skyfall-Mac.zip','darwin-x64':'Skyfall-Mac-Intel.zip','win32-x64':'Skyfall-Windows.exe','win32-arm64':'Skyfall-Windows.exe'};
const TRIES=2,MAX=400e6,VERSION=/^\d{1,4}\.\d{1,4}\.\d{1,4}$/;

const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false};
const note=dir=>path.join(dir,'ready.json');
const readNote=dir=>{try{const r=JSON.parse(fs.readFileSync(note(dir),'utf8'));return r&&VERSION.test(r.version)?r:null}catch(e){return null}};
const clear=dir=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});

// → null (nothing newer) or {version, ready}; ready:false = it exists, but two tries to install it failed.
// Throws when something is wrong with the connection or the file: the next check tries again.
async function look({dir,version,key,repo=REPO,fetch,unpack}){
  const name=NAMES[key];if(!name)return null;
  const r=await fetch(repo+'/latest/download/latest.json',{cache:'no-store'});if(!r.ok)throw Error('latest.json: '+r.status);
  const L=await r.json(),f=L&&L.files&&L.files[name];
  if(!f||!VERSION.test(L.version)||!/^[0-9a-f]{64}$/.test(f.sha256)||!(f.size>0&&f.size<MAX))throw Error('latest.json makes no sense');
  if(!newer(L.version,version))return null;
  const have=readNote(dir);if(have&&have.version===L.version)return{version:L.version,ready:(have.tries||0)<TRIES};
  clear(dir);fs.mkdirSync(dir,{recursive:true});
  const file=path.join(dir,name),q=await fetch(`${repo}/download/v${L.version}/${name}`);if(!q.ok||!q.body)throw Error(name+': '+q.status);
  const hash=crypto.createHash('sha256'),out=fs.createWriteStream(file);let n=0;
  try{for await(const part of q.body){n+=part.length;if(n>f.size)break;hash.update(part);if(!out.write(part))await once(out,'drain')}}finally{out.end();await once(out,'close')}
  if(n!==f.size||hash.digest('hex')!==f.sha256){clear(dir);throw Error(name+' is damaged')}
  const at=unpack?await unpack(file,dir):file;
  fs.writeFileSync(note(dir),JSON.stringify({version:L.version,at,tries:0}));return{version:L.version,ready:true}}

// At the start. `put(at,dir)` puts the new version in place and returns true when this copy must close now.
function install({dir,version,put}){
  const r=readNote(dir);if(!r){return false}
  if(!newer(r.version,version)){clear(dir);return false}            // it worked
  if((r.tries||0)>=TRIES||!fs.existsSync(r.at))return false;
  r.tries=(r.tries||0)+1;fs.writeFileSync(note(dir),JSON.stringify(r));   // before the try: a crash in it counts too
  try{return put(r.at,dir)===true}catch(e){console.error('update',e);return false}}

// A Mac program is a folder: the new one takes the old one's place. If that fails, the old one goes back.
function swapMac(bundle,at,dir){
  if(!bundle.endsWith('.app')||bundle.includes('/AppTranslocation/'))return false;   // started from Downloads: macOS runs a read-only copy
  const old=path.join(dir,'old.app');fs.rmSync(old,{recursive:true,force:true});
  fs.renameSync(bundle,old);
  try{fs.renameSync(at,bundle)}catch(e){fs.renameSync(old,bundle);throw e}
  return true}
module.exports={look,install,swapMac,newer,NAMES,REPO};
