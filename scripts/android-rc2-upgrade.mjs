import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';

const app='com.fep.editorpro';
const adb=(...args)=>execFileSync('adb',args,{encoding:'utf8',timeout:90_000}).trim();
const previous=process.env.FEP_PREVIOUS_APK;
if(!previous)throw Error('Missing FEP_PREVIOUS_APK');

async function openEditor(){
 adb('shell','am','start','-W','-n',app+'/.MainActivity');
 for(let attempt=0;attempt<45;attempt++){
  const pid=adb('shell','pidof',app).split(/\s+/)[0];
  const channel='webview_devtools_remote_'+pid;
  if(adb('shell','cat','/proc/net/unix').includes('@'+channel)){
   const port=adb('forward','tcp:0','localabstract:'+channel);
   const endpoint='http://127.0.0.1:'+port;
   try{
    const targets=await fetch(endpoint+'/json/list').then(response=>response.json());
    if(targets.some(target=>target.type==='page')){
     const browser=await chromium.connectOverCDP(endpoint,{timeout:5000});
     return {browser,port,page:browser.contexts()[0].pages()[0]};
    }
   }catch(error){
    if(attempt===44)throw error;
   }
   adb('forward','--remove','tcp:'+port);
  }
  await delay(1000);
 }
 throw Error('Android WebView did not become available');
}

async function readProjects({create=false}={}){
 const {browser,port,page}=await openEditor();
 try{
  await page.waitForFunction(()=>window.FEP_NATIVE?.isNative&&window.__fepBoot?.stages.storage.state==='ready',{},{timeout:60_000});
  return await page.evaluate(async create=>{
   const build=document.querySelector('meta[name=fep-build]').content;
   const {openProjectLibrary}=await import('./src/projects.js?v='+build);
   const library=await openProjectLibrary();
   try{
    if(create){
     const original=await library.get(await library.active());
     await library.create(original.document,'Conservar al actualizar RC2');
    }
    const projects=await Promise.all((await library.list()).map(async({id,name})=>({id,name,digest:(await library.get(id)).digest})));
    return {projects,release:window.__fepBoot.report().release};
   }finally{library.close()}
  },create);
 }finally{
  await browser.close();
  adb('forward','--remove','tcp:'+port);
 }
}

assert.match(adb('install',previous),/Success/);
const before=await readProjects({create:true});
assert(before.projects.some(project=>project.name==='Conservar al actualizar RC2'));
adb('shell','am','force-stop',app);
assert.match(adb('install','-r','android/app/build/outputs/apk/debug/app-debug.apk'),/Success/);
const after=await readProjects();
assert.equal(after.release,'0.9.11-premium-rc2');
assert.deepEqual(after.projects,before.projects);
console.log(JSON.stringify({result:'PASS Android adb install -r',previous:before.release,current:after.release,unchangedProjects:after.projects.length}));
