'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true});
    const base=process.env.CARDIO_BASE_URL||'http://127.0.0.1:8765/',errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base);await p.click('#labelingLaunch');
    await p.getByRole('button',{name:/Identify the structures of the heart/}).click();
    const first=p.getByRole('combobox',{name:'Diagram label 1',exact:true});
    await first.selectOption('Aorta');
    await p.getByRole('combobox',{name:'Diagram label 2',exact:true}).selectOption('Aorta');
    await p.click('#checkBtn');
    assert.equal(await p.locator('.slot-success').count(),1);
    assert.match(await p.locator('.slot-no .slot-correct').first().innerText(),/^Incorrect\. Answer: Superior Vena Cava/);
    assert.ok(await p.locator('.slot-row').nth(2).innerText().then(t=>t.includes('Unanswered. Answer:')));
    assert.ok(await first.isDisabled());
    assert.ok(await p.locator('.slot-sel').evaluateAll(all=>all.every(e=>e.ariaLabel&&document.getElementById(e.getAttribute('aria-describedby')))));
    await p.goto(base);await p.click('#randomLaunch');
    await p.click('#randomSetup [onclick="selectEverything()"]');
    await p.click('#randomSetup [onclick="setCountAll()"]');
    await p.click('#randomSetup [onclick="beginRandom()"]');
    // Traverse the actual mixed bank until we meet both question types.
    let slots=false,choice=false;
    for(let i=0;i<700&&!(slots&&choice);i++){
      if(await p.locator('.slot-sel').count()){
        await p.locator('.slot-sel').first().selectOption({index:1});await p.click('#checkBtn');
        assert.ok(await p.locator('.slot-no').count());slots=true;
      }else{await p.locator('#qoptions .opt').first().click();choice=true;}
      assert.ok(await p.locator('#nextBtn').isEnabled());await p.click('#nextBtn');
    }
    assert.ok(slots&&choice);assert.deepEqual(errors,[]);
    console.log('PASS heart labels: correct, wrong, blank, accessible names, mixed quiz continuation.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
