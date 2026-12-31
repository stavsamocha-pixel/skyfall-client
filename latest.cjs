'use strict';
// node latest.cjs <folder with the downloads>: writes latest.json there, which every installed program asks for (updater.cjs).
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{NAMES}=require('./updater.cjs'),dir=process.argv[2],files={};
for(const n of new Set(Object.values(NAMES))){const b=fs.readFileSync(path.join(dir,n));files[n]={size:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')}}
fs.writeFileSync(path.join(dir,'latest.json'),JSON.stringify({version:require('./package.json').version,files},null,1)+'\n');
