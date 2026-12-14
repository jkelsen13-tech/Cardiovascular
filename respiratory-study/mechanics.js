/* Independently authored linear single-compartment teaching model; no patient predictions. */
(function(root){
  'use strict';
  const defaults={rate:12,target:0.5,resistance:2,compliance:0.1,mode:'target',ventilation:'spontaneous'};
  function parameters(p={}) {
    const x={...defaults,...p};
    for(const [k,min,max] of [['rate',6,30],['target',.2,1],['resistance',1,20],['compliance',.04,.2]])
      if(!Number.isFinite(x[k])||x[k]<min||x[k]>max)throw Error('Invalid '+k);
    if(!['target','effort'].includes(x.mode)||!['spontaneous','positive'].includes(x.ventilation))throw Error('Invalid mode');
    return x;
  }
  function constantStep(volume,drive,dt,R,C) {
    if(dt<0||R<=0||C<=0)throw Error('Invalid integration parameters');
    return C*drive+(volume-C*drive)*Math.exp(-dt/(R*C));
  }
  function build(input={},maxStep=1/240) {
    const p=parameters(input),period=60/p.rate,Ti=.4*period,R=p.resistance,C=p.compliance;
    if(!(maxStep>0&&maxStep<=.05))throw Error('Invalid timestep');
    // Separate uniform grids meet the drive-release boundary exactly.
    const ni=Math.ceil(Ti/maxStep),ne=Math.ceil((period-Ti)/maxStep);
    const times=Array.from({length:ni+1},(_,i)=>i*Ti/ni).concat(Array.from({length:ne},(_,i)=>Ti+(i+1)*(period-Ti)/ne));
    const drive=t=>t<Ti?1:0;
    let v=0;
    for(let i=1;i<times.length;i++)v=constantStep(v,drive((times[i-1]+times[i])/2),times[i]-times[i-1],R,C);
    const initial=v/(1-Math.exp(-period/(R*C))),unit=[initial];v=initial;
    for(let i=1;i<times.length;i++){v=constantStep(v,drive((times[i-1]+times[i])/2),times[i]-times[i-1],R,C);unit.push(v);}
    const low=Math.min(...unit),high=Math.max(...unit);
    // Fixed effort is set by depth only, never silently recalibrated after R/C changes.
    const amplitude=p.mode==='target'?p.target/(high-low):5*(p.target/.5);
    const volumes=unit.map(x=>x*amplitude),minimum=low*amplitude,maximum=high*amplitude;
    function at(seconds) {
      if(!Number.isFinite(seconds))throw Error('Invalid time');
      const t=seconds===period?period:((seconds%period)+period)%period;
      let lo=0,hi=times.length-1;
      while(hi-lo>1){const mid=(lo+hi)>>1;if(times[mid]<=t)lo=mid;else hi=mid;}
      const d=amplitude*drive(t),v=constantStep(volumes[lo],amplitude*drive((times[lo]+times[hi])/2),t-times[lo],R,C);
      const airway=p.ventilation==='positive'?d:0,pleural=-5-(p.ventilation==='spontaneous'?d:0),alveolar=pleural+5+v/C;
      const flow=(airway-alveolar)/R;
      return {seconds:t,period,inspiration:t<Ti,phase:t<Ti?'Inspiration':'Quiet expiration',volume:v,flow,drive:d,airway,pleural,alveolar,transpulmonary:alveolar-pleural,transrespiratory:airway,delivered:maximum-minimum,minimum,maximum,excursion:Math.max(0,v-minimum),amplitude,parameters:p};
    }
    return {parameters:p,period,Ti,times,volumes,minimum,maximum,amplitude,at};
  }
  // Shared continuous cage; the carina/root and upper trachea are pinned.
  function deform(point,excursion) {
    const [x,y,z]=point,a=Math.max(0,excursion/.5);
    const inferior=Math.max(0,Math.min(1,(1.6-y)/3.2));
    const radial=Math.min(1,Math.abs(x)/.9),rootPin=Math.min(1,Math.hypot(x,y-.65,z)/.75);
    const w=inferior*inferior*rootPin;
    return [x*(1+.13*a*w),y-.42*a*w,z*(1+.16*a*w)+.025*a*w*radial];
  }
  function ribDeform([x,y,z],excursion) {const a=Math.max(0,excursion/.5),f=Math.max(0,Math.min(1,(1.6-y)/3.2));return [x*(1+.14*a*f*f),y+.035*a*f,z*(1+.17*a*f*f)];}
  function diaphragmDeform([x,y,z],excursion) {
    const a=Math.max(0,excursion/.5);
    const radius=Math.min(1,Math.hypot(x/diaphragmRadii[0],z/diaphragmRadii[1]));
    // Ease the descent across the center of the tendon so its normal is continuous.
    const rad=radius<.25?radius*(4*radius)*(2-4*radius):radius;
    return [x*(1+.14*a),y-.48*a*(1-.2*rad),z*(1+.17*a)];
  }
  // The drawing and the clearance checks share these resting coordinates.
  const diaphragmRadii=[1.96,1.27];
  function diaphragmY(x,z) {
    // Join the two domes with a rounded saddle. The slope matches |x|
    // at each edge of this narrow central band and is zero at the midline.
    const lateral=Math.abs(x)<.4 ? .20+x*x/.8:Math.abs(x);
    const dome=Math.exp(-(((lateral-.91)/.88)**2+(z/1.04)**2));
    // The posterior lung bases sit lower than the front in this atlas.
    // Bring the domes toward the basal contour while leaving a display
    // clearance for the entire supported range of the breathing model.
    const crown=Math.exp(-(((lateral-.98)/.8)**2+((z-.118)/.55)**2));
    const tendon=Math.exp(-((x/.87)**2+((z-.20)/.37)**2));
    return -2.09+.47*dome+.12*Math.exp(-((x+.95)**2+z*z))-.077*x-.10*z*z+.385*crown+.16*tendon;
  }
  function ribArc(side,index){
    const u=index/8,points=[],width=1.40+.82*Math.sin(.2+u*2.04)+.10*u*u;
    const depth=1.12+.37*Math.sin(u*2.4)+.04*u*u;
    for(let j=0;j<=18;j++){
      const t=j/18,a=.13+t*(2.78-u*.32);
      points.push([side*width*Math.sin(a),1.64-index*.384-.46*t-.12*Math.cos(a*1.3),-depth*Math.cos(a)]);
    }
    return {points,radius:.036+.013*u};
  }
  // For this linear model each vertex has a fixed displacement per litre.
  // Compute the coefficient once. Retain the reference mesh for snapshots.
  function motionOffsets(rest,move){
    const delta=new Float32Array(rest.length);
    for(let i=0;i<rest.length;i+=3){
      const p=move([rest[i],rest[i+1],rest[i+2]],1);
      delta[i]=p[0]-rest[i];delta[i+1]=p[1]-rest[i+1];delta[i+2]=p[2]-rest[i+2];
    }
    return delta;
  }
  const api={diaphragmY,diaphragmRadii,ribArc,motionOffsets,defaults,parameters,constantStep,build,deform,ribDeform,diaphragmDeform};
  root.RespiratoryMechanics=api;
  if(typeof module==='object')module.exports=api;
})(typeof window==='object'?window:globalThis);
