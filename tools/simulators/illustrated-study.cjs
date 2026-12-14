/* Regression checks for an illustrated lesson on a touch device without WebGL.
   Sound stays muted. The fake voices test opt-in, cancellation and privacy. */
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {checkContrast}=require('./study-browser.cjs');
const timeout=Number(process.env.STUDY_TIMEOUT||60000);
const folder=process.env.REVIEW_OUT;
const base=process.env.CARDIO_BASE_URL||'http://127.0.0.1:8765/';
(async()=>{
  const browser=await chromium.launch({headless:true,timeout,
    executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--disable-webgl','--disable-gpu','--mute-audio']});
  const errors=[];
  let finishRequest,finishBreathing;
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
    page.on('pageerror',error=>{errors.push(error.message);console.error(error.stack);});
    page.setDefaultTimeout(timeout);
    const q=s=>page.locator(s), click=s=>q(s).click(), w=key=>q('[data-w="'+key+'"]');
    const take=async name=>{
      if(!folder)return;
      fs.mkdirSync(folder,{recursive:true});
      await page.screenshot({type:'jpeg',quality:88,path:path.join(folder,name+'.jpg')});
    };
    const fit=async name=>{
      const [content,viewport]=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
      assert.ok(content<=viewport+1,name+' '+content+' exceeds '+viewport);
    };
    const size=async(width,height=844)=>page.setViewportSize({width,height});
    await page.addInitScript(()=>{
      const voice=new EventTarget();
      voice.voices=[{name:'Remote English',lang:'en-US',localService:false}];
      voice.spoken=[];voice.stops=0;
      voice.getVoices=()=>voice.voices;
      voice.speak=u=>voice.spoken.push(u);
      voice.cancel=()=>voice.stops++;
      Object.defineProperty(window,'speechSynthesis',{configurable:true,value:voice});
      Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{
        constructor(text){this.text=text;}
      }});
    });
    await page.goto(base);
    await click('#ekgReadingLaunch');
    await page.waitForFunction(()=>!document.querySelector('[data-w=check]').disabled);
    const context=id=>page.waitForFunction(id=>window.ContextualAudio?.inspect().lessonId===id,id);
    await context('M08.07');
    assert.equal(await w('steps').locator('button').count(),6);
    const voice=w('coach').locator('[data-device-voice]');
    const deviceTest=!!await voice.count();
    assert.equal(await page.evaluate(()=>speechSynthesis.spoken.length),0);
    if(deviceTest){
      assert.ok(await voice.isHidden(),'Do not use a network-only voice');
      await page.evaluate(()=>{
        speechSynthesis.voices.push({name:'Local English',lang:'en-US',localService:true});
        speechSynthesis.dispatchEvent(new Event('voiceschanged'));
      });
      await voice.click();
      const result=await page.evaluate(()=>[speechSynthesis.spoken.length,speechSynthesis.spoken[0]?.voice.localService]);
      assert.deepEqual(result,[1,true]);
      assert.equal(await voice.getAttribute('aria-pressed'),'true');
    }
    await w('paper').press('ArrowRight');await w('paper').press('ArrowRight');
    await w('paper').press('Enter');
    assert.match(await w('measure').innerText(),/1 of 3/);
    const ids=['M08.07','M08.08','M08.02','M08.02','M08.03','M08.05'];
    for(let i=1;i<ids.length;i++){
      await w('steps').locator('button').nth(i).click();await context(ids[i]);
      assert.equal(await w('coach').getAttribute('data-coach'),'ekg'+(i+1));
      if(i===1&&deviceTest){
        await page.evaluate(()=>speechSynthesis.spoken[0].onend());
        assert.deepEqual(await page.evaluate(()=>[speechSynthesis.stops,speechSynthesis.spoken.length]),[1,1]);
      }
      if(i===3){
        const before=await w('measure').innerText();
        await w('paper').press('ArrowLeft');
        assert.notEqual(await w('measure').innerText(),before);
        const question=await w('heading').boundingBox(),strip=await w('paper').boundingBox();
        assert.ok(question.y<strip.y,'On a phone show the instruction before the tracing');
        await fit('PR at 390');await take('ekg-instructions');
      }
    }
    await w('show').click();
    await w('reference').locator('summary').click();
    await page.waitForFunction(()=>document.querySelector('[data-w=reference] img')?.naturalWidth>0);
    await w('exit').click();
    console.log('EKG course audio map, prompts, keyboard, layout and slide comparison passed.');

    const waiting=new Promise(resolve=>{finishBreathing=resolve;});
    await page.route('**/respiratory-study/assets/breathing-data.js',async route=>{await waiting;await route.continue();});
    await click('#respiratorySimulatorLaunch');
    const art=q('[data-li-art]');
    await art.locator('[data-li-part="right-middle"]').first().waitFor();
    await q('[data-organ-host]').waitFor({state:'hidden'});
    assert.equal(await q('[data-li-level] option').count(),13);
    await art.locator('[data-li-part="right-middle"]').first().tap();
    assert.match(await q('[data-li-readout]').innerText(),/right middle/i);
    await click('[data-breath-stay]');finishBreathing();
    assert.match(await q('[data-load-status]').innerText(),/Illustrated view/);
    await click('[data-li-forward]');
    assert.equal(await q('[data-explorer-fallback]').getAttribute('data-explorer-lobe'),'right-middle');
    assert.equal(await q('[data-li-level]').inputValue(),'3');
    const move=async (n,id)=>{
      await q('[data-li-level]').selectOption(String(n));
      assert.equal(await art.getAttribute('data-lung-level'),id);
      assert.equal(await q('[data-explorer-fallback]').getAttribute('data-explorer-lobe'),'right-middle');
    };
    const airwayPrompt=q('[data-li-coach]');
    assert.equal(await airwayPrompt.getAttribute('data-coach'),'lobar');
    await context('M05.03');
    await move(1,'trachea');
    assert.equal(await airwayPrompt.getAttribute('data-coach'),'trachea');
    assert.match(await airwayPrompt.textContent(),/cricoid/i);
    await art.locator('[data-li-part="epiglottis"]').press('Enter');
    assert.match(await q('[data-li-note]').innerText(),/swallow/);
    await art.locator('[data-li-part="cricoid"]').tap();
    assert.match(await q('[data-li-note]').innerText(),/complete ring/);
    await context('M05.02');
    await take('illustrated-trachea');
    await move(7,'terminal');
    assert.equal(await airwayPrompt.getAttribute('data-coach'),'terminal');
    await context('M05.04');
    await q('[data-li-caliber]').press('Home');
    assert.match(await q('[data-li-area]').innerText(),/25% open area/);
    const quiz=q('[data-explorer-fallback]');
    await quiz.locator('input[value="1"]').check();await quiz.locator('[data-explorer-reveal]').click();
    assert.match(await quiz.locator('[data-explorer-feedback]').innerText(),/Revise/);
    await quiz.locator('input[value="0"]').check();await quiz.locator('[data-explorer-reveal]').click();
    assert.match(await quiz.locator('[data-explorer-feedback]').innerText(),/fits/);
    await click('[data-li-next]');
    assert.equal(await q('[data-explorer-fallback] input:checked').count(),0);
    await move(10,'sacs');
    await art.locator('[data-li-part="pocket"]').first().press('Enter');
    assert.equal(await art.getAttribute('data-lung-level'),'alveoli');
    await click('[data-li-next]');
    assert.equal(await airwayPrompt.getAttribute('data-coach'),'membrane');
    await context('M05.08');
    await q('[data-li-choice]').selectOption('carbon');
    await q('[data-li-time]').press('End');await q('[data-li-time]').press('ArrowLeft');
    assert.match(await q('[data-li-phase]').innerText(),/Exhale/);
    assert.match(await q('[data-li-caption]').innerText(),/CO₂ ↑ toward air/);
    assert.ok(await q('[data-li-gas=oxygen]').isHidden());
    assert.ok(await q('[data-li-gas=carbon]').isVisible());
    const directions=await page.evaluate(()=>Array.from(document.querySelectorAll('[data-li-particle]'),
      e=>[e.dataset.liParticle,Math.sign(e.dataset.last-e.dataset.first)]));
    assert.deepEqual(directions,[['oxygen',1],['carbon',-1]]);
    await fit('Barrier');await size(320);await fit('Barrier at 320');
    await click('[data-text-size]');await fit('Barrier at 200%');
    await click('[data-text-size]');await size(390);
    await click('[data-li-forward]');
    await click('[data-li-transparent]');
    await fit('Transparent lungs');
    await click('#cardiorespiratoryStudy [data-home]');
    console.log('Illustrated anatomy, lobe continuity, prediction, gases and large text passed.');

    // Hold the local renderer script so the diagram can be used during a slow load.
    const barrier=new Promise(resolve=>{finishRequest=resolve;});
    await page.route('**/heart-study-v3/anatomy.js',async route=>{await barrier;await route.continue();});
    await click('#heartV3Launch');
    await click('[data-h3-preparing] button');
    finishRequest();
    await q('#heartV3Study.h3-illustrated').waitFor();
    const topic=k=>click('button[data-heart-topic="'+k+'"]');
    const part=k=>q('[data-h3-fallback] [data-heart-part="'+k+'"][role=button]');
    const feedback=q('[data-heart-question] [role=status]');
    await topic('chambers');
    await click('[data-heart-practice]');
    assert.equal(await q('[data-h3-chamber][aria-pressed=true]').count(),0);
    assert.ok(await q('.ha-names').first().isHidden());
    await part('lv').press('Enter');
    assert.equal(await feedback.getAttribute('data-correct'),'false');
    await part('ra').press('Enter');
    assert.equal(await feedback.getAttribute('data-correct'),'true');
    await click('[data-heart-next]');
    assert.equal(await feedback.getAttribute('data-correct'),null);
    await part('rv').press('Enter');
    assert.equal(await feedback.getAttribute('data-correct'),'true');
    await click('[data-heart-stop]');await topic('valves');
    await click('[data-heart-cycle="isovolumetric-contraction"]');
    assert.equal(await q('.ha-picture [data-open=true]').count(),0);
    await click('[data-heart-cycle="ejection"]');
    for(const id of ['aortic','pulmonary'])assert.equal(await part(id).getAttribute('data-open'),'true');
    for(const [id,hasCords] of [['mitral',true],['aortic',false],['tricuspid',true],['pulmonary',false]]){
      await part(id).press('Enter');
      assert.equal(await q('.heart-support').isVisible(),hasCords,'Support controls for '+id);
      if(!hasCords)assert.match(await q('.heart-name').innerText(),/without supporting cords/i);
    }
    assert.match(await q('.heart-cycle-cue').innerText(),/right ventricle.*pulmonary trunk/i);
    await click('[data-heart-cycle="passive-filling"]');
    assert.equal(await page.evaluate(()=>HeartV3Study.getState().sample.rightPhase),'passive-filling');
    assert.match(await q('.heart-cycle-cue').innerText(),/higher in the pulmonary trunk/i);
    await click('[data-heart-practice]');await part('mitral').press('Enter');
    assert.ok(await q('.heart-support').isVisible());
    assert.equal(await feedback.getAttribute('data-correct'),'true');
    await topic('flow');
    const lessonName=id=>q('button[data-heart-topic="'+id+'"]').innerText();
    assert.equal(await lessonName('flow'),'Trace blood');
    assert.ok(await q('.heart-phases .h3-transport').isHidden());
    await click('.heart-phases > summary');
    assert.ok(await q('.heart-phases [data-h3-scrub]').isVisible());
    await click('.heart-phases > summary');
    await checkContrast(page,'#heartV3Study button, #heartV3Study select');await click('[data-h3-action="flow-next"]');
    assert.match(await q('[data-flow-name]').innerText(),/Superior and inferior/);
    await click('[data-flow-predict]>summary');
    const destination=name=>q('.heart-destinations').getByRole('button',{name,exact:true}).click();
    const result=q('[data-flow-predict] [role=status]');
    await destination('Left atrium');assert.equal(await result.getAttribute('data-correct'),'false');
    await destination('Right atrium');assert.equal(await result.getAttribute('data-correct'),'true');
    await click('[data-h3-action="flow-isolate"]');
    assert.equal(await result.getAttribute('data-correct'),'true');
    await click('[data-h3-action="flow-isolate"]');
    for(let i=0;i<17;i++){
      await q('[data-h3-flow-stop]').selectOption(String(i));
      const names=await q('.heart-destinations button').allTextContents();
      assert.equal(new Set(names).size,2);
      assert.doesNotMatch(await q('[data-h3-flow-current]').textContent(),/systemicReturn|pulmonaryReturn|undefined|NaN/);
    }
    await q('[data-h3-flow-stop]').selectOption('8');
    await page.evaluate(()=>HeartV3Study.seek(.113));
    assert.match(await q('[data-h3-flow-current]').innerText(),/reverse/);
    await topic('conduction');
    assert.equal(await lessonName('conduction'),'Electrical signal');
    assert.ok(await q('.h3-transport [data-h3-scrub]').isVisible());
    await checkContrast(page,'#heartV3Study button, #heartV3Study select');
    const phase=()=>page.evaluate(()=>HeartV3Study.getState().sample.electrical.stage);
    const start=await phase();
    await click('[data-h3-action="electrical-next"]');assert.notEqual(await phase(),start);
    assert.equal(await page.evaluate(()=>HeartV3Study.getState().fallback),true);
    await fit('Conduction');await take('illustrated-signal');
    const paper=q('[data-signal-paper]');
    const onPaper=async label=>assert.equal(await q('[data-signal-landmark]').innerText(),label);
    await onPaper('P wave');
    await click('[data-h3-action="electrical-previous"]');assert.equal(await phase(),start);
    await click('[data-signal-paper] [data-wave=QRS]');await onPaper('QRS complex');
    await paper.press('ArrowRight');await onPaper('ST segment');
    await paper.press('ArrowLeft');await onPaper('QRS complex');
    await click('[data-signal-paper] [data-wave=T]');await onPaper('T wave');
    await paper.press('Home');await onPaper('Before P');
    await paper.press('End');await onPaper('TP segment');
    assert.equal(await page.evaluate(()=>HeartV3Study.getState().playing),false);
    await paper.press('ArrowRight');assert.equal(await phase(),start);
    await size(1200);await fit('Wide illustrated conduction');await take('illustrated-wide');
    await size(390);
    await click('.heart-read-ekg');
    assert.ok(await w('paper').isVisible());await w('exit').click();
    console.log('Slow loading, illustrated heart selection, valves, practice and conduction passed.');

    const course=()=>page.evaluate(()=>GuidedCourse.inspect());
    await click('#startFullCourse');
    await q('[data-seq-mode]').waitFor();
    const saved=await course();
    await click('[data-seq-mode]');
    await q('#homeMenu:not(.hidden)').waitFor();
    assert.equal((await course()).mode,'explore');
    await click('[data-seq-mode]');
    await page.waitForFunction(()=>GuidedCourse.inspect().mode==='guided');
    assert.equal((await course()).sourcePage,saved.sourcePage);
    for(const [pageNumber,level,focus] of [[58,'trachea','epiglottis'],[62,'respiratory','pocket'],[79,'membrane','epithelium']]){
      await page.evaluate(n=>GuidedCourse.select(GuidedCourse.sequence().find(x=>x.pages[0]<=n&&x.pages[1]>=n).id),pageNumber);
      await q('[data-seq-page]').selectOption(String(pageNumber));
      await click('[data-seq-mode]');
      await q('[data-li-art][data-lung-level="'+level+'"]').waitFor();
      assert.equal(await q('[data-li-art]').getAttribute('data-lung-focus'),focus);
      await click('[data-seq-mode]');
      await page.waitForFunction(()=>GuidedCourse.inspect().mode==='guided');
      assert.equal((await course()).sourcePage,pageNumber);
    }
    await page.evaluate(()=>GuidedCourse.select(GuidedCourse.sequence().find(x=>x.pages[0]===415).id));
    await click('[data-seq-mode]');
    await q('#ekgWalkthrough[data-reading-step="3"]').waitFor();
    await click('[data-seq-mode]');
    await page.waitForFunction(()=>GuidedCourse.inspect().mode==='guided');
    const restored=await course();
    assert.equal(restored.sourcePage,415);
    assert.equal(restored.playing,false);
    assert.ok(await w('paper').isHidden());
    await click('[data-seq-close]');
    await q('#continueFullCourse').waitFor();
    await click('#continueFullCourse');
    assert.equal((await course()).sourcePage,415);
    assert.deepEqual(errors,[]);
    console.log('Returning to the exact slide, resume, and silent navigation passed.');
  }finally{finishRequest?.();finishBreathing?.();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
