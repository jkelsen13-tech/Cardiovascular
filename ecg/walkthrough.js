/* Course example 3.1, pp. 429–436. Keep the original raster intact, with
   removable study marks in the same coordinate system as the source image.
   The practice trainer remains independent, including answer order and scoring. */
(function(){
  'use strict';
  const caseId='a6d28f';
  const example=ECG_CASES.find(row=>row.id===caseId);
  const parent=document.getElementById('home');
  if(!parent||!example)return;

  // The strip spans 150 small squares at 25 mm/s. Rounded guides are teaching
  // estimates for beat 6 on this image only. They are never a clinical ruler.
  const box=example.width/150;
  const peaks=[35,130,224,317,409,505,600,697];
  const beats=[18,112,206,299,391,488,582,680];
  const steps=[
    {
      title:'Regularity',page:430,question:'Are the beats evenly spaced?',
      action:'Tap three consecutive tall R peaks. Compare the two gaps.',
      tip:'Measure from the tip of one R wave to the tip of the next. Use the same landmark every time.',
      result:'Regular spacing',explain:'The gaps stay close to 19 small squares as you move across the strip. That supports a regular ventricular rhythm.'
    },{
      title:'Rate',page:431,question:'How fast is the heart beating?',
      action:'Mark every QRS complex once. Use its tall R peak on this tracing.',
      tip:'The short ticks above the grid mark two 3-second spans. Count across both halves and multiply by 10.',
      result:'About 80 beats per minute',explain:'Eight complexes occur in this six-second sample. Multiplying by 10 estimates a one-minute rate. It cannot tell you the exact rate over a longer recording.'
    },{
      title:'P waves',page:433,question:'Where is the P wave?',
      action:'Mark the small rounded wave just before the tall spike on beat 6.',
      tip:'Look for a similar shape before other QRS complexes. A P wave represents atrial depolarization.',
      result:'One upright P before each QRS',explain:'A small rounded wave of similar shape comes before each narrow spike. Compare several beats before deciding the pattern holds.'
    },{
      title:'PR interval',page:434,question:'How long is the PR interval?',
      action:'Move the start to the first rise of P. Move the end to the first deflection of the QRS.',
      tip:'Use the start of the P wave, where it first leaves the baseline. The PR interval includes atrial depolarization and conduction to the ventricles.',
      start:'P begins',end:'QRS begins',initial:[465,510],guide:[480,500],
      result:'PR ≈ 0.16 s',explain:'The worked example spans about four small squares. At 25 mm/s, 4 × 0.04 s = 0.16 s. The PR interval looks similar across the strip.'
    },{
      title:'QRS width',page:435,question:'How wide is the QRS complex?',
      action:'Place the start at the first quick deflection and the end where the final stroke meets the ST segment.',
      tip:'The end of QRS is the J point. Include the downward strokes. The complex represents ventricular depolarization.',
      start:'QRS begins',end:'J point',initial:[490,525],guide:[500,510],
      result:'QRS ≈ 0.08 s',explain:'The width is about two small squares. That is 2 × 0.04 s = 0.08 s. Measuring just the tall upward stroke would miss part of the complex.'
    },{
      title:'QT interval',page:436,question:'Where does the T wave end?',
      action:'Start at QRS onset and move the end guide to the T wave’s return to baseline.',
      tip:'QT includes ventricular depolarization and repolarization. The end of T here is broad. You can compare an estimate without assigning an exact score.',
      start:'QRS begins',end:'T ends',initial:[485,530],guide:[500,550],
      result:'QT ≈ 0.40 s in the slides',explain:'The course uses about 10 small squares. The thick tracing makes the end of T uncertain. This is a measured QT estimate. QTc would require a rate correction. No exact QT or QTc is graded.'
    }
  ];
  const root=document.createElement('section');
  root.id='ekgWalkthrough';root.className='hidden';
  root.setAttribute('aria-labelledby','ekgHeading');
  parent.append(root);
  root.innerHTML=`
    <header class="ekg-head">
      <div><p class="ekg-kicker">Guided example · Course strip 3.1</p>
      <h1 id="ekgHeading" tabindex="-1">Read a rhythm strip</h1></div>
      <button type="button" data-w="exit">Study menu</button>
    </header>
    <nav data-w="steps" aria-label="Six steps for reading an EKG"></nav>
    <div class="ekg-grid">
      <div class="ekg-visual">
        <div class="ekg-scale">
          <strong data-w="scale">6-second strip</strong><span>25 mm/s · 1 small square = 0.04 s</span>
        </div>
        <div class="ekg-paper" data-w="paper" tabindex="0" role="group"
          aria-label="Interactive course rhythm strip" aria-describedby="ekgKeys">
          <img data-w="strip" draggable="false" alt="Example 3.1. One rhythm strip with three-second time marks along its top.">
          <svg data-w="overlay" aria-hidden="true" preserveAspectRatio="none"></svg>
        </div>
        <div class="ekg-paper-actions">
          <button type="button" data-w="magnify"></button>
          <button type="button" data-w="clear">Reset marks</button>
          <span data-w="legend"></span>
        </div>
        <p data-w="error" role="alert" hidden>The strip could not load. <button type="button" data-w="retry">Retry image</button></p>
        <p id="ekgKeys" data-w="keys"></p>
        <div data-w="tools"></div>
        <output data-w="measure" aria-live="polite"></output>
      </div>
      <article class="ekg-task">
        <div class="ekg-question">
        <p data-w="number" class="ekg-kicker"></p>
        <h2 data-w="heading" tabindex="-1"></h2>
        <p data-w="prompt"></p>
        </div>
        <div class="ekg-responses">
        <div data-w="options"></div>
        <div data-w="hint" role="status"></div>
        <div class="ekg-check">
          <button type="button" class="ekg-primary" data-w="check">Check my work</button>
          <button type="button" data-w="show">Show example</button>
        </div>
        <details data-w="help"><summary>What to look for</summary><p></p></details>
        <div data-w="coach"></div>
        <details data-w="reference" hidden><summary>Compare with the course slide</summary><div></div></details>
        <div class="ekg-next">
          <button type="button" data-w="prev">← Back</button>
          <button type="button" data-w="next" class="ekg-primary" hidden>Next step →</button>
        </div>
        </div>
      </article>
    </div>
    <footer>Study exercise · Original tracing from the supplied course, page 429. Estimated landmarks apply to this example only.</footer>`;
  const q=name=>root.querySelector('[data-w="'+name+'"]');
  const paper=q('paper'),img=q('strip'),overlay=q('overlay');
  const full={x:0,y:0,w:750,h:235},beat={x:425,y:27,w:160,h:154};
  let at=0,work=[],active=false,ready=false,zoom=false,region=full,drag=null,cursor=null,readVersion=0;
  const item=()=>steps[at],state=()=>work[at],finished=()=>at===steps.length;
  const clean=step=>({marks:[],limits:step.initial?.slice(),handle:0,choice:null,revealed:false,tried:false,shown:false,changed:false});
  const round=x=>Math.round(x/box)*box;
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  const seconds=n=>(n*.04).toFixed(2);
  function button(label,callback,aria){
    const b=document.createElement('button');
    b.type='button';b.textContent=label;b.onclick=callback;
    if(aria)b.setAttribute('aria-label',aria);
    return b;
  }
  function setImageRegion(){
    region=zoom?beat:full;
    const {x,y,w,h}=region;
    paper.classList.toggle('ekg-close',zoom);
    paper.style.aspectRatio=w+' / '+h;
    Object.assign(img.style,{
      width:(example.width/w*100)+'%',height:(example.height/h*100)+'%',
      left:(-x/w*100)+'%',top:(-y/h*100)+'%'
    });
    overlay.setAttribute('viewBox',[x,y,w,h].join(' '));
    q('scale').textContent=zoom?'Beat 6 · enlarged':'6-second strip';
    q('magnify').textContent=zoom?'See full strip':'Enlarge beat 6';
    q('magnify').setAttribute('aria-pressed',String(zoom));
  }
  function dots(arr,y,color){
    return arr.map((x,i)=>`<g fill="${color}" stroke="white" stroke-width="${zoom?1:2}">
      <circle cx="${x}" cy="${y}" r="${zoom?3.4:8}"/>
      ${!zoom&&at===1?`<text x="${x}" y="198" text-anchor="middle" font-size="23" font-weight="700" stroke="none">${i+1}</text>`:''}</g>`).join('');
  }
  function bracket(start,end,y,color,caption=''){
    const n=zoom?3:8;
    return `<path d="M${start} ${y+n}v-${n}H${end}v${n}" fill="none" stroke="${color}" stroke-width="${zoom?1:2.7}"/>`+
      (caption?`<text x="${(start+end)/2}" y="${y-4}" text-anchor="middle" font-size="15" font-weight="700" fill="${color}">${caption}</text>`:'');
  }
  function ruler([a,b],color,source=false){
    const y=source?158:83;
    const width=zoom?.85:2.8;
    return `<rect x="${a}" y="93" width="${b-a}" height="61" fill="${color}" opacity=".13"/>`+
      [a,b].map((x,k)=>`<path d="M${x} 76V164" fill="none" stroke="${color}" stroke-width="${width}" ${source?'stroke-dasharray="3 1.6"':''}/>
      ${!source&&!state()?.revealed&&zoom?`<circle cx="${x}" cy="${k?164:76}" r="4.4" fill="${color}" stroke="#fff" stroke-width="1.1"/>`:''}`).join('')+bracket(a,b,y,color);
  }
  function paint(){
    const s=state(),source='#006555',pen='#2c429f';
    let svg='';
    if(finished()){
      svg=dots(peaks,43,source)+dots(beats,113,pen);
    }else if(at<=1){
      const marks=s.marks.slice().sort((a,b)=>a-b);
      if(at===0)for(let j=1;j<marks.length;j++)svg+=bracket(marks[j-1],marks[j],34,pen);
      svg+=dots(marks,46,pen);
      if(s.revealed){
        svg+=dots(peaks,46,source);
        if(at===0)for(let i=1;i<peaks.length;i++)svg+=bracket(peaks[i-1],peaks[i],185,source,Math.round((peaks[i]-peaks[i-1])/box)+' sq');
      }
    }else if(at===2){
      if(s.marks.length)svg+=dots(s.marks,118,pen);
      if(s.revealed)svg+=dots(beats,113,source);
    }else{
      if(!s.shown||s.changed)svg+=ruler(s.limits,pen);
      if(s.revealed)svg+=ruler(item().guide,source,true);
    }
    if(cursor!==null&&!finished()&&!s.revealed&&at<=2)svg+='<path stroke="'+pen+'" stroke-dasharray="4 3" stroke-width="'+(zoom?1:2)+'" d="M'+cursor+' 30V174"/>';
    overlay.innerHTML=svg;
    if(finished()){q('measure').textContent='Green marks show R peaks. Indigo marks show P waves.';return;}
    if(at===0)q('measure').textContent=s.marks.length+' of 3 peaks marked';
    if(at===1)q('measure').textContent=s.marks.length+' complexes × 10 ≈ '+(s.marks.length*10)+' bpm';
    if(at===2)q('measure').textContent=s.marks.length?'One wave marked':'Tap the wave on beat 6';
    if(at>=3){
      const boxes=(s.limits[1]-s.limits[0])/box;
      q('measure').textContent=boxes+' small square'+(boxes===1?'':'s')+' × 0.04 s = '+seconds(boxes)+' s';
    }
    const placed=at<3?s.marks.length>0:s.changed;
    if(s.shown&&!placed)q('measure').textContent=item().result;
    q('legend').textContent=s.revealed?(placed?'Indigo = your marks · Green = example':'Green = example'):'';
    q('tools').querySelectorAll('[data-handle]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.handle===s.handle)));
  }
  function hint(message,kind='notice'){
    q('hint').textContent=message;q('hint').dataset.kind=kind;
  }
  function mark(x) {
    if(!active||!ready||finished()||state().revealed)return;
    const s=state();
    hint('');
    if(at===2) {
      if(x<440||x>580){hint('Enlarge beat 6 to place your marker.');return;}
      s.marks=[x];
    }else if(at<2){
      const previous=s.marks.findIndex(pos=>Math.abs(pos-x)<22);
      if(previous>=0)s.marks.splice(previous,1);
      else if(at===0&&s.marks.length===3)hint('Three peaks are marked. Tap a mark to remove it, or check the spacing.');
      else s.marks.push(x);
    }else{
      const i=s.handle;
      s.limits[i]=clamp(round(x),i===0?435:s.limits[0]+box,i===1?575:s.limits[1]-box);
      s.changed=true;
    }
    paint();
  }
  function xAt(event) {
    const bounds=paper.getBoundingClientRect();
    return clamp(region.x+(event.clientX-bounds.left)/bounds.width*region.w,region.x,region.x+region.w);
  }
  paper.addEventListener('pointerdown',event=>{
    if(event.button!==0||!ready||finished()||state().revealed||!event.isPrimary)return;
    const x=xAt(event),s=state();
    drag={id:event.pointerId,start:event.clientX,x,moved:false};
    if(at>=3) {
      if(!zoom){drag=null;zoom=true;setImageRegion();paint();return;}
      const gaps=s.limits.map(v=>Math.abs(v-x));
      // With very close calipers use the upper or lower handle, or select
      // Start / End below the strip before tapping a free position.
      const r=paper.getBoundingClientRect(),y=region.y+(event.clientY-r.top)*region.h/r.height;
      const onHandle=gaps.some((gap,i)=>gap<=9&&Math.abs(y-(i?164:76))<11);
      if(onHandle||(!s.explicitHandle&&Math.min(...gaps)<7)) {
        if(gaps.every(g=>g<7)){
          const bounds=paper.getBoundingClientRect();
          s.handle=event.clientY-bounds.top<bounds.height*.56?0:1;
        }else s.handle=gaps[0]<gaps[1]?0:1;
      }
    }
    s.explicitHandle=false;
    paper.setPointerCapture(event.pointerId);
  });
  paper.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    if(Math.abs(event.clientX-drag.start)>3)drag.moved=true;
    if(at>=3&&drag.moved)mark(xAt(event));
  });
  paper.addEventListener('pointerup',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    if(at>=3||!drag.moved)mark(xAt(event));
    drag=null;
  });
  function release(){drag=null;}
  paper.addEventListener('pointercancel',release);
  paper.addEventListener('lostpointercapture',release);
  paper.addEventListener('keydown',event=>{
    if(finished()||state().revealed||!ready)return;
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Enter',' '].includes(event.key))return;
    event.preventDefault();
    const s=state(),dx=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0;
    if(at>=3) {
      if(dx)mark(s.limits[s.handle]+dx*box);
      else{s.handle=1-s.handle;paint();}
    }else{
      if(cursor===null)cursor=zoom?475:25;
      if(dx){cursor=clamp(cursor+dx*box*(event.shiftKey?5:1),region.x,region.x+region.w);paint();}
      else if(event.key==='Enter'||event.key===' ')mark(cursor);
      if(dx)q('keys').textContent='Cursor at '+(cursor/box)+' small squares from the start. Press Enter to mark.';
    }
  });
  function tools(){
    const panel=q('tools');
    panel.replaceChildren();
    if(finished()||state().revealed)return;
    const s=state();
    if(at>=3) {
      const selectors=document.createElement('div');
      selectors.className='ekg-handles';
      [item().start,item().end].forEach((name,i)=>{
        const b=button((i===0?'Start · ':'End · ')+name,()=>{
          s.handle=i;s.explicitHandle=true;
          if(!zoom){zoom=true;setImageRegion();}
          paint();
        });
        b.dataset.handle=i;selectors.append(b);
      });
      panel.append(selectors);
      const nudges=document.createElement('div');
      nudges.className='ekg-nudges';
      for(const delta of [-1,1])nudges.append(button(delta<0?'← 1 square':'1 square →',()=>{
        if(!zoom){zoom=true;setImageRegion();}
        mark(s.limits[s.handle]+delta*box);
      },delta<0?'Move selected guide left one small square':'Move selected guide right one small square'));
      panel.append(nudges);
    }
  }
  function renderOptions(labels){
    const holder=q('options');
    holder.replaceChildren();
    labels.forEach((label,i)=>{
      const b=button(label,()=>{
        state().choice=i;
        for(const l of holder.children)l.setAttribute('aria-pressed',String(l===b));
        hint('');
      });
      b.setAttribute('aria-pressed',String(state().choice===i));
      holder.append(b);
    });
  }
  function comparison(kind) {
    const row=item(),s=state();
    const marks=s.marks.slice().sort((a,b)=>a-b);
    if(kind==='check'){
      s.tried=true;
      if(at<2){
        const matched=marks.map(x=>peaks.findIndex(r=>Math.abs(x-r)<=18));
        if(at===0&&marks.length!==3)return 'Mark three adjacent R peaks first. Use the tall, narrow deflections.';
        if(matched.includes(-1)||new Set(matched).size!==marks.length)return 'A mark missed its peak or counted the same beat twice. Tap it to remove it, then mark the narrow spike.';
        if(at===0){
          if(matched[2]-matched[0]!==2)return 'A beat lies between your marks. Choose three in a row so the two gaps are comparable.';
          if(s.choice===null)return 'Choose the pattern that best describes these two gaps.';
          if(s.choice===1)return 'Compare the distances, not the heights. Look at how many small squares separate adjacent peaks.';
        }
        if(at===1&&marks.length!==peaks.length)return 'Scan the six seconds again, including the beats near both edges. Each tall spike should be marked once.';
      }else if(at===2){
        if(!marks.length)return 'Tap one wave on the enlarged beat.';
        if(Math.abs(marks[0]-beats[5])>8)return marks[0]>=498?
          'Try the smaller rounded deflection before the QRS. The broad wave after it is the T wave.':
          'Look a little closer to the tall spike. The P wave should stand out from the baseline.';
      }else{
        if(!s.changed)return 'Move a guide first. Choose Start or End and use the arrow buttons for one-square changes.';
        const gap=s.limits.map((v,i)=>v-row.guide[i]);
        if(Math.abs(gap[0])>box*.6)return 'Your start is '+(gap[0]<0?'early. ':'late. ')+(at===3?'Find the beginning of P, where it leaves the baseline.':'Find the first deflection of the QRS, just before the tall spike.');
        // The T return is not sharp enough for a pass/fail QT endpoint.
        if(at!==5&&Math.abs(gap[1])>box*.6)return 'Your end is '+(gap[1]<0?'early. ':'late. ')+(at===3?'Stop at the beginning of the QRS.':'Find the point where the last fast stroke joins the ST segment.');
      }
    }
    s.revealed=true;s.shown=kind==='show';
    return '';
  }
  function reveal(kind) {
    if(!ready||finished())return;
    const message=comparison(kind);
    if(message){hint(message,'try');return;}
    const s=state(),row=item();
    cursor=null;
    q('check').hidden=true;q('show').hidden=true;q('next').hidden=false;
    q('reference').hidden=false;
    q('reference').querySelector('summary').textContent='Compare with slide '+row.page;
    q('options').replaceChildren();
    if(at===2)zoom=false;
    window.LessonAudio?.stop();
    q('keys').textContent='Reset marks to try this step again.';
    q('next').textContent=at===5?'Put it together →':'Next · '+steps[at+1].title+' →';
    hint('',s.shown?'example':'success');
    const strong=document.createElement('strong');strong.textContent=row.result;
    q('hint').append(strong,document.createTextNode(row.explain));
    if(at===5&&s.changed){
      const estimate=seconds((s.limits[1]-s.limits[0])/box);
      q('hint').append(document.createTextNode(' Your guides span '+estimate+' s. Compare the T-wave endpoint with the dashed green line.'));
    }
    setImageRegion();tools();paint();renderSteps();
    if(document.activeElement?.closest('.ekg-check')&&matchMedia('(max-width:850px)').matches)q('hint').scrollIntoView({block:'nearest'});
  }

  // The conclusion is obtained only when the learner asks to compare the
  // completed reading. Use the trainer's existing reviewed classification.
  async function conclusion(){
    if(!finished()||!active)return;
    if(state().choice===null){hint('Choose the summary that fits the measurements first.');return;}
    const request=++readVersion,answer=state().choice;
    q('check').disabled=true;
    try{
      const review=ecgValidateReview(example,await ecgLoadReview(caseId));
      if(!active||!finished()||request!==readVersion)return;
      hint('',answer===1?'success':'try');
      const strong=document.createElement('strong');
      strong.textContent=review.classification;
      q('hint').append(strong,document.createTextNode((answer===1?'Your reading matches. ':'Compare your choice with the spacing and the P wave before each beat. ')+review.fields.rhythm.evidence));
      q('options').replaceChildren();q('check').hidden=true;
      q('next').textContent='Choose a practice strip →';q('next').hidden=false;
      q('show').hidden=false;q('show').textContent='Start over';q('show').onclick=()=>open(0);
      q('prev').textContent='← Last step';
    }catch(e){
      if(active&&finished()&&request===readVersion)hint('The source comparison could not load. Try again, or go back to review the steps.','try');
    }finally{if(request===readVersion)q('check').disabled=false;}
  }
  function renderSteps(){
    const bar=q('steps');bar.replaceChildren();
    steps.forEach(({title},i)=>{
      const b=button((i+1)+'. '+title,()=>visit(i));
      if(at===i)b.setAttribute('aria-current','step');
      if(work[i].revealed)b.dataset.complete='true';
      bar.append(b);
    });
  }
  function visit(i,initial=false){
    if(!active)return;
    window.LessonAudio?.stop();
    at=clamp(i,0,steps.length);readVersion++;
    const end=finished(),s=state(),row=item();
    root.dataset.readingStep=String(at);
    window.ContextualAudio?.refresh();
    zoom=!end&&at>=2;cursor=null;drag=null;
    renderSteps();setImageRegion();
    q('options').replaceChildren();
    q('check').textContent=end?'Compare reading':at===5?'Compare estimate':'Check my work';
    q('check').disabled=!ready;q('check').hidden=false;
    q('show').textContent='Show example';
    q('show').hidden=end;q('show').disabled=!ready;
    q('show').onclick=()=>reveal('show');
    q('clear').hidden=end;
    q('next').hidden=true;
    q('prev').hidden=at===0;q('prev').textContent='← Back';
    q('reference').hidden=true;q('reference').open=false;
    q('reference').querySelector('div').replaceChildren();
    q('help').hidden=end;q('help').open=false;
    q('keys').hidden=end;q('legend').textContent='';
    q('number').textContent=end?'Interpretation':'Step '+(at+1)+' of 6 · '+row.title;
    q('heading').textContent=end?'Put it together':row.question;
    q('prompt').textContent=end?'Which description fits this strip?':row.action;
    hint('');
    if(end){
      renderOptions([
        'The gaps vary widely and there is no clear P pattern.',
        'Regular, about 80 bpm, with a similar P before each narrow QRS.',
        'Regular with a prolonged PR interval and wide complexes.'
      ]);
      q('coach').replaceChildren();
      const remaining=work.slice(0,6).findIndex(s=>!s.revealed);
      if(remaining!==-1)q('coach').append(button('Review step '+(remaining+1),()=>visit(remaining)));
    }else{
      q('help').querySelector('p').textContent=row.tip;
      q('keys').textContent=at>=3?'Drag a guide, or choose Start or End and tap the strip. Use the arrows below for fine adjustments.':
        'Tap to mark. On the strip, use ← and → to move and Enter to mark.'+(at<2?' Mark again to remove.':'');
      if(at===0)renderOptions(['Even gaps','Uneven gaps']);
      window.LessonAudio?.mount(q('coach'),'ekg'+(at+1));
    }
    if(!end&&s.revealed)reveal(s.shown?'show':'check');
    else{tools();paint();}
    if(initial)document.getElementById('ekgHeading').focus({preventScroll:true});
    else q('heading').focus({preventScroll:true});
    window.scrollTo(0,0);
  }

  q('reference').addEventListener('toggle',()=>{
    if(!active||!q('reference').open||finished()||!state()?.revealed)return;
    const host=q('reference').querySelector('div');
    if(host.childElementCount)return;
    const page=item().page,original=document.createElement('img');
    original.src='private-course/page/'+page+'.png';
    original.alt='Worked example, original slide '+page+'. '+item().result;
    const link=document.createElement('a');
    link.href=original.src;link.target='_blank';link.rel='noopener';
    link.textContent='Open slide '+page+' at full size';
    host.append(original,link);
  });
  q('clear').onclick=()=>{work[at]=clean(item());visit(at);};
  q('magnify').onclick=()=>{zoom=!zoom;cursor=null;setImageRegion();paint();};
  q('check').onclick=()=>finished()?conclusion():reveal('check');
  q('prev').onclick=()=>visit(at-1);
  q('next').onclick=()=>{
    if(finished()){window.goHome();ecgStartPractice();return;}
    visit(at+1);
  };
  q('exit').onclick=()=>{window.goHome();document.getElementById('ekgReadingLaunch')?.focus({preventScroll:true});};
  function imageStatus(ok){
    ready=ok;q('error').hidden=ok;
    q('check').disabled=q('show').disabled=!ok;
    if(!ok)hint('The exercise needs the original tracing. Use Retry image to load it.','try');
  }
  img.onload=()=>imageStatus(img.naturalWidth===example.width&&img.naturalHeight===example.height);
  img.onerror=()=>imageStatus(false);
  q('retry').onclick=()=>{hint('');img.src=example.src;};
  function close(){
    if(!active)return;
    active=false;readVersion++;drag=null;
    root.classList.add('hidden');
    delete root.dataset.readingStep;
    window.LessonAudio?.stop();
    window.ContextualAudio?.refresh();
    q('coach').replaceChildren();q('options').replaceChildren();
    q('reference').querySelector('div').replaceChildren();
    hint('');q('legend').textContent='';q('measure').textContent='';
    overlay.replaceChildren();
  }
  const home=window.goHome;
  window.goHome=function(){close();return home.apply(this,arguments);};
  function open(step=0){
    window.goHome();
    active=true;work=steps.map(clean);work.push({choice:null});
    document.getElementById('homeMenu').classList.add('hidden');
    root.classList.remove('hidden');
    if(!img.getAttribute('src'))img.src=example.src;
    visit(Number.isInteger(step)?clamp(step,0,5):0,true);
  }
  document.addEventListener('click',event=>{
    if(event.target.closest('[data-open-walkthrough]'))open();
  });
  window.EcgWalkthrough={open,close};
}());
