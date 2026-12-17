'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader']});
  try{
    const p=await b.newPage({viewport:{width:820,height:1180},hasTouch:true}),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(process.env.CARDIO_BASE_URL||'http://127.0.0.1:8765/');
    await p.click('#respiratorySimulatorLaunch');
    await p.click('#cardiorespiratoryStudy [data-tab=guided]');
    const expected=[['M05.03','M05.04','M05.08'],['M05.06','M05.07'],['M05.09','M05.08'],['M06.04'],[],[]];
    const select=p.locator('[data-audio-dock-lesson]'),play=p.locator('[data-audio-dock-play]');
    for(let i=0;i<7;i++){
      if(i)await p.click('#cardiorespiratoryStudy [data-lesson="1"]');
      const ids=expected[i%6];
      assert.equal(await select.inputValue(),ids[0]||'');
      assert.deepEqual(await select.locator('option').evaluateAll(os=>os.map(o=>o.value).filter(Boolean)),ids);
      if(ids.length){
        await p.waitForFunction(()=>!document.querySelector('[data-audio-dock-play]').disabled);
        if(i===3){await play.click();await p.waitForFunction(()=>ContextualAudio.audio.currentTime>0);}
      }else{
        assert.ok(await play.isDisabled());
        assert.ok(await p.evaluate(()=>ContextualAudio.audio.paused&&!ContextualAudio.audio.hasAttribute('src')));
      }
    }
    assert.deepEqual(errors,[]);console.log('PASS six respiratory lesson audio selections, stop when unavailable, wrap to first lesson.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
