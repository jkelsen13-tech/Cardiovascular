/* Check the moving valve meshes attached to the real HRA model. The existing
   detail tests exercise the separate magnified lesson. Run from the repo root. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const file=p=>fs.readFileSync(path.resolve(__dirname,'../..',p),'utf8');
const ctx=vm.createContext({console,performance,AbortController,URL,TextDecoder,TextEncoder});
vm.runInContext(file('ecg-study/vendor/three-gltf.min.js'),ctx);
vm.runInContext(file('heart-study-v3/vendor/shape-utils.min.js'),ctx);
globalThis.HeartV3ShapeUtils=ctx.HeartV3ShapeUtils;
require('../../heart-study-v3/anatomy.js');
require('../../heart-study-v3/tissue-sections.js');
const atlas=require('../../heart-study-v3/sourced-anatomy.js');
const model=require('../../heart-study-v3/model.js').build({});
const heart=atlas.create(ctx.EcgThree);
const data=file('heart-study-v3/assets/source-geometry.js').trim();
heart.attachSource(JSON.parse(data.slice(data.indexOf('window.HeartV3SourceGeometry=')+'window.HeartV3SourceGeometry='.length,-1)));
heart.setFlowModel(model);
const meshes=[];
heart.group.traverse(o=>{if(o.isMesh)meshes.push(o);});
const leaflets=meshes.filter(m=>m.userData.grid&&m.name.includes(' leaflet '));
const chords=meshes.filter(m=>m.userData.id==='chordae');
const valves=['tricuspid','mitral','pulmonary','aortic'];
assert.equal(leaflets.length,11);
assert.ok(chords.length>0);
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const mid=(m,k)=>{
  const p=m.geometry.attributes.position.array,n=p.length/2;
  return [0,1,2].map(i=>(p[3*k+i]+p[n+3*k+i])/2);
};
const edge=(m,i)=>mid(m,m.userData.grid.rows*(m.userData.grid.cols+1)+i);
const saved=new Map();
let maxGap=0,maxAttachment=0;
for(const phase of ['passive-filling','ejection','isovolumetric-contraction','passive-filling','ejection']){
  const beat=model.samples.find(s=>s.leftPhase===phase&&s.rightPhase===phase);
  assert.ok(beat,phase);
  heart.sync(beat);
  heart.group.updateMatrixWorld(true);
  const report=heart.inspect();
  for(const id of valves){
    const group=leaflets.filter(m=>m.userData.id===id),v=report.valves[id];
    assert.equal(group.length,id==='mitral'?2:3);
    assert.equal(v.open,beat.valves[id].gradient>0);
    maxAttachment=Math.max(maxAttachment,v.representativeAttachmentError);
    for(const [index,m] of group.entries()){
      const g=m.geometry,p=g.attributes.position.array;
      assert.ok(p.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite));
      assert.ok(g.boundingSphere.radius>0);
      const key=m.name+'/'+v.open;
      if(saved.has(key))assert.deepEqual(p,saved.get(key),'Restored valve pose differs for '+m.name);
      else saved.set(key,p.slice());
      const cols=m.userData.grid.cols,other=group[(index+1)%group.length];
      if(!v.open){
        for(let i=group.length===2?0:cols/2;i<=cols;i++){
          maxGap=Math.max(maxGap,distance(edge(m,i),edge(other,cols-i)));
        }
      }
    }
  }
  assert.equal(chords.length,report.sourcePapillaryAttachments.length);
  for(const [i,m] of chords.entries()){
    const {tip,end,valve}=report.sourcePapillaryAttachments[i];
    assert.ok(['tricuspid','mitral'].includes(valve));
    const p=m.geometry.attributes.position;
    for(const [index,target] of [[0,tip],[p.count-1,end]]){
      const world=new ctx.EcgThree.Vector3().fromBufferAttribute(p,index).applyMatrix4(m.matrixWorld).toArray();
      maxAttachment=Math.max(maxAttachment,distance(world,target));
    }
  }
}
assert.equal(saved.size,22);
assert.ok(maxGap<1e-5,'Valve seam separated '+maxGap);
assert.ok(maxAttachment<1e-5,'Valve attachment error '+maxAttachment);
console.log('Valve seams, leaflet poses and AV cords passed.',{maxGap,maxAttachment});

const labelPoses=new Map();
heart.setMode('internal');
for(const id of valves){
  heart.setInspectionValve(id);
  for(const phase of ['passive-filling','ejection']){
    const beat=model.samples.find(s=>s.leftPhase===phase&&s.rightPhase===phase);
    heart.sync(beat);
    const current=[];
    heart.leafletLandmarks(id,(positions,index)=>{
      const m=leaflets.find(l=>l.geometry.attributes.position===positions);
      assert.ok(m&&m.visible&&m.userData.id===id,'Leader must point to the inspected leaflet');
      const {cols,rows}=m.userData.grid,cell=index%((cols+1)*(rows+1));
      assert.ok(cell>cols&&cell<rows*(cols+1),'Leader must target tissue inside the margin');
      current.push(new ctx.EcgThree.Vector3().fromBufferAttribute(positions,index).toArray());
    });
    assert.equal(current.length,id==='mitral'?12:18);
    if(labelPoses.has(id))assert.notDeepEqual(current,labelPoses.get(id),'Landmark should follow the moving leaflet');
    labelPoses.set(id,current);
  }
}
heart.setMode('whole');
for(const id of valves)heart.leafletLandmarks(id,()=>assert.fail('Unexpected close-up label'));
console.log('All four valve labels follow the inspected leaflet surfaces in both poses.');

heart.setMode('four-chamber');
const cuts=[];
heart.group.traverse(m=>{if(m.visible&&m.userData.kind==='source-derived-cut-face')cuts.push(m);});
assert.ok(cuts.length);
const versions=()=>cuts.map(c=>c.geometry.attributes.position.version);
const before=versions();
const blood=()=>heart.inspect().bloodOccupancy.displays.filter(b=>b.visible);
const names=()=>blood().map(b=>b.id).sort();
const chambers=names();
assert.deepEqual(chambers,['la','lv','ra','rv']);
heart.select('la');heart.select('rv');
assert.deepEqual(versions(),before,'A selection should change tint without recutting tissue');
assert.deepEqual(names(),chambers);
heart.hide('ra');assert.equal(names().includes('ra'),false);
heart.restore();assert.deepEqual(names(),chambers);
heart.setBloodView('anatomy');assert.equal(blood().length,0);
heart.setBloodView('transparent');assert.deepEqual(names(),chambers);
assert.ok(blood().every(b=>b.opacity===.27));
heart.sync(model.sample(.02));
assert.notDeepEqual(versions(),before);
heart.setMode('whole');
assert.equal(blood().length,0);
assert.ok(cuts.every(c=>!c.visible));
heart.setMode('ghost');
for(const [id,edgeId,parts] of [
  ['svc','systemicReturn',['svc','ivc']],['vein','pulmonaryReturn',['vein']],
  ['pa','pulmonaryBed',['pa']],['aorta','systemic',['aorta']]
]){
  heart.setTraceStep({structure:id,structures:parts,edgeId});
  for(const part of parts){
    const vessels=meshes.filter(m=>m.userData.source&&m.userData.id===part);
    assert.ok(vessels.length,'Missing vessel '+part);
    assert.ok(vessels.every(m=>m.visible&&!m.material.transparent&&m.material.opacity===1),'Vessel obscured '+part);
  }
  assert.ok(leaflets.every(m=>!m.visible));
  assert.ok(chords.every(m=>!m.visible));
  assert.ok(meshes.filter(m=>m.userData.source&&m.userData.id==='rv').every(m=>m.material.transparent));
  if(id==='pa'||id==='aorta')assert.ok(heart.inspect().flowPaths.some(f=>f.modelEdgeId===edgeId&&f.visible));
}
heart.setTraceStep(null);
assert.ok(leaflets.some(m=>m.visible));
heart.dispose();
console.log('Flow lesson preserves named vessels, blood paths and restores internal landmarks.');
console.log('Section cache, blood visibility, display switches and return to the whole heart passed.');
