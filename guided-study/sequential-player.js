/* Source lessons and optional simulations have separate presentation contracts.
   Bindings are reviewed against actual source images at existing measured cues. */
(function(root,factory){
 const V=typeof module==='object'&&module.exports?require('./sequential-visuals.js'):root.SequentialCourseVisuals;
 const policy=factory(V);
 if(typeof module==='object'&&module.exports)module.exports=policy;
 root.CoursePresentationPolicy=policy;
 root.SequentialCoursePresentation={sourceCue:policy.sourceCue,sourceCues:policy.sourceCues,kind:(c,optional)=>!optional?'slideshow':policy.canSimulate(c)?'guided-simulation':'guided-explanation'};
})(typeof window==='object'?window:globalThis,function(V){
 'use strict';
 const models=new Set(['heart','respiratory','lead']);
 function canSimulate(c){return !!c&&/^M0[2-7]\./.test(c.id)&&Array.isArray(c.cues)&&c.cues.length>0&&c.cues.every(q=>models.has(q.scene?.organ)||q.scene?.organ==='explanation')&&c.cues.some(q=>models.has(q.scene?.organ));}
 function kind(position,optional,c){return !optional?'slides':position?.presentation==='simulation'&&canSimulate(c)?'simulation':'reading';}
 function binding(l,c,i){
  const row=V?.lessons.find(v=>v.id===l?.id),bs=row?.bindings.filter(b=>b.clipId===c?.id);
  if(!l||!c?.cues?.[i]||!bs||bs.length!==c.cues.length)throw Error('Reviewed source pairing needs rechecking after cue changes');
  const cue=c.cues[i],b=bs.find(b=>b.cueId===cue.id&&b.at===cue.at);
  if(!b||!Number.isInteger(b.page)||b.page<l.pages[0]||b.page>l.pages[1])throw Error('Reviewed source pairing needs rechecking: missing or out-of-range binding');
  return b;
 }
 function sourceScene(l,c,i){const b=binding(l,c,i);return {organ:'source',page:b.page,title:c.title};}
 function sourceCue(l,c,cue,i,optional=false){if(optional)return cue;const b=binding(l,c,i);return {...cue,scene:sourceScene(l,c,i),sourceBinding:b.status,presentationNote:cue.scene.organ==='source'?'Existing measured source-page cue retained.':'Reviewed source illustration at the original recorded cue. '+b.evidence};}
 function sourceCues(l,c,optional=false){return c.cues.map((cue,i)=>sourceCue(l,c,cue,i,optional));}
 function scene(l,c,i,position,optional){return kind(position,optional,c)==='simulation'?c.cues[i].scene:optional?{organ:'explanation',title:c.title,text:c.cues[i].text,source:'Optional adapted narration; source course is paused.'}:sourceScene(l,c,i);}
 return {canSimulate,kind,sourceScene,sourceCue,sourceCues,scene};
});
/* Source lessons, explicit learning boundaries and one shared media element.
   Original source wording, source-slide bindings and optional simulation lessons are distinct. */
