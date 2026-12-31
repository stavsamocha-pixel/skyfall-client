'use strict';
// The Skyfall program: a window that plays the live game. It holds no rules and no copy of the game,
// so a new version of the game needs no new download. See notes/client.md.
const {app,BrowserWindow,Menu,ipcMain,shell,session,net}=require('electron');
const fs=require('node:fs'),path=require('node:path'),{execFile,spawn}=require('node:child_process'),{promisify}=require('node:util');
const updater=require('./updater.cjs');

const LIVE='https://ember-production-7f492ee9.up.railway.app/';
// Only a developer's copy may play another server (tests, a server on this computer); an installed one never does.
const HOME=!app.isPackaged&&process.env.SKYFALL_URL||LIVE,ORIGIN=new URL(HOME).origin;
const OFFLINE=path.join(__dirname,'offline.html');
const MAC=process.platform==='darwin';
if(!app.isPackaged&&process.env.SKYFALL_DATA)app.setPath('userData',process.env.SKYFALL_DATA);

let win=null;
const prefsFile=()=>path.join(app.getPath('userData'),'client.json');
const readPrefs=()=>{try{const p=JSON.parse(fs.readFileSync(prefsFile(),'utf8'));return p&&typeof p==='object'?p:{}}catch(e){return {}}};
const writePrefs=p=>{try{fs.writeFileSync(prefsFile(),JSON.stringify(p))}catch(e){}};
let prefs={};

const isFull=()=>!!win&&win.isFullScreen();
const setFull=on=>{if(win)win.setFullScreen(!!on)};
const tellFull=()=>{const full=isFull();prefs.full=full;writePrefs(prefs);if(win)win.webContents.send('full',full)};
const play=()=>{if(win)win.loadURL(HOME).catch(()=>{})};              // a failure is handled by did-fail-load
const offline=()=>{if(win)win.loadFile(OFFLINE).catch(()=>{})};
const outside=url=>{try{if(new URL(url).protocol==='https:')shell.openExternal(url)}catch(e){}};
const ours=url=>{try{return new URL(url).origin===ORIGIN}catch(e){return false}};

// ---- the program's own updates (updater.cjs) ----
const WIN=process.platform==='win32',updateDir=()=>path.join(app.getPath('userData'),'update');
let update=null;                                                     // null, or {version, ready}
const tellUpdate=()=>{if(win)win.webContents.send('update',{have:app.getVersion(),...update})};
const unpackMac=async(zip,dir)=>{const run=promisify(execFile),at=path.join(dir,'new','Skyfall.app');
  await run('/usr/bin/ditto',['-xk',zip,path.join(dir,'new')]);await run('/usr/bin/codesign',['--verify','--deep',at]);fs.rmSync(zip,{force:true});return at};
async function lookForUpdate(){
  if(!app.isPackaged||!(MAC||WIN))return;
  try{update=await updater.look({dir:updateDir(),version:app.getVersion(),key:process.platform+'-'+process.arch,fetch:(u,o)=>net.fetch(u,o),unpack:MAC?unpackMac:null})}catch(e){console.error('update',e)}
  tellUpdate()}
// true: a new version is taking over and this copy closes
function putUpdate(){
  if(!app.isPackaged||!(MAC||WIN))return false;
  return updater.install({dir:updateDir(),version:app.getVersion(),put:(at,dir)=>{
    if(WIN){spawn(at,[],{detached:true,stdio:'ignore'}).unref();return true}    // the installer shows its bar and starts the game again
    const bundle=path.resolve(process.execPath,'../../..');if(!updater.swapMac(bundle,at,dir))return false;
    app.relaunch();return true}})}

function menu(){
  // On Windows the bar stays hidden, but its keys work. No key closes the window by accident: Ctrl+W is "turn north" in the game.
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(MAC?[{label:'Skyfall',submenu:[{role:'hide'},{role:'hideOthers'},{role:'unhide'},{role:'minimize'},{type:'separator'},{role:'quit'}]}]:[]),
    {label:'Edit',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
    {label:'View',submenu:[
      {label:'Full Screen',accelerator:MAC?'Ctrl+Cmd+F':'F11',click:()=>setFull(!isFull())},
      ...(MAC?[{label:'Full Screen',accelerator:'F11',visible:false,acceleratorWorksWhenHidden:true,click:()=>setFull(!isFull())}]:[]),
      {type:'separator'},{role:'zoomIn'},{role:'zoomOut'},{role:'resetZoom'},{type:'separator'},
      {label:'Reload Game',accelerator:'F5',click:play}]}]))}

// The game asks for this name: the sidebars start wider in the program (Version 221 in emberhold.html).
app.userAgentFallback=app.userAgentFallback.replace(/ (skyfall[^ ]*|Electron)\/\S+/gi,'')+' Skyfall/'+app.getVersion();

function open(){
  win=new BrowserWindow({width:1440,height:900,minWidth:960,minHeight:600,backgroundColor:'#080d15',title:'Skyfall',show:false,
    fullscreen:prefs.full!==false,fullscreenable:true,
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,spellcheck:false}});
  if(!MAC)win.setMenuBarVisibility(false);
  win.once('ready-to-show',()=>win.show());
  win.on('enter-full-screen',tellFull);win.on('leave-full-screen',tellFull);
  win.on('closed',()=>{win=null});
  const w=win.webContents;
  w.setWindowOpenHandler(({url})=>{outside(url);return {action:'deny'}});
  w.on('will-navigate',e=>{if(!ours(e.url)){e.preventDefault();outside(e.url)}});
  w.on('did-fail-load',(e,code,text,url,main)=>{if(main&&code!==-3&&ours(url))offline()});   // -3: another load took its place
  w.on('did-navigate',(e,url,status)=>{if(ours(url)&&status>=500)offline()});                 // the server is starting again
  w.on('render-process-gone',(e,d)=>{if(d.reason!=='clean-exit')offline()});
  play()}

// Two copies would log the same player in twice, and the second would throw the first out.
if(!app.requestSingleInstanceLock())app.quit();
else{
  app.on('second-instance',()=>{if(!win)return;if(win.isMinimized())win.restore();win.focus()});
  app.whenReady().then(()=>{
    if(putUpdate())return app.exit(0);
    prefs=readPrefs();menu();
    const may=new Set(['fullscreen','clipboard-sanitized-write']);
    session.defaultSession.setPermissionRequestHandler((w,what,done)=>done(may.has(what)));
    session.defaultSession.setPermissionCheckHandler((w,what)=>may.has(what));
    ipcMain.handle('full?',()=>isFull());
    ipcMain.handle('update?',()=>({have:app.getVersion(),...update}));
    ipcMain.on('full',(e,on)=>setFull(on===true));
    ipcMain.on('retry',play);
    ipcMain.on('quit',()=>app.quit());
    open();
    setTimeout(lookForUpdate,8000);setInterval(lookForUpdate,6*3600000);
    app.on('activate',()=>{if(!win)open()})});
  app.on('window-all-closed',()=>app.quit())}
