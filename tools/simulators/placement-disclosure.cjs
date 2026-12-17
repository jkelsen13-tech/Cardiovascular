/* Exercise all randomized placement questions, first with the moving 3D
   torso, then with its no-WebGL map. Keep guided aids enabled on entry. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {graphicsArgs}=require('./study-browser.cjs');
const base=process.env.CARDIO_BASE_URL||'http://127.0.0.1:8765/';
(async()=>{
  for(const fallback of [false,true]){
    const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
      args:fallback?['--disable-webgl','--disable-gpu']:graphicsArgs});
    try{
      const p=await browser.newPage({hasTouch:true,viewport:{width:820,height:1180}});
      p.setDefaultTimeout(20000);
      const q=s=>p.locator(s),click=s=>q(s).click(),errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(base);await click('#leadPlacementLaunch');
      const surface=fallback?'#lead2DFallback .lead-map':'#lead3DHost[data-ready=true] canvas';
      await q(surface).waitFor();
      await click('#leadIcsToggle');
      await q('[data-lesson-label="ics4"]:visible').waitFor();
      await click('#lead-tab-quiz');await click('#leadQuizStart');
      let taps=0,identify=0;
      for(let i=0;i<31;i++){
        const prompt=await q('#leadQuizPrompt').textContent();
        assert.equal(await q('.lead-concept-legends:visible').count(),0);
        if(await q('.lead-quiz-3d').count()){
          taps++;
          await q(surface).waitFor();
          assert.equal(await q('[data-lesson-label]:visible, [data-map-marker]:visible, .lead-3d-marker-button:visible').count(),0);
          assert.equal(await q('#leadIcsToggle').isDisabled(),true);
          assert.equal(await q('#leadIcsToggle').getAttribute('aria-pressed'),'false');
          if(!fallback)assert.equal(await q('#lead3DHost').getAttribute('data-lesson'),'');
          await q(surface).tap({position:{x:14,y:118}});
          await q('#leadQuizFeedback').waitFor();
          assert.equal(await q('#leadIcsToggle').isEnabled(),true);
          await q('[data-lesson-label="ics4"]:visible').waitFor();
          if(/4th intercostal/.test(prompt))assert.match(await q('#leadQuizFeedback').innerText(),/Not quite/);
        }else{
          if(prompt.includes('Which lead is highlighted')){
            identify++;
            assert.equal(await q('.lead-identify-dot').innerText(),'?');
          }
          await click('[data-quiz-opt="0"]');
          if(prompt.includes('Which lead is highlighted'))assert.equal(await q('.lead-identify-dot').innerText(),'V4');
        }
        await click('#leadQuizNext');
      }
      assert.equal(taps,9);
      assert.equal(identify,1);
      assert.match(await q('#leadQuizPanel').innerText(),/Quiz results/i);
      assert.deepEqual(errors,[]);
      console.log(fallback?'Illustrated':'3D','31 questions, including',taps,'tap and',identify,'identify passed');
    }finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