(function(host){
 'use strict';
 if(!host?.document)return;
 const policy=host.CoursePresentationPolicy;
 const doc=host.document,map=host.SequentialCourseMap,V=host.SequentialCourseVisuals,P=host.SequentialProgress,C=host.ContextualAudio,home=doc.getElementById('home'),menu=doc.getElementById('homeMenu');
 if(!map||!V||V.sourceSHA256!==map.source.sha256||!P||!C||!home||!menu)return;
 const practice=host.SequentialPractice,Review=host.SequentialReview;
 if(!practice||!Review||practice.sourceSHA256!==map.source.sha256)return;
 const practiceEntries=practice.entries;
 // Page roles cannot release an unchanged recording's previously reviewed hold.
 const recordingHolds=new Map((practice.audioHolds?.recordings||[]).map(r=>[r.id,r]));
 const recordings=new Map([...host.GuidedStudyLessons,...(host.SequentialCourseNarrations||[])].filter(l=>l.audio).map(l=>[l.id,l]));
 const byLesson=new Map(map.lessons.map((l,i)=>[l.id,i]));
 const adapters={heart:host.HeartV3Study.guided,respiratory:host.CardiorespiratoryStudy.guided,lead:LeadPlacementLab.guided,explanation:host.GuidedCourseExplanation};
 const audio=C.audio,copy=P.clone,clock=t=>Math.floor(Math.max(0,t||0)/60)+':'+String(Math.floor(Math.max(0,t||0)%60)).padStart(2,'0');
 let data=P.empty(map,matchMedia('(prefers-reduced-motion:reduce)').matches),index=0,active=false,mode='explore',loading=false,error='',warning='',storageBlocked=false,hasSaved=false;
 let revision=0,epoch=0,loadController=null,sceneController=null,blobUrl=null,attachedClip=null,attachedLedger=null,attachedData=null,playingIntent=false,needsGesture=false,preparing=false,preparedOrgan=null,applied=null,pending=null,running=false,frame=0,lastTick=-1,lastSave=-Infinity,endedToken=null;
 let sourcePages=null,sourceFetch=null,ticking=false,sourceDisplayError='',sourceError='',sourceRevision=0,sourceRevealed=false,returnPoint=null,optionalClip=null,optionalReturn=null,refresherReturn=null;
 const listeners=[],lesson=()=>map.lessons[index],unit=()=>map.units.find(u=>u.id===lesson().unitId);
 const visualLessons=new Map(V.lessons.map(l=>[l.id,l])),simulationLessons=new Map([...recordings.values()].filter(policy.canSimulate).map(c=>[c.id,V.simulationLessons.find(l=>l.clipId===c.id)||{clipId:c.id,title:c.title,kind:'simulation',description:'Preserved adapted simulation lesson. The source course is paused; original model cues are retained. This is separate from source-slide review.'}])),lessonRecordings=new Map();
 function presentationType(){return optionalClip?(policy.kind(data.position,optionalClip,recordings.get(optionalClip))==='simulation'?'simulation':'audio-only'):(visualLessons.get(lesson().id)?.type||'source-slides');}
 function clip(){
  const original=recordings.get(optionalClip||lesson().audio[data.position.segment]?.clipId);if(!original)return null;
  const key=(optionalClip?presentationType():lesson().id)+'|'+original.id;if(lessonRecordings.has(key))return lessonRecordings.get(key);
  if(optionalClip){const adapted=presentationType()==='simulation'?original:{...original,sourceLessonId:null,cues:original.cues.map(c=>({...c,scene:{organ:'explanation',title:original.title,text:c.text,source:'Approved optional adapted narration; source course is paused.'}}))};lessonRecordings.set(key,adapted);return adapted;}
  const adapted={...original,sourceLessonId:lesson().id,cues:policy.sourceCues(lesson(),original)};
  lessonRecordings.set(key,adapted);return adapted;
 }
 const duration=()=>clip()?.audio.duration||0,ledgerId=()=>optionalClip?'optional.audio.'+optionalClip:lesson().id;
 function setText(node,value){const text=String(value??'');if(node.textContent!==text)node.textContent=text;}
 function listen(el,type,fn,options){el.addEventListener(type,fn,options);listeners.push(()=>el.removeEventListener(type,fn,options));}
 const card=doc.createElement('section');card.id='guidedCourse';card.hidden=true;card.setAttribute('aria-label','Full Course');
 card.innerHTML='<header><strong data-seq-unit></strong><button type="button" data-seq-close aria-label="Close course">✕</button></header><h2 data-seq-title></h2><p data-seq-position></p><p data-seq-next></p><div class="sc-actions"><button type="button" data-seq-previous>Previous Lesson</button><button type="button" data-seq-next-lesson>Next Lesson</button><button type="button" data-seq-mode>Explore</button><button type="button" data-seq-return hidden>Return to saved lesson</button></div><div data-seq-guided><ol class="sc-stages" aria-label="Lesson flow"><li data-step=intro>Introduction</li><li data-step=explanation>Explanation</li><li data-step=activity>Inspect / practice</li><li data-step=recap>Recap</li></ol><section data-seq-stage></section><div class="sc-audio"><div><button type="button" data-seq-play>Play narration</button><button type="button" data-seq-replay>Replay</button><label>Audio speed<select data-seq-rate><option value=.75>0.75×</option><option value=1>1×</option><option value=1.25>1.25×</option><option value=1.5>1.5×</option><option value=2>2×</option></select></label></div><label class="sc-seek">Narration position<input type=range data-seq-seek min=0 step=.01 value=0><output data-seq-time></output></label><p data-seq-clip></p><p data-seq-cue></p><p data-seq-played></p></div><p data-seq-coverage></p><div class="sc-continue"><button type=button data-seq-continue>Begin lesson</button><button type=button data-seq-source-reviewed>Mark source reviewed</button><button type=button data-seq-practice>Record practice attempted</button><button type=button data-seq-revisit aria-pressed=false>Revisit later</button></div><details data-seq-source-details><summary>Original supplied source: text, diagrams and questions</summary><p>Original wording is preserved below. Adapted narration and scientific clarifications are labeled separately. Source examples are not personal diagnostic or treatment instructions.</p><div class="sc-source-nav"><button type=button data-seq-page-prev>Previous page</button><label>Source page<select data-seq-page></select></label><button type=button data-seq-page-next>Next page</button></div><p data-seq-source-status></p><pre data-seq-source-text></pre><button type=button data-seq-reveal hidden>Reveal original source page / answer</button><img data-seq-source-image alt="" loading=lazy><p data-seq-clarifications></p></details><details><summary>Approved adapted transcript</summary><p data-seq-transcript-note></p><div data-seq-transcript></div><button type=button data-seq-transcript-reviewed>Mark this transcript reviewed</button></details></div><p data-seq-status role=status aria-live=polite></p><p data-seq-error role=alert hidden></p><details><summary>Course outline, coverage and preferences</summary><label>Source section<select data-seq-unit-select></select></label><label>Source lesson<select data-seq-lesson-select></select></label><p>Section ordinals follow 11 verified PDF covers. Original01–13 file numbering is unverified. Each learning section groups contiguous original pages without dropping their topics.</p><label><input type=checkbox data-seq-continuous> Continuous listening</label><p>Default: learn at my pace, then Continue at the lesson recap. Continuous listening can advance narrated explanations; it stops visibly at sections without audio. It never reveals practice answers or marks mastery.</p><label><input type=checkbox data-seq-text-only> Text and diagrams only (reduced motion)</label><p>Audio speed changes narration timing, not physiological heart or breathing rate.</p><button type=button data-seq-refresher>Optional previous-source refresher</button><label>Optional adapted recordings / enrichment<select data-seq-optional><option value="">Choose optional audio…</option></select></label><p>These remain separate from the source-ordered route. Return to saved lesson restores your source place.</p><details><summary>Course progress backup</summary><button type=button data-seq-export>Export course progress</button><button type=button data-seq-import>Import course progress</button><textarea data-seq-progress rows=4 aria-label="Sequential course progress JSON"></textarea><p data-seq-import-status role=status></p></details><p data-seq-boundary-note></p></details>';
 home.insertBefore(card,home.firstChild);
 const dock=doc.createElement('aside');dock.id='guidedCourseDock';dock.hidden=true;dock.setAttribute('aria-label','Persistent course controls');dock.innerHTML='<button type=button data-seq-show><span data-seq-dock-title></span><small data-seq-dock-state></small></button><button type=button class=gc-circle data-seq-dock-play aria-label="Play narration">▶</button>';doc.body.append(dock);
 const start=doc.createElement('button');start.id='startFullCourse';start.className='btn secondary';start.innerHTML='Start Full Course<small>Learn the supplied curriculum in source order, from its foundations to its final section</small>';
 const resumeButton=doc.createElement('button');resumeButton.id='continueFullCourse';resumeButton.className='btn secondary';resumeButton.hidden=true;menu.prepend(resumeButton);menu.prepend(start);
 const q=n=>card.querySelector('[data-seq-'+n+']'),dq=n=>dock.querySelector('[data-seq-'+n+']');
 const followButton=doc.createElement('button');followButton.type='button';followButton.dataset.seqFollow='';followButton.textContent='Follow narration';q('page-next').after(followButton);
 const presentation=doc.createElement('p');presentation.dataset.seqPresentation='';q('title').after(presentation);
 const simulationControls=doc.createElement('div');simulationControls.className='sc-actions';simulationControls.hidden=true;simulationControls.innerHTML='<button type=button data-seq-scene-previous>Previous demonstration point</button><button type=button data-seq-scene-next>Next demonstration point</button><span data-seq-scene-position></span>';card.querySelector('.sc-audio').append(simulationControls);
 const tours=doc.createElement('details');tours.dataset.seqTours='';tours.innerHTML='<summary>Separate simulation lessons and optional audio</summary><p>Choose a simulation deliberately to inspect its measured demonstration points. Your source lesson is saved; return restores it silently. Other recordings remain audio-only.</p>';q('optional').closest('label').after(tours);tours.append(q('optional').closest('label'));
 const sourceFrame=doc.createElement('figure');sourceFrame.className='sc-source-frame';q('source-image').before(sourceFrame);sourceFrame.append(q('source-image'));q('source-image').loading='eager';
 const textDetails=doc.createElement('details');textDetails.innerHTML='<summary>Original slide text</summary>';sourceFrame.after(textDetails);textDetails.append(q('source-text'));card.querySelector('.sc-audio').before(q('source-details'));
 const sourceStage=doc.createElement('section');sourceStage.className='sc-source-stage';sourceStage.setAttribute('aria-label','Current source slide');q('title').after(sourceStage);sourceStage.append(sourceFrame,q('source-status'),q('reveal'));
 const practiceCard=doc.createElement('section');practiceCard.className='sc-practice-card';practiceCard.setAttribute('aria-label','Question before answer');practiceCard.hidden=true;practiceCard.innerHTML='<p data-seq-question-reference></p><div data-seq-question></div><img data-seq-question-image alt="Original unlabeled source diagram for the question" hidden><p data-seq-question-note></p>';sourceFrame.before(practiceCard);
 const choices=doc.createElement('fieldset');choices.dataset.seqChoices='';choices.hidden=true;q('question').after(choices);
 const responseLabel=doc.createElement('label');responseLabel.dataset.seqRecallResponseLabel='';responseLabel.hidden=true;responseLabel.textContent='Your response (saved on this browser)';
 const response=doc.createElement('textarea');response.dataset.seqRecallResponse='';response.rows=3;response.maxLength=6000;responseLabel.append(response);choices.after(responseLabel);
 const responseFields=doc.createElement('div');responseFields.dataset.seqResponseFields='';choices.after(responseFields);
 const selfCheck=doc.createElement('fieldset');selfCheck.dataset.seqSelfCheck='';selfCheck.hidden=true;practiceCard.append(selfCheck);
 const reviewPanel=doc.createElement('section');reviewPanel.className='sc-review-panel';reviewPanel.setAttribute('aria-label','Lesson question review');
 reviewPanel.innerHTML='<h3 data-seq-review-heading tabindex="-1">Lesson review</h3><p data-seq-review-count role="status"></p><p data-seq-review-note></p><div class="sc-review-actions"><button type="button" data-seq-review-start>Start lesson review</button><button type="button" data-seq-review-prev>Previous Question</button><button type="button" data-seq-review-next>Next Question</button><button type="button" data-seq-review-retake>Retake review</button><button type="button" data-seq-review-exit>Return to source slides</button></div><section data-seq-review-result hidden aria-label="Review score"></section>';
 sourceStage.prepend(reviewPanel);
 const sourceAnswer=doc.createElement('p');sourceAnswer.dataset.seqSourceAnswer='';sourceAnswer.hidden=true;practiceCard.append(sourceAnswer);
 const practicePlaceholder=doc.createElement('p');practicePlaceholder.dataset.seqSourcePlaceholder='';practicePlaceholder.textContent='Original practice page and any printed answers are held. Attempt the narrated question, then choose Reveal original page / answer when ready.';sourceFrame.append(practicePlaceholder);
 const followNote=doc.createElement('p');followNote.dataset.seqFollowNote='';sourceStage.append(followButton,followNote);
 // Arrange the existing controls once at mount. The shared audio, source cache,
 // progression handlers and saved-position contract remain their sole owners.
 const header=card.querySelector('header'),heading=doc.createElement('div');heading.className='sc-heading';
 header.prepend(heading);heading.append(q('unit'),q('title'),q('position'));
 const workspace=doc.createElement('div');workspace.className='sc-workspace';header.after(workspace);
 const controls=doc.createElement('section');controls.className='sc-control-panel';controls.setAttribute('aria-label','Lesson and narration controls');
 workspace.append(sourceStage,controls);
 const actions=card.querySelector('.sc-actions'),stages=card.querySelector('.sc-stages'),audioBar=card.querySelector('.sc-audio');
 actions.setAttribute('role','group');actions.setAttribute('aria-label','Lesson navigation');
 stages.setAttribute('aria-label','Lesson stages; use Continue to advance');
 controls.append(actions,stages,audioBar);
 const sourceNav=card.querySelector('.sc-source-nav');sourceNav.setAttribute('role','group');sourceNav.setAttribute('aria-label','Source page navigation');
 sourceStage.prepend(sourceNav);sourceNav.append(followButton);q('page').setAttribute('aria-label','Current PDF page');
 const sourceCaption=doc.createElement('div');sourceCaption.className='sc-source-caption';sourceFrame.after(sourceCaption);sourceCaption.append(q('source-status'),followNote,followButton);
 audioBar.setAttribute('aria-label','Shared narration controls');audioBar.firstElementChild.className='sc-transport';
 audioBar.firstElementChild.setAttribute('role','group');audioBar.firstElementChild.setAttribute('aria-label','Narration playback');
 q('rate').setAttribute('aria-label','Playback speed');q('replay').setAttribute('aria-label','Replay narration from the beginning');
 const narrationDetails=doc.createElement('details');narrationDetails.className='sc-narration-notes';narrationDetails.innerHTML='<summary>Narration and coverage notes</summary>';
 narrationDetails.append(q('played'),q('coverage'),presentation);audioBar.after(narrationDetails);
 const guidance=doc.createElement('details');guidance.className='sc-guidance';guidance.innerHTML='<summary>Lesson guidance and what comes next</summary>';
 guidance.append(q('stage'),q('next'));narrationDetails.after(guidance);
 const transcript=q('transcript').closest('details');guidance.after(transcript);
 workspace.after(q('source-details'));
 const learningActions=card.querySelector('.sc-continue');
 const lessonToolbar=doc.createElement('section');lessonToolbar.className='sc-lesson-toolbar';lessonToolbar.setAttribute('aria-label','Lesson progression and narration');audioBar.before(lessonToolbar);
 const primarySlot=doc.createElement('div');primarySlot.className='sc-progression-slot';primarySlot.append(q('continue'));lessonToolbar.append(primarySlot,audioBar);
 const secondaryActions=doc.createElement('details');secondaryActions.className='sc-secondary-actions';secondaryActions.innerHTML='<summary>Additional lesson actions</summary>';secondaryActions.append(learningActions);lessonToolbar.after(secondaryActions);
 q('source-details').querySelector('summary').textContent='Original source text and scientific notes';
 // Keep the caption beside its teaching material, outside the transport bar.
 sourceCaption.append(q('cue'));controls.prepend(q('clip'));
 // Optional source-strip responses are a separate, unscored owner. It can pause
 // the existing player, but cannot change lesson completion or audio coverage.
 const sourceStrip=host.SourceStripPractice?.mount(sourceStage,{
  reviewRecord:page=>reviewActive()?reviewItem(page):null,
  persistReview:()=>save(true)===true,
  pause:()=>{stopAudio();save(true);render();},
  openTrainer:async()=>{await enterExplore();host.showEcg?.();},
  openSource:async page=>{const target=map.lessons.find(l=>page>=l.pages[0]&&page<=l.pages[1]);if(target){await openLesson(byLesson.get(target.id));changePage(page);}}
 });

 function reviewQueue(){return Review.queue(lesson(),practice,host.SourceStripInventory);}
 function hasReviewScore(){return reviewQueue().some(item=>item.scoring==='source-choice'||item.scoring==='self-check');}
 function reviewActive(){return !optionalClip&&data.position.reviewActive===true;}
 function reviewRecord(){const r=P.record(data,lesson().id);return r.review||(r.review=Review.empty());}
 function reviewItem(page){const a=Review.item(reviewRecord(),page),count=practiceEntries[page]?.questions?.length||0;while(a.answers.length<count)a.answers.push('');while(a.ratings.length<count)a.ratings.push(null);return a;}
 function answerItem(page){
  if(reviewActive())return reviewItem(page);
  const a=questionRecord(page),count=practiceEntries[page]?.questions?.length||0;
  a.answers||=[];while(a.answers.length<count)a.answers.push('');return a;
 }
 function renderReview(){
  const queue=reviewQueue(),on=reviewActive(),attempt=P.record(data,lesson().id).review,finished=on&&attempt?.finished,index=queue.findIndex(x=>x.page===data.position.sourcePage);
  reviewPanel.hidden=!!optionalClip;reviewPanel.classList.toggle('sc-no-review',!queue.length);sourceNav.hidden=on;
  setText(q('review-heading'),finished?'Your review results':'Lesson review');
  setText(q('review-count'),queue.length?(on&&!finished?'Question '+(index+1)+' of '+queue.length+' · ':'')+queue.length+' source question pages · '+queue.reduce((n,x)=>n+x.prompts,0)+' response fields':'No original source questions are assigned to this lesson.');
  setText(q('review-note'),!queue.length?'Study the original lesson material directly. No question or answer key has been invented for this lesson.':on?'Use Previous / Next Question here, not the narration slider. Questions printed together stay together so revealing the original slide does not spoil another question. Written answers use your own self-check, not automatic grading.':'Start a review of this lesson’s original source questions. Your answers save on this browser; review and lesson completion are separate.');
  q('review-start').hidden=on||!queue.length||['explanation','activity'].includes(data.position.stage);q('review-prev').hidden=!on||finished;q('review-next').hidden=!on||finished||index>=queue.length-1;q('review-prev').disabled=index<=0;
  q('continue').toggleAttribute('data-seq-review-finish',on&&!finished);q('review-retake').hidden=!on||!finished;q('review-exit').hidden=!on;
  q('review-result').hidden=!finished;
  q('review-result').setAttribute('aria-label',hasReviewScore()?'Review score':'Review summary');
  if(finished){const result=Review.summary(queue,attempt,practice),box=q('review-result');box.replaceChildren();
   const add=(tag,text)=>{const e=doc.createElement(tag);e.textContent=text;box.append(e);};add('h4','Attempt '+attempt.attempt);
   if(result.sourceChoice.total)add('p','Source-keyed multiple-choice score: '+result.sourceChoice.correct+' / '+result.sourceChoice.total+'. Unanswered choices earn no point.');
   if(result.selfCheck.total)add('p','Self-checked written-answer score: '+result.selfCheck.correct+' / '+result.selfCheck.total+' ('+Math.round(result.selfCheck.correct/result.selfCheck.total*100)+'%). You marked '+result.selfCheck.checked+' answers against the original slides. This is your self-assessment, not automated or clinical grading.');
   if(!result.sourceChoice.total&&!result.selfCheck.total)add('p','No scored answer key is available for this review.');
   if(result.unscored.total)add('p',result.unscored.answered+' / '+result.unscored.total+' unscored responses entered. Unanswered recall prompts and provisional ECG interpretations do not receive a correctness score.');
   add('p',result.blank+' blank response fields. '+(result.selfCheck.total?'Blank or unchecked written answers earn no point in the self-check total. ':'')+'Review does not mark mastery or complete the lesson.');
  }
 }
 async function startReview(retake=false){
  const queue=reviewQueue();if(optionalClip||!queue.length)return false;
  stopAudio();invalidate();delete data.position.checkpointNext;data.position.reviewActive=true;data.position.sourceFollow=false;data.position.stage='activity';sourceRevealed=false;
  if(retake){const prior=reviewRecord(),next=Review.empty(prior.attempt+1);next.history=[...(prior.history||[]),{attempt:prior.attempt,result:Review.summary(queue,prior,practice)}].slice(-20);P.record(data,lesson().id).review=next;}
  const attempt=reviewRecord();attempt.finished=false;
  if(retake||!queue.some(x=>x.page===data.position.sourcePage))data.position.sourcePage=queue[0].page;
  data.position.scene=null;await showSource();save(true);render();q('review-heading').focus({preventScroll:true});return true;
 }
 async function stepReview(offset){const queue=reviewQueue(),i=queue.findIndex(x=>x.page===data.position.sourcePage);if(!reviewActive()||reviewRecord().finished)return false;const next=queue[i+offset];if(!next)return false;stopAudio();invalidate();data.position.sourcePage=next.page;data.position.sourceFollow=false;data.position.scene=null;sourceRevealed=false;await showSource();save(true);render();q('review-heading').focus({preventScroll:true});return true;}
 function finishReview(){
  if(!reviewActive())return;
  // Finish submits the actual choice from this review. Never read the
  // separate source-page ledger, award a blank or infer written ratings.
  for(const item of reviewQueue())if(item.scoring==='source-choice'){
   const a=reviewItem(item.page);
   if(!a.choiceLocked&&a.submittedOption===null&&Number.isInteger(a.selectedOption))a.submittedOption=a.selectedOption;
  }
  stopAudio();invalidate();sourceRevision++;sourceRevealed=false;reviewRecord().finished=true;data.position.stage='recap';resetSourcePresentation();setText(q('source-status'),'Review finished. Original answers are concealed.');sourceStrip?.reset();save(true);render();q('review-heading').focus({preventScroll:true});}
 function exitReview(){data.position.reviewActive=false;sourceRevealed=false;data.position.sourceFollow=false;showSource();save(true);render();}

 let inlineControlsVisible=false;
 // The floating control is useful away from the inline player, but must not
 // cover the visible lesson controls. Observe once rather than measuring ticks.
 function observeInlineControls(){if(!host.IntersectionObserver)return;const visibility=new Map(),controlObserver=new host.IntersectionObserver(entries=>{for(const entry of entries)visibility.set(entry.target,entry.isIntersecting);inlineControlsVisible=[...visibility.values()].some(Boolean);dock.hidden=!active||mode!=='guided'||inlineControlsVisible;},{rootMargin:'0px 0px 88px 0px',threshold:0});for(const control of card.querySelectorAll('button,select,input,textarea,summary'))controlObserver.observe(control);}


 for(const [i,u]of map.units.entries()){const o=doc.createElement('option');o.value=i;o.textContent=(i+1)+'. '+u.title+' · pp'+u.pages.join('–');q('unit-select').append(o);}
 for(const l of host.GuidedStudyLessons.filter(l=>l.audio)){const o=doc.createElement('option');o.value=l.id;o.textContent=(simulationLessons.has(l.id)?'Simulation lesson · ':'Audio only · ')+l.id+' · '+l.title;q('optional').append(o);}
 function save(force=false){if(!active||storageBlocked)return false;if(optionalReturn)data.detour={kind:'optional',returnPosition:copy(optionalReturn)};else if(refresherReturn)data.detour={kind:'refresher',returnPosition:copy(refresherReturn)};else delete data.detour;if(mode==='guided'&&!loading&&attachedClip===clip()?.id){data.position.time=audio.currentTime||0;if(preparedOrgan==='source')data.position.scene=captureScene();}recordPlayback();const now=performance.now();if(!force&&now-lastSave<900)return true;try{data.manifestVersion=map.version;localStorage.setItem(P.KEY,JSON.stringify(data));lastSave=now;hasSaved=true;return true;}catch(e){warning='Course progress could not be saved. Export a copy; other study data is unchanged.';q('error').hidden=false;setText(q('error'),warning);return false;}}
 function recordPlayback(){const l=recordings.get(attachedClip);if(!l||!attachedLedger||attachedData!==data)return;const ranges=[];try{for(let i=0;i<audio.played.length;i++)ranges.push([audio.played.start(i),audio.played.end(i)]);}catch(e){return;}if(ranges.length)P.addPlayback(data,attachedLedger,l.id,ranges,l.audio.duration);}
 function validatePosition(p){
  const i=byLesson.get(p.lessonId);if(!P.validPosition(p)||i==null)throw Error('The saved lesson is not in this manifest. Its record is preserved; no automatic reset or remapping.');
  const l=map.lessons[i];if(p.optionalClip&&!recordings.has(p.optionalClip))throw Error('Unknown optional recording in saved position');
  const c=recordings.get(p.optionalClip||l.audio[p.segment]?.clipId);
  if(p.sourcePage<l.pages[0]||p.sourcePage>l.pages[1]||p.segment>=Math.max(1,l.audio.length)||p.time>(c?.audio.duration||0)+.1)throw Error('Saved course position is outside its lesson.');
  if(p.sourceFollow!==undefined&&typeof p.sourceFollow!=='boolean')throw Error('Invalid saved source-follow state');
  if(p.checkpointNext!==undefined&&(!Number.isInteger(p.checkpointNext)||p.checkpointNext!==p.segment+1||p.checkpointNext>=l.audio.length||p.optionalClip))throw Error('Invalid checkpoint continuation');
 }
 function validLoadedProgress(raw){const next=P.validate(raw);validatePosition(next.position);if(next.sourceSHA256!==map.source.sha256)throw Error('The saved source identity differs. Preserve/export the old record before choosing a new route.');if(next.detour){if(!['optional','refresher'].includes(next.detour.kind))throw Error('Invalid saved detour');validatePosition(next.detour.returnPosition);}if(next.manifestVersion!==map.version)warning='Manifest changed; stable source lesson ID and original progress were retained.';return next;}

 try{const raw=localStorage.getItem(P.KEY);if(raw){data=validLoadedProgress(JSON.parse(raw));index=byLesson.get(data.position.lessonId);hasSaved=true;if(data.detour?.kind==='optional')optionalReturn=copy(data.detour.returnPosition);if(data.detour?.kind==='refresher')refresherReturn=copy(data.detour.returnPosition);}}catch(e){storageBlocked=true;warning=e.message;}
 function inspect(){return {active,mode,presentation:policy.kind(data.position,optionalClip,recordings.get(optionalClip)),presentationType:presentationType(),lessonId:clip()?.id||null,clipId:clip()?.id||null,sourceLessonId:lesson().id,unitId:unit().id,unitIndex:map.units.indexOf(unit()),index,stage:data.position.stage,sourcePage:data.position.sourcePage,sourceFollow:data.position.sourceFollow!==false,sourceRevealed,review:reviewActive()?{active:true,finished:reviewRecord().finished,attempt:reviewRecord().attempt,queue:reviewQueue(),summary:Review.summary(reviewQueue(),reviewRecord(),practice)}:null,sourceStrip:sourceStrip?.inspect()||null,narrationHeld:narrationHeld(),time:mode==='guided'&&!loading&&attachedClip===clip()?.id?audio.currentTime:data.position.time,segment:data.position.segment,playing:mode==='guided'&&!audio.paused&&!audio.ended,loading,busy:running||!!pending,preparing,needsGesture,error,warning,optionalClip,completed:data.routeReachedEnd,applied:copy(applied),preferences:copy(data.preferences),progress:copy(P.record(data,ledgerId()))};}
 let renderSignature=null;
 function render(){
  const s=inspect(),l=lesson(),c=clip(),u=unit(),i=map.units.indexOf(u),next=map.lessons[index+1],r=P.record(data,ledgerId());
  const timeLabel=clock(s.time)+' / '+clock(duration());q('seek').value=s.time||0;if(q('time').textContent!==timeLabel)setText(q('time'),timeLabel);
  const signature=JSON.stringify([active,mode,index,c?.id,s.stage,s.sourcePage,s.sourceFollow,sourceRevealed,s.narrationHeld,s.playing,loading,preparing,needsGesture,error,warning,hasSaved,optionalClip,!!optionalReturn,!!refresherReturn,data.routeReachedEnd,data.position.checkpointNext,data.preferences,P.summary(data,ledgerId()),Object.keys(r.transcripts).length,applied?.cueId,Math.floor(s.time||0),data.position.reviewActive,r.review?.finished,r.review?.attempt]);
  if(renderSignature===signature)return;renderSignature=signature;
  renderReview();
  presentation.textContent=presentationType()==='simulation'?'Optional simulation lesson · source course is paused. Play narration or step through measured demonstration points; manual inspection remains available.':presentationType()==='audio-only'?'Optional audio-only explanation · source course is paused.':presentationType()==='source-practice'?'Source practice lesson · questions, examples and references keep their reviewed instructional roles.':'Slideshow lesson · original images follow the narration; simulations are separate optional activities.';
  simulationControls.hidden=presentationType()!=='simulation';q('scene-previous').disabled=!c||cueIndexAt(s.time)<=0;q('scene-next').disabled=!c||cueIndexAt(s.time)>=c.cues.length-1;setText(q('scene-position'),c?'Demonstration point '+(cueIndexAt(s.time)+1)+' / '+c.cues.length:'');
  q('source-details').hidden=!!optionalClip;sourceStage.hidden=!!optionalClip||mode!=='guided';
  card.hidden=!active;dock.hidden=!active||mode!=='guided'||inlineControlsVisible;card.classList.toggle('sc-exploring',mode==='explore');doc.body.classList.toggle('guided-course-active',active&&mode==='guided');if(resumeButton.hidden===hasSaved)resumeButton.hidden=!hasSaved;
  if(resumeButton.dataset.lesson!==l.id){
    resumeButton.dataset.lesson=l.id;
    resumeButton.textContent='Continue course';
    resumeButton.setAttribute('aria-label','Continue course · '+l.label);
  }
  setText(q('unit'),(optionalClip?'Optional '+(presentationType()==='simulation'?'simulation lesson':'audio explanation')+' · saved source unit ':'Unit ')+(i+1)+' / '+map.units.length+' · '+u.title);setText(q('title'),optionalClip?c?.title||l.label:l.label);setText(q('position'),(optionalClip?'Saved source lesson ':'Source lesson ')+(index+1)+' / '+map.lessons.length+' · PDF pp'+l.pages.join('–')+' · '+P.summary(data,l.id));setText(q('next'),optionalClip?'Return to saved lesson restores the exact source/audio position.':'What comes next: '+(next?next.label:'final source recap and route summary'));
  q('guided').hidden=mode!=='guided';setText(q('mode'),mode==='guided'?studyLink(l).label:'Return to course');q('return').hidden=!(optionalReturn||refresherReturn);q('previous').disabled=index===0;q('next-lesson').disabled=index===map.lessons.length-1;
  card.querySelectorAll('[data-step]').forEach(e=>e.setAttribute('aria-current',String(e.dataset.step===s.stage)));
  const intro='Study '+l.label+' in its original source position (PDF pp'+l.pages.join('–')+'). Read or hear the explanation, optionally inspect or practice, then recap and Continue at your pace.';
  const stageText=s.stage==='intro'?intro:s.stage==='explanation'?(optionalClip?'Optional adapted recording; original source order is paused.':c?'Hear the approved adapted explanation, inspect its matching material, or read the source/transcript.':'No approved narration is mapped here. Read the original source text and diagrams, then Continue; it will not count as audio playback.'):s.stage==='activity'?'Optional activity: inspect the related view or try the source questions. Answers remain hidden until you choose Reveal. You may continue without a quiz or timer.':'Recap: revisit '+l.recap.headings.slice(0,5).join(' · ')+'. '+l.recap.prompt;
  setText(q('stage'),stageText);setText(q('coverage'),optionalClip?(simulationLessons.get(optionalClip)?.description||'Optional existing audio-only explanation; it does not replace or complete your saved source lesson.'):l.coverageNote);
  setText(q('continue'),s.stage==='intro'?'Begin lesson':s.stage==='explanation'?'Continue to activity':s.stage==='activity'?'Continue to recap':index===map.lessons.length-1?'Mark complete & finish route':next?.unitId!==l.unitId?'Mark complete & Continue to next unit':'Mark complete & Continue');if(Number.isInteger(data.position.checkpointNext))setText(q('continue'),'Continue to next explanation (paused)');if(optionalClip)setText(q('continue'),'Return to saved source lesson');q('continue').disabled=loading;if(!optionalClip&&reviewQueue().length){if(s.stage==='explanation'||s.stage==='activity'&&!reviewActive())setText(q('continue'),'Start lesson review');if(reviewActive()&&!reviewRecord().finished)setText(q('continue'),hasReviewScore()?'Finish review & see score':'Finish review');}q('source-reviewed').hidden=!!optionalClip;const activityControl=q('open-activity');if(activityControl){activityControl.hidden=!!optionalClip;setText(activityControl,reviewQueue().length?'Open lesson review':'Inspect / open practice (optional)');}
  setText(q('practice'),r.practiceAttempted?'Practice attempted (recorded)':'Record practice attempted');setText(q('source-reviewed'),r.sourceReviewed?'Source reviewed (recorded)':'Mark source reviewed');q('revisit').setAttribute('aria-pressed',String(r.revisit));
  card.querySelector('.sc-audio').hidden=!c;setText(q('play'),s.playing?'Pause':needsGesture?'Resume narration':error?'Retry narration':!attachedClip?'Prepare narration':'Play narration');q('play').disabled=!c||mode!=='guided'||loading||s.narrationHeld;q('replay').disabled=!c||mode!=='guided'||loading||reviewActive();if(s.narrationHeld)setText(q('play'),reviewActive()?'Narration paused for review':'Narration held for practice');q('rate').value=String(data.preferences.rate);
  q('seek').disabled=!c||loading||mode!=='guided'||reviewActive();q('seek').max=duration();q('seek').value=s.time||0;setText(q('time'),clock(s.time)+' / '+clock(duration()));q('seek').setAttribute('aria-valuetext',clock(s.time)+' of '+clock(duration()));
  setText(q('clip'),c?(optionalClip?'Optional · ':('Recording '+(data.position.segment+1)+' / '+l.audio.length+' · '))+c.id+' · '+c.title:'Narration gap · source reading available');setText(q('cue'),!s.narrationHeld&&c&&applied?.clipId===c.id?c.cues[applied.cueIndex]?.text||'':'');
  const coverage=c?P.coverage(data,ledgerId(),c.id,c.audio.duration):null;setText(q('played'),coverage?'Native media playback recorded: '+Math.round(coverage.portion*100)+'%. This is separate from transcript/source review and learner-marked completion.':'Reading is a valid alternative; no narration is counted as heard.');
  setText(q('transcript'),s.narrationHeld?'This recording has no verified question-only audio boundaries. Its audio and full transcript remain held in this source lesson. Original source material and any reviewed question interactions remain available.':c?.transcript||'No approved audio transcript or recording exists for this source range. Read the original source text and diagrams below. New narration requires script approval; no listening progress is recorded.');setText(q('transcript-note'),'Approved adapted wording, separate from the original slides and any scientific clarifications.');q('transcript-reviewed').disabled=!c||s.narrationHeld;
  q('continuous').checked=data.preferences.continuous;q('text-only').checked=data.preferences.textOnly;q('refresher').disabled=index===0||loading||!!optionalClip;
  setText(q('status'),mode==='guided'&&reviewActive()?'Lesson review: narration and its slider are paused. '+(hasReviewScore()?'Answer here, reveal the original source when ready, and use Next Question. Finishing shows a score without completing the lesson.':'Use Next Question to move through the prompts. Finishing shows a summary of your responses. This review is unscored and does not complete the lesson.'):mode==='guided'&&s.narrationHeld?'Practice checkpoint: this recording has no verified question-only audio boundaries. Narration and transcript stay held, including after Reveal. Study the source material, attempt any source questions, and Continue. No listening or practice completion is inferred.':mode==='guided'&&!c&&data.preferences.continuous&&s.stage==='explanation'?'Continuous listening stopped here: no approved recording is available. Read the original source text/diagrams below, then choose Continue. Nothing is marked listened.':mode==='explore'?'Exploring. Source lesson, activity, selected view and narration position are saved. Return to Course restores them silently.':data.routeReachedEnd?'You reached the final source lesson. Audio/source review, skips, practice and marked completion remain separate; narration gaps are still disclosed.':preparing?'Preparing the matching view; narration is held at the cue boundary.':loading?'Loading the recording and its first view…':needsGesture?'Playback was refused. Resume narration uses a fresh gesture and keeps the queued place.':s.playing?'Narration is playing. Inspecting a simulator manually pauses and releases the course.':'Learn at my pace · '+s.stage+' · no mandatory quiz, timer or pass threshold.');
  q('error').hidden=!(error||warning);setText(q('error'),[error,warning].filter(Boolean).join(' '));setText(q('boundary-note'),map.source.boundaryStatus);
  q('unit-select').value=i;
  if(q('lesson-select').dataset.unit!==u.id){q('lesson-select').replaceChildren();for(const id of u.lessonIds){const item=map.lessons[byLesson.get(id)],o=doc.createElement('option');o.value=id;o.textContent=item.label+' · pp'+item.pages.join('–');q('lesson-select').append(o);}q('lesson-select').dataset.unit=u.id;}
  q('lesson-select').value=l.id;
  if(q('page').dataset.lesson!==l.id){q('page').replaceChildren();for(let n=l.pages[0];n<=l.pages[1];n++){const o=doc.createElement('option');o.value=n;o.textContent='PDF page '+n;q('page').append(o);}q('page').dataset.lesson=l.id;}
  q('page').value=data.position.sourcePage;q('page-prev').disabled=data.position.sourcePage===l.pages[0];q('page-next').disabled=data.position.sourcePage===l.pages[1];
  followButton.hidden=reviewActive()||!c?.sourceLessonId||s.sourceFollow;followButton.disabled=loading||mode!=='guided';followNote.hidden=reviewActive()||!c?.sourceLessonId;followNote.textContent=s.sourceFollow?'Following narration · use the page controls to hold a page.':'Your page is held · choose Follow narration to rejoin.';
  setText(dq('dock-title'),optionalClip?c?.title||l.label:l.label);setText(dq('dock-state'),'Unit '+(i+1)+' · '+(s.playing?'Playing':s.stage));setText(dq('dock-play'),c?(s.playing?'Ⅱ':'▶'):'→');dq('dock-play').disabled=c?q('play').disabled:loading;dq('dock-play').setAttribute('aria-label',c?(s.playing?'Pause':'Play')+' narration · '+c.title:q('continue').textContent+' · '+l.label);dq('dock-play').setAttribute('aria-pressed',String(s.playing));
 }
 async function readSourcePages(){
  if(sourcePages)return sourcePages;
  if(!sourceFetch)sourceFetch=(async()=>{const response=await fetch('private-course/pages.json',{credentials:'same-origin'});if(!response.ok)throw Error('HTTP '+response.status);const parsed=await response.json();if(parsed.sourceSHA256!==map.source.sha256||parsed.pages?.length!==911)throw Error('Source identity mismatch');sourcePages=parsed.pages;sourceError='';return sourcePages;})();
  try{return await sourceFetch;}catch(e){sourceFetch=null;sourceError='The course source pages could not load. Retry this lesson; narration stays paused until its source is available. '+e.message;throw Error(sourceError);}
 }
 function resetSourcePresentation(keepRevealControl=false,reserveFrame=false){
  sourceStrip?.reset();
  q('source-image').hidden=true;q('source-image').removeAttribute('src');q('source-image').alt='';
  // Keep the 4:3 slot while a safe slide loads. Never keep old image data,
  // answer text or interactive fields on screen during the transition.
  sourceFrame.hidden=!reserveFrame;
  q('source-text').textContent='';q('clarifications').textContent='';q('question-image').hidden=true;q('question-image').removeAttribute('src');
  practiceCard.hidden=true;choices.hidden=true;responseLabel.hidden=true;responseFields.hidden=true;selfCheck.hidden=true;sourceAnswer.hidden=true;sourceAnswer.textContent='';if(!keepRevealControl){q('reveal').hidden=true;delete q('reveal').dataset.sourcePage;}practicePlaceholder.hidden=true;
 }
 function questionRecord(page){const r=P.record(data,lesson().id);r.questions||={};return r.questions[page]||(r.questions[page]={selectedOption:null,attempts:0,reveals:0,response:''});}
 function renderQuestionInteraction(entry,held){
  const a=answerItem(entry.page);
  if(entry.kind==='question-choice'){
   choices.hidden=false;
   if(choices.dataset.page!==String(entry.page)){
    choices.replaceChildren();const legend=doc.createElement('legend');legend.textContent='Choose one option';choices.append(legend);
    for(const [i,text]of entry.choices.entries()){const label=doc.createElement('label'),input=doc.createElement('input');input.type='radio';input.name='seq-source-choice';input.value=String(i);label.append(input,doc.createTextNode(text));choices.append(label);}
    choices.dataset.page=String(entry.page);
   }
   const record=reviewActive()?a:P.record(data,lesson().id).questions?.[entry.page];
   for(const input of choices.querySelectorAll('input')){input.checked=record?.selectedOption===Number(input.value);input.disabled=!held||!!(reviewActive()&&(a.choiceLocked||a.submittedOption!==null));}
   if(!held){sourceAnswer.hidden=false;sourceAnswer.textContent='Original source marked answer: '+entry.sourceMarkedAnswer+' The original marked slide and source explanation are shown below. This identifies the source’s response; no additional scientific answer key has been supplied.';}
  }else if(['question-text','question-visual'].includes(entry.kind)){
   responseFields.hidden=false;const key=lesson().id+'|'+entry.page+'|'+(reviewActive()?'review-'+reviewRecord().attempt:'source');
   if(responseFields.dataset.key!==key){responseFields.replaceChildren();entry.questions.forEach((question,i)=>{const label=doc.createElement('label'),input=doc.createElement('textarea');label.textContent='Your answer '+(entry.questions.length>1?(i+1):'');input.rows=3;input.maxLength=6000;input.dataset.seqAnswer=String(i);input.setAttribute('aria-label','Your answer '+(i+1)+': '+question);label.append(input);responseFields.append(label);});responseFields.dataset.key=key;}
   for(const input of responseFields.querySelectorAll('textarea')){if(doc.activeElement!==input)input.value=a.answers[Number(input.dataset.seqAnswer)]||'';input.disabled=!held;}
   selfCheck.hidden=held||!reviewActive();if(!held&&reviewActive()){selfCheck.replaceChildren();const legend=doc.createElement('legend');legend.textContent='Self-check against the original slide (you decide, not automatic grading)';selfCheck.append(legend);entry.questions.forEach((question,i)=>{const row=doc.createElement('div'),label=doc.createElement('p');label.textContent=entry.questions.length>1?'Answer '+(i+1):'Your answer';row.append(label);for(const [value,text]of [['correct','I got it right'],['incorrect','I need more practice']]){const b=doc.createElement('button');b.type='button';b.textContent=text;b.dataset.seqRating=value;b.dataset.seqAnswerIndex=String(i);b.disabled=!a.answers[i]?.trim();b.setAttribute('aria-pressed',String(a.ratings[i]===value));row.append(b);}selfCheck.append(row);});}
  }else if(entry.kind==='recall-prompt'){
   responseLabel.hidden=false;response.value=reviewActive()?a.answers[0]||'':P.record(data,lesson().id).questions?.[entry.page]?.response||'';
  }
 }
 function sourceTextFor(page){
  if(!sourceIsHeld(page))return page.text||'This original page is a diagram/image. No invented transcription is substituted.';
  const entry=practiceEntries[page.page],question=entry?.questions?.join('\n\n');return question?question+(entry.choices?'\n\n'+entry.choices.join('\n'):''):(entry?.safeImageRoute?'Original answer text withheld; inspect the verified source visual above.':'Protected practice material awaiting source review.');
 }
 function configureSourceReveal(page){
  const protectedPage=sourceNeedsReveal(page),held=sourceIsHeld(page),button=q('reveal');
  button.hidden=!protectedPage;button.dataset.sourcePage=String(page.page);setText(button,held?'Reveal Answer':'Hide Answer / Try Again');button.setAttribute('aria-expanded',String(!held));button.setAttribute('aria-controls','seq-original-answer');sourceFrame.id='seq-original-answer';
 }
 async function showSource(parent=null){
  const rev=++sourceRevision,lessonId=lesson().id,pageNumber=data.position.sourcePage;
  // Keep the same-page toggle mounted and focusable while its image loads.
  // Hiding it even briefly drops keyboard focus to BODY in Chromium.
  const knownPage=sourcePages?.[pageNumber-1],keepRevealControl=!!knownPage&&sourceNeedsReveal(knownPage)&&q('reveal').dataset.sourcePage===String(pageNumber);
  const finished=reviewActive()&&reviewRecord().finished;
  const reserveFrame=!finished&&knownPage&&!sourceIsHeld(knownPage);
  resetSourcePresentation(keepRevealControl,reserveFrame);if(finished){renderReview();return true;}if(keepRevealControl)configureSourceReveal(knownPage);
  if(reserveFrame)setText(q('source-status'),'Loading PDF page '+pageNumber+'…');
  const current=()=>rev===sourceRevision&&lesson().id===lessonId&&data.position.sourcePage===pageNumber&&(!parent||parent.isCurrent());
  const ctx={signal:parent?.signal||new AbortController().signal,isCurrent:current};
  try{
   await readSourcePages();if(!current())return false;
   const page=sourcePages[pageNumber-1];if(!page)throw Error('Original source page is unavailable');
   const entry=practiceEntries[pageNumber],protectedPage=sourceNeedsReveal(page),held=protectedPage&&!sourceRevealed;
   const questionText=entry?.questions?.join('\n\n');
   // Text is independently available from the verified page manifest. A missing
   // image must not erase an ordinary slide or expose an unrevealed answer.
   setText(q('source-text'),sourceTextFor(page));configureSourceReveal(page);
   if(held||['question-text','question-visual','question-choice','recall-prompt'].includes(entry?.kind)){
    practiceCard.hidden=false;setText(q('question-reference'),lesson().label+' · PDF page '+page.page+(entry?.safeImagePage&&entry.safeImagePage!==page.page?' · source ECG from PDF page '+entry.safeImagePage:''));
    setText(q('question'),questionText||entry?.inspectionCaption||'This source page contains protected practice material. Its question or safe visual has not yet been verified separately.');
    setText(q('question-note'),entry?.kind==='question-choice'&&!held?'Original source response shown. Choose Hide Answer / Try Again to make another attempt.':entry?.kind==='recall-prompt'?'Original source recall prompt. No original source answer is supplied. Think through your answer or record your own response; it is not scored.':questionText?(!held?(reviewActive()?'Original answer shown below. Compare it with your written answer, then record your self-check.':'Original answer shown below. Compare it with your written answer. Start lesson review for a separate scored self-check attempt.'):'Original source question. Enter your answer below, then choose Reveal Answer.'):entry?.safeImageRoute?'Inspect the original source visual, then choose Reveal Answer for the full original page. '+(entry.limitation||''):'Source review needed. No question or diagnostic interpretation has been invented. Reveal only when you want the full original material.');
    if(entry)renderQuestionInteraction(entry,held);
    if(entry?.kind==='question-choice'&&reviewActive()){
     const a=reviewItem(entry.page),locked=a.choiceLocked||a.submittedOption!==null;
     setText(q('question-note'),locked?'Choice locked for this attempt. Finish the review, then choose Retake review to try again.':'Choose an answer, then finish the review to submit it. Reveal Answer locks your current choice, even if blank.');
     if(!held)setText(q('reveal'),'Hide Answer');
    }
    if(entry?.safeImageRoute){q('question-image').src=entry.safeImageRoute;q('question-image').alt='Original answer-free source visual, PDF page '+(entry.safeImagePage||page.page);q('question-image').hidden=false;}
   }
   if(!held){await sourceImageReady(page,ctx);if(!current())return false;if(!await sourceDisplayImageReady(page,ctx)||!current())return false;sourceFrame.hidden=false;q('source-image').hidden=false;q('source-image').alt='Original supplied PDF page '+page.page+(protectedPage?' · answer revealed':' · '+page.title);}
   sourceDisplayError='';setText(q('source-status'),'Original PDF page '+page.page+' · '+(held?'Question before answer':protectedPage?'Original answer revealed':entry?.disposition||page.title));
   setText(q('source-text'),sourceTextFor(page));
   if(!held)setText(q('clarifications'),lesson().clarifications.length?'Separate clarification notes: '+lesson().clarifications.join(' '):'Original supplied wording is retained. Approved adapted narration is separately labeled.');sourceStrip?.show(page.page,sourceRevealed);return true;
  }catch(e){if(current()){sourceFrame.hidden=true;sourceDisplayError=e.message;const page=sourcePages?.[pageNumber-1];setText(q('source-status'),'Original source diagram unavailable. '+e.message);setText(q('source-text'),page?sourceTextFor(page):'Source remains concealed until its verified source can be loaded.');if(page)configureSourceReveal(page);}return false;}
 }
 // Source page cues follow measured recorded speech on the shared media clock.
 // Warm diagrams before playback. Manual browsing suspends page following,
 // preserving safe narration; protected practice stays paused. Answers reset.
 let sourceSceneKey=null;
 const sourceImages=new Map();
 const followsSource=()=>data.position.sourceFollow!==false;
 function sourceWait(promise,ctx){return new Promise((resolve,reject)=>{let done=false;const abort=()=>finish(null,false);function finish(error,value){if(done)return;done=true;ctx.signal.removeEventListener('abort',abort);error?reject(error):resolve(value&&ctx.isCurrent());}ctx.signal.addEventListener('abort',abort,{once:true});promise.then(value=>finish(null,value),error=>finish(error));if(ctx.signal.aborted)abort();});}
 function sourceNeedsReveal(page){
  const entry=practiceEntries[page.page];if(entry){
   if(['safe-original','worked-example','reference','transition','recall-prompt'].includes(entry.kind)&&entry.answerReveal===false)return false;
   return true; // Missing or unknown metadata never authorizes disclosure.
  }
  const rule=visualLessons.get(lesson().id)?.revealPolicy||{},safe=[...(rule.safeQuestionPages||[]),...(rule.safeIntroPages||[])].includes(page.page);
  return (rule.answerPages||[]).includes(page.page)||(!safe&&(page.practice||presentationType()==='source-practice'));
 }
 function sourceIsHeld(page){return sourceNeedsReveal(page)&&!(page.page===data.position.sourcePage&&sourceRevealed);}
 function narrationHeld(){
  if(reviewActive())return true;
  if(optionalClip||!clip())return false;
  const l=lesson(),rule=visualLessons.get(l.id)?.revealPolicy||{};
  if(recordingHolds.get(clip().id)?.placements.some(p=>p.id===l.id))return true;
  // No word-level question/answer timing is certified for these recordings.
  // Hold the whole recording, not merely a late timeupdate pause after speech.
  return !!rule.answerPages?.length||Array.from({length:l.pages[1]-l.pages[0]+1},(_,i)=>practiceEntries[l.pages[0]+i]).some(e=>e&&sourceNeedsReveal({page:e.page}))||presentationType()==='source-practice'&&!Object.values(practiceEntries).some(e=>e.page>=l.pages[0]&&e.page<=l.pages[1]&&e.answerReveal===false);
 }
 function sourceImageReady(page,ctx){
  if(sourceIsHeld(page))return Promise.resolve(true);
  const cached=sourceImages.get(page.imageRoute);if(cached?.ready)return Promise.resolve(true);
  if(cached)return sourceWait(cached.promise,ctx);
  const entry={ready:false};sourceImages.set(page.imageRoute,entry);
  entry.promise=new Promise((resolve,reject)=>{const img=new Image();let done=false;const timer=setTimeout(()=>finish(Error('Source image preparation timed out')),30000);
   async function finish(e){if(done)return;done=true;clearTimeout(timer);img.onload=img.onerror=null;if(e){sourceImages.delete(page.imageRoute);reject(e);return;}try{if(img.decode)await img.decode();entry.ready=true;resolve(true);}catch(err){sourceImages.delete(page.imageRoute);reject(Error('Original source diagram failed to decode'));}}
   img.onload=()=>finish();img.onerror=()=>finish(Error('Original source diagram failed to load'));img.src=page.imageRoute;if(img.complete&&img.naturalWidth)finish();
  });return sourceWait(entry.promise,ctx);
 }
 function sourceWarm(scene){
  const page=sourcePages?.[scene.page-1],image=q('source-image');
  // The offscreen preload is useful, but does not authorize narration to run
  // ahead of a new displayed page. Same-page playback stays undisturbed.
  return !followsSource()||!!page&&(sourceIsHeld(page)||(sourceSceneKey===lesson().id+'|'+clip().id+'|'+scene.page&&image.getAttribute('src')===page.imageRoute&&image.complete&&image.naturalWidth>0&&!sourceFrame.hidden&&!image.hidden));
 }
 // Preloading a different Image does not certify that the persistent displayed
 // element has adopted and decoded its new src. Keep the frame concealed and
 // the owning scene pending until this exact element is ready.
 function sourceDisplayImageReady(page,ctx){
  if(!ctx.isCurrent()||ctx.signal.aborted)return Promise.resolve(false);
  const image=q('source-image'),route=page.imageRoute;
  return new Promise((resolve,reject)=>{
   let done=false,decoding=false;
   const timer=setTimeout(()=>finish(Error('Displayed source image preparation timed out')),30000);
   function finish(error){if(done)return;done=true;clearTimeout(timer);image.removeEventListener('load',loaded);image.removeEventListener('error',failed);ctx.signal.removeEventListener('abort',aborted);if(!ctx.isCurrent()||ctx.signal.aborted){resolve(false);return;}error?reject(error):resolve(image.getAttribute('src')===route&&image.complete&&image.naturalWidth>0);}
   async function loaded(){
    if(done||decoding)return;if(!ctx.isCurrent()){finish();return;}decoding=true;
    try{if(image.decode)await image.decode();if(done)return;if(!ctx.isCurrent()){finish();return;}if(image.getAttribute('src')!==route||!image.complete||!image.naturalWidth)throw Error('Displayed source image did not become ready');finish();}
    catch(error){finish(Error('Original source diagram failed to decode'));}
   }
   function failed(){finish(Error('Original source diagram failed to load'));}
   function aborted(){finish();}
   image.addEventListener('load',loaded);image.addEventListener('error',failed);ctx.signal.addEventListener('abort',aborted,{once:true});
   image.src=route;if(image.complete&&image.naturalWidth)loaded();if(ctx.signal.aborted)aborted();
  });
 }
 async function sourceReady(ctx){
  const requestedPage=data.position.sourcePage,shown=await sourceWait(showSource(ctx),ctx);if(!ctx.isCurrent())return false;
  if(requestedPage!==data.position.sourcePage)return sourceReady(ctx);
  if(!shown)throw Error(sourceError||sourceDisplayError||'Original source diagram failed to prepare');
  const page=sourcePages?.[data.position.sourcePage-1];if(!page)throw Error('Original source page is unavailable');
  await sourceImageReady(page,ctx);return ctx.isCurrent();
 }
 adapters.source={
  async prepare(scene,ctx){if(!ctx.isCurrent())return false;
   // A cue, pause or seek invalidates the presentation adapter, not the
   // entire page. goHome() releases other modules and scrolls to the top.
   if(!sourceScreen)hideUnrelatedView();
   sourceSceneKey=null;await sourceReady(ctx);if(!ctx.isCurrent())return false;
   const pages=[...new Set(clip().cues.filter(c=>c.scene.organ==='source').map(c=>c.scene.page))];await Promise.all(pages.map(n=>{const page=sourcePages?.[n-1];if(!page)throw Error('Original source cue page is unavailable');return sourceImageReady(page,ctx);}));return ctx.isCurrent();},
  async apply(scene,time,ctx){if(!ctx.isCurrent())return false;if(!Number.isInteger(scene.page)||scene.page<lesson().pages[0]||scene.page>lesson().pages[1])throw Error('Source cue page is outside this lesson');
   const key=lesson().id+'|'+clip().id+'|'+scene.page;if(sourceSceneKey===key||!followsSource())return true;
   data.position.sourcePage=scene.page;sourceRevealed=false;const ok=await sourceReady(ctx);if(ok)sourceSceneKey=key;return ok;},
  capture:()=>({version:1,page:data.position.sourcePage,revealed:sourceRevealed,follow:followsSource()}),
  async restore(saved,ctx){if(saved?.version!==1||!Number.isInteger(saved.page)||saved.page<lesson().pages[0]||saved.page>lesson().pages[1])throw Error('Saved source view is unavailable');if(!ctx.isCurrent())return false;
   data.position.sourcePage=saved.page;data.position.sourceFollow=saved.follow!==false;sourceRevealed=false;const ok=await sourceReady(ctx);if(ok)sourceSceneKey=lesson().id+'|'+clip().id+'|'+saved.page;return ok;},
  pause(){}
 };
 function pauseAdapters(){for(const a of Object.values(adapters))try{a.pause();}catch(e){}}
 function invalidate(){epoch++;sceneController?.abort();sceneController=null;if(pending){pending.resolve(false);pending=null;}preparedOrgan=null;}
 function captureScene(){if(!preparedOrgan||!applied||applied.clipId!==clip()?.id)return null;try{return {organ:preparedOrgan,snapshot:copy(adapters[preparedOrgan].capture())};}catch(e){return null;}}
 function point(){recordPlayback();return {...copy(data.position),time:attachedClip===clip()?.id?audio.currentTime||0:data.position.time,scene:captureScene()||data.position.scene,optionalClip};}
 function stopAudio(){playingIntent=false;audio.pause();recordPlayback();if(frame)cancelAnimationFrame(frame);frame=0;}
 function clearClip(){stopAudio();loadController?.abort();revision++;sourceRevision++;invalidate();attachedClip=null;attachedLedger=null;attachedData=null;audio.removeAttribute('src');audio.load();if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null;}loading=false;preparing=false;applied=null;lastTick=-1;}
 function claim(){if(!C.inspect().courseOwned)C.takeForCourse(()=>active&&mode==='guided'&&!loading&&!!attachedClip&&attachedClip===clip()?.id&&!narrationHeld());}
 let sourceScreen=false;
 function hideUnrelatedView(){host.goHome();menu.classList.add('hidden');sourceScreen=!optionalClip;}
 function cueIndexAt(t){const c=clip();if(!c)return -1;let i=0;c.cues.forEach((x,n)=>{if(x.at<=t)i=n;});return i;}
 const viewKey=s=>JSON.stringify([s.organ,s.mode,s.preset,s.route,s.stage,s.monitoringView,s.page]);
 function requestScene(t,restore=null){
  const c=clip();if(!c||!active||mode!=='guided')return Promise.resolve(false);const ci=cueIndexAt(t),cue=c.cues[ci],ownEpoch=epoch,rev=revision;
  if(data.preferences.textOnly&&cue.scene.organ!=='source'){applied={clipId:c.id,cueIndex:ci,cueId:cue.id,organ:'text',time:t,viewKey:'text'};data.position.cueId=cue.id;return Promise.resolve(true);}
  return new Promise(resolve=>{if(pending)pending.resolve(false);pending={c,ci,cue,t,restore,epoch:ownEpoch,rev,resolve};drain();});
 }
 async function drain(){if(running)return;running=true;
  try{while(pending){const job=pending;pending=null;const own=new AbortController();sceneController=own;const ctx={signal:own.signal,lessonId:job.c.id,isCurrent:()=>active&&mode==='guided'&&job.epoch===epoch&&job.rev===revision&&!own.signal.aborted};
   try{if(!ctx.isCurrent()){job.resolve(false);continue;}const s=job.cue.scene,a=adapters[s.organ],focus=doc.activeElement,retain=card.contains(focus)||dock.contains(focus);if(!a)throw Error('Unsupported scene organ');
    if(preparedOrgan!==s.organ){pauseAdapters();if(await a.prepare(copy(s),ctx)===false&&ctx.isCurrent())throw Error('View preparation did not complete');if(!ctx.isCurrent()){job.resolve(false);continue;}preparedOrgan=s.organ;}
    if(job.restore?.organ===s.organ&&await a.restore(copy(job.restore.snapshot),ctx)===false&&ctx.isCurrent())throw Error('Saved view did not restore');
    const ok=await a.apply(copy(s),job.t,ctx);if(!ctx.isCurrent()){job.resolve(false);continue;}if(ok===false)throw Error('Scene did not accept '+job.cue.id);
    applied={clipId:job.c.id,cueIndex:job.ci,cueId:job.cue.id,organ:s.organ,time:job.t,viewKey:viewKey(s)};data.position.cueId=job.cue.id;if(retain&&focus.isConnected&&doc.activeElement!==focus)focus.focus({preventScroll:true});job.resolve(true);
   }catch(e){job.resolve(false);if(ctx.isCurrent())fail('Matching view unavailable. '+e.message);}
  }}finally{running=false;sceneController=null;render();}
 }
 function fail(message){stopAudio();error=message;loading=false;preparing=false;pauseAdapters();save(true);render();}
 function metadata(signal){if(audio.readyState>=1)return Promise.resolve();return new Promise((resolve,reject)=>{const timer=setTimeout(()=>done(Error('Audio metadata timed out')),30000);const ready=()=>done(),bad=()=>done(Error('Audio could not load')),abort=()=>done(Error('Cancelled'));function done(e){clearTimeout(timer);audio.removeEventListener('loadedmetadata',ready);audio.removeEventListener('error',bad);signal.removeEventListener('abort',abort);e?reject(e):resolve();}audio.addEventListener('loadedmetadata',ready,{once:true});audio.addEventListener('error',bad,{once:true});signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();});}
 async function loadRecording({at=data.position.time||0,autoplay=false,restore=null}={}){
  clearClip();claim();mode='guided';active=true;error='';needsGesture=false;endedToken=null;const c=clip();
  if(!c){data.position.time=0;hideUnrelatedView();render();save(true);return true;}
  if(data.preferences.textOnly){pauseAdapters();hideUnrelatedView();}loading=true;const rev=revision,controller=new AbortController();loadController=controller;render();
  try{const url=new URL(c.audio.src,doc.baseURI);if(url.origin!==location.origin)throw Error('Recording must be from this site');const response=await fetch(url,{signal:controller.signal,credentials:'same-origin',mode:'same-origin'});if(!response.ok||response.status===206)throw Error('Audio HTTP '+response.status);const blob=await response.blob();if(rev!==revision||mode!=='guided')return false;if(!blob.size)throw Error('Audio asset is empty');blobUrl=URL.createObjectURL(blob);audio.src=blobUrl;audio.playbackRate=data.preferences.rate;audio.load();await metadata(controller.signal);if(rev!==revision||mode!=='guided')return false;audio.playbackRate=data.preferences.rate;attachedClip=c.id;attachedLedger=ledgerId();attachedData=data;audio.currentTime=Math.max(0,Math.min(c.audio.duration,at));data.position.time=audio.currentTime;
   const sourceBookmark=restore||(c.sourceLessonId?{organ:'source',snapshot:{version:1,page:data.position.sourcePage,revealed:false,follow:data.position.sourceFollow!==false}}:null);const ok=await requestScene(audio.currentTime,sourceBookmark);if(rev!==revision||mode!=='guided')return false;loading=false;if(!ok){render();return false;}data.position.scene=captureScene();save(true);render();if(autoplay)await play();return true;
  }catch(e){if(rev!==revision||controller.signal.aborted)return false;fail('Narration unavailable; source reading and Next remain usable. '+e.message);return false;}
 }
 async function openLesson(i,{position=null,autoplay=false}={}){
  if(i<0||i>=map.lessons.length)return false;clearClip();error='';needsGesture=false;index=i;optionalClip=position?.optionalClip||null;returnPoint=null;mode='guided';active=true;claim();P.begin(data,lesson().id);data.routeReachedEnd=false;data.position=position?copy(position):{lessonId:lesson().id,stage:'intro',sourcePage:lesson().pages[0],segment:0,time:0,cueId:null,scene:null};sourceRevealed=false;hideUnrelatedView();q('source-details').open=data.position.stage==='intro'||data.preferences.textOnly;render();showSource();save(true);
  if(clip()&&(data.position.stage==='explanation'||data.position.scene))return loadRecording({at:data.position.time,autoplay,restore:data.position.scene});return true;
 }
 async function beginExplanation(){data.position.stage='explanation';q('source-details').open=data.preferences.textOnly||!clip();render();save(true);if(clip())return loadRecording();return true;}
 async function advanceStage(){
  if(mode!=='guided'||loading)return false;if(optionalClip)return returnDetour();
  if(Number.isInteger(data.position.checkpointNext)){data.position.segment=data.position.checkpointNext;delete data.position.checkpointNext;data.position.time=0;data.position.stage='explanation';render();return loadRecording({at:0,autoplay:false});}
  if(data.position.stage==='intro')return beginExplanation();
  if(data.position.stage==='explanation'){if(reviewQueue().length)return startReview();await pause();data.position.stage='activity';render();save(true);return true;}
  if(data.position.stage==='activity'){if(reviewActive()){finishReview();return true;}if(reviewQueue().length)return startReview();data.position.stage='recap';render();save(true);return true;}
  P.record(data,lesson().id).markedComplete=true;save(true);
  if(index===map.lessons.length-1){stopAudio();data.routeReachedEnd=true;render();save(true);return true;}
  return openLesson(index+1);
 }
 async function manualNext(offset){if(!active)return false;if(!P.record(data,lesson().id).markedComplete&&offset>0)P.record(data,lesson().id).skipped=true;save(true);return openLesson(index+offset);}
 function play(){
  if(mode!=='guided'||loading||!clip()||narrationHeld()){if(narrationHeld()){stopAudio();render();}return Promise.resolve(false);}if(!attachedClip)return loadRecording();error='';needsGesture=false;playingIntent=true;const rev=revision;let p;try{p=audio.play();}catch(e){p=Promise.reject(e);}
  return Promise.resolve(p).then(()=>{if(rev!==revision||mode!=='guided'||!playingIntent){audio.pause();return false;}wake();render();return true;},e=>{if(rev===revision){playingIntent=false;needsGesture=true;error='Playback was refused. Resume narration keeps the same queued position. '+e.message;save(true);render();}return false;});
 }
 async function pause(){if(mode!=='guided')return false;const sourceView=preparedOrgan==='source'?captureScene():null;stopAudio();data.position.time=attachedClip===clip()?.id?audio.currentTime||0:data.position.time;invalidate();if(attachedClip){await requestScene(data.position.time,sourceView);data.position.scene=captureScene();}save(true);render();return true;}
 async function seek(seconds){if(reviewActive())return false;if(mode!=='guided'||loading||!clip()||!Number.isFinite(seconds))return false;stopAudio();invalidate();audio.currentTime=Math.max(0,Math.min(duration(),seconds));data.position.time=audio.currentTime;endedToken=null;const ok=await requestScene(audio.currentTime);data.position.scene=captureScene();save(true);render();return ok;}
 async function tick(){if(ticking)return;ticking=true;try{await advanceTick();}finally{ticking=false;}}
 async function advanceTick(){
  if(!active||mode!=='guided'||loading||audio.paused||preparing||!clip())return;const t=audio.currentTime,c=clip(),ci=cueIndexAt(t),cue=c.cues[ci];if(Math.abs(t-lastTick)<.08)return;lastTick=t;
  const cold=applied&&applied.cueId!==cue.id&&applied.viewKey!==viewKey(cue.scene)&&(!data.preferences.textOnly||cue.scene.organ==='source')&&!(cue.scene.organ==='source'&&sourceWarm(cue.scene));
  if(cold){const rev=revision,intent=playingIntent;recordPlayback();audio.pause();audio.currentTime=cue.at;preparing=true;data.position.time=cue.at;render();const ok=await requestScene(cue.at);preparing=false;if(ok&&rev===revision&&mode==='guided'&&intent&&playingIntent)await play();render();}
  else await requestScene(t);
  recordPlayback();save();render();
 }
 function loop(){frame=0;if(!active||mode!=='guided'||audio.paused||doc.hidden)return;tick().finally(wake);}
 function wake(){if(!frame&&active&&mode==='guided'&&!audio.paused&&!doc.hidden)frame=requestAnimationFrame(loop);}
 async function ended(){
  if(!active||mode!=='guided'||loading||!playingIntent||!clip()||!audio.ended)return;const token=revision+'|'+attachedClip;if(endedToken===token)return;endedToken=token;recordPlayback();playingIntent=false;data.position.time=duration();const rev=revision;const ready=await requestScene(duration());if(!ready||rev!==revision||mode!=='guided')return;data.position.scene=captureScene();save(true);
  if(optionalClip){data.position.stage='explanation';render();return;}
  if(data.position.segment+1<lesson().audio.length){if(!data.preferences.continuous&&lesson().audio[data.position.segment].checkpointAfter){data.position.checkpointNext=data.position.segment+1;data.position.stage='activity';render();save(true);return;}data.position.segment++;data.position.time=0;await loadRecording({at:0,autoplay:true});return;}
  data.position.stage='activity';render();save(true);
  if(reviewQueue().length){await startReview();return;}
  if(data.preferences.continuous&&index<map.lessons.length-1){const i=index+1;await openLesson(i);data.position.stage='explanation';render();if(clip())await loadRecording({at:0,autoplay:true});else{q('source-details').open=true;render();save(true);}}
 }
 function enterExplore(){
  if(!active||mode==='explore')return Promise.resolve(true);sourceScreen=false;sourceStrip?.reset();returnPoint=point();stopAudio();data.position=copy(returnPoint);save(true);mode='explore';revision++;sourceRevision++;loadController?.abort();invalidate();pauseAdapters();loading=false;preparing=false;adapters.respiratory.releaseGuidedResources?.();C.releaseFromCourse();if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null;}attachedClip=null;render();return Promise.resolve(true);
 }
 async function resume(){sourceRevealed=false;const p=returnPoint||data.position;optionalClip=p.optionalClip||null;data.position=copy(p);index=byLesson.get(p.lessonId);active=true;mode='guided';claim();render();showSource();if(clip()&&(data.position.stage==='explanation'||p.scene))return loadRecording({at:p.time,restore:p.scene});hideUnrelatedView();return true;}
 async function returnDetour(){const p=optionalReturn||refresherReturn;if(!p)return false;clearClip();optionalReturn=refresherReturn=null;optionalClip=null;index=byLesson.get(p.lessonId);return openLesson(index,{position:p});}
 async function activity(){
  if(!active)return;
  if(!optionalClip&&reviewQueue().length)return startReview();
  data.position.stage='activity';
  await exploreLesson();
  render();
 }
 async function openOptional(id,simulation=false){if(!recordings.has(id))return false;sourceScreen=false;const saved=copy(optionalReturn||refresherReturn||point());clearClip();P.begin(data,'optional.audio.'+id);optionalReturn=saved;refresherReturn=null;optionalClip=id;data.position.stage='explanation';data.position.segment=0;data.position.time=0;data.position.optionalClip=id;data.position.presentation=simulation&&policy.canSimulate(recordings.get(id))?'simulation':'reading';delete data.position.checkpointNext;mode='guided';active=true;claim();render();return loadRecording({at:0});}
 async function loadSaved(){sourceRevealed=false;if(!hasSaved)return openLesson(0);index=byLesson.get(data.position.lessonId);active=true;mode='guided';optionalClip=data.position.optionalClip||null;claim();render();showSource();if(clip()&&(data.position.stage==='explanation'||data.position.scene))return loadRecording({at:data.position.time,restore:data.position.scene});hideUnrelatedView();return true;}
 function studyLink(l){
  if(optionalClip&&presentationType()==='simulation')return {label:'Inspect this model',target:'current'};
  if(optionalClip||reviewActive())return {label:'Explore study menu',target:'source'};
  const p=l.pages[0],target=l.practice.destination;
  if(target==='heart'){
   if(p===123)return {label:'Open the four chambers',target,focus:'chambers'};
   if(p===132)return {label:'Inspect the mitral valve',target,focus:'valves'};
   if(p===208)return {label:'Trace the electrical signal',target,focus:'conduction'};
   if([148,171,182,203].includes(p))return {label:'Follow blood flow',target,focus:'flow'};
   return {label:'Explore the heart',target};
  }
  const page=data.position.sourcePage;
  if(target==='respiratory'){
   if(p===55)return {label:page===58?'Find the epiglottis':'Inspect the larynx',target,airwayLevel:'trachea',
    landmark:page===58?'epiglottis':page===59?'thyroid':null};
   if(page===60)return {label:'Follow the trachea',target,airwayLevel:'trachea',landmark:'rings'};
   if(page===61||page===78)return {label:'Explore a conducting airway',target,airwayLevel:'terminal'};
   if(page===62)return {label:'Find the first alveoli',target,airwayLevel:'respiratory'};
   if(page===77||page===79||page===80)return {label:'Watch gas exchange',target,airwayLevel:'membrane'};
   return {label:p===73?'Try a breathing cycle':'Explore the airways',target};
  }
  if(target==='ecg'&&((p>=366&&p<=437)||p===300||p===313)){
   const step=page>=429&&page<=436?[0,0,1,2,2,3,4,5][page-429]:
    Math.max(0,[376,392,409,415,420,428].indexOf(p));
   return {label:step?'Try step '+(step+1)+' on an EKG':'Read an EKG together',target:'walkthrough',step};
  }
  return {target,label:({ecg:'Explore ECG waves',lead:'Try lead placement',rhythm:'Practice rhythm strips'})[target]||'Explore study menu'};
 }
 async function exploreLesson(){
  if(!active||mode!=='guided')return;
  const link=studyLink(lesson());
  // Preserve this exact slide, paused audio and any in-progress response.
  await enterExplore();
  if(!active||mode!=='explore')return;
  if(link.target==='current')return;
  if(link.target==='walkthrough'&&host.EcgWalkthrough)host.EcgWalkthrough.open(link.step);
  else if(link.target==='heart'){
   await host.HeartV3Study.open();
   if(link.focus&&active&&mode==='explore')host.HeartV3Study.focusLesson?.(link.focus);
  }else if(link.target==='respiratory')host.CardiorespiratoryStudy.open('respiratory',{airwayLevel:link.airwayLevel,landmark:link.landmark});
  else if(link.target==='lead')await LeadPlacementLab.open();
  else if(link.target==='ecg')EcgStudy.open();
  else if(link.target==='rhythm')host.showEcg();
  else {
   host.goHome();
   (menu.querySelector('[data-lab]')||q('mode')).focus({preventScroll:true});
  }
  host.scrollTo(0,0);
 }
 function close(){
  if(!active)return;
  enterExplore();active=false;render();
  host.goHome();
  (hasSaved?resumeButton:start).focus({preventScroll:true});
 }
 function startCourse(){optionalReturn=refresherReturn=null;delete data.detour;return openLesson(0);}
 listen(start,'click',startCourse);listen(resumeButton,'click',loadSaved);listen(q('close'),'click',close);listen(q('mode'),'click',async()=>{
  if(mode==='guided')return exploreLesson();
  await resume();
  if(active&&mode==='guided'){host.scrollTo(0,0);q('mode').focus({preventScroll:true});}
 });listen(q('return'),'click',returnDetour);
 listen(q('previous'),'click',()=>manualNext(-1));listen(q('next-lesson'),'click',()=>manualNext(1));listen(q('continue'),'click',advanceStage);
 listen(q('play'),'click',()=>inspect().playing?pause():error&&!needsGesture?loadRecording({at:data.position.time}):play());listen(dq('dock-play'),'click',()=>!clip()?advanceStage():inspect().playing?pause():error&&!needsGesture?loadRecording({at:data.position.time}):play());listen(q('replay'),'click',()=>seek(0));listen(q('seek'),'input',()=>seek(Number(q('seek').value)));
 listen(q('rate'),'change',()=>{data.preferences.rate=Number(q('rate').value);audio.playbackRate=data.preferences.rate;save(true);render();});listen(q('continuous'),'change',()=>{data.preferences.continuous=q('continuous').checked;save(true);render();});
 listen(q('text-only'),'change',async()=>{const enabled=q('text-only').checked;await pause();data.preferences.textOnly=enabled;if(data.preferences.textOnly)hideUnrelatedView();q('source-details').open=data.preferences.textOnly;save(true);render();});
 listen(q('source-reviewed'),'click',()=>{P.record(data,lesson().id).sourceReviewed=true;save(true);render();});listen(q('transcript-reviewed'),'click',()=>{if(clip())P.record(data,ledgerId()).transcripts[clip().id]=true;save(true);render();});listen(q('practice'),'click',()=>{P.record(data,ledgerId()).practiceAttempted=true;save(true);render();});listen(q('revisit'),'click',()=>{const r=P.record(data,ledgerId());r.revisit=!r.revisit;save(true);render();});
 listen(q('unit-select'),'change',()=>openLesson(byLesson.get(map.units[Number(q('unit-select').value)].lessonIds[0])));listen(q('lesson-select'),'change',()=>openLesson(byLesson.get(q('lesson-select').value)));
 async function stepSimulation(offset){if(presentationType()!=='simulation'||!clip())return false;const c=clip(),i=Math.max(0,Math.min(c.cues.length-1,cueIndexAt(audio.currentTime)+offset));return seek(c.cues[i].at);}
 listen(q('scene-previous'),'click',()=>stepSimulation(-1));listen(q('scene-next'),'click',()=>stepSimulation(1));
 function changePage(n){data.position.reviewActive=false;if(narrationHeld())stopAudio();data.position.sourcePage=Math.max(lesson().pages[0],Math.min(lesson().pages[1],n));if(clip()?.sourceLessonId)data.position.sourceFollow=false;sourceRevealed=false;showSource();save(true);render();}
 listen(q('page'),'change',()=>changePage(Number(q('page').value)));listen(q('page-prev'),'click',()=>changePage(data.position.sourcePage-1));listen(q('page-next'),'click',()=>changePage(data.position.sourcePage+1));listen(q('reveal'),'click',()=>{stopAudio();sourceRevealed=!sourceRevealed;const entry=practiceEntries[data.position.sourcePage];if(entry?.kind==='question-choice'){if(reviewActive()){const a=reviewItem(entry.page);if(sourceRevealed){a.submittedOption=a.selectedOption;a.choiceLocked=true;}}else{const r=questionRecord(entry.page);if(sourceRevealed)r.reveals++;else r.selectedOption=null;}}showSource();save(true);render();});
 listen(choices,'change',event=>{const entry=practiceEntries[data.position.sourcePage],input=event.target;if(entry?.kind!=='question-choice'||sourceRevealed||!input.matches('input[type=radio]'))return;const a=answerItem(entry.page);if(reviewActive()&&(a.choiceLocked||a.submittedOption!==null))return;a.selectedOption=Number(input.value);a.attempts++;if(reviewActive())a.submittedOption=null;save(true);});
 listen(response,'input',()=>{if(practiceEntries[data.position.sourcePage]?.kind!=='recall-prompt')return;if(reviewActive())reviewItem(data.position.sourcePage).answers[0]=response.value;else questionRecord(data.position.sourcePage).response=response.value;save(true);});
 listen(q('review-start'),'click',()=>startReview());listen(q('review-prev'),'click',()=>stepReview(-1));listen(q('review-next'),'click',()=>stepReview(1));listen(q('review-retake'),'click',()=>startReview(true));listen(q('review-exit'),'click',exitReview);
 listen(responseFields,'input',event=>{const input=event.target;if(!input.matches('textarea[data-seq-answer]')||sourceRevealed)return;const a=answerItem(data.position.sourcePage),i=Number(input.dataset.seqAnswer);a.answers[i]=input.value;if(reviewActive())a.ratings[i]=null;save(true);});
 listen(selfCheck,'click',event=>{const b=event.target.closest('button[data-seq-rating]');if(!b||!sourceRevealed||!reviewActive())return;const a=reviewItem(data.position.sourcePage),i=Number(b.dataset.seqAnswerIndex);if(!a.answers[i]?.trim())return;a.ratings[i]=b.dataset.seqRating;for(const button of selfCheck.querySelectorAll('button'))if(Number(button.dataset.seqAnswerIndex)===i)button.setAttribute('aria-pressed',String(button===b));save(true);});
 listen(followButton,'click',async()=>{if(reviewActive())return;if(narrationHeld())stopAudio();sourceRevealed=false;data.position.sourceFollow=true;sourceSceneKey=null;if(attachedClip)await requestScene(audio.currentTime);save(true);render();});
 listen(q('refresher'),'click',()=>{refresherReturn=copy(optionalReturn||refresherReturn||point());optionalReturn=null;openLesson(Math.max(0,index-1));});listen(q('optional'),'change',()=>{if(q('optional').value)openOptional(q('optional').value,policy.canSimulate(recordings.get(q('optional').value)));});
 listen(q('export'),'click',()=>{save(true);q('progress').value=JSON.stringify(data,null,2);setText(q('import-status'),'Export includes only this sequential course namespace.');});listen(q('import'),'click',()=>{try{const next=validLoadedProgress(JSON.parse(q('progress').value));if(active)enterExplore();data=next;index=byLesson.get(data.position.lessonId);optionalClip=data.position.optionalClip||null;optionalReturn=data.detour?.kind==='optional'?copy(data.detour.returnPosition):null;refresherReturn=data.detour?.kind==='refresher'?copy(data.detour.returnPosition):null;returnPoint=null;storageBlocked=false;hasSaved=true;localStorage.setItem(P.KEY,JSON.stringify(data));setText(q('import-status'),active?'Course progress imported. Return to Course restores it silently.':'Course progress imported. Continue Course restores it silently.');render();}catch(e){setText(q('import-status'),'Import rejected; saved progress unchanged. '+e.message);}});
 listen(dq('show'),'click',()=>{card.scrollIntoView({block:'start',behavior:'auto'});q('play').focus({preventScroll:true});});
 listen(audio,'play',()=>{if(active&&mode==='guided'&&narrationHeld()){stopAudio();render();}});
 listen(audio,'timeupdate',()=>{if(active&&mode==='guided'&&!loading&&attachedClip===clip()?.id){data.position.time=audio.currentTime;recordPlayback();if(!audio.paused)tick();save();render();wake();}});listen(audio,'ended',ended);
 listen(audio,'error',()=>{if(active&&mode==='guided'&&!loading&&attachedClip&&audio.error)fail('Narration failed. Reading/Next remain available; this recording is not marked as listened to.');});
 function manual(e){if(!e.isTrusted||!active||mode!=='guided'||card.contains(e.target)||dock.contains(e.target))return;if(e.type==='keydown'&&['Tab','Escape','Shift','Control','Alt','Meta'].includes(e.key))return;const target=e.target.closest?.('button,select,input,textarea,a[href],canvas,[role=button],[role=application]');if((target&&target.closest('#home,header,#quiz,#results'))||(e.type==='keydown'&&e.target.closest?.('#heartV3Study,#cardiorespiratoryStudy,#leadPlacementHome')))enterExplore();}
 for(const t of ['pointerdown','keydown','change'])listen(doc,t,manual,true);listen(doc,'visibilitychange',()=>{if(doc.hidden&&active&&mode==='guided')pause();});listen(host,'pagehide',()=>{if(active&&mode==='guided'){stopAudio();data.position=point();save(true);}});
 render();
 function selectLesson(id){const bound=recordings.get(id)?.sourceLessonId;return byLesson.has(id)?openLesson(byLesson.get(id)):bound&&byLesson.has(bound)?openLesson(byLesson.get(bound)):openOptional(id,policy.canSimulate(recordings.get(id)));}
 host.GuidedCourse={openSimulation:id=>policy.canSimulate(recordings.get(id))?openOptional(id,true):Promise.resolve(false),presentationCues:()=>copy(clip()?.cues||[]),open:loadSaved,start:startCourse,play,pause,seek,select:selectLesson,begin:beginExplanation,continue:advanceStage,next:()=>manualNext(1),previous:()=>manualNext(-1),enterExplore,resume,returnDetour,openActivity:activity,close,inspect,sequence:()=>copy(map.lessons),key:P.KEY,audio,progress:()=>copy(data),sourceMap:()=>map};
 // Explicit activity entry is separate from the honest "attempted" self-report.
 const activityButton=doc.createElement('button');activityButton.type='button';activityButton.dataset.seqOpenActivity='';activityButton.textContent='Inspect / open practice (optional)';activityButton.addEventListener('click',activity);q('practice').before(activityButton);
 // Register only after the final activity control exists. No tick-time queries.
 observeInlineControls();
})(typeof window==='object'?window:globalThis);
