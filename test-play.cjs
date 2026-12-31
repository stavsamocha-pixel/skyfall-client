'use strict';
// Takes a new hero into the game in the real program and tries what Version 221 brought: the wide sidebars and the text window's grip.
// xvfb-run -a -s "-screen 0 1920x1080x24" node client/test-play.cjs [picture folder]   (about 40 s, most of it building the world)
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {_electron}=require('playwright'),{createServer}=require('../server/server.cjs');
const pics=process.argv[2],tmp=fs.mkdtempSync(path.join(os.tmpdir(),'skyfall-play-'));
(async()=>{
  const S=createServer({dataDir:path.join(tmp,'server')});S.warm();await new Promise(r=>S.server.listen(0,'127.0.0.1',r));
  const app=await _electron.launch({executablePath:require('electron'),args:[...(process.getuid&&process.getuid()===0?['--no-sandbox']:[]),path.join(__dirname,'main.cjs')],env:{...process.env,SKYFALL_URL:`http://127.0.0.1:${S.server.address().port}/`,SKYFALL_DATA:path.join(tmp,'user')}});
  const size=(width,height)=>app.evaluate(({BrowserWindow},b)=>{const w=BrowserWindow.getAllWindows()[0];w.setFullScreen(false);w.setBounds({x:0,y:0,...b})},{width,height}).then(()=>page.waitForTimeout(700));
  const page=await app.firstWindow();await page.waitForSelector('#clientQuit3',{state:'visible',timeout:60000});await size(1912,1076);
  await page.click('#acctTabUp');await page.fill('#acctUser','tester');await page.fill('#acctPass','a-long-password');await page.click('#acctGo');await page.waitForSelector('#acctModal',{state:'hidden'});
  if(await page.isVisible('#homeScreen'))await page.click('#homeLogin');
  await page.locator('#startModal .voc').first().click();await page.fill('#charName','Probe');await page.click('#startBtn');
  await page.waitForTimeout(3000);if(await page.isVisible('#prologueSkip'))await page.click('#prologueSkip');await page.waitForTimeout(5000);
  const at=()=>page.evaluate(()=>Object.fromEntries([['log','#log'],['view','.view'],['grip','#logGrip'],['right','.side:not(.side-left)'],['left','#sideLeft'],['chat','#chatForm']].map(([k,s])=>{const r=document.querySelector(s).getBoundingClientRect();return[k,{x:r.left,y:r.top,w:r.width,h:r.height,b:r.bottom}]}).concat([['H',innerHeight],['W',document.querySelector('.app').clientWidth]])));
  const pull=async(from,to)=>{const g=(await at()).grip,x=g.x+g.w/2,y=g.y+4;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,(y+to)/2,{steps:4});await page.mouse.move(x,to,{steps:4});await page.mouse.up();await page.waitForTimeout(300)};
  const shot=async n=>{if(pics)await page.screenshot({path:path.join(pics,n)})};
  let a=await at();assert.equal(Math.round(a.right.w),Math.round(a.W*.129));assert.equal(a.left.w,a.right.w);assert.equal(a.log.h,62);await shot('play.png');
  const y=a.grip.y;await pull(0,y+4-170);let b=await at();assert.equal(b.log.h,232);assert.equal(b.view.h,a.view.h-170);assert.equal(b.chat.b,a.chat.b);await shot('play-text.png');
  await pull(0,2);b=await at();assert(b.view.h>=259&&b.view.h<=262,'the game keeps its room');
  await size(1000,620);b=await at();assert(b.view.h>=259,'also when the window gets smaller');assert(b.chat.b<=b.H);assert.equal(b.right.w,168);
  await size(1912,1076);b=await at();assert(b.log.h>600,'a bigger window gives the lines back');
  await page.mouse.dblclick(b.grip.x+b.grip.w/2,b.grip.y+4);b=await at();assert.equal(b.log.h,62);
  await pull(0,b.grip.y-60);const h=(await at()).log.h;await page.reload();await page.waitForSelector('#homeLogin');assert.equal(await page.evaluate(()=>+localStorage.getItem('ember.log')),h,'kept for the next time');
  await app.close();S.stop();fs.rmSync(tmp,{recursive:true,force:true});console.log('client play ok');process.exit(0)
})().catch(e=>{console.error(e);process.exit(1)});
