/* End-to-end checks for the study menu and linked labs. Run with the same
   server and Playwright installation as the existing simulator suites. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {graphicsArgs,checkContrast}=require('./study-browser.cjs');
const base=process.env.CARDIO_BASE_URL||'http://127.0.0.1:8765/';
const timeout=Number(process.env.STUDY_TIMEOUT||45000);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
   timeout,headless:true,args:graphicsArgs});
 const errors=[];
 try{
   const page=await browser.newPage({viewport:{width:1200,height:850},hasTouch:true});
   page.setDefaultTimeout(timeout);
   const shot=async name=>{
     if(process.env.REVIEW_OUT)await page.screenshot({path:process.env.REVIEW_OUT+'/'+name+'.jpg',
       quality:83,timeout,animations:'disabled'});
   };
   page.on('pageerror',error=>{errors.push(error.message);console.error(error.stack);});
   page.on('console',event=>{if(event.type()==='error')console.error('Console',event.text().slice(0,250));});
   const locate=s=>page.locator(s),click=selector=>locate(selector).click();
   const fits=async label=>{
     const v=await page.evaluate(()=>({content:document.documentElement.scrollWidth,screen:innerWidth}));
     assert.ok(v.content<=v.screen+1,label+' overflow '+JSON.stringify(v));
   };
   await page.goto(base);
   console.log('Study page loaded.');
   assert.ok(!await locate('#continueFullCourse').isVisible(),'No resume without saved progress');
   assert.equal(await locate('#homeMenu .lab-tiles button').count(),3);
   await fits('Home');
   await click('#respiratorySimulatorLaunch');
   try{
     await locate('[data-organ-host][data-dynamic=true] canvas').waitFor();
   }catch(error){
     console.error('Respiratory status',await locate('[data-load-status]').allTextContents());
     throw error;
   }
   console.log('Moving model mounted.');
   const stage=async id=>page.waitForFunction(id=>CardiorespiratoryStudy.inspectBreathing()?.explorer.stage===id&&
     document.querySelector('.airway-guide')?.dataset.airwayStage===id,id);
   const stageMenu=locate('[data-airway-level]');
   const move=async(i,name)=>{await stageMenu.selectOption(String(i));await stage(name);};
   await stage('whole');
   await shot('lungs-main');
   assert.equal(await locate('[data-airway-coach]').getAttribute('data-coach'),'lungs');
   await checkContrast(page,'#cardiorespiratoryStudy button, #cardiorespiratoryStudy select');
   const scene=()=>page.evaluate(()=>CardiorespiratoryStudy.inspectBreathing());
   assert.deepEqual((await scene()).explorer.visibleCartilages,['rings']);
   await move(1,'trachea');
   assert.equal(await locate('[data-airway-coach]').getAttribute('data-coach'),'trachea');
   assert.equal((await scene()).explorer.visibleCartilages.length,4);
   const goLandmark=async id=>{
     await click('[data-airway-feature="'+id+'"]');
     assert.equal((await scene()).explorer.landmark,id);
     await fits(id);
   };
   await goLandmark('windpipe');
   assert.equal(await page.evaluate(()=>ContextualAudio.inspect().lessonId),'M05.02');
   await shot('lung-trachea');
    await goLandmark('rings');await shot('lung-tracheal-rings');
    await click('[data-breath-isolate]');
    assert.deepEqual(await scene().then(s=>s.explorer.visibleCartilages),['rings']);
    await click('[data-breath-isolate]');
    await goLandmark('thyroid');await goLandmark('cricoid');await goLandmark('epiglottis');
    await shot('lung-epiglottis');
    await goLandmark('carina');
    await goLandmark('windpipe');
   await move(0,'whole');
   await click('[data-breath-lung-toggle]');
   assert.equal(await locate('[data-breath-lung-toggle]').getAttribute('aria-pressed'),'true');
   await locate('[data-breath-select]').selectOption('right-middle');
   assert.match(await locate('[data-airway-follow]').innerText(),/right middle lobe/i);
   await click('[data-airway-follow]');await stage('lobar');
   assert.equal(await page.evaluate(()=>CardiorespiratoryStudy.inspectBreathing().explorer.lobe),'right-middle');
   await move(5,'smaller');
   await click('[data-airway-feature="cartilage"]');
   assert.match(await locate('[data-airway-note]').innerText(),/plates/i);
   assert.ok(Math.cos((await scene()).camera.yaw)<-.9);
   await shot('lung-plates');
   await click('[data-airway-feature="airway"]');
   assert.equal((await scene()).camera.yaw,0);
   await shot('lung-bronchus');
   await move(6,'bronchioles');
   await click('[data-airway-feature="muscle"]');
   await shot('lung-muscle');
   await move(7,'terminal');
   assert.equal(await locate('[data-airway-coach]').getAttribute('data-coach'),'terminal');
   assert.equal(await page.evaluate(()=>CardiorespiratoryStudy.inspectBreathing().explorer.lobe),'right-middle');
   await locate('[data-airway-width]').press('End');
   await click('[data-airway-feature="muscle"]');
   assert.ok(Math.cos((await scene()).camera.yaw)<-.9);
   await locate('[data-airway-width]').press('Home');
   assert.equal((await scene()).camera.yaw,0);
   assert.match(await locate('[data-airway-area]').innerText(),/25% open area/);
   assert.equal(await page.evaluate(()=>CardiorespiratoryStudy.inspectBreathing().explorer.detailBudget.caliber),.5);
   assert.equal(await page.evaluate(()=>ContextualAudio.inspect().lessonId),'M05.04');
   await shot('lung-terminal');
   await locate('[data-airway-width]').press('End');
   console.log('Terminal wall and caliber checked.');
   assert.equal(await locate('[data-airway-feature="pockets"]').count(),0);
   await click('[data-explorer-quick-next]');await stage('respiratory');
   assert.equal(await locate('[data-airway-feature="pockets"]').count(),1);
   await move(9,'ducts');await move(10,'sacs');
   console.log('Examining shared air pockets.');
   await shot('lung-sacs');
   const canvas=locate('.sim-breath-canvas canvas');
   const tapPocket=async()=>{
     const bounds=await canvas.boundingBox();
     await canvas.tap({position:{x:bounds.width*.5,y:bounds.height*.56}});
     await stage('alveoli');
   };
   await tapPocket();
   console.log('Opened a single alveolus.');
   await shot('lung-alveolus');
   await click('[data-airway-feature="capillaries"]');
   assert.ok(Math.cos((await scene()).camera.yaw)<-.9);
   await shot('lung-capillary-side');
   await click('[data-airway-feature="airspace"]');
   assert.equal((await scene()).camera.yaw,0);
   await click('[data-explorer-quick-next]');await stage('membrane');
   await locate('[data-breath-gas]').selectOption('oxygen');
   const detail=()=>page.evaluate(()=>CardiorespiratoryStudy.inspectBreathing().explorer.detailBudget);
   assert.equal((await detail()).gasMode,'oxygen');
   await click('[data-airway-feature="endothelium"]');
   assert.equal((await detail()).selected,'endothelium');
   await shot('lung-membrane');
   await checkContrast(page,'#cardiorespiratoryStudy button, #cardiorespiratoryStudy select');
   await click('[data-airway-follow]');await stage('whole');
   for(const width of [320,390,768,1024]){
     await page.setViewportSize({width,height:844});
     await fits('Lungs '+width);
     await move(10,'sacs');await tapPocket();await fits('Alveolus '+width);
     await move(12,'membrane');await fits('Barrier '+width);
     if(width===390)await shot('lung-membrane-phone');
     await move(0,'whole');
     console.log(width+'px width passed.');
   }
   console.log('Airway navigation, picking and magnifications passed.');
   await click('[data-study-tool=more]');
   await click('[data-unload-anatomy]');
   await click('[data-study-tool=practice]');
   assert.equal(await locate('canvas').count(),0);
   assert.ok(await locate('[data-explorer="text"]').isVisible());
   await click('#cardiorespiratoryStudy [data-home]');
   assert.ok(await locate('#homeMenu').isVisible());
   assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
