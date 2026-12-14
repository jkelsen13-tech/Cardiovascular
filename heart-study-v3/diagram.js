/* Original anterior teaching illustration for browsers without WebGL. Held
   valve states and chamber volumes come from the same beat as the 3D view. */
(function(){
  'use strict';
  const chambers={
    ra:{at:[167,200],hinge:[201,253],d:'M131 139 Q151 128 172 146 C187 129 221 144 224 167 C224 183 211 200 222 224 L231 234 L184 271 C150 279 121 246 118 210 C115 187 127 175 131 139Z'},
    rv:{at:[241,303],hinge:[204,254],d:'M178 272 L229 226 L233 188 L275 187 Q265 230 282 265 C306 320 335 372 374 398 C337 401 290 390 248 365 C200 337 184 301 178 272Z'},
    la:{at:[414,183],hinge:[399,238],d:'M363 158 C379 136 427 132 449 151 Q477 149 475 175 Q474 213 441 226 L359 244 C360 226 348 199 350 182 Q350 167 363 158Z'},
    lv:{at:[381,307],hinge:[394,242],d:'M300 193 L339 180 Q350 239 365 239 L439 222 C465 250 451 313 433 359 Q423 396 404 406 Q386 401 354 357 C329 322 311 282 302 251 Q293 226 300 193Z'}
  };
  const valves={
    tricuspid:[204,252,-35,32],mitral:[399,236,-13,38],
    pulmonary:[254,189,178,22],aortic:[319,186,163,21]
  };
  const labels=['ra','rv','la','lv'];
  const signal={
    sa:['SA-node','atrial-propagation'],avnode:['AV-delay'],
    his:['His-bundle','bundle-branches'],purkinje:['Purkinje-myocardium']
  };
  const gradients=`
    <defs>
      <linearGradient id="ha-wall" x2=".8" y2="1">
        <stop stop-color="#ffb59e"/><stop offset=".46" stop-color="#ba5152"/><stop offset=".78" stop-color="#d57765"/><stop offset="1" stop-color="#7a3541"/>
      </linearGradient>
      <radialGradient id="ha-blue" cx=".42" cy=".55" r=".64">
        <stop stop-color="#25486b"/><stop offset=".78" stop-color="#3e6f96"/><stop offset="1" stop-color="#94bdd9"/>
      </radialGradient>
      <radialGradient id="ha-red" cx=".49" cy=".52" r=".65">
        <stop stop-color="#812d42"/><stop offset=".78" stop-color="#bf5559"/><stop offset="1" stop-color="#f39480"/>
      </radialGradient>
      <radialGradient id="ha-epi" cx=".27" cy=".23" r=".88">
        <stop stop-color="#e79682"/><stop offset=".53" stop-color="#bd5356"/><stop offset=".9" stop-color="#943c47"/><stop offset="1" stop-color="#682a39"/>
      </radialGradient>
      <radialGradient id="ha-atrium" cx=".32" cy=".35" r=".75">
        <stop stop-color="#e7a490"/><stop offset=".74" stop-color="#b56165"/><stop offset="1" stop-color="#91414c"/>
      </radialGradient>
      <linearGradient id="ha-septum" x2="1" y2=".04">
        <stop stop-color="#a8414c"/><stop offset=".47" stop-color="#ffbba0"/><stop offset="1" stop-color="#c1726c"/>
      </linearGradient>
    </defs>`;
  function vessel(d,width,blue=false){
    const palette=blue?['#31587a','#6291b2','#94bed2']:['#8a3745','#d26961','#ffa08a'];
    return `<g fill="none" stroke-linecap="butt" stroke-linejoin="round">
      <path d="${d}" stroke="${palette[0]}" stroke-width="${width}"/>
      <path d="${d}" stroke="${palette[1]}" stroke-width="${width*.81}" transform="translate(-1 -1)"/>
      <path d="${d}" stroke="${palette[2]}" stroke-width="${width*.22}" transform="translate(-4 -3)" opacity=".68"/>
    </g>`;
  }
  const selectable=(id,art)=>`<g data-heart-part="${id}" tabindex="0" role="button">${art}</g>`;
  const body='M219 147 C262 128 315 116 359 131 Q403 104 454 139 C521 188 498 296 462 378 Q444 424 423 441 C398 460 345 421 287 409 Q151 370 112 249 C92 187 120 125 163 123 Q199 118 219 147 Z';
  function valve(id){
    const [x,y,rot,r]=valves[id];
    const left='M-'+r+' 0',right='M'+r+' 0',end=r*.78;
    return selectable(id,`<g transform="translate(${x} ${y}) rotate(${rot})" stroke-linejoin="round">
      <rect x="${-r-3}" y="-15" width="${2*r+6}" height="42" fill="transparent"/>
      <path d="M-${r} -2V2M${r} -2V2" fill="none" stroke="#f0b393" stroke-width="11" stroke-linecap="round"/>
      <g fill="#ffead3" stroke="#e8c5a8" stroke-width="1.5">
        <path class="ha-shut" d="${left}Q-${r*.54} -8 0 4 Q-${r*.3} 16 -${r} 0 ${right}Q${r*.54} -8 0 4 Q${r*.3} 16 ${r} 0"/>
        <path class="ha-open" d="${left}Q-${r*.47} 8 -${end} ${end} Q-${r} 11 -${r} 0 ${right}Q${r*.47} 8 ${end} ${end} Q${r} 11 ${r} 0"/>
      </g>
      <path class="ha-arrow" d="M0 -13V17 m-6 -6 6 7 6-7" stroke="#e6fff9" fill="none" stroke-linecap="round" stroke-width="3.8"/>
    </g>`);
  }
  const anterior=`
    ${selectable('ra','<path d="M120 239C105 190 116 132 161 131Q190 118 229 158L256 175Q205 168 208 206Q198 244 171 266Q131 273 120 239Z" fill="url(#ha-atrium)"/>')}
    ${selectable('la','<path d="M363 140C401 115 438 126 461 155Q485 172 477 200Q457 177 423 179Q392 194 358 177Q347 158 363 140Z" fill="url(#ha-atrium)"/>')}
    ${selectable('rv','<path d="M148 259Q207 254 228 208L233 181L278 165Q352 222 362 320Q375 376 414 425Q318 418 229 367Q164 332 148 259Z" fill="url(#ha-epi)"/>')}
    ${selectable('lv','<path d="M281 161Q348 180 421 170C510 169 504 257 456 382Q439 432 417 439Q358 417 342 332Q329 236 281 161Z" fill="url(#ha-epi)"/>')}
    <g stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M313 176C326 227 338 247 363 280S381 378 414 411M313 180Q412 162 473 219M229 209Q186 260 138 266" stroke="#d69767" stroke-width="20" opacity=".87"/>
      ${selectable('lca',`<path d="M315 164C325 227 338 247 363 280S381 378 414 411M313 183Q412 162 473 219" stroke="#792c43" stroke-width="10"/>
        <path d="M315 164C325 227 338 247 363 280S381 378 414 411M313 183Q412 162 473 219" stroke="#f08166" stroke-width="5"/>
        <path d="M332 225Q392 227 426 265M352 265Q393 284 418 326M375 318Q408 324 417 356M360 182Q396 188 421 217M433 190Q451 212 457 248" stroke="#963848" stroke-width="4"/>`)}
      ${selectable('rca','<path d="M240 190Q198 257 142 267M208 234Q204 293 250 316Q276 335 288 362" stroke="#792c43" stroke-width="9"/><path d="M240 190Q198 257 142 267M208 234Q204 293 250 316Q276 335 288 362" stroke="#ef7963" stroke-width="4"/>')}
      ${selectable('coronaryVessel','<path d="M315 192Q325 245 345 270T387 390M342 270Q310 275 276 244M363 314Q326 319 293 286" stroke="#5e4e6b" stroke-width="6"/><path d="M315 192Q325 245 345 270T387 390M342 270Q310 275 276 244M363 314Q326 319 293 286" stroke="#9e9cb5" stroke-width="2.4"/>')}
    </g>`;
  function section(){
    const chamberArt=labels.map(id=>selectable(id,`<path data-heart-cavity="${id}" d="${chambers[id].d}" fill="url(#ha-${id[0]==='r'?'blue':'red'})" stroke="#6e3643" stroke-width="3"/>`)).join('');
    return `<g>
      <path d="M236 185H275L265 231L226 265Z" fill="#396384"/>
      <path d="M301 189L337 180L355 266L304 259Z" fill="#ad4c56"/>
      ${chamberArt}</g>
      ${selectable('atrialSeptum','<path d="M221 158Q209 193 227 223L236 225Q234 186 240 155Z" fill="url(#ha-septum)"/>')}
      ${selectable('sinus','<ellipse cx="151" cy="236" rx="9" ry="5" stroke="#94bdd9" stroke-width="3.5" fill="#253f5f"/>')}
      ${selectable('annuli',Object.values(valves).map(([x,y,rot,r])=>`<ellipse cx="${x}" cy="${y}" rx="${r+4}" ry="7" transform="rotate(${rot} ${x} ${y})" fill="none" stroke-width="3.7" stroke="#e8b184"/>`).join(''))}
      ${selectable('septum','<path d="M273 195 Q260 268 354 377 Q375 402 407 418 C347 353 293 253 302 190Z" fill="url(#ha-septum)"/>')}
      <path d="M462 224Q490 309 420 422M467 210Q511 290 431 419M160 276Q166 332 276 381" stroke="#f1aa89" stroke-width="3" opacity=".6" fill="none" pointer-events="none"/>
      ${selectable('papillary',`<path d="M236 345Q200 293 215 293Q222 288 249 345 M310 359Q276 307 275 318Q270 331 290 360 M384 387Q343 312 363 322Q379 333 391 373 M423 377Q452 302 438 307Q424 311 413 376" fill="#d6846b" stroke="#ab5558" stroke-width="4"/>`)}
      ${selectable('chordae',`<path d="M215 298L181 263M215 298L205 255M280 325L223 239M280 325L202 258M362 330L372 244M362 330L398 243M435 314L398 241M435 314L430 228" stroke="#f7d5ad" stroke-width="2.2" fill="none"/>`)}
      ${Object.keys(valves).map(valve).join('')}
      <g class="ha-names" text-anchor="middle" pointer-events="none">
      ${labels.map(id=>`<text data-chamber-name="${id}" x="${chambers[id].at[0]}" y="${chambers[id].at[1]+7}">${id.toUpperCase()}</text>`).join('')}
      </g>`;
  }
  const nodes=[
    ['sa','M148 157 Q182 161 221 208M148 157 Q167 196 150 227 M148 157 C220 100 328 151 402 172',148,157],
    ['avnode','M222 210L227 221',224,217],
    ['his','M228 220Q265 222 285 262Q304 302 324 332M287 258Q280 291 305 335',273,242],
    ['purkinje','M307 335Q241 364 201 277M279 342Q249 310 249 290M325 331Q357 393 403 408Q447 377 452 288M363 380Q337 340 342 311M426 383Q419 340 408 322',363,380]
  ].map(([id,d,x,y])=>selectable(id,`<g class="ha-wire">
    <path d="${d}" fill="none" stroke="#041e2a" stroke-width="8" opacity=".63"/>
    <path d="${d}" fill="none" stroke="currentColor" stroke-width="4.3" stroke-linecap="round"/>
    <circle cx="${x}" cy="${y}" r="8" fill="currentColor" stroke="#e9fffb" stroke-width="2"/>
    <circle cx="${x}" cy="${y}" r="19" fill="transparent"/>
  </g>`)).join('');
  function paint(cut,electrical){
    return `<svg class="ha-picture" viewBox="54 0 495 470" role="group" aria-label="Interactive heart, ${cut?'section':'anterior surface'}. Select a structure to learn about it.">
      ${gradients}
      ${selectable('aorta',vessel('M417 277L413 122Q409 61 354 64Q309 66 312 107L318 186',51)+
        vessel('M324 65L307 21M360 59L356 14M390 71L403 26',18))}
      ${selectable('pa',vessel('M97 107Q196 100 263 129Q370 140 503 93',35,true))}
      ${selectable('vein',vessel('M87 151Q172 136 371 165M89 183Q253 157 368 191M436 168L513 137M451 196L528 178',21))}
      ${selectable('ivc',vessel('M148 232Q154 307 147 362',43,true))}
      ${selectable('svc',vessel('M139 42Q145 105 150 179',43,true))}
      ${selectable('wall',`<path d="${body}" stroke="#803b46" stroke-width="3" fill="url(#ha-wall)"/>`)}
      ${selectable('aorta',vessel('M310 108L319 194',48))}
      ${selectable('pa',vessel('M254 195Q245 152 275 134Q305 116 350 117',49,true))}
      ${cut?section():anterior}
      ${electrical?nodes:''}
    </svg>`;
  }
  const scenes=new WeakMap();
  function mount(host,cut,electrical,names,select){
    host.innerHTML=paint(cut,electrical)+'<div class="ha-tag" role="status"></div>';
    const art=host.querySelector('.ha-picture'),parts=[...art.querySelectorAll('[data-heart-part]')];
    const labels=[...art.querySelectorAll('[data-chamber-name]')];
    const targets=[...art.querySelectorAll('[data-heart-cavity]')];
    const activate=e=>{
      const part=e.target.closest('[data-heart-part]');
      if(!part||part.hasAttribute('hidden'))return;
      if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;
      e.preventDefault();select(part.dataset.heartPart);
    };
    art.onclick=art.onkeydown=activate;
    const seen=new Set();
    for(const p of parts){
      const id=p.dataset.heartPart;
      p.setAttribute('aria-label',names[id]);
      if(seen.has(id)){p.removeAttribute('tabindex');p.removeAttribute('role');p.removeAttribute('aria-label');p.setAttribute('aria-hidden','true');}
      seen.add(id);
    }
    return {cut,electrical,art,parts,labels,targets,tag:host.querySelector('.ha-tag')};
  }
  function render(host,state,beat,names,select){
    const electrical=state.conductionView!=='off';
    const hiddenInside=['sinus','atrialSeptum','septum','chordae','papillary','annuli',...Object.keys(valves)];
    const cut=electrical||state.flowTracing||!['whole','exterior'].includes(state.mode)||hiddenInside.includes(state.selected);
    let scene=scenes.get(host);
    if(!scene||scene.cut!==cut||scene.electrical!==electrical||!host.contains(scene.art)){
      scene=mount(host,cut,electrical,names,select);scenes.set(host,scene);
    }
    const stop=state.flowTracing&&window.HeartV3Flow?.step(state.flowStep);
    const trace=stop?(stop.structures||[stop.structure]):null;
    const selected=id=>trace?trace.includes(id):state.selected===id;
    const show=id=>!state.hiddenStructures.includes(id)&&(!state.isolatedStructure||state.isolatedStructure===id)&&
      (!state.flowTracing||!state.flowIsolate||selected(id));
    const signature=[state.selected,state.labels,state.hiddenStructures.join(','),state.isolatedStructure,state.flowTracing,state.flowStep,state.flowIsolate,state.conductionDisplay].join('/');
    if(scene.previous!==signature){
      scene.previous=signature;
      scene.art.dataset.pathway=state.conductionDisplay;
      scene.tag.hidden=!state.labels;
      const selectedName=names[stop?stop.structure:state.selected]||'Heart';
      scene.tag.textContent=selectedName+(show(state.selected)?'':' · hidden');
      for(const p of scene.parts){
        const id=p.dataset.heartPart;
        p.toggleAttribute('hidden',!show(id));
        if(p.hasAttribute('role'))p.setAttribute('aria-pressed',String(selected(id)));
        else p.classList.toggle('ha-repeat-selected',selected(id));
      }
      for(const label of scene.labels)label.toggleAttribute('hidden',!state.labels||!show(label.dataset.chamberName));
    }
    for(const p of scene.parts){
      const id=p.dataset.heartPart;
      if(valves[id]){
        const open=beat.valves[id].open;
        if(p.dataset.open!==String(open))p.dataset.open=String(open);
      }
      if(signal[id]){
        const firing=signal[id].includes(beat.electrical.stage)&&['pulse','full-pulse'].includes(state.conductionDisplay);
        const nodeOn=firing&&beat.electrical.stage!=='atrial-propagation';
        if(nodeOn!==p.hasAttribute('data-node-on'))p.toggleAttribute('data-node-on',nodeOn);
        if(firing!==p.hasAttribute('data-firing'))p.toggleAttribute('data-firing',firing);
      }
    }
    for(const p of scene.targets){
      const id=p.dataset.heartCavity,[cx,cy]=chambers[id].hinge;
      const amount=beat.chambers[id].volume/(id[1]==='v'?130:55);
      const factor=Math.min(1.015,Math.max(.77,.75+amount*.25)).toFixed(3);
      const attr='translate('+cx+' '+cy+') scale('+factor+') translate('+(-cx)+' '+(-cy)+')';
      if(p.getAttribute('transform')!==attr)p.setAttribute('transform',attr);
    }
    if(!cut){
      const contraction=state.mode==='exterior'?0:Math.max(0,(130-beat.chambers.lv.volume)/130);
      const scale=(1-contraction*.08).toFixed(3);
      if(scene.art.style.transform!=='scale('+scale+')')scene.art.style.transform='scale('+scale+')';
    }
  }
  window.HeartDiagram={render};
}());
