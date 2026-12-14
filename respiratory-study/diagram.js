/* Interactive illustrations share the route, pressure model and clock with the
   WebGL lesson. Only the atlas uses source geometry. Coordinates in these
   diagrams are illustrative and the thickness of thin layers is enlarged. */
(function illustratedLungs(){
  'use strict';
  const palette=`<defs>
    <radialGradient id="li-apex" cx=".46" cy=".3" r=".75">
      <stop stop-color="#f8c3b2"/><stop offset=".45" stop-color="#e49c98"/><stop offset=".82" stop-color="#b96d77"/><stop offset="1" stop-color="#864659"/>
    </radialGradient>
    <radialGradient id="li-middle" cx=".67" cy=".23" r=".8">
      <stop stop-color="#f6b497"/><stop offset=".69" stop-color="#cb7e75"/><stop offset="1" stop-color="#934958"/>
    </radialGradient>
    <radialGradient id="li-base" cx=".5" cy=".46" r=".7">
      <stop stop-color="#e5a295"/><stop offset=".55" stop-color="#b96d77"/><stop offset="1" stop-color="#773e56"/>
    </radialGradient>
    <linearGradient id="li-muscle" x2="0" y2="1">
      <stop stop-color="#f7c1a0"/><stop offset=".32" stop-color="#cf725d"/><stop offset=".8" stop-color="#984653"/><stop offset="1" stop-color="#653246"/>
    </linearGradient>
    <radialGradient id="li-air" cx=".49" cy=".48" r=".57">
      <stop stop-color="#163648"/><stop offset=".6" stop-color="#28596a"/><stop offset="1" stop-color="#78b6bf"/>
    </radialGradient>
    <linearGradient id="li-cap" x2="1" y2="0">
      <stop stop-color="#542b48"/><stop offset=".47" stop-color="#84384c"/><stop offset="1" stop-color="#bb5259"/>
    </linearGradient>
    <radialGradient id="li-cell">
      <stop stop-color="#78253b"/><stop offset=".59" stop-color="#bf3940"/><stop offset=".86" stop-color="#ff7762"/><stop offset="1" stop-color="#ab3442"/>
    </radialGradient>
  </defs>`;
  const lobes=[
    ['right-upper','Upper',158,128,'apex',
      'M64 192C75 128 116 58 179 44C217 35 232 72 230 107Q227 155 240 193Q149 206 64 192Z'],
    ['right-middle','Middle',172,224,'middle',
      'M73 198Q154 206 241 198Q244 240 239 281Q157 271 73 198Z'],
    ['right-lower','Lower',104,274,'base',
      'M62 198Q141 272 237 286L230 311C187 290 113 284 59 326Q43 315 49 268Q54 222 62 198Z'],
    ['left-upper','Upper',393,128,'apex',
      'M310 107C303 69 322 33 360 46C418 65 453 113 475 186Q449 227 376 286Q354 294 336 284C365 270 349 228 313 207Q291 193 304 154Q311 133 310 107Z'],
    ['left-lower','Lower',442,286,'base',
      'M477 192Q438 254 367 297L357 308Q426 286 489 340Q500 298 477 192Z']
  ];
  const titles={
    whole:'Both lungs',diaphragm:'Diaphragm',carina:'Carina',trachea:'Trachea',
    epiglottis:'Epiglottis',thyroid:'Thyroid cartilage',cricoid:'Cricoid cartilage',rings:'Tracheal rings',
    cartilage:'Cartilage plates',muscle:'Smooth muscle',lining:'Airway lining',lumen:'Air passage',
    pocket:'Alveolus',sac:'Alveolar sac',duct:'Alveolar duct',septum:'Alveolar septum',
    cap:'Pulmonary capillary',cell:'Red blood cell',epithelium:'Alveolar lining',
    lamina:'Basement membranes',endothelium:'Capillary lining',air:'Alveolar air'
  };
  const explain={
    whole:'Select a lobe to follow its airway. The patient’s right is on your left.',
    diaphragm:'During quiet inhalation, this sheet of muscle contracts and its domes descend. As it relaxes they rise.',
    epiglottis:'This leaf-shaped cartilage folds over the laryngeal inlet to help protect the airway when you swallow.',
    thyroid:'The shield at the front of the larynx supports the vocal folds on the inside.',
    cricoid:'This complete ring sits at the base of the larynx just above the trachea.',
    rings:'C-shaped cartilage keeps the trachea open. The open ends face the back.',
    carina:'This ridge divides the trachea into the two main bronchi.',
    trachea:'Rings of cartilage support the trachea. Find where it divides at the carina.',
    cartilage:'Plates of cartilage support a bronchus. They disappear in the bronchioles.',
    muscle:'Smooth muscle can narrow this passage. A smaller opening increases resistance to airflow.',
    lining:'The conducting airway has a continuous lining. It changes as the airway branches.',
    lumen:'Air moves through this opening in both directions over the course of a breath.',
    pocket:'An alveolus is one small air space. Oxygen can diffuse from it into nearby capillaries.',
    sac:'Several alveoli open into this shared space at the end of an alveolar duct.',
    duct:'The walls of an alveolar duct consist almost entirely of openings into alveoli.',
    septum:'A thin partition between adjacent air spaces contains tiny blood vessels.',
    cap:'Blood stays in the capillary as gases cross its thin wall. The cells stay red.',
    cell:'Red blood cells carry oxygen on hemoglobin. They travel along the vessel.',
    epithelium:'Thin type I cells line most of the alveolar surface. A fluid film with surfactant covers the air side.',
    lamina:'On the thin side of the septum, the two basement membranes can fuse, shortening the diffusion distance.',
    endothelium:'This single layer of flattened cells forms the inner surface of the capillary.',
    air:'Ventilation brings fresh air into alveoli. Gas diffusion across the wall can continue during exhalation.'
  };
  for(const [id] of lobes){
    const [side,part]=id.split('-');
    titles[id]=side[0].toUpperCase()+side.slice(1)+' '+part+' lobe';
    explain[id]=id==='right-middle'?'The middle lobe lies between the horizontal and oblique fissures. Only the right lung has one.':
      id==='left-upper'?'The cardiac notch indents this lobe to make room for the heart. The lingula sits just below the notch.':
      part==='lower'?'The lower lobe extends behind the upper lobe. Its base follows the diaphragm as you breathe.':
      'The upper lobe reaches the apex of the lung, above the horizontal fissure.';
  }
  function name(id){return titles[id]||window.RespiratoryExplorer.byId[id]?.label||window.RespiratoryExplorer.stages.find(x=>x.id===id)?.label;}
  function part(id,body,label=name(id)){
    return `<g data-li-part="${id}" tabindex="0" role="button" aria-label="${label}">${body}</g>`;
  }
  function text(x,y,body,size=20,color='white'){
    return `<text x="${x}" y="${y}" fill="${color}" style="font-size:${size}px">${body}</text>`;
  }
  function strokes(d,width,colors,rings=false){
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${d}" stroke="${colors[0]}" stroke-width="${width}"/>
      <path d="${d}" stroke="${colors[1]}" stroke-width="${width*.77}"/>
      <path d="${d}" stroke="${colors[2]}" stroke-width="${width*.34}" opacity=".7"/>
      ${rings?`<path d="${d}" stroke="#f8e1c4" stroke-width="${width*.92}" stroke-dasharray="3.5 7" stroke-linecap="butt" opacity=".65"/>`:''}
    </g>`;
  }
  function tree(transparent){
    const airway=['#8a635a','#e0b995','#f8e8cc'];
    const lungs=lobes.map(([id,,x,y,shade,d])=>part(id,
      `<path d="${d}" fill="url(#li-${shade})" stroke="#e7afb0" stroke-width="2"/>`)).join('');
    const branches=[
      ['trachea','M270 28L270 127',32],
      ['right-primary','M270 126 Q239 140 218 186',24],
      ['left-primary','M270 126 Q293 142 355 173',22],
      ['right-upper-bronchus','M233 160 Q202 159 175 126',16],
      ['right-middle-bronchus','M220 180 Q205 207 157 219',14],
      ['right-lower-bronchus','M218 186 Q202 221 127 254',15],
      ['left-upper-bronchus','M355 173 Q373 160 387 126',15],
      ['left-lower-bronchus','M355 173 Q393 204 431 266',16]
    ];
    // Representative anterior projections. Named source levels map to the
    // same route as the 3D atlas, without implying traced coordinates here.
    const splits={
      'right-upper':[[185,66],[116,135],[138,96]],
      'right-middle':[[216,238],[126,212]],
      'right-lower':[[86,233],[133,280],[91,277],[174,279],[64,290]],
      'left-upper':[[358,69],[432,145],[406,98],[353,195],[367,250]],
      'left-lower':[[458,240],[422,291],[446,299],[399,282],[474,313]]
    };
    const forks=lobes.map(([lobe])=>{
      const parent=lobe+'-bronchus';
      const base=branches.find(([id])=>id===parent)[1].split(' ').slice(-2).map(Number);
      return window.RespiratoryExplorer.children(parent).map(({id},i)=>{
        const [x,y]=splits[lobe][i];
        const dx=x-base[0],dy=y-base[1];
        const a=x-dx*.22,b=y-dy*.22;
        return part(id,strokes(`M${base.join(' ')} Q${base[0]+.32*dx} ${base[1]+.68*dy} ${a} ${b} L${x} ${y}`,8,airway)+
          strokes(`M${a} ${b}L${a+dy*.21} ${b-dx*.21}`,4,airway));
      }).join('');
    }).join('');
    // In the surface view, touching a lobe must select that lobe. Deep
    // branches become tap targets only after the learner looks inside.
    const bronchial=(transparent?branches:branches.slice(0,3)).map(([id,path,w])=>part(id,strokes(path,w,airway,w>20))).join('');
    return `
      ${text(109,23,'Patient right',19,'#cae3ec')}${text(429,23,'Patient left',19,'#cae3ec')}
      <g data-li-bases>
        <g class="li-lobes" opacity="${transparent ? .33 : 1}">${lungs}</g>
        ${transparent?'<g class="li-segments">'+forks+'</g>':''}
        <g class="li-bronchi">${bronchial}</g>
        ${part('carina','<path d="M258 143L270 131L282 143" fill="none" stroke="#f6977a" stroke-width="6" stroke-linecap="round"/><circle cx="270" cy="138" r="14" fill="transparent"/>')}
        <g data-li-labels>${transparent?'':lobes.map(([,label,x,y])=>text(x,y,label)).join('')}</g>
        <g data-li-wind transform="translate(270 74)">
          <path d="M0-23 V22 M-8 12L0 23L8 12" fill="none" stroke="#134063" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M0-23 V22 M-8 12L0 23L8 12" fill="none" stroke="#93f4ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
      </g>
      ${part('diaphragm',`<g data-li-dome><path d="M48 343 C90 282 197 301 255 330 Q270 338 293 330 C363 299 437 302 496 357" stroke="#763f48" fill="none" stroke-width="23" stroke-linecap="round"/>
        <path d="M48 343 C90 282 197 301 255 330 Q270 338 293 330 C363 299 437 302 496 357" stroke="#dc8a70" fill="none" stroke-width="17" stroke-linecap="round"/>
        <path d="M116 308Q194 297 254 326Q275 335 304 321Q350 300 403 313" stroke="#f0cba6" stroke-width="7" fill="none" stroke-linecap="round"/>
        ${text(270,363,'Diaphragm')}</g>`)}
    `;
  }
  function windpipe(){
    const soft=['#79414b','#c07868','#f6ad89'];
    const bands=Array.from({length:16},(_,i)=>{
      const y=151+9.2*i,half=27-1.75*Math.cos(i*.53);
      return '<path d="M'+(270-half)+' '+y+'q'+half+' 7 '+(half*2)+' 0" fill="none" stroke="url(#li-ring)" stroke-width="6.6" stroke-linecap="round"/>';
    }).join('');
    const line=(x,y,to,z,labelX,labelY,title)=>'<path d="M'+x+' '+y+'L'+to+' '+z+'" stroke="#b6d8de" stroke-width="2" fill="none"/>'+
      '<circle cx="'+x+'" cy="'+y+'" r="3.4" fill="#f9dab1"/>'+text(labelX,labelY,title,20);
    return `<defs>
      <linearGradient id="li-ring"><stop stop-color="#a58885"/><stop offset=".19" stop-color="#e1c6a7"/><stop offset=".42" stop-color="#ffedcc"/><stop offset=".8" stop-color="#d6b59d"/><stop offset="1" stop-color="#99716c"/></linearGradient>
      <linearGradient id="li-green"><stop stop-color="#598d97"/><stop offset=".42" stop-color="#bddece"/><stop offset=".57" stop-color="#d8e6cc"/><stop offset="1" stop-color="#6d9e9e"/></linearGradient>
    </defs>
    <g class="li-bronchi">
      ${part('right-primary',strokes('M270 291 C253 304 227 340 191 378',43,soft,true))}
      ${part('left-primary',strokes('M270 292 Q309 326 389 362',38,soft,true))}
      ${part('trachea',strokes('M270 95C270 169 271 227 270 290',55,soft))}
    </g>
    ${part('rings',bands)}
    ${part('carina','<circle cx="270" cy="315" r="21" fill="transparent"/><path d="M248 330L270 303L294 322Q270 315 248 330Z" fill="#fdc2a6" stroke="#9a5850" stroke-width="3"/>')}
    ${part('epiglottis',`<path d="M269 94C265 65 235 52 239 22C247 5 274 15 292 10C318 18 294 51 287 62Q280 75 277 99Z" fill="url(#li-apex)" stroke="#ffb9ae" stroke-width="2"/>
      <path d="M272 86Q278 46 262 25" fill="none" stroke="#ffdac3" stroke-width="4" opacity=".45"/>`)}
    ${part('thyroid',`<path d="M216 40Q224 54 233 57L255 64L270 83L286 64L316 56L325 35Q331 39 323 73L314 107L302 124L298 104Q270 120 243 104L235 124L228 105L216 70Z" fill="url(#li-green)" stroke="#badcd1" stroke-width="3"/>
      <path d="M270 84V111M231 66Q251 73 254 92M309 66Q289 73 286 92" fill="none" stroke="#406d77" opacity=".5" stroke-width="3"/>`)}
    ${part('cricoid','<path d="M236 120Q270 132 304 120Q311 137 301 143Q270 150 239 143Q230 135 236 120Z" fill="url(#li-green)" stroke="#c0ded9" stroke-width="3"/>')}
    <g data-li-labels pointer-events="none">
      ${line(291,29,369,29,448,36,'Epiglottis')}
      ${line(235,79,138,79,79,75,'Thyroid')}${text(79,98,'cartilage',20)}
      ${line(291,134,388,134,459,131,'Cricoid')}${text(459,154,'cartilage',20)}
      ${line(246,210,137,210,73,206,'Tracheal')}${text(73,230,'rings',20)}
      ${line(272,312,360,259,406,266,'Carina')}
      ${text(94,326,'Right main',19)}${text(94,351,'bronchus',19)}
      ${text(453,315,'Left main',19)}${text(453,340,'bronchus',19)}
    </g>
    <g data-li-wind><path d="M0-29V29M-10 17L0 29L10 17" fill="none" stroke="#194657" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M0-29V29M-10 17L0 29L10 17" fill="none" stroke="#88f8ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }
  function bronchus(stage,width){
    const bronchial=stage==='smaller',terminal=stage==='terminal';
    const size=(bronchial?82:terminal?55:68)*width;
    const wall=bronchial?127:terminal?93:108;
    const center=[269,188];
    const ring=(inner,outer,fill)=>`<path fill="${fill}" fill-rule="evenodd" d="M${outer} 0a${outer},${outer} 0 1 0 ${-2*outer},0a${outer},${outer} 0 1 0 ${2*outer},0 M${inner} 0a${inner},${inner} 0 1 0 ${-2*inner},0a${inner},${inner} 0 1 0 ${2*inner},0"/>`;
    const line=(x,y,z,v)=>`<path d="M${x} ${y}L${z} ${v}" fill="none" stroke="#aec7d6" stroke-width="2"/>`;
    const round=(n,r,draw)=>Array.from({length:n},(_,i)=>`<g transform="rotate(${360*i/n}) translate(${r} 0)">${draw(i)}</g>`).join('');
    const muscle=ring(size+10,wall,'url(#li-muscle)')+round(28,(wall+size+11)/2,i=>`<path d="M-3 -15 Q7 0 -1 13" stroke="#953e48" stroke-width="${i%3+2}" opacity=".67" fill="none"/>`);
    const boundary=round(terminal?23:31,size+3,i=>`<path d="M11 -8 L${i%4===2?-6:-3} -6 Q-8 -1 -4 7 L12 9Z" fill="${i%3===1?'#f6c99d':'#ecad8e'}" stroke="#ce8a79" stroke-width="1"/><ellipse rx="3.2" ry="2" cx="4" fill="#93515c"/>`);
    const cartilage=round(10,wall+10,i=>`<path d="M-9 -30Q-2 -39 10 -32Q21 1 11 ${22+i%3*6} Q5 40 -10 28Z" fill="#c9daf1" stroke="#829cb9" stroke-width="2"/>`);
    return `<g transform="translate(${center.join(' ')})">
      <circle r="${wall+(bronchial?28:10)}" fill="#994b5a" stroke="#e09980" stroke-width="4"/>
      ${part('muscle',muscle)}
      ${part('lumen',`<circle r="${size}" fill="url(#li-air)"/>`)}
      ${part('lining',ring(size-1,size+13,'#ffc6ac')+boundary)}
      ${bronchial?part('cartilage',cartilage):''}
      ${text(0,8,'Air',21)}
    </g>
    <g data-li-labels>
      ${line(134,95,268-.75*wall,188-.56*wall)}${text(93,79,'Muscle')}
      ${line(414,111,270+.85*size,188-.58*size)}${text(444,97,'Lining')}
      ${bronchial?line(416,285,370,273)+text(436,307,'Cartilage'):text(270,337,'No cartilage',21)}
      ${text(270,376,'Cross section',18,'#b9d3df')}
    </g>`;
  }
  function recesses(stage){
    // A duct is one longitudinal passage with alveolar mouths along the wall.
    const duct=stage==='ducts',count=duct?5:2,step=duct?91:184;
    const shape=(y,sign,offset)=>{
      let x=32,start=duct?45:92;
      let d='M32 '+y;
      for(let i=0;i<count;i++){
        const pos=start+i*step+offset,r=duct?37:39;
        d+=`L${pos} ${y}C${pos-25} ${y+sign*18} ${pos-10} ${y+sign*76} ${pos+r} ${y+sign*77}
        C${pos+2*r+15} ${y+sign*80} ${pos+2*r+20} ${y+sign*19} ${pos+2*r} ${y}`;
        x=pos+2*r;
      }
      if(x<508)d+='L508 '+y;
      return d;
    };
    const top=shape(145,-1,0),bottom=shape(245,1,duct?4:78);
    const channels=Array.from({length:count},(_,i)=>[0,1].map(n=>{
      const x=(duct?82:131)+step*i+(n?(duct?4:78):0),y=n?281:109;
      return `<ellipse cx="${x}" cy="${y}" rx="36" ry="36" fill="url(#li-air)" opacity=".62"/>`;
    }).join('')).join('');
    const rim=[top,bottom].map(d=>strokes(d,23,['#a24d59','#e69981','#ffccb0'])).join('');
    const runs=Array.from({length:count},(_,i)=>[0,1].map(n=>{
      const x=(duct?82:131)+step*i+(n?(duct?4:78):0),y=n?245:145;
      return `<path transform="translate(${x} ${y}) scale(1 ${n?1:-1})" d="M-49 55 Q-8 145 50 58" fill="none" stroke="#ce6266" stroke-width="7" stroke-linecap="round"/>`;
    }).join('')).join('');
    return `
      ${part(duct?'duct':'lumen','<rect x="32" y="145" width="476" height="100" fill="url(#li-air)"/>')}
      ${part('pocket',channels)}
      ${part('lining',rim)}
      ${part('cap',runs)}
      ${text(270,204,duct?'Shared passage':'Air passage',21)}
      <g data-li-wind transform="translate(77 194) rotate(-90)"><path d="M0-23V21M-9 12 L0 22L9 12" fill="none" stroke="#8bfcff" stroke-width="5"/></g>
      ${text(270,33,duct?'Openings line the duct':'First alveoli in the wall',20)}
      ${text(270,378,'Longitudinal section',17,'#c7e1ed')}`;
  }
  function sac(){
    // Alveoli share partitions and open into a common atrium.
    const boundary='M31 156L121 156Q88 103 124 69Q148 46 196 72Q218 17 285 33Q327 32 353 80Q416 33 463 87Q498 126 465 178Q524 207 493 268Q461 308 426 294Q424 352 378 361Q344 372 310 336Q273 381 221 358Q185 348 185 307Q122 331 104 275Q95 258 119 237L31 237';
    const partitions='M196 73Q221 139 230 140M352 80Q316 134 300 137M465 178L370 189M426 294Q365 249 339 250M310 336L296 274M185 307L226 245';
    const spaces=[[163,112],[273,85],[401,121],[436,232],[362,303],[252,306],[164,268]];
    return `<path d="${boundary}Z" fill="#254d61"/>
      ${part('sac','<path d="M33 164H137Q263 105 360 177Q392 272 258 267L146 229H33Z" fill="url(#li-air)"/>')}
      ${spaces.map(([x,y],i)=>part('pocket',`<ellipse cx="${x}" cy="${y}" rx="${i===6?45:52}" ry="${i===6?30:41}" transform="rotate(${i%2===0?26:-18} ${x} ${y})" fill="url(#li-air)"/>`,'Open alveolus '+(i+1))).join('')}
      ${part('septum',strokes(boundary+' '+partitions,17,['#a0535e','#e18878','#ffc6a6']))}
      ${part('cap','<path d="M89 124Q96 20 190 57 M205 45Q280 -13 353 58 M389 49 Q496 31 493 161 M491 180Q539 269 468 305M119 304Q153 331 176 318" fill="none" stroke="#de6165" stroke-width="8" stroke-linecap="round"/>')}
      ${text(241,195,'Shared',22)}${text(241,221,'opening',22)}
      <g data-li-wind transform="translate(78 196) rotate(-90)"><path d="M0-24V21M-9 12L0 22L9 12" stroke="#91f6fe" stroke-width="5" fill="none"/></g>`;
  }
  function barrier(fine){
    const capillary=fine?'M36 221Q138 203 270 223T504 218V347Q378 375 231 348T36 357Z':
      'M46 205C77 342 457 344 493 205L515 240C472 414 77 420 25 241Z';
    const cross=fine?
      `<path d="M36 60H504V206H36Z" fill="url(#li-air)"/>
       <path d="M36 60H504V160H36Z" fill="none" stroke="#6195a6" stroke-width="2"/>`:
      `<path d="M175 27V65Q20 85 55 213C96 320 438 320 484 210Q518 82 365 63V27" stroke="#f2b793" stroke-width="13" fill="url(#li-air)"/>`;
    const tissue=fine?
      [['epithelium','M36 169Q138 151 270 171T504 166','#f9b897',27],
       ['lamina','M36 190Q138 172 270 192T504 187','#fff1bd',14],
       ['endothelium','M36 211Q138 193 270 213T504 208','#ec7c83',28]]:
      [['septum','M50 188C75 348 461 347 490 186','#f9b897',17]];
    const blood=Array.from({length:fine?5:6},(_,i)=>{
      const x=69+i*(fine?98:79),y=fine?(276+i%2*33):330-.00135*(x-270)**2;
      return `<g transform="translate(${x} ${y}) rotate(${fine?i%2?12:-12:-(x-270)*.17})">
        <ellipse rx="${fine?32:23}" ry="${fine?21:12}" fill="url(#li-cell)" stroke="#faa58e" stroke-width="1.5"/>
        <path d="M-14 -4 Q-8 -9 10 -6" stroke="#fa8e75" stroke-width="2" opacity=".7" fill="none"/></g>`;
    }).join('');
    const path=(gas,x,start,end,color)=>{
      const reverse=gas==='carbon';
      const y1=reverse?end:start,y2=reverse?start:end;
      return `<g data-li-gas="${gas}" transform="translate(${x} 0)">
        <path d="M0 ${y1} L0 ${y2} m-12 ${reverse?12:-12} l12 ${reverse?-12:12} 12 ${reverse?12:-12}" stroke="#0c293d" stroke-width="8" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M0 ${y1} L0 ${y2} m-12 ${reverse?12:-12} l12 ${reverse?-12:12} 12 ${reverse?12:-12}" stroke="${color}" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
        <circle data-li-particle="${gas}" data-first="${y1}" data-last="${y2}" r="7.5" stroke="#0b2d44" stroke-width="2" fill="${color}"/>
        ${text(0,start-22,reverse?'CO₂':'O₂',25,color)}</g>`;
    };
    return `${part('air',cross)}
      ${part('cap',`<path d="${capillary}" fill="url(#li-cap)" stroke="#eb9191" stroke-width="6"/>`)}
      ${part('cell',blood)}
      ${tissue.map(([id,d,c,w])=>part(id,`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`)).join('')}
      ${fine?part('epithelium','<ellipse cx="104" cy="159" rx="36" ry="16" fill="#edac92"/><ellipse cx="104" cy="159" rx="23" ry="8" fill="#975e6a"/>','Type I cell nucleus')+
        part('endothelium','<ellipse cx="440" cy="209" rx="35" ry="18" fill="#e4747c"/><ellipse cx="440" cy="209" rx="19" ry="9" fill="#8b3a53"/>','Capillary endothelial nucleus'):''}
      <g data-li-labels>${text(270,fine?35:100,'Alveolar air',22)}
        ${text(270,386,'Capillary blood',22)}</g>
      ${path('oxygen',195,fine?121:175,fine?273:324,'#6ef0ff')}
      ${path('carbon',345,fine?121:175,fine?273:324,'#ffda83')}
      <g data-li-blood><path d="M219 ${fine?331:353}h98m-10 -9 11 9-11 9" fill="none" stroke="#fff6f1" stroke-width="4"/></g>`;
  }
  const features=[
    ['right-upper','right-middle','right-lower','left-upper','left-lower','diaphragm'],
    ['epiglottis','thyroid','cricoid','rings','trachea','carina'],null,null,null,
    ['cartilage','muscle','lining','lumen'],['muscle','lining','lumen'],['lining','muscle','lumen'],
    ['pocket','lining','cap'],['duct','pocket','cap'],['sac','pocket','septum','cap'],
    ['air','septum','cap','cell'],['epithelium','lamina','endothelium','cap','cell']
  ];
  const tips=[
    'Pick a lobe, then follow its airway. Play a breath to compare the bases with the tips.',
    'Inspect the larynx and rings, then tap a main bronchus to follow it into the lung.',
    'The right main bronchus takes a more vertical course. Compare the two sides.',
    'Each lobar bronchus supplies one lobe. Compare three lobes on the right with two on the left.',
    'Choose a segment to carry forward as you magnify a representative branch.',
    'Find the pale plates outside the muscular wall. Will the next airway still have cartilage?',
    'Drag the width slider. Compare the diameter with the open area of the passage.',
    'Check the lining. This is the last level with no alveoli in its walls.',
    'Look for the first pockets that interrupt the lining. The respiratory zone begins here.',
    'Most of the wall now opens into alveoli. Follow the center of the passage.',
    'Several pockets share an opening. Tap one to look inside a single alveolus.',
    'Follow a gas across the wall. A red cell stays inside its blood vessel.',
    'Select each layer from air to blood. Choose one gas and watch it cross during both breathing phases.'
  ];
  function markup(){
    return `<div class="lung-paper">
      <div class="lung-plate">
        <div class="lung-shortcuts">
          <button type="button" data-resp-view="whole">Whole lungs</button>
          <button type="button" data-resp-view="airway">Airways</button>
          <button type="button" data-resp-view="exchange">Gas exchange</button>
        </div>
        <div data-resp-diagram>
          <div data-li-art></div>
          <div class="li-caption"><strong data-li-readout></strong><span data-li-caption></span></div>
        </div>
        <div class="sim-breath-transport">
          <button type="button" data-li-play>Play breath</button>
          <input type="range" data-li-time min="0" max="5" step=".01" value="0" aria-label="Scrub the breath">
          <output data-li-phase aria-live="off"></output>
        </div>
        <div class="sim-breath-journey-toolbar">
          <button type="button" data-li-back>← Back</button>
          <select data-li-level aria-label="Choose an airway level"></select>
          <button type="button" data-li-next>Next →</button>
        </div>
      </div>
      <aside class="lung-sidebar">
        <div class="airway-intro">
          <span class="li-mode">Illustrated anatomy</span>
          <h3 data-li-heading></h3>
          <p data-li-tip></p>
          <button type="button" data-li-transparent>See through lungs</button>
          <div class="airway-features" data-li-features></div>
          <label data-li-width>Airway diameter
            <input data-li-caliber type="range" min="50" max="100" value="100" step="5">
            <span data-li-area></span>
            <small>Local illustration only. The breathing graph keeps its current settings.</small>
          </label>
          <label data-li-gases>Follow a gas
            <select data-li-choice>
              <option value="both">O₂ and CO₂</option>
              <option value="oxygen">O₂ into blood</option>
              <option value="carbon">CO₂ into air</option>
            </select>
          </label>
          <p data-li-note role="status"></p>
          <button type="button" data-li-forward></button>
        </div>
        <div data-li-coach></div>
        <details class="li-settings airway-options"><summary>Labels, cues &amp; breath readings</summary>
          <label><input type="checkbox" data-li-names checked> Show labels</label>
        </details>
      </aside>
    </div>`;
  }
  function mount(root,api){
    const host=root.querySelector('[data-fallback]');
    if(!host.querySelector('[data-li-art]'))return;
    const E=window.RespiratoryExplorer;
    const li=key=>host.querySelector('[data-li-'+key+']');
    const buttons=li('features'),menu=li('level'),note=li('note'),caliber=li('caliber');
    const plate=li('art'),selection=li('readout'),gas=li('choice'),names=li('names');
    const aside=host.querySelector('.lung-sidebar'),settings=host.querySelector('.li-settings');
    const cues=host.querySelector('[data-cue]')?.closest('.sim-controls');
    if(cues){
      const explanation=cues.nextElementSibling;
      settings.append(cues);
      if(explanation?.tagName==='P')settings.append(explanation);
    }
    const readings=host.querySelector('[data-explorer-breath-state]');
    if(readings){readings.setAttribute('aria-live','off');settings.append(readings);}
    const fallback=host.querySelector('[data-explorer-fallback]');
    fallback.classList.add('airway-reference');aside.append(fallback);
    const shortcuts={whole:'whole',airway:'trachea',exchange:'membrane'};
    const tabs=[...host.querySelectorAll('[data-resp-view]')];
    for(const tab of tabs)tab.onclick=()=>api.go(shortcuts[tab.dataset.respView]);
    const set=(el,txt)=>{if(el.textContent!==txt)el.textContent=txt;};
    const flag=(el,on)=>{if(el.hidden!==!on)el.hidden=!on;};
    const pressed=(el,on)=>el.setAttribute('aria-pressed',String(!!on));
    for(const st of E.stages)menu.add(new Option((st.index+1)+'. '+st.label,st.index));
    const toggle=li('transparent'),width=li('width'),gases=li('gases');
    const play=li('play'),time=li('time'),phase=li('phase'),caption=li('caption');
    const previous=li('back'),next=li('next'),forward=li('forward');
    let key='',s,selected,transparent=false,drawing,artwork='',last,chosenGas='both';
    play.onclick=api.toggle;
    time.oninput=()=>api.scrub(+time.value);
    menu.onchange=()=>api.go(s.path[+menu.value]);
    previous.onclick=()=>api.go(s.path[s.index-1]);
    next.onclick=()=>api.go(s.path[s.index+1]);
    forward.onclick=()=>{
      if(s.index===0&&lobes.some(([id])=>id===selected))api.go(selected+'-bronchus');
      else api.go(s.path[s.index+1]||'whole');
    };
    toggle.onclick=()=>{transparent=!transparent;api.remember?.({opacity:transparent?'ghost':'solid'});refresh();};
    names.onchange=refresh;
    gas.onchange=()=>{
      chosenGas=gas.value;api.remember?.({gasMode:chosenGas});
      host.querySelector('[data-cue=diffusion]').checked=true;
      refresh();
    };
    caliber.oninput=()=>{selected='muscle';api.remember?.({caliber:+caliber.value/100,featureId:'muscle'});refresh();};
    function refresh(){if(last)sync(...last);}
    const activate=e=>{
      const g=e.target.closest('[data-li-part]');
      if(!g||(e.type==='keydown'&&!['Enter',' '].includes(e.key)))return;
      e.preventDefault();
      const id=g.dataset.liPart;
      if(id==='pocket'&&s.index===10&&plate.contains(g)){
        api.go('alveoli');
        if(e.type==='keydown')menu.focus();
        return;
      }
      if(E.byId[id]&&s.id!==id){
        api.go(id);
        if(e.type==='keydown')menu.focus();
        return;
      }
      if(s.index>0&&lobes.some(b=>b[0]===id)){api.go(id+'-bronchus');return;}
      if(s.index===0&&lobes.some(b=>b[0]===id))api.preferBranch(id+'-bronchus');
      if(s.index===0)api.remember?.({selected:id});
      if(s.index===1)api.remember?.({featureId:id==='trachea'?'windpipe':id});
      selected=id;
      reflect();
    };
    plate.onclick=buttons.onclick=plate.onkeydown=activate;
    function entries(){
      if(s.index===2)return E.children(s.id).map(n=>n.id);
      if(s.index===3||s.index===4)return E.children(s.path[3]).map(n=>n.id);
      return features[s.index];
    }
    function reflect(){
      const label=name(selected)||s.stage.label;
      set(selection,names.checked?label:'Identify the structure');
      set(note,(names.checked?explain[selected]:null)||(names.checked?s.stage.observe:'Show labels to check the name.'));
      const activeLobe=s.index===0&&lobes.some(([id])=>id===selected);
      set(forward,activeLobe?'Follow the '+label.toLowerCase()+' →':
        s.index===12?'Return to whole lungs':'Next · '+E.stages[s.index+1].label+' →');
      for(const g of host.querySelectorAll('[data-li-part]'))pressed(g,g.dataset.liPart===selected);
      for(const g of plate.querySelectorAll('[data-li-labels]'))g.toggleAttribute('hidden',!names.checked);
      pressed(toggle,transparent);
      set(toggle,transparent?'Show solid lungs':'See through lungs');
      flag(buttons,names.checked);
      plate.dataset.lungFocus=selected;
      if(s.index===6||s.index===7) {
        const percent=+caliber.value;
        set(li('area'),percent+'% width · '+Math.round(percent*percent/100)+'% open area');
        caliber.setAttribute('aria-valuetext',percent+' percent of reference diameter');
      }
    }
    function setStage(route){
      if(route.index!==s?.index){
        caliber.value=100;
        if(route.index<11)gas.value=chosenGas='both';
      }
      s=route;
      key=[s.id,s.segment].join('/');
      transparent=s.index>0&&s.index<5;
      selected=s.index<=4?s.id:entries()[0];
      menu.value=s.index;
      previous.disabled=s.index===0;
      next.disabled=s.index===12;
      set(li('heading'),s.index===1?'Larynx and trachea':s.node?.label||s.stage.label);
      set(li('tip'),tips[s.index]);
      set(host.querySelector('.li-mode'),s.index<5?'Illustrated anatomy':'Magnified illustration · '+s.lobe.replace('-',' '));
      flag(width,s.index===6||s.index===7);
      flag(gases,s.index>=11);
      flag(toggle,s.index===0);
      for(const tab of tabs)pressed(tab,tab.dataset.respView===(s.index===0?'whole':s.index>10?'exchange':'airway'));
      buttons.replaceChildren();
      for(const id of entries()){
        const btn=document.createElement('button');btn.type='button';btn.dataset.liPart=id;
        btn.textContent=name(id);buttons.append(btn);
      }
      window.LessonAudio?.mount(li('coach'),s.index===0?'lungs':s.stage.id);
    }
    function rebuild(){
      const id=s.stage.id,i=s.index;
      const art=i===1?windpipe():i<5?tree(transparent):i<8?bronchus(id,+caliber.value/100):
        i<10?recesses(id):i===10?sac():barrier(i===12);
      plate.innerHTML=`<svg viewBox="0 0 540 404" role="group" aria-label="${name(s.id)}. Interactive illustration. ${tips[i]}">${palette}${art}</svg>`;
      drawing={
        bases:li('bases'),dome:li('dome'),wind:li('wind'),blood:li('blood'),
        gases:[...plate.querySelectorAll('[data-li-gas]')],
        particles:[...plate.querySelectorAll('[data-li-particle]')]
      };
      plate.dataset.lungLevel=id;
      if(s.index>1&&s.index<=4)plate.querySelector('[data-li-part="'+s.lobe+'"]')?.setAttribute('data-supplied','');
      reflect();
    }
    function sync(p,breath,cue,playing,route){
      if(!route)return;
      last=[p,breath,cue,playing,route];
      if(key!==[route.id,route.segment].join('/')){
        if(s?.index===0&&route.index===0){
          // Preserve focus on the lobe and keep the transparency setting.
          s=route;key=route.id+'/'+route.segment;
        }else setStage(route);
      }
      const signature=[s.index===0?'whole':key,transparent,caliber.value].join('|');
      if(artwork!==signature){artwork=signature;rebuild();}
      if(names.checked!==plate.classList.contains('show-names')){
        plate.classList.toggle('show-names',names.checked);reflect();
      }
      const {seconds,period,flow,excursion,inspiration}=breath;
      const t=(inspiration?'Inhale':'Exhale')+' · '+seconds.toFixed(1)+' s';
      set(phase,t);set(play,playing?'Pause':'Play breath');
      if(play.getAttribute('aria-pressed')!==String(playing))pressed(play,playing);
      time.max=period;time.value=seconds;
      time.setAttribute('aria-valuetext',t+' of '+period.toFixed(1)+' s');
      if(drawing.bases){
        const a=Math.min(1.8,excursion/.5);
        drawing.bases.setAttribute('transform',`translate(270 39) scale(${1+a*.033} ${1+a*.057}) translate(-270 -39)`);
        drawing.dome.setAttribute('transform',`translate(270 ${a*17}) scale(${1+a*.039} 1) translate(-270 0)`);
      }
      if(drawing.wind){
        const xy=s.index===1?'270 216':s.index<5?'270 74':s.index===10?'78 196':'77 194';
        drawing.wind.setAttribute('transform',`translate(${xy}) rotate(${(s.index<5?0:-90)+(flow<0?180:0)})`);
        drawing.wind.toggleAttribute('hidden',!cue('air')||Math.abs(flow)<.001);
      }
      if(drawing.blood)drawing.blood.toggleAttribute('hidden',!cue('blood'));
      const oxygen=chosenGas!=='carbon',carbon=chosenGas!=='oxygen';
      for(const g of drawing.gases){
        const visible=cue('diffusion')&&(g.dataset.liGas==='oxygen'?oxygen:carbon);
        g.toggleAttribute('hidden',!visible);
      }
      for(const dot of drawing.particles){
        const {first,last}=dot.dataset;
        dot.setAttribute('cy',(+first+((seconds/period*4)%1)*(last-first)).toFixed(2));
      }
      const line=s.index>10?
        (cue('diffusion')?[oxygen?'O₂ ↓ toward blood':'',carbon?'CO₂ ↑ toward air':''].filter(Boolean).join(' · '):'Gas cues hidden'):
        s.index<5&&breath.parameters.ventilation==='positive'?'Passive displacement, no active contraction implied':
        cue('air')?(Math.abs(flow)<.001?'No bulk flow at this instant':flow>0?'Air moves in':'Air moves out'):'Airflow cue hidden';
      set(caption,line);
    }
    return {sync,select:id=>{
      const key={trachea:'trachea',rightbronchus:'right-primary',leftbronchus:'left-primary',alveoli:'alveoli',diaphragm:'whole'}[id];
      if(key)api.go(key);
      if(s&&(id==='diaphragm'||entries()?.includes(id))){selected=id;reflect();}
    }};
  }
  window.LungDiagram={markup,mount};
}());
