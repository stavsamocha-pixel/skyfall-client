'use strict';
// Makes the program's icons from the game's own icon, without the bits of its neighbour letter at the left edge.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
(async()=>{const src='data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'../../server/icons/icon-512.png')).toString('base64');
  const b=await chromium.launch(),p=await b.newPage();
  const make=mac=>p.evaluate(async([src,mac])=>{const im=new Image();im.src=src;await im.decode();
    const c=document.createElement('canvas'),N=mac?1024:512;c.width=c.height=N;const x=c.getContext('2d');
    const o=document.createElement('canvas');o.width=o.height=512;const y=o.getContext('2d');y.drawImage(im,0,0);
    const d=y.getImageData(5,5,1,1).data;y.fillStyle=`rgb(${d[0]},${d[1]},${d[2]})`;y.fillRect(50,185,62,180);
    if(mac){x.beginPath();x.roundRect(100,100,824,824,185);x.clip();x.drawImage(o,100,100,824,824)}else x.drawImage(o,0,0);
    return c.toDataURL('image/png').split(',')[1]},[src,mac]);
  for(const[n,mac]of[['icon-win.png',0],['icon-mac.png',1]])fs.writeFileSync(path.join(__dirname,n),Buffer.from(await make(mac),'base64'));
  await b.close()})();
