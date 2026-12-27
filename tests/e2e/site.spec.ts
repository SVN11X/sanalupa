import {test,expect,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {syntheticCatalog} from '../fixtures/synthetic';
import {assessmentCatalog,acceptedJournal,AS_OF} from '../fixtures/assessment';
import {applyVerifications} from '../../scripts/credentials/verification';
import {emptyIndex} from '../../src/doctoralia';
import type {Catalog} from '../../src/schema';
const base=syntheticCatalog();base.professionals=[];base.ratings=[];
const query='/#/buscar?tipo=professional&prof='+encodeURIComponent('Médico cirujano')+'&esp='+encodeURIComponent('Cardiología')+'&orden=match';
async function useCatalog(page:Page,c:Catalog){await page.route('**/data/catalog.json',r=>r.fulfill({json:c}));}
test.beforeEach(async({page})=>{
 await page.route('https://tile.openstreetmap.org/**',r=>r.abort());
 await page.route('**/data/manifest.json',r=>r.fulfill({status:404,body:''}));
 await page.route('**/data/doctoralia/indice.json',r=>r.fulfill({json:emptyIndex()}));
 await useCatalog(page,base);
});
for(const width of [360,768,1280])test('contextual results, keyboard forms and accessibility at '+width,async({page})=>{
 const c=assessmentCatalog();c.professionals[0].dossier!.identity='candidate';c.professionals[0].credentials.status='pending';
 await useCatalog(page,c);await page.setViewportSize({width,height:900});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(query);
 await expect(page.getByRole('heading',{name:'4 profesionales',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:/Grupo comparable 1/})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Evaluaciones incompletas · 1'})).toBeVisible();
 await page.locator('.result-card summary').first().click();await expect(page.locator('.result-card').first()).toContainText('Cobertura:');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);expect(errors).toEqual([]);
});
test('no clinical context means no universal score; missing cost stays visible',async({page})=>{
 await useCatalog(page,assessmentCatalog());await page.goto('/#/buscar?tipo=professional&orden=match');
 await expect(page.getByRole('heading',{name:'Evaluaciones incompletas · 4'})).toBeVisible();
 await page.locator('.result-card summary').first().click();await expect(page.locator('.result-card').first()).toContainText('Completa profesión, especialidad o servicio');
 await page.locator('#profession').selectOption('Médico cirujano');await page.locator('#budget').fill('40000');
 await expect(page.locator('.result-card').first()).toContainText('Tarifa exacta y condiciones sin confirmar');
});
test('favorites, detail, evidence and hash navigation preserve filters',async({page})=>{
 await useCatalog(page,assessmentCatalog());await page.goto(query);
 const first=page.locator('.result-card').first();const name=await first.locator('h3').innerText();await first.getByRole('button',{name:'Guardar favorito: '+name,exact:true}).click();await page.reload();
 await expect(page.getByRole('button',{name:'Quitar de favoritos: '+name,exact:true})).toBeVisible();await page.locator('.result-card').first().getByRole('button',{name:'Ver ficha',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Antecedentes académicos'})).toBeVisible();await expect(page.getByRole('heading',{name:'Título profesional',exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Volver a resultados',exact:true}).click();await expect(page.locator('#profession')).toHaveValue('Médico cirujano');
 await page.goto('/#/privacidad');await page.getByRole('button',{name:'Eliminar todos mis favoritos'}).click();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('salud-cerca:favorites:v1')??'[]'))).toEqual([]);
});
test('comparison has equivalent units, per-item titles and unknown prices',async({page})=>{
 await useCatalog(page,assessmentCatalog());await page.goto(query);const cards=page.locator('.result-card');await cards.nth(0).getByRole('button',{name:/^Comparar /}).click();await cards.nth(1).getByRole('button',{name:/^Comparar /}).click();await page.getByRole('button',{name:'Comparar selección'}).click();
 await expect(page.getByRole('table').first()).toContainText('Arancel por prestación');await expect(page.getByRole('table').first()).toContainText('Formación por antecedente');await expect(page.getByRole('table').first()).toContainText('Desconocido');
});
test('true empty catalogue and failed professional source have different states',async({page})=>{
 const c={...base,professionals:[],sites:[],organizations:[],ratings:[]};await useCatalog(page,c);await page.goto('/');await expect(page.getByRole('heading',{name:'0 centros',exact:true})).toBeVisible();
 await useCatalog(page,base);await page.route('**/data/doctoralia/indice.json',r=>r.fulfill({status:503,body:''}));await page.reload();await expect(page.getByText(/No se pudo cargar la fuente de profesionales/)).toBeVisible();await expect(page.getByRole('heading',{name:'2 centros',exact:true})).toBeVisible();
});
test('catalogue failure offers retry without invented results',async({page})=>{
 await page.route('**/data/catalog.json',r=>r.fulfill({status:503,body:''}));await page.goto('/');await expect(page.getByRole('heading',{name:'No se pudo cargar el catálogo'})).toBeVisible();
 await useCatalog(page,base);await page.getByRole('button',{name:'Volver a intentar'}).click();await expect(page.getByRole('heading',{name:'2 centros',exact:true})).toBeVisible();
});
test('denied geolocation and map interaction work without downloading tiles',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(_ok:unknown,fail:(v:unknown)=>void)=>fail({code:1})}}));await page.goto('/');
 await page.getByRole('button',{name:'Usar mi ubicación'}).click();await expect(page.locator('.location-box')).toContainText('elegir una comuna');await page.locator('#commune').selectOption('Ñuñoa');await page.getByRole('button',{name:'Ver mapa',exact:true}).click();
 await expect(page.locator('.leaflet-marker-icon')).toHaveCount(1);await page.locator('.leaflet-marker-icon').click();await expect(page.getByRole('heading',{name:'Centro SINTÉTICO A',exact:true,level:1})).toBeVisible();
});
test('local corrections support creation, status, export and import without sending',async({page})=>{
 await page.goto('/#/reportar');await page.getByLabel('ID del registro',{exact:true}).fill('fixture:professional:0');await page.getByLabel('Campo por corregir',{exact:true}).fill('Título');await page.getByLabel('Descripción, sin datos de pacientes').fill('TEST-ONLY antecedente por revisar');await page.getByLabel('Fuente pública HTTPS',{exact:true}).fill('https://example.org/evidence');await page.getByRole('button',{name:'Guardar solicitud local'}).click();await expect(page.getByRole('status').filter({hasText:'Solicitud guardada'})).toBeVisible();
 await page.getByLabel(/Estado de la solicitud/).selectOption('reviewing');const download=page.waitForEvent('download');await page.getByRole('button',{name:'Exportar solicitudes y estados'}).click();expect((await download).suggestedFilename()).toBe('sanalupa-correcciones.json');
 await page.getByLabel('Importar solicitudes o estados revisados').setInputFiles({name:'requests.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:1,requests:[]}))});await expect(page.getByRole('status').filter({hasText:'Solicitudes importadas'})).toBeVisible();
});
test('assisted evidence import -> reviewed identity -> coherent snapshot -> academic explanation',async({page})=>{
 const original=syntheticCatalog();original.professionals.forEach(p=>{p.credentials={status:'pending',evidence:null,checkedAt:null,scope:null,registryNumber:null};p.specialties.forEach(s=>{s.kind='advertised';s.evidence={...s.evidence,statement:'declared'};});});
 const c=applyVerifications(original,acceptedJournal(original),AS_OF),text=JSON.stringify(c),sha=createHash('sha256').update(text).digest('hex'),version='a'.repeat(24),path='data/snapshots/'+version+'/catalog.json';
 await page.route('**/data/manifest.json',r=>r.fulfill({json:{version:2,snapshotVersion:version,generatedAt:AS_OF+'T12:00:00Z',catalog:{path,sha256:sha},profiles:{},tombstones:[],health:[]}}));await page.route('**/'+path,r=>r.fulfill({body:text,contentType:'application/json'}));
 await page.goto('/#/profesional/'+original.professionals[0].id);await expect(page.getByRole('heading',{name:'Título profesional',exact:true})).toBeVisible();await expect(page.locator('.academic-panel')).toContainText('RNPI registry 654321');await expect(page.locator('.academic-panel')).toContainText('Contrastado');
 await page.locator('.assessment summary').click();await expect(page.locator('.assessment')).toContainText('Título e identidad contrastados');expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});
test('snapshot hash mismatch fails visibly without mixing in legacy entries',async({page})=>{
 const version='b'.repeat(24),path='data/snapshots/'+version+'/catalog.json';await page.route('**/data/manifest.json',r=>r.fulfill({json:{version:2,snapshotVersion:version,generatedAt:AS_OF+'T12:00:00Z',catalog:{path,sha256:'0'.repeat(64)},profiles:{},tombstones:[],health:[]}}));await page.route('**/'+path,r=>r.fulfill({json:base}));await page.goto('/');await expect(page.getByRole('heading',{name:'No se pudo cargar el catálogo'})).toBeVisible();await expect(page.locator('.result-card')).toHaveCount(0);
});
test('production snapshot loads with lazy detail only on request',async({page})=>{
 test.setTimeout(90000);await page.unroute('**/data/manifest.json');await page.goto('/');
 await expect(page.getByRole('heading',{name:/^\d+ profesionales$/,exact:true})).toBeVisible({timeout:60000});await expect(page.locator('body')).not.toContainText('FICTICIA');await page.locator('.result-card').first().getByRole('button',{name:'Ver ficha',exact:true}).click();await expect(page.getByRole('heading',{name:'Información publicada en Doctoralia'})).toBeVisible();await expect(page.locator('.doctoralia-detail')).toContainText(/Se publican agregados|No hay un agregado de opiniones/);
});
test('search and ranking measured at 5000, 20000 and 50000 synthetic records',async({page})=>{
 test.setTimeout(180000);const {packCatalog}=await import('../../src/packed-catalog');const timings=[];
 for(const count of [5000,20000,50000]){
  const c=assessmentCatalog(count),body=JSON.stringify(packCatalog(c)),version=String(count).padStart(24,'c'),path='data/snapshots/'+version+'/catalog.json',sha=createHash('sha256').update(body).digest('hex');
  await page.route('**/data/manifest.json',r=>r.fulfill({json:{version:2,snapshotVersion:version,generatedAt:AS_OF+'T12:00:00Z',catalog:{path,sha256:sha},profiles:{},tombstones:[],health:[]}}));
  await page.route('**/'+path,r=>r.fulfill({body,contentType:'application/json'}));
  const start=Date.now();await page.goto('/?synthetic='+count+query.slice(1));await expect(page.getByRole('heading',{name:count+' profesionales',exact:true})).toBeVisible({timeout:90000});await expect(page.getByRole('heading',{name:/Grupo comparable 1/})).toBeVisible({timeout:90000});await expect(page.locator('.result-card')).toHaveCount(12);
  const initialMs=Date.now()-start,searchStart=Date.now();await page.locator('#commune').selectOption('Ñuñoa');await expect(page.getByRole('heading',{name:/Grupo comparable 1/})).toBeVisible();await expect(page.getByText('Calculando coincidencias en segundo plano…')).toHaveCount(0);
  timings.push({count,initialLoadRankAndRenderMs:initialMs,filterRankAndRenderMs:Date.now()-searchStart,cards:12});
 }
 const {writeFile}=await import('node:fs/promises');await writeFile('reports/browser-performance.json',JSON.stringify({timings,note:'Chromium local, fixtures aislados, 12 tarjetas; no extrapola a redes móviles.'},null,2));
});
