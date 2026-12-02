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
  const pdf=saved&&saved.name.endsWith('_trabajo.pdf')&&(await saved.blob.text()).startsWith('%PDF');
  return {renders:rendersBeforePrint,refusedUpdate,released,shortcutBlocked:before===after,atomic,opened,pdf};
 });
 assert.deepEqual(result,{renders:1,refusedUpdate:true,released:true,shortcutBlocked:true,atomic:true,opened:false,pdf:true});
 assert.deepEqual(harness.errors,[]);
 console.log('RC2 Chromium: bloqueo de plancha y actualización, atajo Eliminar aislado, liberación tras fallo, zonas atómicas y PDF mediante puente Android simulado.');
}finally{await harness.close()}
