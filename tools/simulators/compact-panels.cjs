'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader']});
  try{
    const p=await b.newPage({viewport:{width:820,height:1180},hasTouch:true}),errors=[];
    p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
    const q=s=>p.locator(s),tap=s=>q(s).tap();
    async function tool(key){
      await tap('[data-study-tool='+key+']:visible');
      assert.equal(await q('[data-study-tool][aria-pressed=true]:visible').count(),1);
      assert.equal(await q('[data-study-tool='+key+']:visible').getAttribute('aria-pressed'),'true');
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),key+' overflow');
      assert.ok(await q('.study-tools button:visible').evaluateAll(nodes=>nodes.every(e=>e.offsetHeight>=44)));
    }
    async function log(label,selectors){
      await p.evaluate(()=>scrollTo(0,0));
      const metrics=await p.evaluate(selectors=>{
        const data={height:document.documentElement.scrollHeight};
        for(const selector of selectors){
          const rect=[...document.querySelectorAll(selector)].find(e=>e.getClientRects().length).getBoundingClientRect();
          data[selector]=[Math.round(rect.top),Math.round(rect.bottom)];
        }
        return data;
      },selectors);
      console.log(p.viewportSize().width,label,JSON.stringify(metrics));return metrics;
    }
    for(const [width,height] of [[820,1180],[1024,768],[390,844]]){
      await p.setViewportSize({width,height});
      await p.goto(process.env.CARDIO_BASE_URL||'http://127.0.0.1:8765/');await tap('#heartV3Launch');
      await q('.heart-v3-canvas').waitFor();await tap('[data-heart-topic=valves]');
      await tap('[data-h3-inspect-valve=tricuspid]');await tap('[data-heart-cycle=ejection]');
      const heartTime=()=>p.evaluate(()=>HeartV3Study.getState().time);
      const time=await heartTime();
      const h=await log('valves',['.h3-stage','.h3-transport','.study-tools','.h3-valve-cards','.heart-support']);
      if(width>=800)assert.ok(h['.h3-valve-cards'][1]<=height&&h['.h3-transport'][1]<=height);
      await tool('readings');assert.ok(await q('.heart-readings').isVisible());
      assert.ok(!await q('.h3-live-panel').isVisible());
      await tool('practice');await q('[data-h3-prediction]').fill('test prediction');
      await tap('[data-h3-action=reveal]');assert.ok(await q('[data-h3-rubric]').isVisible());
      await tool('more');await tap('.heart-options .heart-tools:not(.heart-explanation) > summary');
      assert.ok(await q('.h3-viewbar').isVisible());
      await tool('practice');assert.equal(await q('[data-h3-prediction]').inputValue(),'test prediction');
      await tool('inspect');assert.equal(await heartTime(),time);
      assert.equal(await q('[data-h3-inspect-valve=tricuspid]').getAttribute('aria-pressed'),'true');
      await tap('[data-h3-action=home]');await tap('#respiratorySimulatorLaunch');
      await q('.sim-breath-canvas canvas').waitFor();
      await log('anatomy',['.sim-breath-canvas','.study-tools','.sim-breath-transport','.airway-tools','[data-breath-select]']);
      await tap('[data-explorer-quick-next]');await tool('breath');
      const lungs=await log('CO2',['.sim-breath-canvas','.sim-breath-transport','[data-resp-phase="4"]']);
      if(width>=800)assert.ok(lungs['[data-resp-phase="4"]'][1]<=height);
      await tap('[data-resp-phase="4"]');assert.match(await q('[data-resp-clock]').innerText(),/40.0 mmHg/);
      const lungTime=()=>p.evaluate(()=>CardiorespiratoryStudy.getState().time);
      const phase=await lungTime();
      await tool('practice');await q('[data-ventilation-form] input[name=rr]').fill('14');
      await tap('[data-ventilation-form] button');assert.match(await q('[data-ventilation-result]').innerText(),/7.00/);
      await tool('more');await tool('anatomy');assert.equal(await q('[data-airway-level]').inputValue(),'1');
      assert.equal(await lungTime(),phase);
      await tool('practice');assert.equal(await q('[data-ventilation-form] input[name=rr]').inputValue(),'14');
      await tool('more');await tap('[data-unload-anatomy]');await tool('anatomy');
      assert.ok(await q('[data-li-level]').isVisible());
      await tool('practice');assert.ok(await q('[data-explorer="text"]').isVisible());
      await tool('breath');await tap('[data-resp-phase="1"]');
      await tap('[data-text-size]');
      for(const key of ['breath','practice','more','anatomy'])await tool(key);
      await tap('[data-text-size]');await tap('#cardiorespiratoryStudy [data-home]');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS panel toggles, clock, structure, level, interaction, calculator and answer retention, 2D, 200% lung controls.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
