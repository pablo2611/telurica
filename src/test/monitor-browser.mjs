import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const {chromium}=await import(process.env.TERRAIN_BROWSER_MODULE ?? 'playwright');
const origin=process.env.TERRAIN_ORIGIN ?? 'http://localhost:3000';
await mkdir('test-results/monitor',{recursive:true});
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const separated=async page=>{
 const rects=await page.locator('.monitor-tools,.monitor-canvas,.monitor-timeline,.monitor-detail').evaluateAll(elements=>elements.map(el=>{const r=el.getBoundingClientRect();return {name:el.className,x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}}));
 for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
  const a=rects[i],b=rects[j];
  assert.ok(Math.min(a.right,b.right)-Math.max(a.x,b.x)<1 || Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)<1,`Overlapping panels: ${a.name} and ${b.name}: ${JSON.stringify(rects)}`);
 }
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 const dockNav=page.getByRole('navigation',{name:'Principal (móvil)',exact:true});
 if(page.viewportSize().width>=1024){
  // Desde 1024 px el menú superior sustituye a la barra inferior.
  assert.equal(await dockNav.isVisible(),false,'La barra móvil no debe mostrarse en escritorio');
  assert.equal(await page.getByRole('navigation',{name:'Principal',exact:true}).isVisible(),true,'El menú superior debe verse desde 1024 px');
 }
 return rects;
};
try {for(const [width,height] of [[390,844],[1024,768],[1366,768],[1920,900]]){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});const errors=[];page.on('pageerror',error=>errors.push(error.message));
 try {
  await page.goto(origin+'/monitor',{waitUntil:'domcontentloaded'});
  await page.getByRole('heading',{name:'Monitor',exact:true}).waitFor();
  await page.getByRole('region',{name:'Mapa de sismos de Panam\u00e1',exact:true}).locator('canvas').waitFor({timeout:45000});
  await page.waitForTimeout(1000);
  const tools=page.getByRole('button',{name:'Mostrar u ocultar herramientas',exact:true});
  if(await tools.getAttribute('aria-expanded')==='false')await tools.click();
  await page.getByRole('radio',{name:'30 d\u00edas',exact:true}).click();
  await page.getByRole('slider',{name:'Magnitud m\u00ednima',exact:true}).focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowLeft');
  const chrono=page.getByRole('button',{name:'Mostrar u ocultar cronolog\u00eda',exact:true});
  if(await chrono.getAttribute('aria-expanded')==='false')await chrono.click();
  await separated(page);
  await page.getByRole('switch',{name:'L\u00edmites de provincias y comarcas',exact:true}).click();
  await page.getByRole('button',{name:'Zonas s\u00edsmicas',exact:true}).click();
  await page.getByLabel('Colorear por',{exact:true}).selectOption('magnitude');
  await page.getByRole('button',{name:'Zonas s\u00edsmicas',exact:true}).click();
  await page.getByRole('radio',{name:'Oscuro',exact:true}).click();await page.getByRole('radio',{name:'Sat\u00e9lite',exact:true}).click();
  await page.locator('.monitor-tools-body').evaluate(el=>el.scrollTop=0);
  await page.locator('.monitor-tools').screenshot({path:`test-results/monitor/${width}-filters.png`});
  await page.locator('.monitor-timeline button[aria-label^="M "]').first().waitFor({timeout:45000});
  await page.locator('.monitor-workspace').screenshot({path:`test-results/monitor/${width}-expanded.png`});
  const latestButton=page.getByRole('button',{name:'Ver último sismo',exact:true});
  await latestButton.evaluate(el=>el.scrollIntoView({block:'center'}));
  await latestButton.click();
  await page.getByRole('complementary',{name:'Detalle del evento',exact:true}).waitFor();
  await separated(page);
  await page.locator('.monitor-workspace').screenshot({path:`test-results/monitor/${width}-detail.png`});
  await page.getByRole('button',{name:'Cerrar detalle',exact:true}).click();
  const point=page.locator('.monitor-timeline button[aria-label^="M "]').last();
  await point.focus();await point.press('Enter');
  await page.getByRole('complementary',{name:'Detalle del evento',exact:true}).waitFor();
  await separated(page);
  await page.getByRole('button',{name:'Cerrar detalle',exact:true}).click();
  await tools.click();
  const closed=await separated(page);assert.equal(await page.locator('.monitor-tools-body').count(),0);
  await chrono.click();await separated(page);assert.equal(await page.locator('.monitor-timeline-plot').count(),0);
  await page.screenshot({path:`test-results/monitor/${width}-collapsed.png`});
  assert.deepEqual(errors,[]);console.log(JSON.stringify({width,height,panels:closed,errors}));
 }catch(error){await page.screenshot({path:`test-results/monitor/${width}-failure.png`,fullPage:true}).catch(()=>{});await writeFile(`test-results/monitor/${width}-failure.txt`,await page.locator('body').ariaSnapshot().catch(()=>String(error)));throw error}
 await page.close();
}}finally{await browser.close()}
