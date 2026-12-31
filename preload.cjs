'use strict';
// What the program adds to the game's own page: Quit on the home screen and the log in window, Full screen, Quit and the program's version in Settings.
// It uses the page's own buttons and labels, so they look like the rest. A place that is missing is skipped.
const {ipcRenderer}=require('electron');
const button=(id,text,fn)=>{const b=document.createElement('button');b.type='button';b.id=id;b.textContent=text;b.addEventListener('click',fn);return b};
const quit=()=>ipcRenderer.send('quit');
window.addEventListener('DOMContentLoaded',()=>{
  const again=document.getElementById('clientRetry');
  if(again){again.addEventListener('click',()=>ipcRenderer.send('retry'));document.getElementById('clientLeave').addEventListener('click',quit);return}
  const credits=document.getElementById('homeCredits');
  if(credits)[...credits.parentElement.querySelectorAll('button')].at(-1).after(button('clientQuit','Quit',quit));
  const go=document.getElementById('acctGo');   // the log in window covers the home screen, so it has its own way out
  if(go){const b=button('clientQuit3','Quit',quit);b.className='btn';b.style.marginRight='auto';go.before(b)}
  const keys=document.getElementById('controlSettings');   // first in Settings: the list of keys below it is long
  if(keys){
    const row=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.id='clientFull';
    row.append(box,' Full screen (F11)');keys.before(row);
    box.addEventListener('change',()=>ipcRenderer.send('full',box.checked));
    ipcRenderer.on('full',(e,on)=>{box.checked=on});
    ipcRenderer.invoke('full?').then(on=>{box.checked=on});
    const ver=document.createElement('p');ver.id='clientVersion';ver.style.margin='6px 0';
    const say=u=>{ver.textContent=`Program version ${u.have}.`+(!u.version?'':u.ready?` Version ${u.version} is ready: quit and start Skyfall again.`:` Version ${u.version} is out: download it from the website.`)};
    ipcRenderer.on('update',(e,u)=>say(u));ipcRenderer.invoke('update?').then(say);
    row.after(button('clientQuit2','Quit Skyfall',quit),ver)}
});
