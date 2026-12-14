/* Dynamic teaching scene derived from pinned HRA lungs; schematic chest and microscopy. */
window.RespiratoryBreathing3D={
  async mount(host,onFailure,onSelect,controls={}){
    const current=()=>!controls.current||controls.current();if(!current())return {dispose(){}};
    const T=EcgThree,M=RespiratoryMechanics;
    const ownScript=[...document.scripts].find(e=>/respiratory-study\/breathing-3d\.js(?:$|\?)/.test(e.src));
    const base=new URL('.',ownScript?.src||new URL('respiratory-study/breathing-3d.js',document.baseURI));
    async function load(name,ready){if(ready())return;await new Promise((resolve,reject)=>{const e=document.createElement('script');e.src=new URL(name,base);e.onload=resolve;e.onerror=()=>reject(Error('Unable to load '+name));document.head.append(e);});}
    await Promise.all([
      load('explorer.js',()=>window.RespiratoryExplorer),
      load('assets/airway-metadata.js',()=>window.RespiratoryAirwayMetadata),
      load('assets/airway-support.js',()=>window.RespiratoryAirwaySupport).catch(()=>{})
    ]);
    if(!current())return {dispose(){}};
    if(!document.querySelector('[data-explorer-css]')){const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('explorer.css',base);link.dataset.explorerCss='true';document.head.append(link);}
    const E=RespiratoryExplorer,metadata=RespiratoryAirwayMetadata,parts=Object.fromEntries(metadata.parts.map(p=>[p.sourceName,p]));
    let target=[0,-.27,0],originalSelection='rightlung',initialSync=true,detail=null,detailPromise=null,journey=null,focusAnimation=0,transitionToken=0,lastExplorerIndex=0,originalLocked=false,insetRendered=false;
    const originalCamera={yaw:0,pitch:0,distance:9.5,target:[0,-.27,0]};
    let disposed=false,suspended=false,cleanupError=null,yaw=0,pitch=0,distance=9.5,touch=false,selected='rightlung',isolate=false,mode='whole',lastState=null,opacity='solid',drawBatchDepth=0,drawPending=false;
    let caliber=1,gasMode='both', featureId=null, previousReadout='', priorContext='solid', sceneError='';
    const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
    renderer.setPixelRatio(1);renderer.setClearColor(0x0e2132);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.01,100),gross=new T.Group(),detailGroup=new T.Group();
    scene.add(gross,detailGroup);detailGroup.visible=false;
    const insetCamera=new T.PerspectiveCamera(34,1,.01,100);
    insetCamera.position.set(0,-.2,9.5);insetCamera.lookAt(0,-.2,0);insetCamera.updateMatrixWorld();
    const sun=new T.DirectionalLight(0xfff1e5,2.28),rim=new T.DirectionalLight(0xc1e2ff,1.42);
    sun.position.set(-3,4,5);rim.position.set(4,1,-4);
    scene.add(new T.HemisphereLight(0xfff1eb,0x75809a,1.82),sun,rim);
    const owner={};host.__respiratorySceneOwner=owner;
    const names={'rightlung':'Right lung','leftlung':'Left lung','right-upper':'Right upper lobe',
      'right-middle':'Right middle lobe','right-lower':'Right lower lobe','left-upper':'Left upper lobe',
      'left-lower':'Left lower lobe',airways:'Trachea and bronchi',ribs:'Ribs',diaphragm:'Diaphragm'};
    host.innerHTML=`
      <div class="sim-breath-viewport">
        <div class="sim-breath-canvas"></div>
        <svg class="sim-breath-overlay" aria-hidden="true">
          <line data-breath-line stroke="#ffdfa8" stroke-width="1.8"/>
          <circle data-breath-dot r="4.5" fill="#ffdea7" stroke="#55352f" stroke-width="1.4"/>
        </svg>
        <button type="button" data-exit-breath-fullscreen hidden>Exit fullscreen</button>
        <div class="sim-breath-label" data-breath-label></div>
        <div class="sim-breath-side" aria-hidden="true"></div>
        <div class="airway-graphics-controls">
          <button data-breath-zoom="-0.6" aria-label="Zoom in">+</button>
          <button data-breath-zoom="0.6" aria-label="Zoom out">−</button>
          <button data-breath-reset>Reset view</button>
          <button data-breath-fullscreen aria-label="Fullscreen scene">⛶</button>
        </div>
        <div data-airway-gases hidden>
          <label>Follow a gas
            <select data-breath-gas>
              <option value="both">O₂ and CO₂</option>
              <option value="oxygen">O₂ into blood</option>
              <option value="carbon">CO₂ into air</option>
            </select>
          </label>
          <p data-gas-key><span class="gas-oxygen">● O₂ · air → blood</span><span class="gas-carbon">● CO₂ · blood → air</span></p>
        </div>
        <div class="sim-breath-transport">
          <button data-breath-play>Play breath</button>
          <input data-breath-scrub type="range" aria-label="Scrub the breathing cycle" min="0" max="5" step=".01" value="0">
          <output data-breath-time aria-live="off"></output>
        </div>
        <div class="sim-breath-journey-toolbar">
          <button data-explorer-quick-back>← Back</button>
          <label><span data-explorer-quick-stage></span><select aria-label="Airway level" data-airway-level>
          ${E.stages.map((s,i)=>`<option value="${i}">${i+1}. ${s.label}</option>`).join('')}</select></label>
          <button data-explorer-quick-next>Next →</button>
        </div>
        <p data-explorer-inset-label class="sim-breath-origin-caption" hidden></p>
      </div>
      <aside class="airway-guide" aria-label="Inspect this airway level">
        <div class="airway-intro">
          <span data-airway-source></span>
          <h3 data-airway-title></h3>
          <p data-airway-task></p>
          <div class="airway-features" data-airway-features></div>
          <div data-breath-layers>
            <label>Structure <select data-breath-select><option value="rightlung">Patient right lung</option><option value="leftlung">Patient left lung</option><option value="right-upper">Right upper lobe</option><option value="right-middle">Right middle lobe</option><option value="right-lower">Right lower lobe</option><option value="left-upper">Left upper lobe</option><option value="left-lower">Left lower lobe</option><option value="airways">Trachea / named bronchi</option><option value="diaphragm">Diaphragm schematic</option><option value="ribs">Rib context schematic</option><optgroup label="Named source bronchi">${E.nodes.map(n=>`<option value="${n.sourceName}">${n.label}</option>`).join('')}</optgroup></select></label>
            <div class="airway-toggles">
              <button data-breath-lung-toggle aria-pressed="false">See through lungs</button>
              <button data-breath-isolate aria-pressed="false">Isolate</button>
            </div>
          </div>
          <div class="airway-caliber" hidden>
            <label>Opening width
              <input type="range" data-airway-width min="50" max="100" step="5" value="100">
            </label>
            <div>
              <svg viewBox="0 0 52 52" width="48" height="48" aria-hidden="true">
                <circle cx="26" cy="26" r="25" fill="#cc7a70"/>
                <circle cx="26" cy="26" r="20" fill="#793b42"/>
                <circle data-airway-lumen cx="26" cy="26" r="20" fill="#162739" stroke="#f5bb93" stroke-width="1.5"/>
              </svg>
              <output data-airway-area aria-live="polite"></output>
            </div>
            <p>Tightening smooth muscle raises resistance. Try half the width. The area estimate uses a circular opening. This changes the cutaway only.</p>
          </div>
          <p data-airway-note role="status"></p>
          <button data-airway-follow></button>
        </div>
        <div class="airway-tools">
          <button data-breath-touch aria-pressed="false">Rotate by touch</button>
          <button data-breath-label-toggle aria-pressed="true">Labels</button>
        </div>
        <div data-airway-coach></div>
        <details class="airway-settings">
          <summary>Camera &amp; layers</summary>
          <div class="airway-options">
            <label>3D view <select data-breath-mode><option value="whole">Breathing anatomy</option><option value="detail" disabled>Magnified airway</option><option value="alveolar">Alveolar exchange</option></select></label>
            <div class="airway-toggles">
              <button data-breath-view="front">Front</button><button data-breath-view="side">Side</button>
              <button data-breath-view="back">Back</button><button data-breath-view="oblique">Oblique</button>
            </div>
            <label>Lung surface <select data-breath-context><option value="solid">Solid lobes</option><option value="ghost">See through</option><option value="cutaway">Hide left lung</option></select></label>
            ${Object.entries({lungs:'Lobes',airways:'Airways',diaphragm:'Diaphragm',ribs:'Ribs',flow:'Air movement'}).map(([key,label])=>`<label><input type="checkbox" data-layer3d="${key}" ${key==='ribs'?'':'checked'}> ${label}</label>`).join('')}
            <p>Drag to rotate. On a touch screen, enable rotation for dragging and pinch zoom. With the model focused, use arrows to turn, + or − to zoom and Home to reset.</p>
            <p data-breath-gross-orientation>The HRA reference uses −X for the patient’s right and +X for the left. The front orientation is provisional. Ribs, diaphragm and movement are illustrative.</p>
          </div>
        </details>
      </aside>
      <section class="airway-reference">
        <details class="airway-method"><summary>What the model shows</summary>
          <p data-breath-status></p>
          <p>Lobes and named bronchi use Human Reference Atlas geometry. The magnified views show representative tissue at different scales. Colors, motion and relative sizes are illustrative.</p>
          <p>Compare course slides 60–65 and 73–80 with the <a href="https://histology.leeds.ac.uk/home/respiratory/respiratory/" target="_blank" rel="noopener">Leeds respiratory guide</a> and the <a href="https://histology.siu.edu/crr/rsguide.htm" target="_blank" rel="noopener">SIU histology guide</a>.</p>
        </details>
        <div data-explorer-host></div>
      </section>`;
    function setControlValue(selector,value){const e=host.querySelector(selector);if(e)e.value=value;}
    const box=host.querySelector('.sim-breath-canvas'),viewport=host.querySelector('.sim-breath-viewport'),canvas=renderer.domElement;
    box.append(canvas);canvas.tabIndex=0;canvas.style.touchAction='pan-y';canvas.setAttribute('aria-label','Interactive breathing anatomy. Arrow keys rotate; plus/minus zoom; Home resets. Enable touch before rotating or pinching.');
    const prototype=new T.SphereGeometry(1,3,2),Attribute=prototype.attributes.position.constructor;prototype.dispose();
    const Geometry=Object.getPrototypeOf(T.SphereGeometry.prototype).constructor;
    function geometry(pos,idx){const g=new Geometry();g.setAttribute('position',new Attribute(new Float32Array(pos),3));g.setIndex(Array.from(idx));g.computeVertexNormals();g.computeBoundingSphere();return g;}
    const decode=(s,Type)=>new Type(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
    // Use the original vertex positions for all picking and movement. Gentle
    // baked color variation follows the surface instead of sliding as it moves.
    const colors={'right-upper':0xd98c83,'right-middle':0xd48477,'right-lower':0xc37478,
      'left-upper':0xdb9388,'left-lower':0xc97a7a,airways:0xffc99f};
    function surfaceTint(g,rest,airway) {
      const tint=new Float32Array(rest.length);
      for(let i=0;i<rest.length;i+=3) {
        const x=rest[i],y=rest[i+1],z=rest[i+2];
        const fleck=.024*Math.sin(65*x+31*z)*Math.cos(38*y-21*z);
        const vein=.052*Math.sin(12*x+5*y+Math.sin(24*z))+.027*Math.cos(15*z-12*y);
        const band=y>.88&&airway?.10*Math.sin(54*y+20*z):0;
        const tone=.94+fleck+vein+band+.035*y;
        tint[i]=tone;tint[i+1]=tone+vein*.63;tint[i+2]=tone+vein*.51;
      }
      g.setAttribute('color',new Attribute(tint,3));
    }
    const dynamic=[],pickable=[],anchors={};
    for(const d of RespiratoryTeachingData){
      const rest=decode(d.positions,Float32Array),g=geometry(rest,decode(d.indices,Uint32Array));
      surfaceTint(g,rest,d.id==='airways');
      const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:colors[d.id],roughness:d.id==='airways'?.67:.52,side:T.DoubleSide,vertexColors:true}));
      mesh.name=d.id;mesh.userData.layer=d.id==='airways'?'airways':'lungs';
      gross.add(mesh);dynamic.push({mesh,rest});pickable.push(mesh);
      const v=[0,0,0];for(let i=0;i<rest.length;i++)v[i%3]+=rest[i]/(rest.length/3);anchors[d.id]=v;
    }
    // The cartilage is a separate, optional atlas derivative. The windpipe,
    // lobe and branch index ranges in breathing-data.js stay unchanged.
    const supporting=new Map();
    const palette={rings:0xd1d9d6,cricoid:0xbed5de,thyroid:0xe5d0bc,epiglottis:0xf29b87};
    const atlasSupport=window.RespiratoryAirwaySupport;
    if(atlasSupport?.sourceSha256===metadata.sourceSha256){
      for(const d of atlasSupport.parts){
        const rest=decode(d.positions,Float32Array),g=geometry(rest,decode(d.indices,Uint16Array));
        const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:palette[d.id],side:T.DoubleSide,roughness:.57}));
        mesh.name=d.name;mesh.userData.layer='airways';mesh.userData.support=d.id;
        gross.add(mesh);dynamic.push({mesh,rest});pickable.push(mesh);
        const center=d.bounds[0].map((n,i)=>(n+d.bounds[1][i])/2);
        // Project the leader to a real mesh vertex. For the ring stack use a
        // band half-way up rather than the closed end of the windpipe.
        let best=Infinity,anchor=center;
        for(let k=0;k<rest.length;k+=3){
          const error=(rest[k]-center[0])**2+(rest[k+1]-center[1])**2+(rest[k+2]-center[2])**2;
          if(error<best){best=error;anchor=Array.from(rest.subarray(k,k+3));}
        }
        supporting.set(d.id,{mesh,center,anchor});
      }
    }
    const upperLandmarks=[
      {id:'epiglottis',label:'Epiglottis',tip:'This leaf-shaped cartilage folds over the laryngeal inlet as part of airway protection during swallowing.',yaw:2.67,pitch:.50,range:1.46},
      {id:'thyroid',label:'Thyroid cartilage',tip:'The broad shield forms the front of the larynx. The vocal folds attach inside it.',yaw:.54,pitch:.12,range:1.96},
      {id:'cricoid',label:'Cricoid cartilage',tip:'This complete ring lies between the thyroid cartilage and the trachea. Look for its broad back.',yaw:2.35,pitch:.23,range:1.4},
      {id:'rings',label:'Tracheal rings',tip:'C-shaped cartilage holds the airway open. Turn to the back to find the open ends of the rings.',yaw:.42,pitch:0,range:2.54},
      {id:'carina',label:'Carina',tip:'This ridge marks the split into the right and left main bronchi.',yaw:-.2,pitch:.1,range:1.92},
      {id:'windpipe',label:'Full view',tip:'Trace the airway from the larynx down the trachea to the two main bronchi.',yaw:0,pitch:0,range:4.45}
    ];
    const upperById=Object.fromEntries(upperLandmarks.map(entry=>[entry.id,entry]));
    const upperAim=[-.057,1.60,.48];
    const upperView=()=>lastExplorerIndex===1&&supporting.size===4;
    function viewLandmark(id){
      const part=upperById[id];
      if(!part||!upperView())return;
      const point=supporting.get(id)?.center||(id==='carina'?parts.VH_F_carina.center:upperAim);
      featureId=id;isolate=false;
      layers.airways=true;find('[data-layer3d="airways"]').checked=true;
      yaw=part.yaw;pitch=part.pitch;
      batchDraw(()=>{focusTo(point,part.range,false);visibility();});
    }
    // A centroid over the entire tree projects onto lung tissue at the hilum.
    // Locate the label on the visible trachea when the tree is selected.
    if(parts.VH_F_trachea)anchors.airways=parts.VH_F_trachea.center.slice();
    anchors.rightlung=anchors['right-middle'];anchors.leftlung=anchors['left-upper'];
    function tube(points,radius,color,name,layer,parent=gross){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));const g=new T.TubeGeometry(curve,40,radius,6,false),mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.8,side:T.DoubleSide}));mesh.name=name;mesh.userData.layer=layer;parent.add(mesh);return mesh;}
    // Paired oblique arcs, open at the front to expose the organ. This optional
    // chest reference shows rib motion and does not reconstruct a full skeleton.
    for(const side of [-1,1])for(let i=0;i<9;i++){
      const {points,radius}=M.ribArc(side,i);
      const mesh=tube(points,radius,0xe9ceb0,'ribs','ribs');
      dynamic.push({mesh,rest:mesh.geometry.attributes.position.array.slice(),rib:true});
    }
    // One curved muscle sheet with two unequal domes and a paler central tendon.
    // Share the center and the seam so a moving light never exposes a
    // crease. The fiber contrast falls off toward the central tendon.
    const dpos=[0,M.diaphragmY(0,0),0],didx=[],dcol=[.84,.56,.43],nr=24,nt=112;
    const [radiusX,radiusZ]=M.diaphragmRadii;
    for(let r=1;r<=nr;r++)for(let a=0;a<nt;a++){
      const f=r/nr,theta=a/nt*2*Math.PI,x=radiusX*f*Math.cos(theta),z=radiusZ*f*Math.sin(theta);
      dpos.push(x,M.diaphragmY(x,z),z);
      const tendon=Math.max(0,Math.min(1,(.66-f+.08*Math.cos(theta*3))*4));
      const fiber=(.055*Math.sin(24*theta+f*2)+.027*Math.cos(39*theta-3*f))*(1-tendon);
      dcol.push(.52+fiber+.32*tendon,.12+.44*tendon+fiber*.5,.11+.32*tendon+fiber*.3);
      const start=1+(r-1)*nt,left=start+a,right=start+(a+1)%nt;
      if(r===1)didx.push(0,right,left);
      else didx.push(left-nt,right-nt,left,right-nt,right,left);
    }
    const sheet=geometry(dpos,didx);
    sheet.setAttribute('color',new Attribute(new Float32Array(dcol),3));
    const diaphragm=new T.Mesh(sheet,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78}));
    diaphragm.name='diaphragm';diaphragm.userData.layer='diaphragm';
    gross.add(diaphragm);dynamic.push({mesh:diaphragm,rest:new Float32Array(dpos),diaphragm:true});pickable.push(diaphragm);
    anchors.diaphragm=[-.65,M.diaphragmY(-.65,.64),.64];anchors.ribs=[-2.05,.1,0];
    // Air direction follows the anterior projection of the upper airway.
    const airflow=tube([[-.07,2.28,1.08],[-.07,1.86,.99],[-.06,1.44,.71]],.025,0x76f4f2,'airflow','flow');
    const flowTip=new T.Mesh(new T.ConeGeometry(.085,.18,12),new T.MeshBasicMaterial({color:0x8dfaf0}));
    gross.add(flowTip);flowTip.userData.layer='flow';
    const layers={lungs:true,airways:true,diaphragm:true,ribs:false,labels:true,flow:true};
    const guide=host.querySelector('.airway-guide');
    const find=selector=>host.querySelector(selector);
    const airLevel=find('[data-airway-level]'),follow=find('[data-airway-follow]'),features=find('[data-airway-features]');
    const note=find('[data-airway-note]'),title=find('[data-airway-title]'),task=find('[data-airway-task]');
    const stageHelp={
      whole:'Select a lobe or the diaphragm. Play one breath to compare the lung bases with the tips.',
      trachea:'Look for a single windpipe above the split. Follow it to the two main bronchi.',
      primary:'Choose a side. The right and left main bronchi lead into different lungs.',
      lobar:'A lobar bronchus supplies one lobe. Use the structure list to try another branch.',
      segmental:'This is the last named branch in this model. Next you will see a magnified example.',
      smaller:'Find the pale cartilage plates. Compare the same wall in a bronchiole.',
      bronchioles:'The cartilage is gone. Find the muscle around the narrower passage.',
      terminal:'Look for an uninterrupted lining. Where will the first air pockets appear?',
      respiratory:'Look for scattered alveoli along the passage. This is where the respiratory zone starts.',
      ducts:'Compare this passage with the previous one. Almost all of its wall opens into alveoli.',
      sacs:'Several alveoli open into one shared space. Tap an air pocket to look inside it.',
      alveoli:'Inspect a single pocket. Select its wall or the blood vessels wrapped around it.',
      membrane:'Trace one gas at a time. Follow it across the cell layers separating air and blood.'
    };
    function selectedBranch(){
      if(selected==='rightlung'||selected==='leftlung')return E.byId[selected.slice(0,-4)+'-primary'];
      return E.byId[selected+'-bronchus'];
    }
    function wholeTip(){
      if(selected==='diaphragm')return 'In quiet breathing the diaphragm contracts and descends during inhalation. It rises as it relaxes.';
      if(selected==='ribs')return 'The ribs swing up and outward as the chest expands. The arcs are a simplified reference.';
      if(selected==='airways')return 'The trachea divides at the carina. See through the lobes to follow its branches.';
      if(E.bySource[selected])return E.bySource[selected].label+' · The highlighted airway is part of the reference anatomy.';
      if(selected==='right-middle')return 'Only the right lung has a middle lobe. Find it between the horizontal and oblique fissures.';
      if(selected==='right-upper')return 'This lobe forms the top of the right lung. The horizontal fissure separates it from the middle lobe.';
      if(selected==='left-upper')return 'The heart indents this lobe at the cardiac notch. The lingula is the projection just below it.';
      if(selected.endsWith('-lower'))return 'Turn the model to the back to see the full extent of the lower lobe. Its base rests on the diaphragm.';
      if(selected.startsWith('right'))return 'The right lung has three lobes. The middle lobe lies between the horizontal and oblique fissures.';
      return 'The left lung has two lobes. The upper lobe curves around the heart at the cardiac notch.';
    }
    const caliberSlider=find('[data-airway-width]');
    function showCaliber(){
      const width=Math.round(100*caliber);
      caliberSlider.value=width;
      caliberSlider.setAttribute('aria-valuetext',width+' percent of resting diameter');
      find('[data-airway-lumen]').setAttribute('r',20*caliber);
      find('[data-airway-area]').textContent=width+'% width · '+Math.round(100*caliber*caliber)+'% open area';
      detail?.setCaliber(caliber);
    }
    caliberSlider.oninput=()=>{
      caliber=Number(caliberSlider.value)/100;
      showCaliber();
      if(featureId!=='airway')selectFeature('airway');
      else draw();
    };
    function updateGuide(force=false) {
      if(!journey)return;
      const s=journey.state(),local=s.index>4,activePart=local?detail?.describe().find(p=>p.id===featureId):null;
      const upper=upperView(),landmark=upper&&upperById[featureId];
      const key=[s.id,s.segment,selected,featureId,isolate,opacity,gasMode,sceneError].join('|');
      if(key===previousReadout&&!force)return;
      previousReadout=key;
      const next=E.stages[s.index+1];
      airLevel.value=String(s.index);
      find('[data-airway-source]').textContent=local?'Magnified cutaway':'Reference anatomy';
      title.textContent=upper?'Larynx and trachea':local?s.stage.label:(E.bySource[selected]?.label||names[selected]||s.stage.label);
      task.textContent=upper?'Choose a landmark to bring it into view. Select Full view to see how the pieces fit.':stageHelp[s.stage.id];
      note.textContent=sceneError||landmark?.tip||activePart?.tip||(upper?'The atlas shows the supporting cartilages. Vocal folds and swallowing motion are omitted.':local?s.stage.observe:wholeTip());
      find('[data-airway-gases]').hidden=s.index<11;
      find('.airway-caliber').hidden=s.index!==6&&s.index!==7;
      if(s.index===6||s.index===7)showCaliber();
      find('[data-breath-layers]').hidden=local;
      find('[data-breath-select]').closest('label').hidden=upper;
      find('[data-breath-lung-toggle]').hidden=upper;
      find('[data-breath-mode]').value=local?s.index>=11?'alveolar':'detail':'whole';
      find('[data-breath-gas]').value=gasMode;
      find('.gas-oxygen').hidden=gasMode==='carbon';
      find('.gas-carbon').hidden=gasMode==='oxygen';
      find('[data-breath-lung-toggle]').setAttribute('aria-pressed',String(opacity==='ghost'));
      find('[data-breath-lung-toggle]').textContent=opacity==='ghost'?'Show solid lungs':'See through lungs';
      find('[data-breath-isolate]').setAttribute('aria-pressed',String(isolate));
      find('[data-breath-isolate]').textContent=isolate?'Show all':'Isolate';
      setControlValue('[data-breath-context]',opacity);
      const branch=s.index===0&&selectedBranch();
      follow.textContent=branch?'Follow the '+names[selected].toLowerCase()+' →':next?'Next · '+next.label+' →':'Return to whole lungs';
      find('[data-explorer-quick-stage]').textContent=(s.index+1)+' of 13';
      find('[data-explorer-quick-back]').disabled=s.index===0;
      find('[data-explorer-quick-next]').disabled=!next;
      const entries=upper?upperLandmarks:local?detail?.describe()||[]:[];
      // Retain the activated button and its keyboard focus when only selection changes.
      if(features.dataset.stage!==s.stage.id||features.children.length!==entries.length) {
        features.replaceChildren();features.dataset.stage=s.stage.id;
        for(const entry of entries) {
          const btn=document.createElement('button');
          btn.type='button';btn.dataset.airwayFeature=entry.id;btn.textContent=entry.label;
          btn.onclick=()=>selectFeature(entry.id);
          features.append(btn);
        }
      }
      features.hidden=!entries.length;
      for(const b of features.children)b.setAttribute('aria-pressed',String(featureId===b.dataset.airwayFeature));
      guide.dataset.airwayStage=s.stage.id;
      const coach=find('[data-airway-coach]');
      if(coach.dataset.lesson!==s.stage.id){
        coach.dataset.lesson=s.stage.id;
        window.LessonAudio?.mount(coach,s.index===0?'lungs':s.stage.id);
      }
    }
    function selectFeature(id,hit){
      if(upperView()){viewLandmark(id);return;}
      if(!detail?.choose(id,hit))return;
      // Named controls reveal the side that contains the chosen surface.
      // Direct taps retain the learner's own rotation.
      if(!hit){
        const i=journey.state().index;
        if(i===11){
          yaw=id==='capillaries'?Math.PI-.31:0;
          pitch=id==='capillaries'?.12:0;
        }else if(i>=5&&i<=7){
          const exterior=id==='cartilage'||id==='muscle';
          yaw=exterior?Math.PI-.33:0;
          pitch=exterior?.1:0;
        }
      }
      featureId=id;updateGuide();draw();
    }
    const airwayMesh=dynamic.find(d=>d.mesh.name==='airways').mesh;
    const highlightGeometry=new Geometry();highlightGeometry.setAttribute('position',airwayMesh.geometry.attributes.position);highlightGeometry.setAttribute('normal',airwayMesh.geometry.attributes.normal);
    const sourceHighlight=new T.Mesh(highlightGeometry,new T.MeshStandardMaterial({color:0xfba344,emissive:0x7a3b08,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,roughness:.65,side:T.DoubleSide}));sourceHighlight.name='airway-source-highlight';sourceHighlight.userData.layer='airways';sourceHighlight.visible=false;gross.add(sourceHighlight);
    function highlight(sourceName){const p=parts[sourceName];if(p){if(sourceHighlight.userData.sourceName!==sourceName)highlightGeometry.setIndex(Array.from(airwayMesh.geometry.index.array.slice(p.indexStart,p.indexStart+p.indexCount)));anchors[sourceName]=p.center;sourceHighlight.userData.sourceName=sourceName;sourceHighlight.visible=true;}else{sourceHighlight.userData.sourceName=null;sourceHighlight.visible=false;}}
    function selectedMesh(mesh){if(mesh.name==='airway-source-highlight')return true;return mesh.name===selected||(selected==='rightlung'&&mesh.name.startsWith('right-'))||(selected==='leftlung'&&mesh.name.startsWith('left-'));}
    function visibility(){
      find('[data-breath-label-toggle]').setAttribute('aria-pressed',String(layers.labels));
      const upper=upperView(),focus=upper&&supporting.has(featureId);
      for(const o of gross.children){
        const active=selectedMesh(o),layer=o.userData.layer;
        const support=o.userData.support;
        if(support){
          const chosen=upper&&support===featureId;
          o.visible=layers.airways&&(upper||support==='rings'&&lastExplorerIndex===0)&&
            (!isolate||chosen||!upper&&selected==='airways');
          const fade=upper&&!chosen&&(focus||featureId==='carina');
          o.material.emissive.set(chosen?0x703412:0);
          o.material.transparent=!!fade;o.material.opacity=fade?.15:1;o.material.depthWrite=!fade;
          continue;
        }
        o.visible=layers[layer]!==false&&(!isolate||active);
        if(layer==='flow')o.visible=o.visible&&!upper&&Math.abs(lastState?.flow||0)>.001;
        if(!o.material||o===sourceHighlight)continue;
        o.material.emissive?.set(active?0x401809:0);
        const fade=layer==='lungs'&&opacity==='ghost'||upper&&layer==='airways'&&(focus||featureId==='carina'),rib=layer==='ribs'&&!active;
        o.material.transparent=fade||rib;
        o.material.depthWrite=!o.material.transparent;
        o.material.opacity=fade?(active?.28:.135):rib?.33:1;
        if(opacity==='cutaway'&&layer==='lungs'&&o.name.startsWith('left-'))o.visible=false;
      }
      const source=upper&&featureId==='carina'?'VH_F_carina':mode==='whole'?selected:journey.state().origin.sourceName;
      highlight(source);
      // In the overview the orange overlay would sit outside the atlas
      // cartilage. Leave it on for the isolated tube and the carina.
      const showBranch=!upper||isolate||featureId==='carina';
      sourceHighlight.visible=!!parts[source]&&!focus&&showBranch&&(mode!=='whole'||layers.airways);
      detail?.setIsolated(isolate);
      if(lastState&&mode!=='whole')detail?.sync(lastState,{gasMode,showFlow:layers.flow});
      updateGuide();draw();
    }
    const fullChange=()=>{host.querySelector('[data-exit-breath-fullscreen]').hidden=!document.fullscreenElement;resize();};
    document.addEventListener('fullscreenchange',fullChange);host.querySelector('[data-exit-breath-fullscreen]').onclick=()=>document.exitFullscreen?.();
    const label=host.querySelector('[data-breath-label]'),line=host.querySelector('[data-breath-line]'),dot=host.querySelector('[data-breath-dot]');
    function layout(){
      const w=box.clientWidth,h=box.clientHeight,overlay=find('.sim-breath-overlay'),side=find('.sim-breath-side');
      overlay.setAttribute('viewBox',`0 0 ${w} ${h}`);
      overlay.style.height=h+'px';
      side.style.top=Math.max(0,h-26)+'px';
      // Caption wrapping and gas controls change the viewport height. Anchor
      // the camera tools to the drawing rather than the toolbar underneath.
      const tools=find('.airway-graphics-controls');
      const top=Math.max(0,h-tools.offsetHeight-13)+'px';
      if(tools.style.top!==top)tools.style.top=top;
      const pocket=lastExplorerIndex===11,branch=lastExplorerIndex>=5&&lastExplorerIndex<=7;
      side.hidden=mode!=='whole'&&!pocket&&!branch;
      const direction=Math.cos(yaw);
      if(pocket||branch){
        side.textContent=direction>.32?(pocket?'Inside the alveolus':'Inside the airway'):
          direction<-.32?(pocket?'Capillary side':'Outer wall'):'Edge of the cutaway';
      }else{
        side.textContent=direction>.65?'Patient R  ·  Front  ·  Patient L':direction<-.65?'Patient L  ·  Back  ·  Patient R':'Side view';
      }
      find('[data-breath-gross-orientation]').hidden=mode!=='whole';
      const upper=upperView()&&upperById[featureId];
      let point=upper&&supporting.get(featureId)?.anchor||upper&&featureId==='carina'&&parts.VH_F_carina.center||anchors[selected]||anchors.rightlung;
      if(lastState)point=selected==='diaphragm'?M.diaphragmDeform(point,lastState.excursion):selected==='ribs'?M.ribDeform(point,lastState.excursion):M.deform(point,lastState.excursion);
      if(mode!=='whole'&&detail)point=detail.anchor();
      const p=new T.Vector3(...point).project(camera),x=(p.x+1)*w/2,y=(1-p.y)*h/2;
      const text=upper&&featureId!=='windpipe'?upper.label:mode!=='whole'?features.querySelector('[aria-pressed="true"]')?.textContent||journey.state().stage.label:
        E.bySource[selected]?.label||names[selected]||selected.replaceAll('-',' ');
      if(label.textContent!==text)label.textContent=text;
      label.style.left='12px';label.style.top='12px';label.style.maxWidth=Math.max(80,w-(insetRendered?Math.min(142,Math.floor(w*.3))+30:24))+'px';
      const visible=layers.labels&&p.z<1&&p.z>-1&&x>=0&&x<=w&&y>=0&&y<=h;
      label.hidden=!visible;line.style.display=dot.style.display=visible?'':'none';
      line.setAttribute('x1',Math.min(w-12,12+label.offsetWidth/2));line.setAttribute('y1',12+label.offsetHeight);line.setAttribute('x2',x);line.setAttribute('y2',y);dot.setAttribute('cx',x);dot.setAttribute('cy',y);
      host.dataset.anchor=JSON.stringify(point);host.dataset.projectedAnchor=JSON.stringify([x,y]);
    }
    // Only synchronous work is batched. A returned promise keeps no lease;
    // its later continuations draw normally, including cancellation/errors.
    function batchDraw(work){
      let value,error,failed=false;drawBatchDepth++;try{value=work();}catch(e){failed=true;error=e;}
      finally{drawBatchDepth--;if(!drawBatchDepth&&drawPending){
        drawPending=false;try{draw();}catch(e){if(!failed){failed=true;error=e;}}
      }}
      if(failed)throw error;return value;
    }
    function draw(){
      if(disposed||suspended)return;
      if(drawBatchDepth){drawPending=true;return;}
      const local=mode!=='whole',grossOverview=!local&&!journey?.state().index;
      const aim=!local&&!grossOverview&&lastState?M.deform(target,lastState.excursion):target;
      // Fit the windpipe and diaphragm through a full breath. Keep the lens
      // fixed within each breath so expansion never looks like camera zoom.
      const fov=grossOverview?34.5+Math.max(0,(lastState?.delivered??.5)-.5)*6:38;
      const actual=2*Math.atan(Math.tan(fov*Math.PI/360)/Math.min(1,camera.aspect))*180/Math.PI;
      if(camera.fov!==actual){camera.fov=actual;camera.updateProjectionMatrix();}
      camera.position.set(aim[0]+Math.sin(yaw)*Math.cos(pitch)*distance,aim[1]+Math.sin(pitch)*distance,aim[2]+Math.cos(yaw)*Math.cos(pitch)*distance);
      camera.lookAt(...aim);camera.updateMatrixWorld();renderer.render(scene,camera);
      let triangles=renderer.info.render.triangles,calls=renderer.info.render.calls;
      const textSize=parseFloat(getComputedStyle(label).fontSize),inset=local&&!isolate&&box.clientWidth>=560&&textSize<25;
      insetRendered=inset;
      const originCaption=find('[data-explorer-inset-label]');
      originCaption.hidden=!local;
      if(local) {
        const s=journey.state();
        const caption='From the '+s.origin.label.toLowerCase()+' · '+s.lobe.replace('-',' ')+' lobe'+(inset?' · source location in inset':' · magnified teaching view');
        if(originCaption.textContent!==caption)originCaption.textContent=caption;
      }
      if(inset){
        const lungMaterials=gross.children.filter(o=>o.userData.layer==='lungs').map(o=>[o.material,o.material.transparent,o.material.opacity,o.material.depthWrite]);
        for(const [material]of lungMaterials){material.transparent=true;material.opacity=.16;material.depthWrite=false;}
        const w=canvas.width,h=canvas.height,size=Math.min(126,Math.floor(w*.25));
        gross.visible=true;detailGroup.visible=false;
        renderer.setScissorTest(true);renderer.setScissor(w-size-6,h-size-10,size,size);renderer.setViewport(w-size-6,h-size-10,size,size);
        renderer.render(scene,insetCamera);
        for(const [material,transparent,alpha,depthWrite]of lungMaterials){
          material.transparent=transparent;material.opacity=alpha;material.depthWrite=depthWrite;
        }
        triangles+=renderer.info.render.triangles;calls+=renderer.info.render.calls;
        renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);gross.visible=false;detailGroup.visible=true;
      }
      layout();host.dataset.cameraDistance=String(distance);host.dataset.triangles=String(triangles);host.dataset.drawCalls=String(calls);host.dataset.explorerDetailLoaded=String(!!detail);}
    function focusTo(point,range,animate=true,ctx=null){cancelAnimationFrame(focusAnimation);focusAnimation=0;if(disposed||suspended||(ctx&&!ctx.isCurrent()))return;const from=target.slice(),startDistance=distance,start=performance.now();if(!animate||matchMedia('(prefers-reduced-motion:reduce)').matches){target=point.slice();distance=range;draw();return;}function tick(now){focusAnimation=0;if(disposed||suspended||(ctx&&!ctx.isCurrent()))return;const f=Math.min(1,(now-start)/350),u=f*f*(3-2*f);target=from.map((x,i)=>x+(point[i]-x)*u);distance=startDistance+(range-startDistance)*u;draw();if(f<1)focusAnimation=requestAnimationFrame(tick);}focusAnimation=requestAnimationFrame(tick);}
    function resize(){
      if(disposed||suspended)return;
      const w=box.clientWidth;
      if(!w)return;
      const h=box.clientHeight;
      if(!h)return;
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw();
    }
    let lastExcursion=null;
    function sync(s){
      if(disposed||suspended)return;
      if(initialSync){originalSelection=selected;initialSync=false;}
      lastState=s;
      if(s.excursion!==lastExcursion){
        for(const d of dynamic){
          const g=d.mesh.geometry,pos=g.attributes.position.array;
          if(!d.delta)d.delta=M.motionOffsets(d.rest,d.diaphragm?M.diaphragmDeform:d.rib?M.ribDeform:M.deform);
          for(let i=0;i<pos.length;i++)pos[i]=d.rest[i]+d.delta[i]*s.excursion;
          g.attributes.position.needsUpdate=true;
          g.computeVertexNormals();g.computeBoundingSphere();
        }
        lastExcursion=s.excursion;
      }
      flowTip.rotation.z=s.flow>=0?Math.PI:0;
      flowTip.position.set(-.07,s.flow>=0?1.42:2.28,s.flow>=0?.76:1.08);
      flowTip.visible=airflow.visible=layers.flow&&!isolate&&!upperView()&&Math.abs(s.flow)>.001;
      if(mode!=='whole')detail?.sync(s,{gasMode,showFlow:layers.flow});
      host.dataset.excursion=String(s.excursion);host.dataset.motionTime=String(s.seconds);
      const status=mode==='alveolar'?
        'Cyan O₂ diffuses air → blood. Gold CO₂ blood → air. Each gas moves down its own partial-pressure gradient. Blood cells travel along the vessel. The wall thickness and rates are exaggerated for visibility.':
        mode==='detail'?'Air moves along the passage on inspiration and reverses on expiration. Follow the airway to see diffusion across a wall.':
        'The lung bases move farther than the tips. '+(s.parameters.ventilation==='positive'?'Positive pressure displaces the diaphragm in this comparison.':'During quiet inspiration the diaphragm contracts and descends. It relaxes and rises during expiration.');
      const statusNode=find('[data-breath-status]');
      if(statusNode.textContent!==status)statusNode.textContent=status;
      const scrub=find('[data-breath-scrub]');scrub.max=s.period;scrub.value=s.seconds;
      const time=(s.inspiration?'Inhale':'Exhale')+' · '+s.seconds.toFixed(1)+' s';
      if(find('[data-breath-time]').textContent!==time){
        find('[data-breath-time]').textContent=time;
        scrub.setAttribute('aria-valuetext',time+' of '+s.period.toFixed(1)+' s');
      }
      const play=find('[data-breath-play]'),playLabel=controls.playing?.()?'Pause':'Play breath';
      if(play.textContent!==playLabel)play.textContent=playLabel;
      draw();
    }
    function selectStructure(id){
      if(E.bySource[id]){journey.go(E.bySource[id].id);return;}
      const map={trachea:'airways',rightbronchus:'airways',leftbronchus:'airways',lobar:'airways'};
      if(journey?.state().index>0)journey.go('whole');
      selected=map[id]||id;
      if(!anchors[selected])selected='rightlung';
      const branch=selectedBranch();
      if(branch&&journey){
        const route=journey.preferBranch(branch.id);
        host.dataset.explorerSide=route.side;host.dataset.explorerLobe=route.lobe;
      }
      const group=selected==='airways'?'airways':['ribs','diaphragm'].includes(selected)?selected:'lungs';
      if(!layers[group]){layers[group]=true;find('[data-layer3d="'+group+'"]').checked=true;}
      if(group==='lungs'&&(opacity==='ghost'||(opacity==='cutaway'&&selected.startsWith('left'))))opacity='solid';
      find('[data-breath-select]').value=selected;
      visibility();
    }
    async function setMode(value){
      if(value==='alveolar'){journey?.go('membrane');return;}journey?.go('whole');
    }
    let journeyContext=null;
    function journeyGo(id,ctx){const prior=journeyContext;journeyContext=ctx;try{return journey.go(id);}finally{journeyContext=prior;}}
    async function applyJourney(s,ctx){
      if(disposed||suspended||(ctx&&!ctx.isCurrent()))return;
      if(s.index>0&&lastExplorerIndex===0&&!originalLocked){
        Object.assign(originalCamera,{yaw,pitch,distance,target:target.slice()});
        originalSelection=selected;originalLocked=true;priorContext=opacity;
      }
      const oldIndex=lastExplorerIndex;
      if(s.index!==oldIndex){isolate=false;caliber=1;}
      lastExplorerIndex=s.index;
      const token=++transitionToken;
      featureId=null;sceneError='';if(s.index<11)gasMode='both';
      host.dataset.explorerStage=s.stage.id;host.dataset.explorerSource=s.sourceId||'';
      host.dataset.explorerSide=s.side;host.dataset.explorerLobe=s.lobe;
      if(s.index<=4){
        mode='whole';gross.visible=true;detailGroup.visible=false;
        selected=s.sourceId||originalSelection;
        if(s.index>0){
          opacity='ghost';layers.airways=true;
          find('[data-layer3d="airways"]').checked=true;
        }
        highlight(selected);
        setControlValue('[data-breath-select]',selected);
        if(s.index===0){
          yaw=originalCamera.yaw;pitch=originalCamera.pitch;opacity=priorContext;
          selected=originalSelection;highlight(null);originalLocked=false;
          focusTo(originalCamera.target,originalCamera.distance,false,ctx);
        }else{
          if(oldIndex>4){yaw=originalCamera.yaw;pitch=originalCamera.pitch;}
          const part=parts[s.sourceId],size=part?Math.max(...part.bounds[1].map((v,i)=>v-part.bounds[0][i])):1;
          if(upperView()){featureId='windpipe';yaw=pitch=0;focusTo(upperAim,4.45,true,ctx);}
          else focusTo(part?.center||[0,0,0],Math.max(.65,size*2.25),true,ctx);
        }
        visibility();return;
      }
      selected=s.origin.sourceName;highlight(selected);
      if(!detailPromise) {
        find('[data-breath-status]').textContent='Preparing the magnified cutaway…';
        detailPromise=load('explorer-detail.js',()=>window.RespiratoryExplorerDetail);
      }
      try{await detailPromise;}catch(e){
        detailPromise=null;
        if(!disposed&&token===transitionToken){
          sceneError='The magnified model could not load. Use the text route below or try this level again.';
          updateGuide(true);
        }
        return;
      }
      if(disposed||suspended||token!==transitionToken||(ctx&&!ctx.isCurrent()))return;
      if(!detail)detail=RespiratoryExplorerDetail.create(T,detailGroup);
      mode=s.index>=11?'alveolar':'detail';
      detail.build(s.stage.id);detail.choose(null);detail.setIsolated(isolate);
      gross.visible=false;detailGroup.visible=true;
      // Each cutaway has its own frame. Open it facing the learner even if
      // the parent segment was turned away from the camera.
      yaw=pitch=0;
      updateGuide(true);
      const center=s.index===12?[0,-.78,.1]:[0,0,0];
      batchDraw(()=>{
        focusTo(center,s.index===12?2.4:4.6,false,ctx);
        if(lastState)sync(lastState);
      });
    }
    journey=E.mount(find('[data-explorer-host]'),{onChange:s=>applyJourney(s,journeyContext),onReset:()=>resetOriginal()});
    const step=direction=>{
      if(direction>0&&journey.state().index===12)journey.go('whole');
      else find(direction>0?'[data-explorer-next]':'[data-explorer-back]').click();
    };
    find('[data-explorer-quick-back]').onclick=()=>step(-1);
    find('[data-explorer-quick-next]').onclick=()=>step(1);
    follow.onclick=()=>{
      const branch=journey.state().index===0&&selectedBranch();
      if(branch)journey.go(branch.id);else step(1);
    };
    airLevel.onchange=()=>journey.go(journey.state().path[+airLevel.value]);
    function resetOriginal(){
      ++transitionToken;lastExplorerIndex=0;originalLocked=false;cancelAnimationFrame(focusAnimation);
      yaw=originalCamera.yaw;pitch=originalCamera.pitch;target=originalCamera.target.slice();
      distance=originalCamera.distance;selected=originalSelection;mode='whole';
      gross.visible=true;detailGroup.visible=false;isolate=false;opacity='solid';priorContext='solid';
      for(const k in layers)layers[k]=k!=='ribs';
      host.querySelectorAll('[data-layer3d]').forEach(e=>e.checked=layers[e.dataset.layer3d]);
      setControlValue('[data-breath-mode]','whole');setControlValue('[data-breath-select]',selected);
      highlight(null);visibility();if(lastState)sync(lastState);
    }
    find('[data-breath-context]').onchange=e=>{opacity=e.target.value;isolate=false;visibility();};
    find('[data-breath-lung-toggle]').onclick=()=>{isolate=false;opacity=opacity==='ghost'?'solid':'ghost';visibility();};
    find('[data-breath-isolate]').onclick=()=>{isolate=!isolate;visibility();};
    find('[data-breath-gas]').onchange=e=>{gasMode=e.target.value;visibility();};
    find('[data-breath-label-toggle]').onclick=()=>{layers.labels=!layers.labels;visibility();};
    host.querySelector('[data-breath-mode]').onchange=e=>setMode(e.target.value);
    host.querySelector('[data-breath-select]').onchange=e=>{selectStructure(e.target.value);if(E.bySource[e.target.value])return;onSelect?.(selected.includes('lung')?selected:selected.startsWith('right')?'rightlung':selected.startsWith('left')?'leftlung':selected==='airways'?'trachea':selected);};
    host.querySelectorAll('[data-layer3d]').forEach(e=>e.onchange=()=>{layers[e.dataset.layer3d]=e.checked;visibility();});
    host.querySelectorAll('[data-breath-view]').forEach(b=>b.onclick=()=>{yaw={front:0,side:Math.PI/2,back:Math.PI,oblique:Math.PI/4}[b.dataset.breathView];pitch=0;draw();});
    function reset(){if(journey.state().index===0){yaw=pitch=0;target=originalCamera.target.slice();distance=9.5;draw();}else{yaw=pitch=0;applyJourney(journey.state());}}host.querySelector('[data-breath-reset]').onclick=reset;
    host.querySelectorAll('[data-breath-zoom]').forEach(b=>b.onclick=()=>{distance=Math.max(.3,Math.min(14,distance+ +b.dataset.breathZoom*(distance<2?.2:1)));draw();});
    host.querySelector('[data-breath-fullscreen]').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else if(viewport.requestFullscreen)await viewport.requestFullscreen();else host.querySelector('[data-breath-status]').textContent='Fullscreen unavailable in this browser. Use landscape and zoom controls.';};
    find('[data-breath-play]').onclick=()=>{controls.toggle?.();find('[data-breath-play]').textContent=controls.playing?.()?'Pause':'Play breath';};
    host.querySelector('[data-breath-scrub]').oninput=e=>controls.scrub?.(+e.target.value);
    const pointers=new Map();let pinch=null,down=null;
    find('[data-breath-touch]').onclick=e=>{
      touch=!touch;pointers.clear();pinch=null;down=null;
      canvas.style.touchAction=touch?'none':'pan-y';
      e.target.textContent=touch?'Allow scrolling':'Rotate by touch';
      e.target.setAttribute('aria-pressed',String(touch));
    };
    // Hit test the actual deformed triangles. The ray and working vectors are
    // reused across faces so a finger tap does not allocate per vertex.
    function pick(e){
      const rect=canvas.getBoundingClientRect();
      const nx=(e.clientX-rect.left)/rect.width*2-1,ny=1-(e.clientY-rect.top)/rect.height*2;
      if(insetRendered&&nx>.52&&ny>.46&&e.clientY-rect.top<136){journey.go(journey.state().segment);return;}
      const from=camera.position,dir=new T.Vector3(nx,ny,.5).unproject(camera).sub(from).normalize();
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
      const p=new T.Vector3(),q=new T.Vector3(),origin=new T.Vector3();
      let nearest=null,face=-1,depth=Infinity;
      const local=mode!=='whole';
      const meshes=local?detail.surfaces():isolate&&parts[selected]&&!supporting.has(featureId)?[sourceHighlight]:pickable;
      for(const mesh of meshes){
        if(!mesh.visible||(opacity==='ghost'&&mesh.userData.layer==='lungs'&&!isolate))continue;
        const pos=mesh.geometry.attributes.position,idx=mesh.geometry.index.array;
        for(let k=0;k<idx.length;k+=3){
          a.fromBufferAttribute(pos,idx[k]);b.fromBufferAttribute(pos,idx[k+1]);c.fromBufferAttribute(pos,idx[k+2]);
          if(local){a.applyMatrix4(mesh.matrixWorld);b.applyMatrix4(mesh.matrixWorld);c.applyMatrix4(mesh.matrixWorld);}
          b.sub(a);c.sub(a);p.crossVectors(dir,c);
          const det=b.dot(p);
          if(Math.abs(det)<1e-11)continue;
          const u=origin.subVectors(from,a).dot(p)/det;
          if(u<0||u>1)continue;
          const v=dir.dot(q.crossVectors(origin,b))/det;
          if(v<0||u+v>1)continue;
          const z=c.dot(q)/det;
          if(z>.01&&z<depth){depth=z;nearest=mesh;face=k;}
        }
      }
      if(!nearest)return;
      if(local){
        const id=nearest.userData.feature;
        if(journey.state().stage.id==='sacs'&&id==='pockets'){journey.go('alveoli');return;}
        const hit=nearest.worldToLocal(from.clone().addScaledVector(dir,depth));
        selectFeature(id,hit);return;
      }
      if(nearest.userData.support){
        if(!upperView())journey.go('trachea');
        viewLandmark(nearest.userData.support);return;
      }
      const source=nearest===sourceHighlight?selected:nearest.name==='airways'?
        (metadata.parts.find(part=>face>=part.indexStart&&face<part.indexStart+part.indexCount)?.sourceName||'airways'):nearest.name;
      const n=E.bySource[source];
      if(n)journey.go(n.id);
      else if(source==='VH_F_carina'){journey.go('trachea');viewLandmark('carina');}
      else selectStructure(source);
      onSelect?.(n?n.side==='left'?'leftbronchus':n.side==='right'?'rightbronchus':'trachea':
        source.startsWith('right')?'rightlung':source.startsWith('left')?'leftlung':source==='diaphragm'?'diaphragm':'trachea');
    }
    canvas.onpointerdown=e=>{
      if(e.button!==0)return;
      pointers.set(e.pointerId,[e.clientX,e.clientY]);
      down=pointers.size===1?[e.pointerId,e.clientX,e.clientY]:null;
      pinch=null;
      if(e.pointerType!=='touch'||touch)canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
      if(!pointers.has(e.pointerId))return;
      const old=pointers.get(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
      if(down&&Math.hypot(e.clientX-down[1],e.clientY-down[2])>7)down=null;
      if(e.pointerType==='touch'&&!touch)return;
      if(pointers.size===1){
        if(down)return;
        yaw-=(e.clientX-old[0])*.008;pitch=Math.max(-1,Math.min(1,pitch+(e.clientY-old[1])*.008));
      }else{
        const [a,b]=[...pointers.values()],n=Math.hypot(a[0]-b[0],a[1]-b[1]);
        if(pinch&&n>0)distance=Math.max(.3,Math.min(14,distance*pinch/n));pinch=n;
      }
      draw();
    };
    canvas.onpointerup=e=>{
      if(down&&down[0]===e.pointerId&&Math.hypot(e.clientX-down[1],e.clientY-down[2])<=7)pick(e);
      pointers.delete(e.pointerId);pinch=null;down=null;
    };
    canvas.onpointercancel=canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);pinch=null;down=null;};
    canvas.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home'].includes(e.key))return;e.preventDefault();if(e.key==='Home')return reset();if(e.key==='ArrowLeft')yaw-=.12;if(e.key==='ArrowRight')yaw+=.12;if(e.key==='ArrowUp')pitch=Math.min(1,pitch+.1);if(e.key==='ArrowDown')pitch=Math.max(-1,pitch-.1);if(e.key==='+')distance=Math.max(.3,distance*.9);if(e.key==='-')distance=Math.min(14,distance*1.1);draw();};
    const observer=new ResizeObserver(resize);observer.observe(box);
    function suspend(){if(disposed)return false;if(suspended)return true;suspended=true;++transitionToken;cancelAnimationFrame(focusAnimation);focusAnimation=0;observer.disconnect();return true;}
    function resume(){if(disposed)return false;if(!suspended)return true;suspended=false;observer.observe(box);resize();return true;}
    function dispose(){if(disposed)return;disposed=true;suspended=false;++transitionToken;cancelAnimationFrame(focusAnimation);focusAnimation=0;let error;const clean=fn=>{try{fn();}catch(e){error=error||e;}};clean(()=>detail?.dispose());clean(()=>journey?.dispose());clean(()=>observer.disconnect());clean(()=>document.removeEventListener('fullscreenchange',fullChange));scene.traverse(o=>{clean(()=>o.geometry?.dispose());clean(()=>o.material?.dispose());});clean(()=>renderer.dispose());clean(()=>renderer.forceContextLoss());if(host.__respiratorySceneOwner===owner){delete host.__respiratorySceneOwner;clean(()=>host.replaceChildren());}if(error){cleanupError=error.message||String(error);throw error;}}
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(disposed)return;try{dispose();}catch(e){cleanupError=e.message||String(e);}const message='Moving graphics became unavailable; use complete 2D/text fallback.'+(cleanupError?' Resource cleanup: '+cleanupError:'');try{onFailure(message);}catch(e){cleanupError=cleanupError||e.message||String(e);host.dataset.cleanupError=cleanupError;}});
    host.dataset.ready='true';host.dataset.dynamic='true';visibility();resize();
    function snapshot(){return {version:1,camera:{yaw,pitch,distance,target:target.slice()},selected,mode,isolate,opacity,priorContext,featureId,gasMode,caliber,layers:{...layers},journey:{id:journey.state().id,segment:journey.state().segment},originalCamera:{...originalCamera,target:originalCamera.target.slice()},originalSelection,originalLocked,lastExplorerIndex};}
    async function restoreSnapshot(saved,ctx){
      if(!saved||disposed||suspended||(ctx&&!ctx.isCurrent()))return;
      if(saved.journey?.segment)journeyGo(saved.journey.segment,ctx);
      if(saved.journey?.id)journeyGo(saved.journey.id,ctx);
      await applyJourney(journey.state(),ctx);if(disposed||suspended||(ctx&&!ctx.isCurrent()))return;
      ++transitionToken;
      // A course link specifies a level but has no camera to restore.
      // Allow its focus transition to finish in that case.
      if(saved.camera){cancelAnimationFrame(focusAnimation);focusAnimation=0;}
      const c=saved.camera;if(c&&[c.yaw,c.pitch,c.distance,...(c.target||[])].every(Number.isFinite)&&c.target?.length===3){yaw=c.yaw;pitch=c.pitch;distance=Math.max(.3,Math.min(14,c.distance));target=c.target.slice();}
      if(saved.originalCamera?.target?.length===3)Object.assign(originalCamera,saved.originalCamera,{target:saved.originalCamera.target.slice()});
      if(saved.originalSelection)originalSelection=saved.originalSelection;
      if(typeof saved.originalLocked==='boolean')originalLocked=saved.originalLocked;
      lastExplorerIndex=journey.state().index;
      if(saved.selected&&anchors[saved.selected])selected=saved.selected;
      isolate=!!saved.isolate;opacity=['solid','ghost','cutaway'].includes(saved.opacity)?saved.opacity:(lastExplorerIndex>0&&lastExplorerIndex<5?'ghost':'solid');
      priorContext=['solid','ghost','cutaway'].includes(saved.priorContext)?saved.priorContext:'solid';
      if(['oxygen','carbon','both'].includes(saved.gasMode))gasMode=saved.gasMode;
      caliber=Number.isFinite(saved.caliber)?Math.min(1,Math.max(.5,saved.caliber)):1;
      if([6,7].includes(lastExplorerIndex))showCaliber();
      if(saved.featureId&&(upperView()?upperById[saved.featureId]:detail?.choose(saved.featureId)))featureId=saved.featureId;
      if(upperView()&&!saved.camera&&featureId)viewLandmark(featureId);
      if(saved.layers)for(const k in layers)if(typeof saved.layers[k]==='boolean')layers[k]=saved.layers[k];
      host.querySelectorAll('[data-layer3d]').forEach(e=>e.checked=layers[e.dataset.layer3d]);
      setControlValue('[data-breath-context]',opacity);host.querySelector('[data-breath-select]').value=selected;
      visibility();if(lastState)sync(lastState);
    }
    async function applyGuidedScene(spec,ctx){
      const current=()=>!disposed&&!suspended&&(!ctx||ctx.isCurrent());if(!current())return false;
      let preparation;batchDraw(()=>{
        if(spec.segment){if(!E.bySource[spec.segment]&&!E.nodes.some(n=>n.id===spec.segment))throw Error('Unknown guided airway source.');journeyGo(spec.segment,ctx);}
        if(spec.stage){if(!E.stages.some(s=>s.id===spec.stage))throw Error('Unknown guided airway stage.');journeyGo(spec.stage,ctx);}
        preparation=applyJourney(journey.state(),ctx);
      });
      await preparation;if(!current())return false;
      return batchDraw(()=>{
      ++transitionToken;cancelAnimationFrame(focusAnimation);const s=journey.state(),part=parts[s.sourceId];
      // These are the existing stage framing rules, applied without a competing
      // camera animation. The source coordinates and microscopic scale stay put.
      yaw=spec.preset==='oblique'?.45:spec.preset==='back'?Math.PI:0;pitch=0;
      if(s.index===0){target=[0,-.27,0];distance=9.5;Object.assign(originalCamera,{yaw:0,pitch:0,distance:9.5,target:target.slice()});}
      else if(upperView()){target=upperAim.slice();distance=4.45;}
      else if(s.index<=4){target=part?.center?.slice()||[0,0,0];distance=Math.max(.65,part?Math.max(...part.bounds[1].map((v,i)=>v-part.bounds[0][i]))*2.25:2.25);}
      else{target=s.index===12?[0,-.78,.1]:[0,0,0];distance=s.index===12?2.4:4.6;}
      if(spec.camera?.target?.length===3){const c=spec.camera;if([c.yaw,c.pitch,c.distance,...c.target].every(Number.isFinite)){yaw=c.yaw;pitch=c.pitch;distance=Math.max(.3,Math.min(14,c.distance));target=c.target.slice();}}
      isolate=false;caliber=1;if(s.index===6||s.index===7)showCaliber();opacity=s.index>0&&s.index<=4?'ghost':'solid';for(const k in layers)layers[k]=k!=='ribs';host.querySelectorAll('[data-layer3d]').forEach(e=>e.checked=layers[e.dataset.layer3d]);setControlValue('[data-breath-context]',opacity);
      // Only whole-lung scenes select a gross part. A segment or a cutaway
      // already owns its focus and must not be replaced by a jump to the lungs.
      if(spec.selected&&s.index===0)selectStructure(spec.selected);
      visibility();if(lastState)sync(lastState);return true;
      });
    }
    return {applyGuidedScene,batchDraw,sync,dispose,suspend,resume,isUsable:()=>!disposed&&host.__respiratorySceneOwner===owner&&canvas.isConnected&&!renderer.getContext().isContextLost(),selectStructure,refreshLayout:resize,setMode,snapshot,restoreSnapshot,goExplorer:id=>journey.go(id),inspect:()=>({selected,mode,lifecycle:{disposed,suspended,cleanupError,focusAnimationPending:!!focusAnimation},explorer:{...journey.state(),stage:journey.state().stage.id,route:journey.state().path,parentAnchor:parts[journey.state().origin.sourceName]?.center,sourceBoundary:journey.state().provenance,detailLoaded:!!detail,detailBudget:detail?.inspect(),landmark:upperView()?featureId:null,visibleCartilages:[...supporting].filter(([,item])=>item.mesh.visible).map(([id])=>id),sourceHighlight:{sourceName:sourceHighlight.userData.sourceName,visible:sourceHighlight.visible,indexCount:highlightGeometry.index?.count||0,rendered:sourceHighlight.visible&&(mode==='whole'?gross.visible:insetRendered)},insetRendered,isolate,originalCamera:{...originalCamera,selected:originalSelection}},excursion:lastState?.excursion,vertices:dynamic.map(d=>{const ids=[0];let low=0,high=0;for(let i=0;i<d.rest.length;i+=3){if(d.rest[i+1]<d.rest[low+1])low=i;if(d.rest[i+1]>d.rest[high+1])high=i;}ids.push(low,high,Math.floor(d.rest.length/6)*3);return {name:d.mesh.name,rest:ids.flatMap(i=>Array.from(d.rest.slice(i,i+3))),current:ids.flatMap(i=>Array.from(d.mesh.geometry.attributes.position.array.slice(i,i+3)))};}),anchors,camera:{yaw,pitch,distance,target:target.slice()}})};
  }
};
