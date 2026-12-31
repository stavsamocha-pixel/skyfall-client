'use strict';
// Makes the downloads in dist: node build.cjs [win|mac]   (nothing = both). GitHub does it for a release (.github/workflows/release.yml).
// Needs npm ci, and for win: makensis (apt install nsis); for mac on Linux: zip and rcodesign (cargo install apple-codesign --locked).
const {execFile}=require('node:child_process'),{promisify}=require('node:util'),fs=require('node:fs'),path=require('node:path');
const run=promisify(execFile),D=path.join(__dirname,'dist'),{version}=require('./package.json');
const sh=(cmd,args,o={})=>run(cmd,args,{cwd:__dirname,maxBuffer:1<<26,...o});
const pack=(...a)=>sh(process.execPath,[path.join(__dirname,'node_modules/electron-builder/cli.js'),...a,'--dir','--publish','never']);
async function win(){
  await pack('--win','--x64','-c.directories.output=dist/win');
  const ico=fs.readdirSync(path.join(D,'win/.icon-ico')).find(f=>f.endsWith('.ico'));
  await sh('makensis',['-V2',`-DVERSION=${version}`,`-DICO=${path.join(D,'win/.icon-ico',ico)}`,`-DAPP=${path.join(D,'win/win-unpacked')}`,`-DOUT=${path.join(D,'Skyfall-Windows.exe')}`,'build/installer.nsi'])}
async function mac(){
  await pack('--mac','--arm64','--x64','-c.directories.output=dist/mac');
  await Promise.all([['mac-arm64','Skyfall-Mac.zip'],['mac','Skyfall-Mac-Intel.zip']].map(async([dir,out])=>{
    const at=path.join(D,'mac',dir);
    // no Apple account: an ad-hoc signature, without which Apple's own chips refuse to start it
    if(process.platform==='darwin'){await sh('codesign',['--force','--deep','--sign','-',path.join(at,'Skyfall.app')]);await sh('ditto',['-ck','--keepParent','Skyfall.app',path.join(D,out)],{cwd:at})}
    else{await sh('rcodesign',['sign',path.join(at,'Skyfall.app')]);await sh('zip',['-qry',path.join(D,out),'Skyfall.app'],{cwd:at})}}))}
(async()=>{const only=process.argv[2];fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D);await Promise.all([only!=='mac'&&win(),only!=='win'&&mac()]);
  for(const f of fs.readdirSync(D))if(/\.(exe|zip)$/.test(f))console.log(f,Math.round(fs.statSync(path.join(D,f)).size/1e6)+' MB')})().catch(e=>{console.error(e.stderr||e.stdout||e);process.exit(1)});
