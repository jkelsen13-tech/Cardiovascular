/* Short, optional listening prompts. These live outside recorded course
   progress and never change a simulation, reveal a result or autoplay. */
(function(){
  'use strict';
  const prompts={
    "lungs": "Start with the whole lungs. In the front view, the patient’s right is on your left. Choose the right middle lobe, then find the two lobes of the left lung. Play a quiet breath. Watch the bases expand as the diaphragm moves down. Pause, choose See through lungs, and follow the windpipe to the point where it splits. That ridge is called the carina.",
    "trachea": "Start with the leaf-shaped epiglottis. During swallowing, it helps protect the airway. Find the shield-shaped thyroid cartilage below it, then the cricoid. The cricoid forms a complete ring. The rings farther down the trachea are shaped like the letter C. Follow them to the ridge where the windpipe divides. That ridge is the carina.",
    "primary": "From the carina, follow the two main bronchi. Each carries air to one lung. The right main bronchus usually descends more steeply than the left. Check which side belongs to the patient. Choose a branch and predict how many lobes it needs to supply.",
    "lobar": "A lobar bronchus carries air to a single lobe. Think of the three lobes in the right lung and the two in the left. Which lobe does your selected branch supply? Follow that branch one level deeper and see whether it still serves the entire lobe.",
    "segmental": "A segmental bronchus supplies one region within a lobe. Find the name of the segment you are following. From here, the next view magnifies a typical smaller branch. The scale changes so you can study the wall.",
    "smaller": "Find the open passage where air travels. Moving outward from the passage, look for the lining, smooth muscle, and pale plates of cartilage. The plates support this bronchus. Take a moment to predict which layer disappears when you reach a bronchiole.",
    "bronchioles": "Find the opening in the bronchiole. There are no cartilage plates here. The smooth muscle around this passage can narrow it. Try setting the width to half. Before looking at the result, predict how much open area remains. Then use the slider to restore the original opening.",
    "terminal": "Follow the lining of the terminal bronchiole. It forms a continuous wall around the air passage. This is the last part of the conducting zone. Compare it with the next view. Where do you see the first air pockets opening in the wall?",
    "respiratory": "Look for small openings interrupting the wall of this respiratory bronchiole. Each opens into an alveolus. Air still travels down the passage, and some gas exchange can already occur at those pockets. Follow the center of the airway toward the alveolar duct.",
    "ducts": "In an alveolar duct, alveoli open along nearly the full length of the passage. Trace the path that air takes between them. Compare a small pocket on the side with the passage that is shared by all the pockets. What changes at the end of that duct?",
    "sacs": "At the end of the duct, several air pockets open into a common space. Together they form an alveolar sac. Tap a single pocket to look inside one alveolus. Can you find the blood vessel that runs alongside its thin wall?",
    "alveoli": "Find the air space in the alveolus, then the capillary and a red blood cell. Air and blood stay in separate spaces. Oxygen can cross the thin barrier between them. Follow one gas at a time, then move closer to examine the layers it crosses.",
    "membrane": "Start on the air side. Find the alveolar lining, the thin supporting layer, and the capillary lining. Choose oxygen and trace its route into blood. Now choose carbon dioxide. Each gas follows its own partial pressure gradient. Try exhaling. Does reversing the bulk flow of air reverse either gas in this example?",
    "exterior": "Begin with the outside of the heart. In the front view, the patient’s left is on your right. Find the left ventricle and the arch of the aorta above it. Where does blood go when it leaves this ventricle? Choose Chambers and play a beat to see the pump from the inside.",
    "chambers": "Find the right atrium. This chamber receives blood returning from the body. Follow it through the tricuspid valve into the right ventricle. The right ventricle sends blood to the lungs. Now find the chamber that receives blood coming back from the lungs. Trace the next step through the mitral valve. Which ventricle sends that blood out to the body?",
    "valves": "Freeze the heart during filling. Blood is moving from atria to ventricles. Look at the valves between those chambers. Now step forward to the start of ventricular contraction. Rising pressure closes those valves before the outflow valves open. Find the short interval when all four are closed. What happens to ventricular volume while pressure is rising?",
    "conduction": "Begin at the sinus node in the right atrium. Follow the signal across both atria. Notice the delay near the junction between atria and ventricles. The impulse then travels through the bundle of His, its branches, and the Purkinje fibers. Compare that sequence with the trace. The electrical signal comes before the muscle response.",
    "flow": "Choose a blood flow step and watch the highlighted route. Before moving on, say which chamber, valve, or vessel comes next. When the path reaches the lungs, think about what is changing in the blood. Trace the return through the pulmonary veins and then follow the left side of the heart to the aorta.",
    "ekg1": "Read the strip from left to right. Find a tall, narrow R peak. Mark it and the next two peaks in order. Those three marks give you two intervals to compare. Are they about the same width? See if that pattern continues across the rest of the strip before you choose your answer.",
    "ekg2": "Count every ventricular complex once across this six second strip. The marks along the top divide it into two equal spans. On this example, each complex has one tall peak. There are ten spans of six seconds in a minute. How can you use that to estimate the rate?",
    "ekg3": "Look just before a tall spike. Can you find a smaller rounded wave? Check the same spot before two more beats. Compare the shape and direction, then ask whether each of those waves has a ventricular complex after it. Mark one of the small waves on the enlarged beat.",
    "ekg4": "For the P R interval, set your first guide where the P wave first leaves the baseline. Place the second where the ventricular complex begins. Use the first deflection, even if it points down. At this paper speed each small square is four hundredths of a second. Count the squares between your guides.",
    "ekg5": "Measure the full width of the ventricular complex. Begin where it first departs from the baseline. End where its last quick deflection meets the S T segment. That meeting point is called the J point. Look at the width of the whole complex, including the downward strokes.",
    "ekg6": "For the Q T interval, start at the same point as the ventricular complex. Move the other guide to where the T wave returns to the baseline. This edge can be hard to see. Compare your estimate with the worked example. Keep a measured Q T separate from a rate corrected Q T."
  };
  const recordings=new Set([]);
  // Short prompts use recordings where available. A local English voice can
  // read the same text without sending lesson material to a voice service.
  const base=new URL('./audio/',document.currentScript.src);
  const synth=window.speechSynthesis;
  let owner=null,voice=null;
  function chooseVoice(){
    if(!window.SpeechSynthesisUtterance||!synth)return;
    try{
      const local=synth.getVoices().filter(v=>v.localService===true&&/^en([-_]|$)/i.test(v.lang));
      const rank=v=> (/(premium|enhanced|natural)/i.test(v.name)?5:0)+
        (/^en[-_]US/i.test(v.lang)?2:0)+(v.default?1:0);
      voice=local.sort((a,b)=>rank(b)-rank(a))[0]||null;
    }catch(e){voice=null;}
    for(const b of document.querySelectorAll('.lab-audio [data-device-voice]'))b.hidden=!voice;
  }
  synth?.addEventListener?.('voiceschanged',chooseVoice);
  function label(button,text,action){
    button.textContent=text;
    button.dataset.audioAction=text.toLowerCase();
    button.setAttribute('aria-label',action);
    button.setAttribute('aria-pressed',String(text!=='Listen'));
  }
  function stop(){
    const current=owner;
    if(!current)return;
    owner=null;
    current.observer.disconnect();
    if(current.player)current.player.pause();
    else if(current.speaking)synth?.cancel();
    label(current.control,'Listen','Listen to this study prompt');
  }
  function watch(request){
    const observer=new MutationObserver(()=>{
      if(owner!==request)return;
      const parent=request.control;
      if(!parent.isConnected||parent.closest('[hidden],.hidden'))stop();
    });
    // Observe just the enclosing nodes, never the whole animating subtree.
    for(let p=request.control;p;p=p.parentElement){
      observer.observe(p,{childList:true,attributes:true,attributeFilter:['hidden','class']});
    }
    return observer;
  }
  function mount(container,id){
    if(!container)return;
    if(container.dataset.coach===id&&container.hasChildNodes())return;
    if(owner?.container===container)stop();
    container.replaceChildren();container.dataset.coach=id;
    if(!prompts[id])return;
    const box=document.createElement('div'),details=document.createElement('details');
    const title=document.createElement('summary'),text=document.createElement('p');
    const recorded=recordings.has(id);
    box.className='lab-audio';
    title.textContent=recorded?'Transcript':'Study prompt';
    text.textContent=prompts[id];
    details.append(title,text);box.append(details);container.append(box);
    const control=document.createElement('button');
    const player=recorded?document.createElement('audio'):null;
    control.type='button';label(control,'Listen','Listen to this study prompt');
    if(player){
      player.hidden=true;player.preload='none';
      player.src=new URL(id+'.mp3',base).href;
      box.append(player);
    }else{
      control.title='Read the prompt with an English voice on this device';
      control.dataset.deviceVoice='';
      if(!voice)chooseVoice();
      control.hidden=!voice;
    }
    box.prepend(control);
    function unavailable(request){
      if(owner!==request)return;
      stop();title.textContent='Audio unavailable · read the prompt';details.open=true;
    }
    function speak(request){
      const pieces=prompts[id].match(/[^.!?]+[.!?]*/g)||[prompts[id]];
      // Speak one sentence at a time. A canceled sentence must not enqueue
      // another one, even when a platform fires its end callback late.
      let index=0;
      function sentence(){
        if(owner!==request)return;
        if(index===pieces.length){request.speaking=false;stop();return;}
        try{
          const u=new window.SpeechSynthesisUtterance(pieces[index++].trim());
          u.voice=voice;u.lang=voice.lang;u.rate=.95;
          u.onend=sentence;
          u.onerror=()=>unavailable(request);
          request.speaking=true;
          request.utterance=u;
          synth.speak(u);
        }catch(e){unavailable(request);}
      }
      label(control,'Stop','Stop study prompt');
      sentence();
    }
    control.onclick=async()=>{
      if(owner?.control===control){stop();return;}
      stop();
      window.ContextualAudio?.audio?.pause();
      const request={container,player,control};
      owner=request;
      request.observer=watch(request);
      if(!player){
        if(voice)speak(request);else unavailable(request);
        return;
      }
      try{
        await player.play();
        if(owner!==request){if(owner?.player!==player)player.pause();return;}
        label(control,'Pause','Pause study prompt');
      }catch(e){unavailable(request);}
    };
    if(player){
      player.addEventListener('ended',()=>{if(owner?.player===player)stop();});
      player.addEventListener('pause',()=>{if(owner?.player===player&&player.paused)stop();});
      player.addEventListener('error',()=>{if(owner?.player===player)unavailable(owner);});
    }
  }
  document.addEventListener('play',e=>{if(owner&&owner.player!==e.target)stop();},true);
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  const oldHome=window.goHome;
  window.goHome=function(){stop();return oldHome.apply(this,arguments);};
  window.LessonAudio={mount,stop};
}());
