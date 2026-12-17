/* Black-box practice regressions. Use the same HTTP server and CHROMIUM_PATH
   as the other Study Lab tests. No account or existing learner data is used. */
'use strict';
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const { graphicsArgs }=require('./study-browser.cjs');
const base=process.env.CARDIO_BASE_URL||'http://127.0.0.1:8765/';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:graphicsArgs});
  try{
    const p=await browser.newPage({viewport:{width:1024,height:768},hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const q=s=>p.locator(s), click=s=>q(s).click();
    for(const [id,launch,tab,reverse,term,definition] of [
      ['ecg','#ecgStudyLaunch','#ecgTabCards','#ecgReverseBtn','P wave','Atrial depolarization'],
      ['lead','#leadPlacementLaunch','#leadPlacementHome [data-tab=cards]','#leadCardReverse','V1','right sternal border']]){
      await p.goto(base);
      await click(launch);
      if(id==='ecg'){
        const labels=q('.ecg-3d-selection label');
        await labels.first().waitFor();
        const ratios=await labels.evaluateAll(nodes=>{
          function luminance(rgb){
            const [r,g,b]=rgb.match(/[\d.]+/g).map(s=>Number(s)/255)
              .map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
            return .2126*r+.7152*g+.0722*b;
          }
          return nodes.map(n=>(luminance(getComputedStyle(n).color)+.05)/
            (luminance(getComputedStyle(n.closest('#ecgInstrument')).backgroundColor)+.05));
        });
        assert.ok(ratios.length>=8 && ratios.every(r=>r>=4.5));
        console.log('ECG label contrast',ratios.length,Math.min(...ratios).toFixed(2));
      }
      await click(tab);
      const card=q('#'+id+'Flashcard');
      async function checkFace(front,showTerm){
        const visible=showTerm?term:definition, concealed=showTerm?definition:term;
        const tree=await card.ariaSnapshot();
        assert.equal(await card.getAttribute('aria-pressed'),String(!front));
        assert.ok((await card.getAttribute('aria-label')).includes(visible),tree);
        assert.ok(tree.includes(visible)&&!tree.includes(concealed),tree);
        if(id==='lead')assert.equal(await card.locator('[aria-hidden=false] svg').count(),Number(showTerm));
      }
      await checkFace(true,true);
      await card.press('Enter');await checkFace(false,false);
      await card.press('Space');await checkFace(true,true);
      await click(reverse);await checkFace(true,false);
      await click('#'+id+'CardFlip');await checkFace(false,true);
      await card.click();await checkFace(true,false);
      console.log(id,'front, back, reverse, keyboard and touch targets passed');
    }
    await p.goto(base);await click('#heartV3Launch');
    for(const [topic,selector,keys] of [
      ['valves','data-h3-inspect-valve',['mitral','aortic','tricuspid','pulmonary']],
      ['chambers','data-h3-chamber',['ra','rv','la','lv']]]){
      await click('[data-heart-topic='+topic+']');
      await click('[data-heart-practice]');
      for(const [i,key] of keys.entries()){
        const wrong=i===0?keys[2]:keys[0];
        const feedback=q('[data-heart-question] [role=status]');
        await click('['+selector+'='+wrong+']');
        assert.equal(await feedback.getAttribute('data-correct'),'false');
        assert.match(await feedback.innerText(),/Try again\. Hint for the (chamber|valve) to find:/);
        if(topic==='valves'&&i===0)assert.match(await feedback.innerText(),/Tricuspid.*Look for the two-leaflet/);
        await click('['+selector+'='+key+']');
        assert.equal(await feedback.getAttribute('data-correct'),'true');
        await click('[data-heart-next]');
      }
      console.log(topic,'four mistakes, hints and corrections passed');
    }
    await p.goto(base);await click('#startFullCourse');
    await p.getByText('Course outline, coverage and preferences',{exact:true}).click();
    for(const [page,finish] of [[500,'Finish review'],[658,'Finish review & see score']]){
      const unit=await p.evaluate(n=>SequentialCourseMap.units.findIndex(u=>u.pages[0]<=n&&u.pages[1]>=n),page);
      await q('[data-seq-unit-select]').selectOption(String(unit));
      await q('[data-seq-lesson-select]').selectOption('source.lesson.p0'+page);
      await click('[data-seq-review-start]');
      await q('[data-seq-review-finish]').waitFor();
      assert.equal(await q('[data-seq-review-finish]').innerText(),finish);
      if(page===500)assert.match(await q('[data-seq-status]').innerText(),/unscored/);
      if(page===658)await q('[data-seq-choices] input').nth(2).check();
      await click('[data-seq-review-finish]');
      assert.match(await q('[data-seq-review-result]').innerText(),page===500?/90 unscored responses/:/multiple-choice score: 1 \/ 1/);
      assert.equal(await p.evaluate(()=>GuidedCourse.inspect().progress.markedComplete),false);
    }
    for(const choice of [null,0,2]){
      await click('[data-seq-review-retake]');
      const options=q('[data-seq-choices] input');
      if(choice!==null)await options.nth(choice).check();
      await click('[data-seq-reveal]');
      await q('[data-seq-source-answer]').waitFor();
      await click('[data-seq-reveal]');
      await q('[data-seq-choices]').waitFor();
      assert.equal(await q('[data-seq-choices] input:disabled').count(),4);
      await click('[data-seq-review-finish]');
      const result=await q('[data-seq-review-result]').innerText();
      assert.ok(result.includes('multiple-choice score: '+(choice===2?1:0)+' / 1'),result);
      assert.ok(result.includes((choice===null?1:0)+' blank response fields'),result);
    }
    assert.deepEqual(errors,[]);
    console.log('Unscored strip and keyed choice review labels passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
