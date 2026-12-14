/* Pure scene tests, using the same small THREE bundle as the browser. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx=vm.createContext({window:{},console,AbortController,URL,TextDecoder,TextEncoder});
const read=p=>fs.readFileSync(path.resolve(__dirname,'../..',p),'utf8');
vm.runInContext(read('ecg-study/vendor/three-gltf.min.js'),ctx);
vm.runInContext(read('respiratory-study/explorer-detail.js'),ctx);
const T=ctx.EcgThree,parent=new T.Group(),M=require('../../respiratory-study/mechanics.js');
const model=M.build(M.defaults);
const cut=ctx.window.RespiratoryExplorerDetail.create(T,parent);
const features={
  smaller:'cartilage',bronchioles:'muscle',terminal:'muscle',respiratory:'pockets',
  ducts:'pockets',sacs:'capillaries',alveoli:'septum',membrane:'basement'
};
// A closed surface may still double back and cross itself at a fork.
// Test wall edges against triangle interiors. Index the edges by height
// to avoid the full triangle-by-triangle comparison on every slider step.
function checkWallIntersections(g,stage) {
  const pos=g.attributes.position,indices=g.index.array;
  const points=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i));
  const bins=new Map(),faces=[];
  const bin=y=>Math.floor(y*10);
  for(let i=0;i<indices.length;i+=3) {
    const a=points[indices[i]],b=points[indices[i+1]],c=points[indices[i+2]];
    faces.push([a,b,c]);
    for(const [d,e] of [[a,b],[b,c],[c,a]]) {
      const edge={d,e,x0:Math.min(d.x,e.x),x1:Math.max(d.x,e.x),
        z0:Math.min(d.z,e.z),z1:Math.max(d.z,e.z)};
      for(let k=bin(Math.min(d.y,e.y));k<=bin(Math.max(d.y,e.y));k++){
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(edge);
      }
    }
  }
  const direction=new T.Vector3(),h=new T.Vector3(),q=new T.Vector3();
  const s=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),eps=.00001;
  for(const [a,b,c] of faces){
    const x0=Math.min(a.x,b.x,c.x),x1=Math.max(a.x,b.x,c.x);
    const z0=Math.min(a.z,b.z,c.z),z1=Math.max(a.z,b.z,c.z);
    const lo=bin(Math.min(a.y,b.y,c.y)),hi=bin(Math.max(a.y,b.y,c.y));
    u.subVectors(b,a);v.subVectors(c,a);
    for(let k=lo;k<=hi;k++)for(const edge of bins.get(k)||[]){
      if(edge.x0>x1||edge.x1<x0||edge.z0>z1||edge.z1<z0)continue;
      const {d,e}=edge;
      if(k>lo&&bin(Math.min(d.y,e.y))<k)continue;
      direction.subVectors(e,d);h.crossVectors(direction,v);
      const det=u.dot(h);
      if(Math.abs(det)<1e-11)continue;
      s.subVectors(d,a);
      const i=s.dot(h)/det;
      if(i<=eps||i>=1-eps)continue;
      q.crossVectors(s,u);
      const j=direction.dot(q)/det;
      if(j<=eps||i+j>=1-eps)continue;
      const t=v.dot(q)/det;
      assert.ok(t<=eps||t>=1-eps,stage+' intersecting airway wall');
    }
  }
}
// The wall is authored in separate color strips. Weld only for the test,
// then require one connected surface with exactly two faces per edge.
function checkJunctions(cut,stage){
  const g=cut.surfaces().find(m=>m.name==='airway').geometry;
  checkWallIntersections(g,stage+' at '+cut.inspect().caliber);
  const position=g.attributes.position,ids=new Map(),index=[],parent=[],edges=new Map();
  const round=x=>Math.round(x*1e5);
  for(let i=0;i<position.count;i++){
    const key=[position.getX(i),position.getY(i),position.getZ(i)].map(round).join(',');
    if(!ids.has(key)){parent.push(ids.size);ids.set(key,ids.size);}
    index.push(ids.get(key));
  }
  const find=i=>parent[i]===i?i:parent[i]=find(parent[i]);
  const a=g.index.array;
  for(let i=0;i<a.length;i+=3)for(let j=0;j<3;j++){
    const p=index[a[i+j]],q=index[a[i+(j+1)%3]];
    assert.notEqual(p,q,stage+' collapsed wall edge');
    const id=Math.min(p,q)*ids.size+Math.max(p,q);
    edges.set(id,(edges.get(id)||0)+1);
    parent[find(p)]=find(q);
  }
  const open=[...edges.values()].filter(count=>count!==2);
  assert.equal(open.length,0,stage+' unmatched edges');
  assert.equal(new Set(parent.map(find)).size,1,stage+' disconnected branches');
  assert.equal(ids.size-edges.size+a.length/3,2,stage+' unsealed wall or internal partition');
}
let last=null;
for(const [stage,feature] of Object.entries(features)){
  cut.build(stage);
  const state=cut.inspect();
  console.log(stage,state.triangles+' triangles',state.meshes+' meshes');
  assert.ok(state.features.includes(feature));
  assert.equal(state.features.includes('cartilage'),stage==='smaller');
  assert.equal(state.features.includes('pockets'),['respiratory','ducts','sacs'].includes(stage));
  assert.ok(state.triangles>250);
  if(!['alveoli','membrane'].includes(stage)){
    assert.equal(state.diffusionParticles,0);
    assert.ok(state.bulkFlowParticles>0);
    assert.ok(state.triangles<5000,'Exceeded distal scene budget at '+stage);
  }else{
    assert.ok(state.diffusionParticles>0);
    assert.ok(state.redCells>0);
    if(stage==='membrane')assert.equal(state.bulkFlowParticles,0);
  }
  assert.notEqual(state.triangles,last);
  last=state.triangles;
  for(const m of cut.root.children){
    for(const attr of Object.values(m.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite),stage+' '+m.name);
    assert.ok(m.geometry.index.array.every(i=>i<m.geometry.attributes.position.count));
  }
  for(const seconds of [0,.5,2,3.9,5]){
    cut.sync(model.at(seconds));
    for(const m of cut.root.children)assert.ok(m.matrixWorld.elements.every(Number.isFinite),stage+' transform');
    assert.ok(cut.anchor().every(Number.isFinite));
  }
  cut.sync(model.at(.5),{gasMode:'oxygen'});
  assert.ok(!cut.root.children.some(o=>o.name==='CO₂'&&o.visible));
  if(['smaller','bronchioles','terminal'].includes(stage))checkJunctions(cut,stage);
  if(feature==='muscle') {
    for(let width=95;width>50;width-=5){
      cut.setCaliber(width/100);checkJunctions(cut,stage);
    }
    cut.setCaliber(1);
    const records=cut.surfaces().map(mesh=>mesh.geometry.attributes.position.array.slice());
    cut.setCaliber(.50);assert.equal(cut.inspect().caliber,.50);checkJunctions(cut,stage);
    cut.surfaces().forEach((mesh,i)=>{
      assert.notDeepEqual(mesh.geometry.attributes.position.array,records[i]);
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    });
    cut.setCaliber(1);
    cut.surfaces().forEach((mesh,i)=>assert.deepEqual(mesh.geometry.attributes.position.array,records[i]));
    cut.setCaliber(.5);
  }else assert.equal(cut.inspect().caliber,1);
  for(const m of cut.surfaces()){
    const pos=m.geometry.attributes.position;
    assert.ok(cut.choose(m.name));
    const target=new T.Vector3(...cut.anchor()).applyMatrix4(cut.root.matrixWorld.clone().invert());
    let shortest=Infinity;
    const v=new T.Vector3();
    for(let i=0;i<pos.count;i++)shortest=Math.min(shortest,v.fromBufferAttribute(pos,i).distanceTo(target));
    const lumen=m.name==='airway'&&['smaller','bronchioles','terminal'].includes(stage);
    if(lumen||m.name==='airspace'||m.name==='blood'){
      assert.ok(shortest>.045,stage+' leader should be inside the cavity');
      if(lumen){
        assert.ok(Math.abs(target.x)<.11&&target.y>.5&&target.y<1.1&&Math.abs(target.z)<.18);
      }else if(m.name==='airspace'){
        assert.ok(target.distanceTo(new T.Vector3(0,-.14,0))<.01);
      }else{
        assert.ok(target.y<-.9&&target.y>-1.2&&Math.abs(target.z-.06)<.01);
      }
    }else assert.ok(shortest<1e-6,stage+' '+m.name+' leader missed its surface');
  }
  assert.ok(cut.choose(feature));
  assert.equal(cut.inspect().selected,feature);
  cut.setIsolated(true);cut.setIsolated(false);
  assert.equal(cut.surfaces().length,state.features.length);
}
cut.dispose();
assert.equal(parent.children.length,0);
console.log('Distal cutaway geometry, animation, features and disposal passed.');
