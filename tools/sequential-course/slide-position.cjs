/* Measure every animation frame, not just the final settled scroll position.
   The delayed image is served by the real local HTTP server, not a fixture. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.CARDIO_BASE_URL||'http://127.0.0.1:8765/';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    for(const [width,height] of [[820,1180],[1024,768],[390,844]]){
      const p=await browser.newPage({viewport:{width,height},hasTouch:true});
      const q=s=>p.locator(s),click=s=>q(s).click(),errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.route('**/private-course/page/2.png',async r=>{
        await new Promise(resolve=>setTimeout(resolve,180));await r.continue();
      });
      await p.goto(base);await click('#startFullCourse');
      const ready=()=>p.waitForFunction(()=>{
        const s=GuidedCourse.inspect(),img=document.querySelector('[data-seq-source-image]');
        return !s.loading&&!s.busy&&!s.preparing&&!img.hidden&&img.complete&&img.naturalWidth>0;
      });
      const watch=async y=>p.evaluate(async y=>{
        scrollTo(0,y);
        await new Promise(requestAnimationFrame);
        window.movements=[];
        function sample(){
          if(!window.movements)return;
          const frame=document.querySelector('.sc-source-frame').getBoundingClientRect();
          const controls=document.querySelector('.sc-control-panel').getBoundingClientRect();
          movements.push([scrollY,frame.height,frame.top,controls.top]);
          requestAnimationFrame(sample);
        }
        sample();
      },y);
      const finish=async label=>{
        await ready();
        await p.waitForTimeout(100);
        const changes=await p.evaluate(()=>{
          const rows=window.movements;window.movements=null;
          return rows[0].map((v,i)=>Math.max(...rows.map(row=>Math.abs(row[i]-v))));
        });
        console.log(width,height,label,'max movement (px): scroll, frame height, frame top, controls top',changes);
        assert.ok(changes.slice(0,3).every(v=>v<=2),label+' moved the page or slide');
        if(label==='delayed next'||label==='previous')assert.ok(changes[3]<26,label+' collapsed the controls');
      };
      await ready();
      for(const [direction,label] of [['next','delayed next'],['prev','previous']]){
        const control=q('[data-seq-page-'+direction+']');
        await control.focus();await watch(80);
        await p.keyboard.press('Enter');
        await finish(label);
        if(direction==='next')assert.ok(await control.evaluate(e=>document.activeElement===e));
      }
      const outline=p.getByText('Course outline, coverage and preferences',{exact:true});
      await outline.click();
      await q('[data-seq-unit-select]').selectOption('5');
      await q('[data-seq-lesson-select]').selectOption('source.lesson.p0453');
      await outline.click();
      await click('[data-seq-continue]');await ready();
      const seek=q('[data-seq-seek]');
      await seek.focus();await watch(width>=1000?180:width===390?630:450);
      await p.keyboard.press('ArrowRight');
      await finish('same cue seek');
      assert.ok(await seek.evaluate(e=>document.activeElement===e));
      // Start close to the measured boundary and let native audio advance.
      await p.evaluate(()=>GuidedCourse.seek(10.6));await ready();
      assert.equal(await q('[data-seq-page]').inputValue(),'456');
      await click('[data-seq-play]');
      await watch(width>=1000?180:width===390?630:450);
      await p.waitForFunction(()=>GuidedCourse.inspect().sourcePage===458);
      await finish('automatic 456 to 458');
      assert.deepEqual(errors,[]);
      await p.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
