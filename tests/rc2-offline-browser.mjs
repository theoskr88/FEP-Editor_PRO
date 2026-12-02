import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright-core';

const archive=process.argv[2];
if(!archive)throw Error('Pass the Cloudflare Pages ZIP as the first argument');
const directory=await fs.mkdtemp(path.join(os.tmpdir(),'fep-rc2-offline-'));
const previous=path.join(directory,'previous'),current=path.join(directory,'current');
await fs.mkdir(previous);
const previousTar=execFileSync('git',['archive','091053571450b143ec374d8d5856cc22aa463f96','index.html','app.js','plancha.js','offline-manifest.json','sw.js','src','vendor'],{maxBuffer:16*1024*1024});
execFileSync('tar',['-x','-C',previous],{input:previousTar});
execFileSync('python3',['-m','zipfile','-e',archive,current]);
const readManifest=async root=>JSON.parse(await fs.readFile(path.join(root,'offline-manifest.json'),'utf8'));
const oldBuild=(await readManifest(previous)).build,newBuild=(await readManifest(current)).build;
let root=previous;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
const server=http.createServer(async(request,response)=>{
 const pathname=new URL(request.url,'http://localhost').pathname;
 try{
  const filename=pathname==='/'?'index.html':pathname.slice(1);
  const bytes=await fs.readFile(path.join(root,filename));
  response.writeHead(200,{'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store'});
  response.end(bytes);
 }catch{response.writeHead(404).end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({executablePath:process.env.FEP_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const mobile of [false,true]){
  root=previous;
  const context=await browser.newContext(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1500,height:980}});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const boot=build=>page.waitForFunction(expected=>document.querySelector('meta[name=fep-build]')?.content===expected&&window.__fepBoot?.stages.storage.state==='ready',build);
  await page.goto('http://127.0.0.1:'+server.address().port);
  await boot(oldBuild);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const originals=await page.evaluate(async build=>{
   const {openProjectLibrary}=await import('./src/projects.js?v='+build),library=await openProjectLibrary();
   try{
    const original=await library.get(await library.active());
    await library.create(original.document,'Proyecto conservado RC2');
    return await Promise.all((await library.list()).map(async({id})=>[id,(await library.get(id)).digest]));
   }finally{library.close()}
  },oldBuild);
  root=current;
  await page.evaluate(async()=>{
   const registration=await navigator.serviceWorker.getRegistration();
   const changed=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Timed out waiting for the updated service worker to take control')),30_000);
    navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timer);resolve()},{once:true});
   });
   await registration.update();
   await changed;
  });
  await page.reload();
  await boot(newBuild);
  await context.setOffline(true);
  await page.reload();
  await boot(newBuild);
  const recovered=await page.evaluate(async build=>{
   const {openProjectLibrary}=await import('./src/projects.js?v='+build),library=await openProjectLibrary();
   try{return await Promise.all((await library.list()).map(async({id})=>[id,(await library.get(id)).digest]))}
   finally{library.close()}
  },newBuild);
  assert(originals.length>=2);
  assert.deepEqual(recovered,originals);
  assert.deepEqual(errors,[]);
  await context.close();
  console.log('PASS Pages RC2:',mobile?'viewport móvil':'escritorio','actualización real, arranque offline y proyectos con hash idéntico');
 }
}finally{
 await browser.close();
 await new Promise(resolve=>server.close(resolve));
 await fs.rm(directory,{recursive:true,force:true});
}
