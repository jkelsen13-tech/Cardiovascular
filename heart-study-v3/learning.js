/* The same sampled beat drives the anatomy, pressure plots, valve states and
   explanations. Practice is local to the current lesson. */
(function () {
  'use strict';
  const chambers = ['ra','rv','la','lv'];
  const valves = ['mitral','tricuspid','aortic','pulmonary'];
  const tasks = {
    chambers: [
      ['ra','Where does blood from the body first enter the heart?', 'Follow the two large venae cavae to their common chamber.'],
      ['rv','Which chamber pumps blood toward the lungs?', 'Find the chamber between the tricuspid valve and the pulmonary trunk.'],
      ['la','Where does blood returning from the lungs arrive?', 'Trace the pulmonary veins to an upper chamber.'],
      ['lv','Which chamber pumps blood into the aorta?', 'Look for a thick-walled lower chamber on the patient’s left.']
    ],
    valves: [
      ['mitral','Which valve sits between the left atrium and the left ventricle?', 'Look for the two-leaflet atrioventricular valve.'],
      ['aortic','Which valve does blood cross on its way out to the body?', 'Find the semilunar valve at the root of the aorta.'],
      ['tricuspid','Which valve keeps blood from returning to the right atrium during contraction?', 'Look between the two right chambers.'],
      ['pulmonary','Which valve leads from the right ventricle toward the lungs?', 'Look for the semilunar valve at the start of the pulmonary trunk.']
    ]
  };
  const purpose = {
    ra:'Receives blood from the body through the venae cavae and passes it through the tricuspid valve.',
    rv:'Sends blood through the pulmonary valve into the pulmonary trunk and on to the lungs.',
    la:'Receives blood from the lungs through the pulmonary veins. Blood flows onward through the mitral valve.',
    lv:'Ejects blood through the aortic valve to the body. Its thick muscular wall generates systemic pressure.',
    mitral:'Two leaflets separate the left atrium and ventricle. Follow their cords to the papillary muscles.',
    tricuspid:'Three leaflets open toward the right ventricle. Cords tether them to the papillary muscles.',
    pulmonary:'Three pocket-shaped cusps guard the outlet of the right ventricle. They close without supporting cords.',
    aortic:'Three pocket-shaped cusps guard the outlet of the left ventricle. They close without supporting cords.',
    aorta:'Carries blood from the left ventricle to the systemic arteries. Follow the arch and its branches.',
    pa:'Carries blood from the right ventricle to the lungs. Its branches run toward the right and left lungs.',
    svc:'Returns blood from the head, neck, upper limbs and much of the thorax to the right atrium.',
    ivc:'Returns blood from below the diaphragm to the right atrium.',
    vein:'Carries oxygen-rich blood from the lungs to the left atrium.',
    septum:'A partition between the right and left ventricles. Follow its course toward the apex.',
    atrialSeptum:'The partition between the right and left atria.',
    papillary:'These muscles tighten the supporting cords during contraction, helping to prevent valve prolapse.',
    chordae:'Connect valve leaflets to papillary muscles. They limit backward movement of the leaflets during contraction.',
    annuli:'Fibrous rings support the bases of valve leaflets.',
    wall:'Contraction of the muscular wall raises pressure inside the heart.',
    sa:'This group of pacemaker cells normally starts the beat high in the right atrium, near the superior vena cava.',
    avnode:'Conduction slows here. The delay gives the ventricles time to fill before they contract.',
    his:'Carries the impulse into the interventricular septum before dividing into the bundle branches.',
    purkinje:'Distributes the impulse rapidly through the ventricles, coordinating ventricular activation.',
    sinus:'Collects much of the venous blood from the heart muscle and drains into the right atrium.',
    lca:'Branches from the aorta to supply much of the left side of the heart.',
    rca:'Branches from the aorta and runs along the right atrioventricular groove.',
    coronaryVessel:'Follow a vessel across the surface of the heart. The heart muscle needs its own circulation.'
  };
  const phaseCues = {
    'passive-filling':'The relaxed ventricle fills as blood moves in from the atrium.',
    diastasis:'Filling slows as atrial and ventricular pressures draw closer.',
    'atrial-contraction':'The atrium contracts, adding the last part of ventricular filling.',
    'isovolumetric-contraction':'The inlet has closed. Pressure rises with both left valves shut, so ventricular volume stays constant.',
    ejection:'Ventricular pressure has opened the aortic valve. Blood leaves the left ventricle.',
    'isovolumetric-relaxation':'The outflow valve has closed. Pressure falls while both left valves stay shut and volume stays constant.'
  };
  const valvePath = {
    mitral:['left atrium','left ventricle'],
    tricuspid:['right atrium','right ventricle'],
    aortic:['left ventricle','aorta'],
    pulmonary:['right ventricle','pulmonary trunk']
  };
  const rightSide=id=>['tricuspid','pulmonary','ra','rv'].includes(id);
  const rightCues={
    'isovolumetric-contraction':'The tricuspid valve has closed. Pressure rises with both right valves shut and volume stays constant.',
    ejection:'The pulmonary valve is open. Blood leaves the right ventricle for the lungs.',
    'isovolumetric-relaxation':'The pulmonary valve has closed. Pressure falls with both right valves shut and volume stays constant.'
  };
  const tips = {
    whole:'Select a structure on the heart to see its function. Choose Chambers to look inside.',
    chambers:'Tap a chamber in the section or choose its name. Step through one phase at a time.',
    valves:'Select a valve to see it up close. Change phase to see what opens and closes.',
    flow:'Pause at each stop and predict where blood will go next. The full path takes many beats.',
    conduction:'Tap the EKG to pause at that point. Step through the signal and watch the heart respond.'
  };
  // Keep the teaching words separate from the circulation model's edge IDs.
  // name, observation, alternative destination, explanation
  const stops = {
    "systemic-veins": ["Systemic veins","Blood returns from the body with less oxygen.","Pulmonary veins","The two largest veins bring blood from the upper and lower body to the heart."],
    "caval-return": ["Superior and inferior venae cavae","The superior vena cava returns blood from above the heart. The inferior vena cava returns it from below.","Left atrium","Both veins empty into the heart’s right receiving chamber."],
    "ra": ["Right atrium","This chamber receives returning blood from the body.","Mitral valve","The right atrioventricular valve separates the two right chambers."],
    "tricuspid": ["Tricuspid valve","This inlet opens when right atrial pressure exceeds right ventricular pressure.","Left ventricle","Blood stays on the right side as it enters the pump for the lungs."],
    "rv": ["Right ventricle","This chamber builds the pressure that sends blood toward the lungs.","Aortic valve","The right outflow valve opens into the pulmonary trunk."],
    "pulmonary": ["Pulmonary valve","This outflow valve prevents backflow into the right ventricle.","Aorta","The vessel leaving the right heart divides into branches to both lungs."],
    "pulmonary-arteries": ["Pulmonary trunk and arteries","These arteries take oxygen-poor blood away from the heart.","Body capillaries","Their branches lead to the tiny vessels around the alveoli."],
    "lung-bed": ["Lung capillaries","Oxygen enters the blood as carbon dioxide moves into alveolar air.","Venae cavae","Oxygen-rich blood returns to the left heart through veins from the lungs."],
    "pulmonary-veins": ["Pulmonary veins","These veins return oxygen-rich blood from the lungs.","Right atrium","Blood enters the left receiving chamber before passing through the mitral valve."],
    "la": ["Left atrium","The left atrium fills from the pulmonary veins.","Tricuspid valve","The left atrioventricular valve has two leaflets."],
    "mitral": ["Mitral valve","The two leaflets meet when ventricular pressure rises above atrial pressure.","Right ventricle","The chamber just below this valve pumps to the body."],
    "lv": ["Left ventricle","Its thick muscular wall builds the pressure needed for systemic circulation.","Pulmonary valve","The left outflow valve leads to the aorta."],
    "aortic": ["Aortic valve","This valve closes as aortic pressure rises above left ventricular pressure.","Pulmonary trunk","The aorta carries blood from the left heart to the body."],
    "systemic-arteries": ["Aorta and systemic arteries","Oxygen-rich blood travels toward organs and tissues.","Lung capillaries","The systemic arteries branch into small vessels that supply body tissues."],
    "systemic-bed": ["Body capillaries","Oxygen moves into the tissues. Carbon dioxide enters the blood.","Pulmonary veins","Blood collects in venules and veins and returns toward the right heart."],
    "venous-return": ["Systemic venous return","Blood from the body returns through the venae cavae.","Left atrium","This completes the loop at the same right-sided chamber where venous blood arrived."],
    "ra-return": ["Right atrium again","Blood is back in the right atrium. The circuit begins again with the next filling phase.","Pulmonary valve","Blood passes through the tricuspid valve before the right ventricle can send it to the lungs."]
  };
  const flowName=stop=>stops[stop.id]?.[0]||stop.label;
  function presentFlow(panel,stop,index,itinerary){
    const [name,observation,other,reason]=stops[stop.id];
    const next=itinerary[index+1]||itinerary.find(item=>item.id==='tricuspid');
    const answer=next.id==='ra-return'?'Right atrium':flowName(next);
    panel.querySelector('[data-flow-name]').textContent=name;
    panel.querySelector('[data-flow-intro]').textContent=observation;
    const choices=panel.querySelector('.heart-destinations');
    const feedback=panel.querySelector('[role=status]');
    const options=[answer,other];
    if([0,3,4,7,9,11,12,15].includes(index))options.reverse();
    for(const text of options){
      const choice=document.createElement('button');
      choice.type='button';choice.textContent=text;
      choice.setAttribute('aria-pressed','false');
      choice.onclick=()=>{
        for(const button of choices.children)button.setAttribute('aria-pressed',String(choice===button));
        const correct=text===answer;
        feedback.dataset.correct=String(correct);
        feedback.textContent=(correct?'Yes. ':'Try again. ')+reason;
      };
      choices.append(choice);
    }
  }
  function mount(root, api) {
    const q = s => root.querySelector(s);
    const create = (tag,style,html='') => {
      const el=document.createElement(tag);
      el.className=style;el.innerHTML=html;return el;
    };
    const btn = (id,name) => '<button type="button" data-heart-topic="'+id+'">'+name+'</button>';
    const organ=q('.h3-organ-column'), live=q('.h3-live-panel'), shell=q('.h3-teaching-shell');
    root.classList.add('h3-learning');
    const tabs=create('nav','heart-topics',btn('whole','Whole heart')+btn('chambers','Chambers')+btn('valves','Valves'));
    tabs.setAttribute('aria-label','Choose a heart lesson');
    for(const [action,id] of [['trace-blood','flow'],['conduction-focus','conduction']]){
      const b=q('[data-h3-action="'+action+'"]');
      b.dataset.heartTopic=id;tabs.append(b);
    }
    const tools=create('details','heart-tools','<summary>More views &amp; settings</summary>');
    const phases=create('details','heart-tools heart-phases','<summary>Jump to a phase</summary>');
    const phaseSummary=phases.querySelector('summary');
    const viewbar=q('.h3-viewbar'), stage=q('.h3-stage'), bar=q('.h3-transport');
    const under=create('div','heart-under');
    const wall=create('label','heart-wall','<input type="checkbox" data-heart-wall> Highlight cut edges');
    wall.querySelector('input').onchange=e=>api.highlight(e.target.checked);
    viewbar.append(wall);
    const reset=q('[data-h3-action="reset-view"]'),labels=q('[data-h3-action="toggle-labels"]');
    tools.append(viewbar,q('.h3-status'));
    phases.append(q('.h3-phase-tools'));
    const rotate=q('.h3-touch-lock');
    const sceneTools=create('div','heart-scene-tools');
    sceneTools.append(labels,reset,rotate);
    const clock=q('.h3-live-phase');
    const cue=create('div','heart-cycle-cue','<strong>What the left ventricle is doing</strong><span></span>');
    const phaseCopy=cue.querySelector('span'),cueTitle=cue.querySelector('strong');
    let phaseSide='left';
    function describePhase(state,beat){
      const id=state.selected,route=valvePath[id];
      phaseSide=rightSide(id)?'right':'left';
      const phase=phaseSide==='right'?beat.rightPhase:beat.leftPhase;
      const status=route?beat.valves[id]:null;
      const sign=status?Math.sign(status.gradient):0;
      const signature=[phase,phaseSide,route?id:'',sign,state.labels].join('/');
      if(signature===renderedPhase)return;
      renderedPhase=signature;
      for(const button of compare.children)button.setAttribute('aria-pressed',String(button.dataset.heartCycle===phase));
      if(route&&state.labels){
        const [from,to]=route;
        cueTitle.textContent=status.open?'Why it opens':'Why it stays closed';
        phaseCopy.textContent=sign>0?
          'Pressure is higher in the '+from+' than in the '+to+'. Blood flows forward.':
          sign<0?'Pressure is higher in the '+to+'. The valve prevents backflow into the '+from+'.':
          'The pressures match at this instant. There is no forward pressure difference.';
        return;
      }
      cueTitle.textContent='What the '+phaseSide+' ventricle is doing';
      phaseCopy.textContent=(phaseSide==='right'&&rightCues[phase])||phaseCues[phase]||'Follow the opening and closing of the valves.';
    }
    bar.querySelector('[data-h3-speed]').setAttribute('aria-label','Playback speed');
    bar.querySelector('[data-h3-speed]').closest('label').firstChild.textContent='Speed ';
    bar.querySelector('[data-h3-speed] option').textContent='0.05×';
    const playButton=bar.querySelector('[data-h3-action="play"]');
    const beatSteps=['previous','next','restart'].map(action=>bar.querySelector('[data-h3-action="'+action+'"]'));
    const stepGroup=create('div','heart-beat-steps');
    beatSteps[0].textContent='← Back';
    beatSteps[1].textContent='Next phase →';
    const sceneNote=create('p','heart-stage-note');
    const topicHint=create('p','heart-hint');
    const top=create('div','heart-lesson-top');
    top.append(tabs,sceneTools);
    const loading=create('div','heart-preparing',
      '<span role="status">Loading 3D. Try the diagram while you wait.</span><button type="button">Keep diagram</button>');
    loading.dataset.h3Preparing='';loading.hidden=true;
    loading.querySelector('button').onclick=api.keepDiagram;
    shell.prepend(top,topicHint,loading);
    stage.after(bar,clock,sceneNote,under);
    under.append(phases,tools);
    const name=create('section','heart-name','<p>Selected structure</p><h3></h3><div></div>');
    const coaching=create('aside','heart-coaching');
    const practice=create('section','heart-practice',
      '<button type="button" data-heart-practice>Find a structure</button>'+
      '<div data-heart-question hidden><p></p><strong></strong><div role="status"></div>'+
      '<button type="button" data-heart-next hidden>Next question</button> '+
      '<button type="button" data-heart-stop>Finish</button></div>');
    const prompt=practice.querySelector('[data-heart-question]'),begin=practice.querySelector('[data-heart-practice]'),
          feedback=prompt.querySelector('[role=status]'),next=prompt.querySelector('[data-heart-next]');
    const more=create('section','heart-readings','<h3>Measurements &amp; tracings</h3>');
    const valvesPanel=q('.h3-live-valves'),legend=q('[data-h3-chamber-legend]'), trace=q('.h3-live-trace');
    const valveViews=q('.h3-valve-views'), electrical=q('[data-h3-electrical-key]');
    // Keep the stepping control in sight with the activation it changes.
    const signalStep=q('.h3-electrical-state');
    const ekgButton=create('button','heart-read-ekg','Read a real course strip →');
    ekgButton.type='button';ekgButton.dataset.openWalkthrough='';
    const cycle=q('.h3-cycle-groups');
    if(cycle)phases.append(cycle);
    const detailSlot=create('div','heart-plot-slot');
    const anatomy=q('[data-h3-inspector]');
    const source=q('.h3-course-notes');

    const notes=create('details','heart-tools heart-explanation','<summary>What the colors and motion mean</summary>');
    notes.append(q('[data-h3-representation-status]'),q('[data-h3-blood-qualification]'),q('[data-h3-conduction-qualification]'));
    const inspector=q('[data-h3-action="inspector"]');
    under.append(inspector);
    inspector.textContent='Anatomy & lessons';
    inspector.addEventListener('click',()=>requestAnimationFrame(()=>{
      if(anatomy.open)anatomy.scrollIntoView({block:'start'});
    }));
    const supported= create('div','heart-support');
    for(const [id,label] of [['chordae','Cords'],['papillary','Papillary muscles'],['annuli','Valve rings']]){
      const b=create('button','',label);b.type='button';b.onclick=()=>api.inspect(id);supported.append(b);
    }
    const compare=create('div','heart-compare');
    for(const [phase,label] of [['passive-filling','Filling'],['isovolumetric-contraction','Pressure rises'],['ejection','Ejection'],['isovolumetric-relaxation','Relaxation']]){
      const b=create('button','',label);b.type='button';b.dataset.heartCycle=phase;
      b.onclick=()=>api.phase(phase,phaseSide);compare.append(b);
    }
    const inspect=create('div','heart-select','<label>Find on the heart <select></select></label>');
    const structure=inspect.querySelector('select');
    for(const [id,label] of Object.entries(api.names))structure.add(new Option(label,id));
    structure.onchange=()=>{
      if(['sa','avnode','his','purkinje'].includes(structure.value))api.electrical(structure.value);
      else api.select(structure.value);
    };
    const electricalLesson=create('details','heart-tools heart-node-study','<summary>Study this part of the pathway</summary>');
    electricalLesson.append(q('[data-h3-node-context]'));
    more.append(q('.h3-circulation-overview'),q('.h3-chamber-panel'),detailSlot);
    const journey=create('section','heart-journey');
    journey.setAttribute('aria-label','Blood flow through the heart');
    journey.append(q('.h3-flow-toolbar'),q('.h3-flow-panel'));
    journey.hidden=true;
    live.prepend(practice,name,inspect,legend,journey,electrical,compare,valvesPanel,
      cue,valveViews,supported,trace,ekgButton,electricalLesson,coaching);
    stage.after(prompt,signalStep,compare);

    // The active tool is beside the heart on a wide screen and immediately
    // under the beat controls on a phone. Keep a single set of bound controls.
    const dock=create('div','heart-dock');
    const settings=create('div','heart-options');
    live.before(dock);
    settings.append(...[tools,notes,source,q('.h3-progress'),q('.h3-sources')].filter(Boolean));
    dock.append(live,more,q('.h3-practice'),settings);
    const selectTool=window.createStudyTools(dock,'Heart tools',[
      ['inspect','Inspect'],['readings','Readings'],['practice','Practice'],['more','More']
    ]);
    const readingsButton=q('[data-study-tool=readings]');
    readingsButton.setAttribute('aria-label','Readings: measurements and tracings');
    // Keep the frequently used selection controls next to the phase row.
    name.before(valvesPanel);
    cue.before(valveViews,supported);
    const narrow=matchMedia('(max-width:920px)');
    function placeTrace(){
      const below=narrow.matches||root.classList.contains('h3-text-large');
      if(below){if(trace.parentNode!==signalStep.parentNode)signalStep.after(trace);}
      else if(trace.parentNode!==live||trace!==live.firstElementChild)live.prepend(trace);
    }
    function placeFlowTools(){
      const below=narrow.matches||root.classList.contains('h3-text-large');
      if(below){if(journey.parentNode!==stage.parentNode)stage.after(journey);}
      else if(journey.parentNode!==live)legend.after(journey);
    }
    placeFlowTools();
    signalStep.hidden=true;
    const teacher = name.querySelector('div'), heading = name.querySelector('h3');
    const nav=[...tabs.querySelectorAll('button')];
    const learnLabels={whole:'Whole heart',chambers:'Chambers',valves:'Valves',flow:'Trace blood',conduction:'Electrical signal'};
    for(const b of nav){
      const key=b.dataset.heartTopic;
      b.title=tips[key];b.textContent=learnLabels[key];
      if(!b.dataset.h3Action)b.onclick=()=>api.open(key);
    }
    let topic,previous,challenge=null,renderedPhase,renderedLesson;
    function stopQuiz(){
      challenge=null;prompt.hidden=true;begin.hidden=false;feedback.textContent='';
      root.classList.remove('h3-awaiting-answer');
    }
    function ask(index){
      root.classList.add('h3-awaiting-answer');
      challenge={index,done:false};api.quizOverview();
      prompt.querySelector('[data-heart-stop]').hidden=false;
      begin.hidden=true;prompt.hidden=false;feedback.textContent='';delete feedback.dataset.correct;next.hidden=true;
      prompt.querySelector('p').textContent='Find it · '+(index+1)+' of '+tasks[topic].length+' · Tap the heart or choose a name.';
      prompt.querySelector('strong').textContent=tasks[topic][index][1];
      if(stage.getBoundingClientRect().top<0||prompt.getBoundingClientRect().bottom>innerHeight)
        stage.scrollIntoView({block:'start'});
    }
    begin.onclick=()=>ask(0);
    next.onclick=()=>{if(challenge.index===tasks[topic].length-1)stopQuiz();else ask(challenge.index+1);};
    prompt.querySelector('[data-heart-stop]').onclick=stopQuiz;
    function answer(id){
      if(!challenge||challenge.done)return;
      const [expected,,hint]=tasks[topic][challenge.index];
      root.classList.remove('h3-awaiting-answer');
      challenge.done=id===expected;
      feedback.dataset.correct=String(challenge.done);
      feedback.textContent=challenge.done?'Yes. '+api.names[id]+'. '+purpose[id]:'You chose '+api.names[id]+'. Try again. Hint for the '+(topic==='valves'?'valve':'chamber')+' to find: '+hint;
      next.hidden=!challenge.done;
      next.textContent=challenge.index===tasks[topic].length-1?'Finish practice':'Next question →';
      prompt.querySelector('[data-heart-stop]').hidden=challenge.done&&challenge.index===tasks[topic].length-1;
    }
    function sync(state,beat,highlight){
      const key=state.route?'detail':state.flowTracing?'flow':state.conductionView!=='off'?'conduction':
        (state.mode==='cutaway'||state.mode==='outflow')?'valves':
        (state.mode==='four-chamber'||state.mode==='internal')?'chambers':'whole';
      const signature=[key,state.selected,state.mode,state.labels,state.fallback,highlight].join('/');
      describePhase(state,beat);
      if(key==='flow')placeFlowTools();
      if(key==='conduction')placeTrace();
      if(signature===previous)return;
      previous=signature;
      if(key!==topic){
        stopQuiz();topic=key;
        journey.hidden=key!=='flow';
        // Trace blood has its own transport for moving along the route.
        // Keep the full beat timeline accessible without two sets of
        // Play and Next buttons competing for the same first screen.
        if(key==='flow'){
          phases.open=false;
          phaseSummary.textContent='Beat timing, speed & phases';
          phaseSummary.after(bar,clock);
        }else if(bar.parentNode===phases){
          phases.open=false;
          phaseSummary.textContent='Jump to a phase';
          sceneNote.before(bar,clock);
        }
        // Keep the signal lesson's stepper distinct from the mechanical beat.
        // The existing phase buttons retain their event handlers and shortcuts.
        if(key==='conduction'){
          phases.open=false;
          phaseSummary.textContent='Beat controls & phases';
          stepGroup.append(...beatSteps);
          phaseSummary.after(stepGroup);
        }else if(stepGroup.parentNode===phases){
          playButton.after(...beatSteps);
          stepGroup.remove();
          phases.open=false;
          if(key!=='flow')phaseSummary.textContent='Jump to a phase';
        }
        root.dataset.heartTopic=key;
        if(key==='detail')ekgButton.before(trace);
        else if(key!=='conduction')detailSlot.append(trace);
        selectTool('inspect');
      }
      for(const b of nav)b.setAttribute('aria-pressed',String(b.dataset.heartTopic===key));
      const electricalMode=key==='conduction',internal=key==='chambers',valve=key==='valves',detail=key==='detail';
      const showValve=valve||internal;
      topicHint.hidden=detail;
      root.classList.toggle('h3-illustrated',state.fallback);
      for(const button of [reset,rotate,wall])button.hidden=state.fallback;
      topicHint.textContent=state.fallback&&valve?
        'Select a valve. Change phase and look for the white arrows through open valves.':tips[key]||'';
      wall.querySelector('input').checked=highlight;
      labels.textContent=state.labels?'Hide names':'Show names';labels.setAttribute('aria-pressed',String(state.labels));
      sceneNote.hidden=detail;
      sceneNote.textContent=state.fallback?
        (electricalMode?'Illustrated pathway. Green shows location. Yellow and violet mark activity.':
        key==='whole'?'Interactive illustration from the front. Patient right is on your left.':
        'Illustrated section. Blue indicates less oxygen, red more. White arrows mark open valves.'):electricalMode?
        'Green marks the pathway. Yellow and violet show activation. Routes are illustrative and nodes are enlarged.':
        state.mode==='exterior'?'Static anatomical reference. The clock still follows the simulated beat.':
        showValve||key==='flow'?'Blue represents lower oxygen content and red higher. The movement and cut surfaces are illustrative.':
        'Human Reference Atlas anatomy with illustrative motion. Drag to rotate with a mouse or enable touch rotation.';
      name.querySelector('p').textContent=electricalMode?'Selected for inspection':'Selected structure';
      heading.textContent=state.labels?(api.names[state.selected]||'Heart'):'Name hidden';
      teacher.textContent=state.labels?(purpose[state.selected]||''):'Identify the structure, then show names to check.';
      name.hidden=detail||key==='flow';
      structure.value=state.selected;inspect.hidden=key!=='whole';
      labelButtons();
      valvesPanel.hidden=!(showValve||detail);
      compare.hidden=!valve;
      signalStep.hidden=!electricalMode;
      valveViews.hidden=state.fallback||!valve||!valves.includes(state.selected);
      // These shortcuts open the atrioventricular apparatus in the cutaway.
      supported.hidden=!valve||!['mitral','tricuspid','chordae','papillary','annuli'].includes(state.selected);
      cue.hidden=detail||electricalMode||key==='flow';
      practice.hidden=!tasks[key];
      begin.textContent=valve?'Practice finding valves':'Practice finding chambers';
      ekgButton.hidden=!electricalMode;
      electricalLesson.hidden=!electricalMode||!['sa','avnode','his','purkinje'].includes(state.selected);
      readingsButton.hidden=detail;
      coaching.hidden=detail;
      const id=key==='whole'?'exterior':key;
      if(id!==renderedLesson){
        renderedLesson=id;
        if(detail){window.LessonAudio?.stop();coaching.replaceChildren();}
        else window.LessonAudio?.mount(coaching,id);
      }
      function labelButtons(){
        for(const button of legend.querySelectorAll('[data-h3-chamber]')){
          const id=button.dataset.h3Chamber;
          button.textContent=api.names[id];
          button.setAttribute('aria-label',api.names[id]);
        }
        for(const button of valvesPanel.querySelectorAll('[data-h3-inspect-valve]')){
          button.setAttribute('aria-pressed',String(button.dataset.h3InspectValve===state.selected));
        }
      }
    }
    return {sync,answer,reset:stopQuiz,practicing:()=>!!challenge};
  }
  window.HeartLearning={mount,flowName,presentFlow};
}());
