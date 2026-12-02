import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {printPreflight,safePrintDpi} from '../src/premium-p4.js';
import {removeUniformBackground} from '../src/photo-tools.js';
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');

test('Premium: DPI calculado sin sobrepasar presupuestos Android y web',()=>{
 for(const [w,h,limit] of [[20,8.5,4e6],[21,29.7,4e6],[29.7,42,4e6],[30,35,4e6],[28,30,4e6],[42,59.4,40e6],[50,70,40e6]]){
  const d=safePrintDpi(w,h,limit),p=printPreflight({widthCm:w,heightCm:h,pixelBudget:limit});
  assert.equal(p.dpi,d);assert(p.canExport);
  assert(Math.round(w/2.54*d)*Math.round(h/2.54*d)<=limit);
 }
 assert.equal(printPreflight({widthCm:100,heightCm:100,pixelBudget:4e6}).canExport,false);
});
test('Premium: fondo de color uniforme se elimina sin borrar el sujeto',()=>{
 const w=10,h=10,d=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,subject=x>=3&&x<=6&&y>=3&&y<=6;d[i]=subject?20:250;d[i+1]=subject?40:250;d[i+2]=subject?200:250;d[i+3]=255}
 assert.equal(removeUniformBackground(d,w,h,{tolerance:35}).removed,84);
 assert.equal(d[3],0);assert.equal(d[(5*w+5)*4+3],255);
});
test('Premium: importaciones app tienen versión, memoria y controles',async()=>{
 const app=await fs.readFile('app.js','utf8'),html=await fs.readFile('index.html','utf8'),p6=await fs.readFile('src/premium-p6.js','utf8');
 const build=html.match(/meta name="fep-build" content="(fep-[a-f0-9]{16})"/)?.[1];
 assert(build);
 const imports=[...app.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.\/src\/[^'"]+)['"]/g)].map(v=>v[1]);
 assert(imports.length>=25);
 for(const spec of imports)assert(spec.endsWith('?v='+build),'Importación sin versión: '+spec);
 assert(app.includes('pieceRebuildFrame'));
 assert(app.includes('if(target!==c)target.width=target.height=1'));
 assert(app.includes('finally{if(canvas)canvas.width=canvas.height=1}'));
 assert(app.includes('finally{if(c)c.width=c.height=1}'));
 assert(app.includes("removeUniformBackground(rgba.data"));
 assert(!app.includes('Grabar giro 360° (WebM)'));
 for(const glyph of ['☕','🥤','👕','👜','📓'])assert(p6.includes(glyph));
});
test('Premium: hash de manifiesto offline coincide con archivos y SW',async()=>{
 const manifestRaw=await fs.readFile('offline-manifest.json'),m=JSON.parse(manifestRaw.toString());
 const sw=await fs.readFile('sw.js','utf8'),html=await fs.readFile('index.html','utf8');
 assert(html.includes(m.build));
 assert(sw.includes("BUILD='"+m.build+"'"));
 assert(sw.includes("MANIFEST_DIGEST='"+sha256(manifestRaw)+"'"));
 for(const file of m.files)assert.equal(sha256(await fs.readFile(file.path)),file.sha256,file.path);
});
test('Premium: imágenes de marca sin espacios y protegidas por el caché offline',async()=>{
 const names=await fs.readdir('src/brand'),sw=await fs.readFile('sw.js','utf8'),code=await fs.readFile('scripts/android-native/generate-brand-assets.py','utf8');
 assert(names.includes('logo-fep-editor-pro.png'));for(const name of names)assert(!/\s/.test(name),name);
 assert(sw.includes('src\\/brand'));
 assert(code.includes('logo-fep-editor-pro.png'));
});

test('RC2 protects background removal, keyboard shortcuts and export transitions', async()=>{
 const app=await fs.readFile('app.js','utf8');
 const removal=app.slice(app.indexOf("$('removeUniformBg').onclick="),app.indexOf('function paintDesign('));
 assert.match(removal,/base64Length\*3\/4-padding>ASSET_LIMITS.bytes/);
 assert(removal.includes('enforceDocumentBudget('));
 const keyboard=app.slice(app.lastIndexOf("document.addEventListener('keydown'"));
 for(const guard of ["dialog[open]","sheetOverlay","exportBusy","recovering","projectSwitchBusy","layer.type==='glitter'"])assert(keyboard.includes(guard),guard);
 assert(app.includes("'exportSVG','exportCutSVG'"));
 assert.match(app,/if\(recording\|\|photoBusy\|\|zoneBusy\|\|exportBusy.*antes de cambiar de proyecto/);
 assert.match(app,/__fepFlushForUpdate=.*\|\|exportBusy/);
});

test('RC2 offline and Pages packages exclude runtime documentation', async()=>{
 const manifest=JSON.parse(await fs.readFile('offline-manifest.json','utf8'));
 assert(manifest.files.every(({path})=>!path.toLowerCase().endsWith('.md')));
 const packaging=await fs.readFile('scripts/package.py','utf8');
 assert(packaging.includes('choices=known_phases'));
 assert(packaging.includes("p.suffix.lower()!='.md'"));
});
