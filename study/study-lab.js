/* Reuse the modules' launchers, so every entry point uses the same saved state. */
(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const menu = byId('homeMenu');
  if (!menu || !byId('startFullCourse')) return;

  const node = (tag, style, label) => {
    const el = document.createElement(tag);
    if (style) el.className = style;
    if (label) el.textContent = label;
    return el;
  };
  // Manual, never timed. Switch visibility without recreating the simulation
  // or its controls: form values, selections and playback stay in place.
  window.createStudyTools = function (host, label, entries) {
    const group = node('div','study-tools');
    group.setAttribute('role','group');
    group.setAttribute('aria-label',label);
    function select(key) {
      host.dataset.studyPanel=key;
      for(const b of group.children)b.setAttribute('aria-pressed',String(key===b.dataset.studyTool));
    }
    for(const [key,title] of entries){
      const button=node('button','',title);
      button.type='button';button.dataset.studyTool=key;
      button.onclick=()=>select(key);
      group.append(button);
    }
    host.prepend(group);
    select(entries[0][0]);
    return select;
  };
  const arrow = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // Small, decorative line illustrations. The anatomical models load on demand.
  const art = {
    respiratory: `
      <path fill="var(--wash)" d="M52 27c-7-6-14-2-22 6C18 46 10 64 9 82c0 10 7 12 16 8l23-9c7-3 8-8 8-18l-1-28q0-6-3-8zM68 27c7-6 14-2 22 6 11 11 19 30 21 46 1 11-3 15-14 12l-23-7q-10-3-10-13l5-10-4-10V34q0-4 3-7z"/>
      <path d="m29 42 11 7-5 15-10 9m10-9 8 9M40 49l-14 6m14-6 8 8M91 42l-11 7 6 13 12 8m-12-8-4 13m-2-26 15 5m-15-5-7 7" stroke-width="3.5"/>
      <path d="M60 10v22L40 49m20-17 20 17" stroke="var(--ink-art)" stroke-width="10"/>
      <path d="M60 10v22L40 49m20-17 20 17" stroke="var(--wash)" stroke-width="5"/>
      <path d="M56 15h8m-8 6h8m-8 6h8M16 59l16-2m-11 26 6-8m75 5-5-6" stroke-width="1.6"/>`,
    heart: `
      <path fill="var(--wash)" d="M33 51 24 17l13-3 7 25M52 49C38 27 47 14 62 14l1-7 6 1-1 7 6 2 5-7 6 4-5 8 8 10-14 5Q64 18 60 37l5 14"/>
      <path fill="var(--wash)" d="M34 36C19 44 21 59 33 73c14 15 51 25 55 19 7-8 5-40-7-52-6-6-11-6-18-4l-11 7c-5-8-11-10-18-7z"/>
      <path fill="#fff" d="M48 56Q56 30 94 25l3 11Q67 38 62 60l-14-4z"/>
      <path d="M26 54c14 12 31-7 40 6l6 15 12 12M64 59l14-8m-9 16 12 3M60 57l-9 12-12 1m12-1 5 14M30 40l12 3 1 8" stroke-width="2.8"/>`,
    ecg: `
      <rect x="9" y="19" width="102" height="70" rx="10" fill="var(--wash)"/>
      <path d="M27 20v68m17-68v68m17-68v68m17-68v68m17-68v68M10 36h100M10 54h100M10 72h100" stroke-width="1" opacity=".25"/>
      <path d="M10 61h10q5-13 10 0h7l3 6 6-36 6 47 5-17h7q9-25 18 0h8q6-12 11 0h9" stroke-width="3.6"/>`
  };
  function heading(title) {
    const section = node('section', 'lab-section');
    const h = node('h2', '', title);
    section.append(h);
    menu.append(section);
    return section;
  }
  function launch(id, title, caption) {
    const b = byId(id);
    if (!b) return null;
    const copy = node('span','lab-title',title);
    if (caption) copy.append(node('small','',caption));
    b.type = 'button';
    b.replaceChildren(copy);
    b.insertAdjacentHTML('beforeend',arrow);
    return b;
  }
  const course = node('section', 'lab-course');
  const overview = node('div');
  overview.append(node('span','lab-kicker','Cardiovascular monitoring'),node('h1','','Your study plan'));
  const map = window.SequentialCourseMap;
  const status = node('p','',map.units.length+' units · '+map.lessons.length+' lessons with original slides');
  overview.append(status);
  const actions = node('div','lab-actions');
  const start = launch('startFullCourse','Start full course');
  const resume = byId('continueFullCourse');
  actions.append(resume, start);
  course.append(overview,actions);
  function updateProgress() {
    const saved = !resume.hidden;
    const index = map.lessons.findIndex(row=>row.id===resume.dataset.lesson);
    const l = map.lessons[index];
    if (saved && l) {
      status.textContent = 'Lesson '+(index+1)+' of '+map.lessons.length+' · '+l.label;
    }
    start.querySelector('.lab-title').textContent = saved ? 'Start from lesson 1' : 'Start full course';
  }
  // The player owns progress. Observe just its lesson identifier and saved flag.
  new MutationObserver(updateProgress).observe(resume,{attributes:true,attributeFilter:['hidden','data-lesson']});
  updateProgress();
  menu.querySelector(':scope > h2')?.remove();
  const info = byId('bankCount').parentNode;
  menu.prepend(course);
  const lab = heading('Interactive lessons');
  const tiles = node('div','lab-tiles');
  lab.append(tiles);
  const walk = node('button','btn secondary');
  walk.id='ekgReadingLaunch';
  walk.dataset.openWalkthrough = '';
  menu.append(walk);
  // Heart v3 supersedes the earlier launcher. Both deep links now point at one control.
  const old = byId('heartSimulatorLaunch');
  if (old && byId('heartV3Launch')) old.remove();
  for (const [type,id,title,description] of [
    ['respiratory','respiratorySimulatorLaunch','Lungs & airways','Follow a breath from the trachea to an alveolus.'],
    ['heart','heartV3Launch','Inside the heart','Open the chambers and watch the valves move.'],
    ['ecg','ekgReadingLaunch','Read an EKG','Mark a rhythm strip in six guided steps.']
  ]) {
    const b=launch(id,title,description);
    if (!b) continue;
    if (type==='heart') b.querySelector('.lab-title').id='heartSimulatorLaunch';
    b.dataset.lab = type;
    b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" class="lab-art" viewBox="0 0 120 104" stroke="currentColor" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'+art[type]+'</svg>');
    tiles.append(b);
  }
  const links = node('div','lab-links');
  lab.append(links);
  for(const [id,title,description] of [
    ['ecgStudyLaunch','ECG waves & intervals','Match each wave to the heartbeat.'],
    ['leadPlacementLaunch','Lead placement',byId('leadPlacementLaunch')?.querySelector('small')?.textContent],
    ['rhythmLaunch','ECG rhythm practice','Choose a strip or start a practice test.']
  ]) {
    const b = launch(id,title,description);
    if (b) links.append(b);
  }
  const practice = heading('Practice & exams');
  const grid = node('div','lab-practice');
  for(const item of [
    ['randomLaunch','Random practice test','Choose units and length'],
    ['moduleLaunch','Module test','One module at a time'],
    ['topicsLaunch','Study by topic','Focus on a single skill'],
    ['labelingLaunch','Labeling diagrams','Identify each structure'],
    ['kahootLaunch','Quick review','Kahoot-style questions'],
    ['asptLaunch','ASPT exam guide','Study checklist and terms'],
    ['asptMockLaunch','ASPT mock exam','100 original questions']
  ]) {
    const b = launch(...item);
    if (b) grid.append(b);
  }
  info.removeAttribute('style');
  practice.append(grid,info);
  document.body.classList.add('study-lab');
}());
