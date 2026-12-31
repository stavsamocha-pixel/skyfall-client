'use strict';
// Runs the program against a server of its own: node test.cjs [picture folder]. On Linux without a screen: xvfb-run -a node test.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {_electron}=require('playwright');
const {createServer}=require('../server/server.cjs');
const pics=process.argv[2],tmp=fs.mkdtempSync(path.join(os.tmpdir(),'skyfall-client-'));
const wait=async(what,fn)=>{for(let i=0;i<150;i++){try{if(await fn())return}catch(e){}await new Promise(r=>setTimeout(r,100))}assert.fail('Timed out: '+what)};
(async()=>{
  const S=createServer({dataDir:path.join(tmp,'server')});S.stop();   // its world is not needed: the page, accounts and settings are
  let down=false;const H=http.createServer((q,r)=>{if(down){r.writeHead(502);return r.end('starting')}S.server.emit('request',q,r)});
  H.on('upgrade',(q,s,h)=>S.server.emit('upgrade',q,s,h));
  await new Promise(r=>H.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${H.address().port}/`;
  const start=()=>_electron.launch({executablePath:require('electron'),args:[...(process.getuid&&process.getuid()===0?['--no-sandbox']:[]),path.join(__dirname,'main.cjs')],env:{...process.env,SKYFALL_URL:url,SKYFALL_DATA:path.join(tmp,'user')}});
  const full=a=>a.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isFullScreen());
  const shot=async(p,n)=>{if(pics)await p.screenshot({path:path.join(pics,n)})};

  let app=await start(),page=await app.firstWindow();
  await page.waitForSelector('#clientQuit',{state:'attached'});await wait('starts in full screen',()=>full(app));
  assert.equal(await page.evaluate(()=>typeof require+typeof process),'undefinedundefined','the page cannot reach the computer');
  assert.equal(await page.locator('.home-menu button').last().textContent(),'Quit');
  await shot(page,'home.png');
  await page.click('#acctTabUp');await page.fill('#acctUser','tester');await page.fill('#acctPass','a-long-password');await page.click('#acctGo');
  await page.waitForSelector('#acctModal',{state:'hidden'});await shot(page,'heroes.png');   // a real account, over the real socket
  await page.click('#backHome');await page.click('#homeSettings');await wait('the box is ticked',()=>page.isChecked('#clientFull'));await shot(page,'settings.png');
  await page.locator('#clientFull').uncheck();await wait('the box leaves full screen',async()=>!await full(app));
  await app.evaluate(({Menu})=>Menu.getApplicationMenu().items.find(i=>i.label==='View').submenu.items[0].click());
  await wait('the F11 item brings it back',()=>full(app));await wait('the box follows',()=>page.isChecked('#clientFull'));
  await page.locator('#clientFull').uncheck();await wait('window again',async()=>!await full(app));
  
  await app.evaluate(({shell})=>{global.opened=[];shell.openExternal=async u=>{global.opened.push(u)}});
  await page.evaluate(()=>{window.open('https://example.com/a');window.open('file:///etc/passwd');location.href='https://example.com/b'});
  await wait('links open outside',async()=>(await app.evaluate(()=>global.opened)).length===2);
  assert.deepEqual(await app.evaluate(()=>global.opened),['https://example.com/a','https://example.com/b']);assert.equal(page.url(),url);
  assert.equal(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().length),1);

  down=true;await app.evaluate(({Menu})=>Menu.getApplicationMenu().items.find(i=>i.label==='View').submenu.items.at(-1).click());
  await page.waitForSelector('#clientRetry');await shot(page,'offline.png');
  down=false;await page.click('#clientRetry');await page.waitForSelector('#clientQuit',{state:'attached'});
  let gone=app.waitForEvent('close');page.evaluate(()=>document.getElementById('clientQuit').click()).catch(()=>{});await gone;

  app=await start();page=await app.firstWindow();await page.waitForSelector('#clientQuit',{state:'attached'});
  assert.equal(await full(app),false,'remembers the window');await page.waitForSelector('#homeScreen',{state:'visible'});await wait('still logged in',()=>page.evaluate(()=>document.getElementById('acctModal').hidden));
  await app.close();
  await new Promise(r=>{H.closeAllConnections();H.close(r)});
  app=await start();page=await app.firstWindow();await page.waitForSelector('#clientRetry');await app.close();   // no connection at all
  fs.rmSync(tmp,{recursive:true,force:true});console.log('client ok');process.exit(0)
})().catch(e=>{console.error(e);process.exit(1)});
