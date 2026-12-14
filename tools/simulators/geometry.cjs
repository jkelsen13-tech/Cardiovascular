/* Challenge the same anatomy and rib tubes that ship in the breathing scene. */
'use strict';
const A=require('node:assert/strict'),M=require('../../respiratory-study/mechanics.js');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
global.window=global;require('../../respiratory-study/assets/breathing-data.js');
const context=vm.createContext({window:{},console,AbortController,URL,TextDecoder,TextEncoder});
vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../../ecg-study/vendor/three-gltf.min.js'),'utf8'),context);
const T=context.EcgThree;
function decode(data,Type){
  const buf=Buffer.from(data,'base64');return new Type(buf.buffer,buf.byteOffset,buf.length/4);
}
const lobes=RespiratoryTeachingData.filter(d=>d.id!=='airways').map(d=>{
  const rest=decode(d.positions,Float32Array);
  return {id:d.id,rest,positions:rest.slice(),indices:decode(d.indices,Uint32Array),offset:M.motionOffsets(rest,M.deform)};
});
const ribs=[];
for(const side of [-1,1])for(let i=0;i<9;i++){
  const arc=M.ribArc(side,i);
  const curve=new T.CatmullRomCurve3(arc.points.map(p=>new T.Vector3(...p)));
  const tube=new T.TubeGeometry(curve,40,arc.radius,6,false);
  ribs.push(tube.attributes.position.array.slice());tube.dispose();
}
const pad=.01;
function buildRibBands(excursion){
  // Every quad between two consecutive rings is inside this bounding box.
  const bins=new Map();
  for(const rib of ribs){
    const moved=[];
    for(let i=0;i<rib.length;i+=3)moved.push(M.ribDeform(rib.subarray(i,i+3),excursion));
    for(let k=0;k<40;k++){
      const points=moved.slice(k*7,k*7+14);
      const lo=[0,1,2].map(i=>Math.min(...points.map(p=>p[i]))-pad);
      const hi=[0,1,2].map(i=>Math.max(...points.map(p=>p[i]))+pad);
      const center=lo.map((x,i)=>(x+hi[i])/2);
      const nx=center[0]/4.4,nz=center[2]/2;
      const dot=Math.min(...points.map(p=>nx*p[0]+nz*p[2]))-pad*Math.hypot(nx,nz);
      for(let y=Math.floor(lo[1]*10);y<=Math.floor(hi[1]*10);y++){
        if(!bins.has(y))bins.set(y,[]);
        bins.get(y).push({lo,hi,nx,nz,dot});
      }
    }
  }
  return bins;
}
function checkRibs({id,positions:p,indices:index},bins,excursion){
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
    const y0=Math.min(p[a+1],p[b+1],p[c+1]),y1=Math.max(p[a+1],p[b+1],p[c+1]);
    const x0=Math.min(p[a],p[b],p[c]),x1=Math.max(p[a],p[b],p[c]);
    const z0=Math.min(p[a+2],p[b+2],p[c+2]),z1=Math.max(p[a+2],p[b+2],p[c+2]);
    for(let y=Math.floor(y0*10);y<=Math.floor(y1*10);y++){
      const list=bins.get(y);if(!list)continue;
      for(const {lo,hi,nx,nz,dot} of list){
        if(x0>hi[0]||x1<lo[0]||z0>hi[2]||z1<lo[2]||y0>hi[1]||y1<lo[1])continue;
        // When boxes overlap, check a tangential separating plane instead.
        const outer=Math.max(nx*p[a]+nz*p[a+2],nx*p[b]+nz*p[b+2],nx*p[c]+nz*p[c+2]);
        A.ok(outer<dot,'Rib clearance at '+id+' face '+i/3+', excursion '+excursion+' L');
      }
    }
  }
}
let minGap=Infinity,maxEnvelope=0;
const [w,d]=M.diaphragmRadii;
for(let step=0;step<=20;step++){
  const excursion=step/10,a=excursion/.5,bins=buildRibBands(excursion);
  const height=(x,z)=>M.diaphragmDeform([x,M.diaphragmY(x,z),z],excursion)[1];
  // A sharp fold in the middle can pass all clearance checks.
  const h=.0001;
  for(const z of [-.2,0,.2]){
    const slopeChange=(height(h,z)-2*height(0,z)+height(-h,z))/h;
    A.ok(Math.abs(slopeChange)<.002,'continuous sheet across the central tendon');
  }
  for(const side of [-1,1])A.ok(height(side*.91,0)-height(side*w,0)>.12,'no inversion of either dome');
  for(const lobe of lobes){
    const {rest,positions,offset}=lobe;
    for(let i=0;i<rest.length;i+=3){
      const [x,y,z]=M.deform(rest.subarray(i,i+3),excursion);
      for(let j=i;j<i+3;j++)positions[j]=rest[j]+offset[j]*excursion;
      A.ok(Math.max(Math.abs(x-positions[i]),Math.abs(y-positions[i+1]),Math.abs(z-positions[i+2]))<.000001);
      const rx=x/(1+.14*a),rz=z/(1+.17*a);
      if(Math.hypot(rx/w,rz/d)<=1)minGap=Math.min(minGap,y-height(rx,rz));
      let restY=y;for(let n=0;n<6;n++)restY=y-.035*a*Math.max(0,Math.min(1,(1.6-restY)/3.2));
      const f=Math.max(0,Math.min(1,(1.6-restY)/3.2));
      maxEnvelope=Math.max(maxEnvelope,(x/(2.4*(1+.14*a*f*f)))**2+(z/(1.65*(1+.17*a*f*f)))**2);
    }
    checkRibs(lobe,bins,excursion);
  }
}
A.ok(minGap>.3,`lung/diaphragm clearance ${minGap}`);A.ok(maxEnvelope<.8,`rib envelope margin ${maxEnvelope}`);
const extreme=M.build({rate:6,target:1,resistance:1,compliance:.2,mode:'effort'}).at(0).delivered;A.ok(extreme<=2&&extreme>1.99);
console.log(`PASS geometry: all selected lung vertices and all 18 rib tubes at 21 excursions through 2 L; diaphragm clearance ≥${minGap.toFixed(4)} scene units, no dome inversion, outer rib envelope ratio ≤${maxEnvelope.toFixed(4)}; full allowed fixed-effort delivery covered.`);
