import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {safePrintDpi} from '../src/premium-p4.js';

test('Premium export: print DPI never exceeds the physical pixel budget',()=>{
 for(const [w,h,budget] of [[20,8.5,4e6],[21,29.7,4e6],[29.7,42,4e6],[50,70,4e7]]){
  const dpi=safePrintDpi(w,h,budget);
  assert(dpi>=0&&dpi<=300);
  assert(Math.round(w/2.54*dpi)*Math.round(h/2.54*dpi)<=budget);
 }
});
test('Premium export: SVG only announces success after saveBlob resolves',async()=>{
 const app=await fs.readFile('app.js','utf8');
 const start=app.indexOf('exportSVG:cutOnly=>withPrintExport(');
 const end=app.indexOf('\n});\ncreativeController=',start);
 assert(start>=0&&end>start);
 const section=app.slice(start,end);
 assert(section.includes('const saved=await saveBlob('));
 assert(section.includes("if(saved)notify('SVG con medidas físicas guardado."));
 assert(section.includes("notify('No se guardó el SVG."));
 assert(section.includes('finally{c.width=c.height=1}'));
});
test('Premium export: native canvas released after any print-zone or 3D capture error',async()=>{
 const app=await fs.readFile('app.js','utf8');
 const zone=app.slice(app.indexOf('function renderZoneCanvas'),app.indexOf("$('zoneSelect').onchange"));
 assert(zone.includes('finally{c.width=c.height=1}'));
 const start=app.indexOf("$('zoneViews').onclick");
 const zoneViews=app.slice(start,app.indexOf("// V0.8:",start));
 assert(zoneViews.includes('finally{shot.width=shot.height=1}'));
 assert(zoneViews.includes('validatePngBytes(await png.arrayBuffer())'));
 const mockup=app.slice(app.indexOf("$('exportMockup').onclick"),app.indexOf("$('zoneViews').onclick"));
 assert(mockup.includes('let exportCanvas=null'));
 assert(mockup.includes('finally{if(exportCanvas)exportCanvas.width=exportCanvas.height=1'));
});
test('Premium export: existing anti-double-tap and offline brand protection remain active',async()=>{
 const [app,sw,html]=await Promise.all(['app.js','sw.js','index.html'].map(p=>fs.readFile(p,'utf8')));
 assert(app.includes('if(exportBusy)return'));
 assert(app.includes('exportSVG:cutOnly=>withPrintExport('));
 assert(sw.includes('src\\/brand')||sw.includes('src/brand')||sw.includes('/src\\/brand\\/'));
 assert(html.includes('src/brand/logo-fep-editor-pro.png'));
});
