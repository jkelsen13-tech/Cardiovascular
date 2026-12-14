/* Exercise actual buttons and the retained course tracing, with optional evidence
   captured only when REVIEW_OUT is set. Uses the project's normal static server. */
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {graphicsArgs,checkContrast}=require('./study-browser.cjs');
const base=process.env.CARDIO_BASE_URL||'http://127.0.0.1:8765/';
const timeout=Number(process.env.STUDY_TIMEOUT||45000);
const folder=process.env.REVIEW_OUT;
(async()=>{
  const browser=await chromium.launch({headless:true,timeout,executablePath:process.env.CHROMIUM_PATH||undefined,
    args:graphicsArgs});
  const errors=[];
  try {
    const page=await browser.newPage({viewport:{width:1280,height:880},hasTouch:true});
    page.setDefaultTimeout(timeout);
    page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message);});
    page.on('console',e=>{if(e.type()==='error')console.error('Console',e.text().slice(0,180));});
    const q=s=>page.locator(s), w=id=>q('[data-w="'+id+'"]'), a=id=>q('[data-h3-action="'+id+'"]'),
      take=async name=>{
        if(!folder)return;
        fs.mkdirSync(folder,{recursive:true});
        await page.screenshot({type:'jpeg',quality:90,path:path.join(folder,name+'.jpg')});
      };
    const fit=async label=>{
      const metrics=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
      assert.ok(metrics[0]<=metrics[1]+1,label+' overflow '+metrics);
    };
    const size=async width=>{await page.setViewportSize({width,height:width<640?844:880});};
    await page.goto(base);
    console.log('Home loaded.');
    await q('#homeMenu .lab-tiles').waitFor();
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    await take('menu');await fit('menu');
    assert.equal(await q('body > header').count(),1);
    assert.equal(await q('#homeMenu .lab-practice button').count(),7);
    for(const [id,screen] of [['randomLaunch','randomSetup'],['moduleLaunch','moduleList'],
      ['topicsLaunch','topicList'],['labelingLaunch','labelingList'],['kahootLaunch','kahootHome']]){
      await q('#'+id).click();
      assert.ok(await q('#'+screen).isVisible(),id+' opens existing activity');
      await page.evaluate(()=>window.goHome());
      await q('#homeMenu').waitFor();
    }
    console.log('Existing practice test, module, topic, labeling and review links passed.');
    await size(390);await take('menu-phone');await fit('menu-phone');await size(1280);
    if(!process.env.SKIP_EKG){
      await q('#ekgReadingLaunch').click();
      await page.waitForFunction(()=>!document.querySelector('[data-w=check]').disabled);
      await take('ekg-first');await fit('EKG');
      const point=async x=>{
        const box=await w('strip').boundingBox(),paper=await w('paper').boundingBox();
        const pixel=box.x+box.width*x/750;
        assert.ok(pixel>=paper.x&&pixel<=paper.x+paper.width,'point in displayed tracing '+x);
        await page.mouse.click(pixel,paper.y+.52*paper.height);
      };
      const next=async label=>{
        await w('check').click();
        assert.ok(await w('next').isVisible(),label+' '+await w('hint').innerText());
        await w('next').click();
      };
      await point(35);await w('check').click();
      assert.match(await w('hint').innerText(),/three/i);
      await point(130);await point(224);
      await w('options').locator('button').first().click();
      await next('R peaks');
      for(const peak of [35,130,224,317,409,505,600,697])await point(peak);
      await take('ekg-count');await next('Rate');
      await point(488);await next('P wave');
      console.log('Peak marking, beat count and P wave passed.');
      for(const [label,left,right] of [['PR',480,500],['QRS',500,510],['QT',500,550]]){
        await q('[data-handle="0"]').click();
        await point(left);
        await q('[data-handle="1"]').click();
        await point(right);
        await fit(label);
        if(label==='PR')await take('ekg-calipers');
        if(label==='QRS'){await size(390);await take('ekg-phone');await fit('ekg-phone');}
        if(label==='QT')await size(1280);
        await next(label);
      }
      await w('options').locator('button').nth(1).click();
      await w('check').click();await w('next').waitFor();
      assert.match(await w('hint').innerText(),/sinus/i);
      await take('ekg-synthesis');await w('next').click();
      await q('#ecgPick').waitFor();
      assert.equal(await q('#ecgPickBtns button').count(),await page.evaluate(()=>ECG_CASES.length+1));
      await q('#ecgPickBtns .topic-btn').first().click();
      await page.waitForFunction(()=>document.querySelector('#ecgStrip img')?.naturalWidth>0);
      assert.ok(await q('#ecgQuiz').isVisible());
      assert.ok(await w('paper').isHidden());
      await q('#ecgQuiz button[onclick="showEcg()"]').click();
      await q('#ecgHome button[onclick="ecgBackHome()"]').click();
      await q('#homeMenu').waitFor();
      console.log('All six steps and interpretation passed.');
    }
    await q('#heartV3Launch').click();
    await q('#heartV3Study:not(.hidden)').waitFor();
    const topic=async id=>{
      const count=()=>page.evaluate(()=>Number(document.querySelector('[data-h3-render-host]').dataset.renderCount));
      const before=await count();
      await q('button[data-heart-topic="'+id+'"]').click();
      await checkContrast(page,'#heartV3Study button, #heartV3Study select');
      console.log('Opened '+id+' · '+((await count())-before)+' draws including layout');
    };
    try {
      await page.waitForFunction(()=>typeof HeartV3Study!=='undefined'&&
        (document.querySelector('[data-h3-render-host] canvas')||HeartV3Study.getState().fallback));
      await page.waitForFunction(()=>document.querySelector('[data-h3-status]')?.textContent.includes('ready')||HeartV3Study.getState().fallback);
    }catch(error){
      console.error('Heart status',await q('[data-h3-status]').allTextContents());await take('heart-error');throw error;
    }
    assert.equal(await page.evaluate(()=>HeartV3Study.getState().fallback),false,'Heart should mount in 3D');
    await fit('Heart');await take('heart-whole');
    console.log('Heart 3D loaded.');
    await topic('chambers');
    await q('[data-heart-practice]').click();
    assert.ok(await q('.heart-v3-labels').isHidden(),'Try without overlays first');
    assert.equal(await q('[data-h3-chamber][aria-pressed=true]').count(),0);
    await q('[data-h3-chamber="lv"]').click();
    assert.equal(await q('[data-heart-question] [role=status]').getAttribute('data-correct'),'false');
    await q('[data-h3-chamber="ra"]').click();
    assert.equal(await q('[data-heart-question] [role=status]').getAttribute('data-correct'),'true');
    await take('heart-chambers');await q('[data-heart-stop]').click();
    await topic('valves');await take('heart-valves');
    for(const id of ['mitral','tricuspid','pulmonary','aortic']){
      if(id!=='mitral')await q('[data-h3-inspect-valve="'+id+'"]').click();
      const line=q('.heart-v3-labels i[data-leaflet="'+id+'"]:not([hidden])');
      await line.waitFor({state:'visible'});
      const offset=await line.evaluate(el=>{
        const style=getComputedStyle(el),box=el.parentNode.getBoundingClientRect();
        return Math.hypot(parseFloat(style.left)-box.width/2,parseFloat(style.top)+parseFloat(style.height)/2-box.height/2);
      });
      assert.ok(offset>12,'Leader lands in the centre of the valve opening for '+id);
      if(id!=='mitral')await take('heart-valve-'+id);
    }
    await q('[data-h3-inspect-valve="mitral"]').click();
    await q('[data-heart-cycle="isovolumetric-contraction"]').click();
    const left=await page.evaluate(()=>HeartV3Study.getState().sample);
    assert.equal(left.leftPhase,'isovolumetric-contraction');
    assert.equal(left.valves.mitral.open||left.valves.aortic.open,false);
    await q('[data-heart-practice]').click();
    await q('[data-h3-inspect-valve="mitral"]').click();
    assert.equal(await q('[data-heart-question] [role=status]').getAttribute('data-correct'),'true');
    await topic('flow');await a('flow-next').click();
    assert.ok(await q('.heart-phases .h3-transport').isHidden());
    await take('heart-flow');
    assert.equal(await page.evaluate(()=>HeartV3Study.inspect().renderer.visibleOriginalMeshes.some(s=>/vena[ _]cava/i.test(s))),true);
    assert.doesNotMatch(await q('[data-h3-flow-current]').innerText(),/systemicReturn/);
    assert.equal(await page.evaluate(()=>HeartV3Study.getState().flowStep),1);
    await topic('conduction');await take('heart-signal');
    const initial=await page.evaluate(()=>HeartV3Study.getState().sample.electrical.stage);
    await a('electrical-next').click();
    assert.notEqual(await page.evaluate(()=>HeartV3Study.getState().sample.electrical.stage),initial);
    assert.equal(await page.evaluate(()=>HeartV3Study.getState().teachingTrace),'ecg');
    console.log('Chambers, valve cues, circulation and conduction passed.');
    await size(390);await fit('Heart phone');await take('heart-phone');
    await topic('chambers');await fit('Chambers phone');await take('chambers-phone');
    await size(320);await fit('Heart small');
    await a('inspector').click();
    assert.ok(await q('details[data-h3-inspector]').evaluate(e=>e.open));
    await a('fallback').click();
    assert.ok(await q('[data-h3-fallback] svg').first().isVisible());
    await topic('valves');await a('next').click();
    await topic('conduction');await q('.heart-read-ekg').click();
    assert.ok(await w('paper').isVisible());
    assert.equal(await q('#heartV3Study canvas').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Phone layout, fallback, EKG link and cleanup passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
