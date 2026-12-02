import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {start} from './harness.mjs';

async function showLibrary(page){
 await page.locator('#projectMenu summary').click();
 await page.locator('#myProjects').click();
 await page.waitForFunction(()=>!document.getElementById('projectsDialog').hasAttribute('aria-busy'));
}

async function readLibrary(page,create=false){
 return page.evaluate(async create=>{
  const {openProjectLibrary}=await import('./src/projects.js');
  const library=await openProjectLibrary();
  try{
   if(create){
    const {document}=await library.get(await library.active());
    await library.create(document,'Migración Android · original');
   }
   const result=await Promise.all((await library.summaries()).map(async({id,name})=>{
    const record=await library.get(id);
    return {id,name,digest:record.digest};
   }));
   return result.sort((a,b)=>a.name.localeCompare(b.name));
  }finally{library.close()}
 },create);
}

const source=await start({mobile:true,sourceRef:'091053571450b143ec374d8d5856cc22aa463f96'});
let archive,original;
try{
 await source.page.locator('#addText').click();
 assert.equal(await source.page.evaluate(()=>window.__audit.flush()),true);
 original=await readLibrary(source.page,true);
 await showLibrary(source.page);
 const [file]=await Promise.all([
  source.page.waitForEvent('download'),
  source.page.locator('#projectsExportAll').click(),
 ]);
 archive=await readFile(await file.path());
 assert.match(file.suggestedFilename(),/biblioteca_.*\.zip$/);
 assert.deepEqual(source.errors,[]);
}finally{await source.close()}

const clean=await start({mobile:true});
try{
 const existing=await readLibrary(clean.page);
 await showLibrary(clean.page);
 const picker=clean.page.locator('#projectsZipFile');
 const done=()=>clean.page.waitForFunction(()=>!document.getElementById('projectsDialog').hasAttribute('aria-busy'));
 await picker.setInputFiles({name:'corrupto.zip',mimeType:'application/zip',buffer:archive.subarray(0,-22)});
 await done();
 assert.match(await clean.page.locator('#projectsStatus').innerText(),/ZIP|EOCD/i);
 assert.deepEqual(await readLibrary(clean.page),existing);
 clean.page.once('dialog',async dialog=>{
  assert.match(dialog.message(),/Restaurar .* proyectos como copias nuevas/);
  await dialog.accept();
 });
 await picker.setInputFiles({name:'biblioteca.zip',mimeType:'application/zip',buffer:archive});
 await done();
 const restored=await readLibrary(clean.page);
 assert.deepEqual(restored.filter(project=>existing.some(saved=>saved.id===project.id)),existing);
 const copies=restored.filter(project=>!existing.some(saved=>saved.id===project.id));
 assert.deepEqual(copies.map(({name,digest})=>({name,digest})),original.map(({name,digest})=>({name,digest})));
 assert.deepEqual(clean.errors,[]);
 console.log(`PASS: ZIP exported and restored into independent mobile Chromium storage. ${copies.length} project digests preserved. Truncated archive rejected.`);
}finally{await clean.close()}
