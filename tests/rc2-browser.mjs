import assert from 'node:assert/strict';
import {start} from './harness.mjs';

const harness=await start(),page=harness.page;
try{
 await page.locator('#addText').click();
 await page.locator('#openPrintSheet').click();
 const result=await page.evaluate(async()=>{
  const editor=window.__estudioPrintAPI;
  const add=document.getElementById('sheetAddCurrent');
  const print=document.getElementById('sheetPrint');
  const state=()=>window.__sheetAudit.state();
  const original=document.createElement('canvas');
  let finishEncoding,renders=0;
  original.toBlob=callback=>{finishEncoding=()=>callback(null)};
  editor.renderToExportCanvas=()=>{renders++;return original};

  const pending=add.onclick();
  await add.onclick();
  const refusedUpdate=!await window.__fepFlushForUpdate();
  finishEncoding();
  await pending;
  const released=original.width===1&&original.height===1&&!add.disabled;

  const before=window.__audit.state().elements.length;
  document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Delete',bubbles:true}));
  const after=window.__audit.state().elements.length;

  let zoneCanvas;
  editor.renderZoneCanvas=doc=>{
   if(doc.name==='second')throw Error('Simulated failure in second zone');
   zoneCanvas=document.createElement('canvas');
   zoneCanvas.width=zoneCanvas.height=10;
   return zoneCanvas;
  };
  let rejected=false;
  try{
   await window.__fepSheetAPI.addZones([{name:'first',width:1,height:1},{name:'second',width:1,height:1}]);
  }catch{rejected=true}
  const atomic=rejected&&state().length===0&&zoneCanvas.width===1;

  await window.__fepSheetAPI.addZones([{name:'printable',width:1,height:1}]);
  const rendersBeforePrint=renders;
  let opened=false,saved;
  window.open=()=>{opened=true;throw Error('Unexpected window.open')};
  window.FEP_NATIVE={isNative:true,saveBlob:async(blob,name)=>{saved={blob,name};return {bytes:blob.size}}};
  await print.onclick();
  delete window.FEP_NATIVE;
  const pdf=saved&&saved.name.endsWith('_trabajo.pdf')&&(await saved.blob.text()).startsWith('%PDF');
  const canvas=document.createElement('canvas');canvas.width=canvas.height=10;
  const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  const file=new File([png],'first.png',{type:'image/png'});
  let releaseImport,notifyLaterFile;
  const reachedLaterFile=new Promise(resolve=>{notifyLaterFile=resolve});
  const later={name:'second.png',type:'image/png',arrayBuffer:()=>new Promise((_,reject)=>{
   releaseImport=()=>reject(Error('Simulated load failure'));
   notifyLaterFile();
  })};
  const pendingImport=document.getElementById('sheetImportInput').onchange({target:{files:[file,later],value:''}});
  await reachedLaterFile;
  const widthField=document.getElementById('sheetW');
  const lockedUntilBatchCompletes=widthField.disabled&&add.disabled;
  releaseImport();
  await pendingImport;
  const restoredAfterBatch=!widthField.disabled&&!add.disabled;
  return {renders:rendersBeforePrint,refusedUpdate,released,shortcutBlocked:before===after,atomic,opened,pdf,lockedUntilBatchCompletes,restoredAfterBatch};
 });
 assert.deepEqual(result,{renders:1,refusedUpdate:true,released:true,shortcutBlocked:true,atomic:true,opened:false,pdf:true,lockedUntilBatchCompletes:true,restoredAfterBatch:true});
 await page.locator('#sheetClose').click();
 const photograph=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=240;
  const context=canvas.getContext('2d');
  context.fillStyle='white';context.fillRect(0,0,320,240);
  context.fillStyle='red';context.fillRect(60,40,200,160);
  return canvas.toDataURL('image/png').split(',')[1];
 });
 await page.locator('#imageFile').setInputFiles({name:'uniform.png',mimeType:'image/png',buffer:Buffer.from(photograph,'base64')});
 await page.waitForFunction(()=>window.__audit.state().elements.some(layer=>layer.type==='image'));
 const photoTest=await page.evaluate(async()=>{
  const current=()=>window.__audit.state().elements.find(layer=>layer.type==='image').data;
  const original=current(),encode=HTMLCanvasElement.prototype.toDataURL;
  const remove=document.getElementById('removeUniformBg').onclick;
  let temporary;
  HTMLCanvasElement.prototype.toDataURL=function(...args){
   if(this.width===320&&this.height===240){
    temporary=this;
    return 'data:image/png;base64,'+'A'.repeat(4*Math.ceil((10*1024*1024+3)/3));
   }
   return encode.apply(this,args);
  };
  let oversizedRejected=false;
  try{
   await remove();
   oversizedRejected=current()===original&&temporary?.width===1;
  }finally{HTMLCanvasElement.prototype.toDataURL=encode}
  await remove();
  const image=new Image();image.src=current();await image.decode();
  const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  const context=canvas.getContext('2d');context.drawImage(image,0,0);
  return {oversizedRejected,transparent:context.getImageData(0,0,1,1).data[3]===0,keptRed:context.getImageData(160,120,1,1).data[0]===255};
 });
 assert.deepEqual(photoTest,{oversizedRejected:true,transparent:true,keptRed:true});
 assert.deepEqual(harness.errors,[]);
 console.log('RC2 Chromium: bloqueo de plancha y actualización, atajo Eliminar aislado, liberación tras fallo, zonas atómicas, PDF mediante puente Android simulado y 10 MiB al quitar fondo.');
}finally{await harness.close()}
