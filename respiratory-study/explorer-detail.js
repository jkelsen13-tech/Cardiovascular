/* Authored, magnified teaching cutaways. The selected HRA bronchus is a
   location reference only. No microscopic anatomy is inferred from a mesh.
   Morphology notes and sources are in STUDY-LAB.md. */
window.RespiratoryExplorerDetail = {
  create(T, parent) {
    'use strict';
    const root = new T.Group();
    root.name = 'instructional-airway-detail';
    parent.add(root);
    const probe = new T.SphereGeometry(1,3,2);
    const Attribute = probe.attributes.position.constructor;
    const Geometry = Object.getPrototypeOf(T.SphereGeometry.prototype).constructor;
    probe.dispose();
    const PI = Math.PI, turn = 2 * PI;
    const vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
    const curve = points => new T.CatmullRomCurve3(points.map(p => vec(...p)));
    const mix = (a,b,f) => a+(b-a)*f;
    const flow = [], cells = [], gases = [], parts = new Map();
    let stage, isolated=false, selected=null, gasMode='both', showFlow=true, caliber=1;

    // One indexed batch per teachable feature, even for a whole capillary bed.
    // Optional per-vertex tint makes the depth of an opening readable at rest.
    const swatch = new T.MeshBasicMaterial();
    const palette = new Map();
    function color(hex) {
      if (!palette.has(hex)) palette.set(hex, swatch.color.set(hex).clone());
      return palette.get(hex);
    }
    function feature(id,label,tip,at,optional=false) {
      const entry = {id,label,tip,anchor:vec(...at),optional,pos:[],idx:[],tint:[],mesh:null};
      parts.set(id,entry);
      return entry;
    }
    function surface(part,uCount,vCount,fn) {
      const base = part.pos.length/3, width = uCount+1;
      for(let j=0;j<=vCount;j++) for(let i=0;i<=uCount;i++) {
        const [p,hex,value=1] = fn(i/uCount,j/vCount);
        const c = color(hex);
        part.pos.push(p.x,p.y,p.z);
        if(p.tight){
          if(!part.tight)part.tight=[];
          part.tight.push(p.tight.x,p.tight.y,p.tight.z);
        }
        part.tint.push(c.r*value,c.g*value,c.b*value);
        if(i&&j) {
          const k = base+j*width+i;
          part.idx.push(k-width-1,k-1,k,k-width-1,k,k-width);
        }
      }
    }
    function commit() {
      for(const part of parts.values()) {
        if(!part.idx.length) continue;
        const g = new Geometry();
        g.setAttribute('position',new Attribute(new Float32Array(part.pos),3));
        g.setAttribute('color',new Attribute(new Float32Array(part.tint),3));
        g.setIndex(part.idx);
        g.computeVertexNormals();
        g.computeBoundingSphere();
        const mat = new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.72});
        const mesh = new T.Mesh(g,mat);
        mesh.name = part.id;
        mesh.userData.feature = part.id;
        root.add(mesh);
        part.mesh=mesh;
        // Surface labels land on a real vertex, including when the
        // mesh deforms. Air and blood spaces have an interior point.
        const pos=g.attributes.position;
        const v=vec();let distance=Infinity;
        for(let i=0;i<pos.count;i++){
          const d=v.fromBufferAttribute(pos,i).distanceToSquared(part.anchor);
          if(d<distance){distance=d;part.anchorIndex=i;}
        }
        if(part.tight){
          part.wide=g.attributes.position.array.slice();
          part.tight=new Float32Array(part.tight);
        }
        part.pos=part.idx=part.tint=null;
      }
    }
    // Frames are stable for the paths used here, which run across the section.
    function frame(c,t) {
      const p=c.getPoint(t), tangent=c.getTangent(t);
      const right=vec(-tangent.y,tangent.x,0).normalize();
      const face=tangent.clone().cross(right).normalize();
      return (a,r) => p.clone().addScaledVector(right,Math.sin(a)*r).addScaledVector(face,Math.cos(a)*r);
    }
    function vessel(part,points,radius,hex,n=10,sides=5) {
      const path=curve(points), frames=Array.from({length:n+1},(_,i)=>frame(path,i/n));
      surface(part,sides,n,(s,t)=>[
        frames[Math.round(t*n)](turn*s,radius*(1+.08*Math.sin(t*11))),
        typeof hex==='function'?hex(t):hex
      ]);
    }
    function particle(list,name,r,hex,path,index,count) {
      const mesh=new T.Mesh(new T.SphereGeometry(r,6,4),new T.MeshBasicMaterial({color:hex}));
      mesh.name=name;
      list.push({mesh,path,index,count});
      root.add(mesh);
      return mesh;
    }
    function air(points,count=4,r=.035) {
      const path=curve(points);
      for(let i=0;i<count;i++) particle(flow,'moving air',r,0x6af4ed,path,i,count);
    }

    // The opening faces the viewer. Its inner and outer layers and the
    // two cut edges form a C. Cap only actual inlets and outlets.
    function wallStrip(wall,n,steps,at,style,start,end) {
      surface(wall,n,steps,(s,t)=>[at(s,t,1),0xda8a75,.94+.04*Math.sin(8*PI*t)]);
      surface(wall,n,steps,(s,t)=>[at(s,t,0),style==='duct'?0xc17b78:0xb75a57,
        1.12-.43*Math.sin(PI*s)+.09*Math.cos(10*PI*s+2*t)]);
      for(const s of [0,1]) surface(wall,2,steps,(v,t)=>[
        at(s,t,v),v<.5?0xffc5a2:0xe3987c
      ]);
      for(const t of [0,1]) if(t?end:start) surface(wall,n,2,(s,v)=>[at(s,t,v),0xf6bd98]);
    }

    // At a fork each daughter inherits half the parent wall. Their two
    // medial halves share a single curved seam running from the back of
    // the parent lumen to the tip of the intervening ridge. This leaves
    // one connected air passage, including with the muscle contracted.
    function joinFork(wall,n,style,parent,side,child,heading) {
      const {axis,center,reach,section}=parent;
      const across=vec(-axis.y,axis.x,0).normalize().multiplyScalar(side);
      const ridge=(u,v,tight)=>{
        const back=section(.5,v);
        const point=tight?back.tight:back;
        const r=reach*(tight?mix(.38,.76,v):mix(.76,1,v));
        const tip=center.clone().addScaledVector(axis,1.07*r);
        const p=point.clone().lerp(tip,Math.sin(u*PI/2));
        p.z=mix(point.z,tip.z+.55*r,u*u);
        return p;
      };
      function bridge(s,t,v) {
        const inner=(2*s-1)*side;
        const a=section(s,v),b=child(s,0,v);
        function connect(tight) {
          const p=inner>0?ridge(inner,v,tight):tight?a.tight:a;
          const q=tight?b.tight:b;
          // Along the ridge the two daughter walls share a seam. Match
          // that seam linearly so the surface cannot fold back across
          // itself. Blend toward the branch tangents at the cut edges.
          const blend=inner*inner;
          const length=p.distanceTo(q)*blend;
          const from=inner>0?across:axis;
          const k=1-t;
          return p.clone().lerp(q,mix(t,t*t*(3-2*t),blend))
            .addScaledVector(from,length*t*k*k*.87)
            .addScaledVector(heading,-length*t*t*k*.87);
        }
        const p=connect(false);
        if(style==='muscle')p.tight=connect(true);
        return p;
      }
      wallStrip(wall,n,3,bridge,style,false,false);
    }

    // A bronchiole has muscle and no cartilage plates. Author both
    // endpoints around each branch's centerline so its outer wall moves
    // less than the lumen when its muscle tightens.
    function airway(wall,coat,points,r0,r1,steps,style,open=.94,links={}) {
      const path=curve(points), frames=Array.from({length:steps+1},(_,i)=>frame(path,i/steps));
      const radius=t=>mix(r0,r1,t)*(1+.024*Math.sin(12*t));
      // Point into the air passage, away from the cut mucosal edge.
      if(links.split&&!links.from)wall.interior=path.getPoint(.5);
      const thickness=style==='duct'?.14:.24;
      const n=style==='small'?10:12;
      const at=(s,t,v)=>{
        const ring=frames[Math.round(t*steps)],angle=open+(turn-2*open)*s;
        const inside=1-thickness+.032*Math.cos(10*PI*s+t*2);
        const p=ring(angle,radius(t)*mix(inside,1,v));
        if(style==='muscle')p.tight=ring(angle,radius(t)*mix(.5*inside,.76,v));
        return p;
      };
      if(links.from)joinFork(wall,n,style,links.from,links.side,at,path.getTangent(0));
      wallStrip(wall,n,steps,at,style,!links.from,!links.split);
      if(links.split) {
        const center=vec(...links.split);
        links.axis=vec().subVectors(center,path.getPoint(1)).normalize();
        links.section=(s,v)=>at(s,1,v);
        links.center=center;
      }
      if(!coat)return;
      const plate=style==='small';
      const count=plate?(r0>.22?5:3):r0>.18?6:4;
      for(let i=0;i<count;i++) {
        const t0=(i+.17)/count;
        // Partial cartilage plates versus oblique smooth muscle bands.
        const a=plate?(i%2===0?.004:.44):.004, length=plate?.55:.992;
        surface(coat,plate?7:9,2,(s,v)=>{
          const t=t0+(v*(plate?.55:.32)+.12*Math.sin(s*5+i)+.11*s)/count;
          const f=frame(path,Math.min(1,t));
          const r=radius(t)*(.98+(plate?.19:.13)*Math.sin(v*PI));
          const angle=open+(turn-2*open)*(a+s*length),p=f(angle,r);
          if(!plate)p.tight=f(angle,.76*r);
          return [p,plate?0xffdfad:0xaa4041,.9+.12*Math.sin(PI*s)];
        });
      }
      return links;
    }

    // An open alveolar recess along an airway, with a thin rolled rim.
    function recess(part,x,y,z,r,tilt,turnY,segments=11) {
      const at=(a,t)=>{
        const width=r*(.85+.16*Math.sin(a*3+tilt))*t;
        const u=Math.cos(a)*width, v=Math.sin(a)*r*t;
        const w=(-.95+.93*t*t+.2*Math.sin(t*PI))*r;
        return vec(x+u*Math.cos(tilt)+w*Math.sin(tilt),y+v+turnY*w,
          z-u*Math.sin(tilt)+w*Math.cos(tilt)-turnY*v);
      };
      surface(part,segments,5,(s,t)=>{
        const shade=.46+.64*t;
        return [at(s*turn,t),t>=.99?0xffc6a7:0xd68782,shade];
      });
      surface(part,segments,2,(s,t)=>{
        const p=at(s*turn,1-.17*t);
        p.z+=r*(.07*Math.sin(t*PI)-t*.12);
        return [p,0xffcfaa];
      });
    }
    function bronchi() {
      const small=stage==='smaller',terminal=stage==='terminal';
      const wall=feature('airway','Airway lumen',terminal?
        'This last conducting branch has a continuous wall. All the air still moves through the lumen.':
        'The open channel is the lumen. Drag the breath slider to see bulk air change direction.',[0,.67,0]);
      const coat=small?
        feature('cartilage','Cartilage plates','Pale plates support this bronchus. Choose Airway lumen to look back inside. Will the next airway still have plates?',[-.04,.87,-.34]):
        feature('muscle','Smooth muscle','Bands of muscle wrap around the airway. Try changing the opening width to see the effect from inside.',[.01,.84,terminal?-.4:-.25]);
      const style=small?'small':'muscle';
      if(terminal) {
        const trunk=[[-.16,1.26,-.16],[-.08,.76,-.14],[.018,.34,-.02],[0,.104,0]];
        const root=airway(wall,coat,trunk,.32,.26,11,style,.94,{split:[0,-.11,0],reach:.21});
        air([...trunk,root.split],5,.042);
        for(const side of [-1,1]) {
          const branch=[[.287*side,-.411,.014],[.53*side,-.71,.114],[.80*side,-1.15,.24]];
          airway(wall,coat,branch,.21,.18,8,style,.94,{from:root,side});
          air([root.split,...branch],4);
        }
      } else {
        const width=small?.265:.18;
        const trunk=[[-.15,1.28,-.16],[-.064,.98,-.10],[0,.663,0]];
        const root=airway(wall,coat,trunk,width,width*.88,6,style,.94,
          {split:[0,.46,0],reach:width*.72});
        air([...trunk,root.split],4);
        for(const side of [-1,1]) {
          const y=side<0?-.266:-.16;
          const fork=[[.266*side,.209,.051],[.37*side,.127+y*.33,.062],[.464*side,y+.149,.03]];
          const junction=airway(wall,coat,fork,width*.72,width*.58,4,style,.94,
            {from:root,side,split:[.545*side,y,.03],reach:width*.46});
          air([root.split,...fork,junction.split],3,.027);
          for(const outer of [false,true]) {
            const path=outer?
              [[.818*side,y-.205,-.017],[1.038*side,y-.38,-.12],[1.24*side,-.81+side*.08,-.20]]:
              [[.537*side,y-.315,.091],[.458*side,y-.606,.16],[.36*side,-1.19+side*.08,.28]];
            airway(wall,coat,path,width*.46,width*.31,4,style,.94,{from:junction,side:outer?side:-side});
            air([junction.split,...path],3,.021);
          }
        }
      }
    }
    function transitional() {
      const duct=stage==='ducts';
      const wall=feature('airway',duct?'Alveolar duct':'Respiratory bronchiole',duct?
        'This passage is lined almost entirely by the mouths of alveoli. Follow it to a shared end space.':
        'This is the first part of the respiratory zone. Short stretches of bronchiolar wall remain between alveoli.',[.01,.8,-.12]);
      const pockets=feature('pockets',duct?'Alveolar openings':'First alveoli',duct?
        'Many alveoli open along this passage. The ridges are edges of adjoining walls.':
        'These scattered gas-exchange pockets interrupt a once continuous wall. Compare the terminal bronchiole.',[.51,duct?.53:.2,.1]);
      const count=duct?5:2;
      const path=duct?[[.06,1.27,0],[-.12,.69,.02],[0,.1,0],[.1,-.54,.07],[-.07,-1.25,0]]:
        [[-.13,1.27,0],[.02,.56,.02],[0,-.05,.04],[.14,-.64,.05],[.04,-1.22,.04]];
      const coat=duct?null:feature('muscle','Remaining muscle','Muscle still wraps the bronchiolar stretches between alveolar openings.',[-.28,.88,.12]);
      airway(wall,coat,path,duct?.35:.31,duct?.32:.23,15,duct?'duct':'muscle',1.08);
      for(const sign of [-1,1]) for(let j=0;j<count;j++) {
        const y=(duct?1.02:.31)-j*(duct?.46:.78)+sign*.06;
        const x=(duct?.51:.45)*sign+.09*Math.sin(-3*y);
        recess(pockets,x,y,.14,.31+.025*Math.sin(j+sign),-sign*.44,.08*sign);
      }
      air(path,7,.041);
    }
    // Adjacent alveoli share edges. Clip an irregular disc by the bisectors
    // of a small set of sites to get the polygons of a single cut surface.
    function polygons(sites) {
      const outer=Array.from({length:26},(_,i)=>{
        const a=i*turn/26;
        return [1.17*Math.cos(a)*(1+.045*Math.sin(a*5)),.97*Math.sin(a)-.25];
      });
      return sites.map(site=>{
        let cell=outer;
        for(const other of sites) {
          if(other===site)continue;
          const d=p=>(p[0]-(other[0]+site[0])*.5)*(other[0]-site[0])+
            (p[1]-(other[1]+site[1])*.5)*(other[1]-site[1]);
          const next=[];
          for(let i=0;i<cell.length;i++) {
            const a=cell[i],b=cell[(i+1)%cell.length],u=d(a),v=d(b);
            if(u<=0)next.push(a);
            if((u>0)!==(v>0))next.push([mix(a[0],b[0],u/(u-v)),mix(a[1],b[1],u/(u-v))]);
          }
          cell=next;
        }
        return cell;
      });
    }
    // A single center and wrapped rings give a continuous normal field
    // across the bowl. Duplicating wedge vertices creates radial creases.
    function bowl(part,sides,rings,at) {
      const base=part.pos.length/3;
      function add(i,t) {
        const [p,tint,shade]=at(i,t);
        const c=color(tint);
        part.pos.push(p.x,p.y,p.z);
        part.tint.push(c.r*shade,c.g*shade,c.b*shade);
      }
      add(0,0);
      for(let layer=1;layer<=rings;layer++) {
        const offset=base+1+(layer-1)*sides;
        for(let i=0;i<sides;i++){
          add(i,layer/rings);
          const a=offset+i,b=offset+(i+1)%sides;
          if(layer===1)part.idx.push(base,a,b);
          else part.idx.push(a-sides,a,b,b,b-sides,a-sides);
        }
      }
    }
    const ease=t=>t*t*(3-2*t);
    function sac() {
      const entry=feature('duct','Shared entrance','The duct opens into a common space. Several alveoli open onto this space.',[0,.94,0]);
      const pockets=feature('pockets','Alveoli','Each recess is one air pocket. Select a pocket to examine its wall and capillary.',[.44,-.21,-.22]);
      const vessels=feature('capillaries','Capillary network','Blood flows inside tiny vessels in the thin walls between neighboring air spaces.',[-.52,-.24,.1],true);
      airway(entry,null,[[-.04,1.27,-.09],[0,.92,-.07],[.03,.54,-.12],[0,.21,-.18]],.28,.26,7,'duct');
      air([[0,1.24,.01],[0,.67,.02],[0,.21,.04],[0,-.19,.12]],4);
      const sites=[[-.04,-.16],[-.57,.3],[.01,.49],[.46,.28],[.95,.03],[.43,-.18],[.86,-.44],
        [.48,-.8],[.08,-.98],[.03,-.58],[-.48,-.79],[-.89,-.53],[-.51,-.28],[-.99,0]];
      const height=(x,y)=>.15-.095*x*x-.16*(y+.23)**2+.032*Math.sin(6*x+y*4);
      // Apply the same smooth, position-dependent bending to both sides of
      // the common wall, including the small vessels running along its crest.
      const smooth=(x,y,depth=0)=>{
        const u=x+.02*Math.sin(8*y+3*x)+.016*Math.sin(10*x-y);
        const v=y+.023*Math.sin(7*x+6*y);
        return vec(u,v,height(u,v)+depth);
      };
      const drawn=new Set();
      polygons(sites).forEach((cell,i)=>{
        const [cx,cy]=sites[i];
        const n=cell.length*3;
        const boundary=Array.from({length:n},(_,j)=>{
          const a=cell[Math.floor(j/3)],b=cell[(Math.floor(j/3)+1)%cell.length],t=(j%3)/3;
          return [mix(a[0],b[0],t),mix(a[1],b[1],t)];
        });
        const at=j=>boundary[(j+n)%n];
        const depth=.32+.048*Math.cos(i*4);
        // Round each recess at its base. The last ring still meets every
        // adjacent opening exactly along the shared, irregular septum.
        bowl(pockets,n,5,(j,t)=>{
          const radius=Math.sin(t*PI*.49);
          const xy=at(j).map((value,k)=>{
            const rounded=(at(j-2)[k]+3*at(j-1)[k]+4*value+3*at(j+1)[k]+at(j+2)[k])/12;
            return mix(rounded,value,ease(Math.max(0,(t-.45)/.55)));
          });
          const x=mix(cx,xy[0],radius),y=mix(cy,xy[1],radius);
          const z=-depth*Math.cos(t*PI*.5);
          const tone=t===1?0xffb697:(i%3?0xe98e7f:0xde827d);
          return [smooth(x,y,z),tone,.32+.72*ease(t)];
        });
        for(let j=0;j<cell.length;j++){
          const a=cell[j],b=cell[(j+1)%cell.length];
          const key=[a,b].map(c=>c.map(v=>v.toFixed(3)).join(',')).sort().join('|');
          if(drawn.has(key)||Math.hypot(a[0]-b[0],a[1]-b[1])<.043)continue;
          drawn.add(key);
          const points=[0,1/3,2/3,1].map(f=>smooth(mix(a[0],b[0],f),mix(a[1],b[1],f),.004).toArray());
          vessel(vessels,points,.014+.003*Math.sin(j*4+i),i%3?0xbe4754:0xa03e4d,3,4);
        }
      });
    }
    function redCell(radius,index) {
      // Depressed center and raised rim on both faces of a biconcave disc.
      const g=new T.SphereGeometry(radius,20,10),p=g.attributes.position;
      for(let i=0;i<p.count;i++) {
        const r2=(p.getX(i)**2+p.getZ(i)**2)/(radius*radius);
        p.setY(i,p.getY(i)*(.14+.62*r2));
      }
      g.computeVertexNormals();
      const cell=new T.Mesh(g,new T.MeshStandardMaterial({color:0xb82039,roughness:.49}));
      cell.name='red blood cell';
      cell.rotation.x=.54+.24*Math.sin(index*3);
      cell.rotation.y=index*.42;
      cells.push(cell);
      root.add(cell);
    }
    function flux(x,y,span,z,r) {
      for(const sign of [1,-1]) for(let i=0;i<3;i++) {
        const cx=x+sign*.22;
        const path=curve([[cx,y+sign*span,z],[cx,y,z],[cx,y-sign*span,z]]);
        const mesh=particle(gases,sign===1?'O₂':'CO₂',r,sign===1?0x61f1ff:0xffcf63,path,i,3);
        mesh.userData.sign=sign;
        mesh.renderOrder=2;
      }
    }
    function alveolus() {
      const space=feature('airspace','Alveolar air space','The cavity contains air. Individual gas molecules diffuse across the thin lining.',[0,.14,-.53]);
      const wall=feature('septum','Alveolar wall','Adjacent air spaces share a thin partition, or septum, containing pulmonary capillaries.',[-.68,-.52,.26]);
      const net=feature('capillaries','Pulmonary capillaries','The tiny blood vessels hug the outside of the air space. Choose Alveolar air space to look inside.',[.81,-.34,.28]);
      const inlet=feature('duct','Opening to the duct','Air enters and leaves through this opening during ventilation.',[.02,.95,.02],true);
      air([[0,1.24,.02],[0,.81,.09],[0,.36,.12],[0,.06,.14]],5,.04);
      space.interior=vec(0,-.14,0);
      const half=PI*.087,neck=PI*.5;
      const lip=(a,t)=>{
        const r=t*(.96+.055*Math.cos(4*a)+.046*Math.sin(3*a+.7));
        const p=vec(r*Math.cos(a),-.14+r*Math.sin(a)*.92,-.61+.83*t*t+.08*t**3*Math.cos(5*a));
        const u=(a-neck)/half;
        if(Math.abs(u)<1)p.z-=.38*t**3*(1-u*u)**2;
        return p;
      };
      // A single continuous bowl with an open neck to the parent duct.
      bowl(space,80,15,(i,t)=>[lip(turn*i/80,t),0xe49986,.41+.57*ease(t)]);
      const edges=t=>mix(neck+half,turn+neck-half,t);
      surface(wall,72,6,(s,t)=>{
        const a=edges(s),p=lip(a,1);
        p.x+=.112*Math.sin(t*PI)*Math.cos(a);
        p.y+=.112*Math.sin(t*PI)*Math.sin(a);
        p.z-=.31*t;
        return [p,0xf8b899,1-.45*t];
      });
      const duct=(s,t)=>{
        const start=lip(neck+half*(1-2*s),1);
        const width=.24+.012*Math.cos(PI*4*t);
        return vec(mix(start.x,-width*Math.cos(PI*s),t)+.038*t*t,
          mix(start.y,1.29+.02*Math.sin(PI*s),t),mix(start.z,.24-.37*Math.sin(PI*s),t));
      };
      surface(inlet,24,9,(s,t)=>[duct(s,t),0xde8c7c,1-.48*Math.sin(PI*s)]);
      for(const s of [0,1]){
        surface(inlet,4,9,(u,t)=>{
          const p=duct(s,t);
          p.x+=(s?1:-1)*.085*Math.sin(u*PI);
          p.z-=.23*u;
          return [p,0xffbf9b,1-.45*u];
        });
      }
      // The far-side mesh is visible as the learner turns the cutaway.
      // The vessels span the shared wall, not the middle of the air space.
      for(let j=1;j<=5;j++){
        const points=Array.from({length:49},(_,i)=>{
          const a=turn*i/48,t=j*.16+.032*Math.sin(7*a+j);
          const p=lip(a,t);p.z-=.059;
          return p.toArray();
        });
        vessel(net,points,.018,j%2?0xa33b4a:0xbd404c,48,5);
      }
      for(let i=0;i<17;i++){
        const points=Array.from({length:12},(_,j)=>{
          const a=edges(i/16)+.057*Math.sin(1.73*j+i);
          const p=lip(a,.17+.073*j);p.z-=.061;
          return p.toArray();
        });
        vessel(net,points,.015,i%3?0xc14449:0x993647,12,5);
      }
      for(let j=0;j<3;j++){
        const points=Array.from({length:49},(_,i)=>{
          const a=edges(i/48);
          const p=lip(a,.91+.078*j+.025*Math.sin(a*8+j));
          p.z+=.072-j*.080;
          return p.toArray();
        });
        vessel(net,points,j===1?.047:.027,t=>t<.46?0x9a354c:0xc53c45,52,7);
      }
      for(let i=0;i<24;i++){
        const points=Array.from({length:6},(_,j)=>{
          const p=lip(edges((i+.5)/24)+.054*Math.sin(j*1.4+i),.9+j*.035);
          return [p.x,p.y,p.z+.066-j*.034];
        });
        vessel(net,points,.017,i%2?0xa13c50:0xd14848,6);
      }
      for(let i=0;i<6;i++)redCell(.062,i);
      flux(0,-.80,.28,.36,.032);
    }
    const ridge=(x,z)=>-.755+.058*Math.sin(3.8*x+z)+.04*x*x+.025*Math.sin(4*z);
    function membrane() {
      // Thin region of the air–blood barrier, separated in the section for
      // visibility. No implied spatial calibration or solute-transport model.
      const tissue=[
        ['epithelium','Alveolar epithelium','A very thin type I cell lines the air side of this gas-exchange surface.',.101,0xf0a18c],
        ['basement','Shared basement membrane','The thin supporting layers are fused here, keeping the diffusion path short.',.032,0xffdfac],
        ['endothelium','Capillary endothelium','This cell lining faces blood. Gas molecules cross it but red blood cells stay in the vessel.',.075,0xdd6567]
      ];
      let offset=.112;
      for(const [id,title,tip,height,hex] of tissue) {
        const part=feature(id,title,tip,[-.48,ridge(-.48,.3)+offset-height/2,.3]);
        const cross=[[.31,0],[.32,-height],[.2,-height],[-.6,-height],[-.6,0],[.31,0]];
        surface(part,42,5,(s,t)=>{
          const x=mix(-1.56,1.56,s),[z,y]=cross[Math.round(t*5)];
          return [vec(x,ridge(x,z)+y+offset,z),hex,1-.28*t];
        });
        offset-=height;
      }
      const blood=feature('blood','Capillary lumen','Red cells carry oxygen away from the lungs. Carbon dioxide diffuses out of blood into alveolar air.',[.42,-1.06,.17]);
      blood.interior=vec(.42,ridge(.42,.06)-.32,.06);
      surface(blood,44,12,(s,t)=>{
        const x=mix(-1.56,1.56,s),a=mix(PI*.38,PI*1.62,t),z=.06+.37*Math.cos(a);
        return [vec(x,ridge(x,z)-.32+.265*Math.sin(a),z),0xb64758,.52+.5*Math.abs(t-.5)];
      });
      // Narrow ridges and raised cell bodies along the section.
      for(const [id,x,y,z,hex] of [['epithelium',-.77,.12,-.09,0xb75f68],['endothelium',.59,-.092,.21,0x873355]]) {
        surface(parts.get(id),16,8,(u,v)=>{
          const a=turn*u,r=Math.sin(v*PI);
          return [vec(x+.18*r*Math.cos(a),ridge(x,z)+y+.055*Math.cos(v*PI),z+.11*r*Math.sin(a)),hex];
        });
      }
      for(let i=0;i<5;i++)redCell(.155,i);
      flux(0,-.75,.38,.39,.027);
    }
    function setIsolated(isolate) {
      isolated=isolate;
      for(const p of parts.values()) if(p.mesh) p.mesh.visible=!isoHide(p);
    }
    function isoHide(p) {return isolated&&p.optional&&selected!==p.id;}
    function choose(id,hit) {
      selected=parts.has(id)?id:null;
      for(const part of parts.values()) if(part.mesh) {
        part.mesh.material.emissive.set(part.id===selected?0x522610:0);
        part.mesh.visible=!isoHide(part);
      }
      const found=parts.get(selected);
      if(found) found.hit=hit?hit.clone():null;
      return !!found;
    }
    function clear() {
      for(const object of [...root.children]) {
        root.remove(object);
        object.geometry.dispose();
        object.material.dispose();
      }
      flow.length=cells.length=gases.length=0;
      parts.clear();
      selected=null;
    }
    function setCaliber(fraction) {
      if(!['terminal','bronchioles'].includes(stage)||!Number.isFinite(fraction))return;
      const value=Math.min(1,Math.max(.5,fraction));
      if(value===caliber)return;
      caliber=value;
      const t=(1-caliber)*2;
      for(const p of parts.values()){
        if(!p.tight)continue;
        const g=p.mesh.geometry,attr=g.attributes.position;
        for(let i=0;i<p.wide.length;i++)attr.array[i]=mix(p.wide[i],p.tight[i],t);
        attr.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
        p.hit=null;
      }
      for(const {mesh} of flow)mesh.scale.setScalar(caliber);
    }
    function build(id) {
      if(id===stage)return;
      clear();
      stage=id;caliber=1;
      root.userData.stage=id;
      if(['smaller','bronchioles','terminal'].includes(id))bronchi();
      else if(id==='respiratory'||id==='ducts')transitional();
      else if(id==='sacs')sac();
      else if(id==='alveoli')alveolus();
      else if(id==='membrane')membrane();
      commit();
      root.scale.setScalar(1);
      setIsolated(isolated);
    }
    function sync(s,options={}) {
      gasMode=options.gasMode||'both';
      showFlow=options.showFlow!==false;
      const f=s.seconds/s.period;
      const expansion=Math.min(.085,s.excursion*.13);
      root.scale.setScalar(['alveoli','ducts','sacs','respiratory'].includes(stage)?1+expansion:1);
      for(const {mesh,path,index,count} of flow) {
        // Volume, not elapsed time, determines displacement. Particles retrace
        // the path at flow reversal and do not jump to the far end of a tube.
        const u=(s.excursion*1.66+index/count)%1;
        path.getPoint(u,mesh.position);
        mesh.visible=showFlow&&Math.abs(s.flow)>.001;
      }
      for(const {mesh,path,index,count} of gases) {
        const u=(f*2+index/count)%1;
        path.getPoint(u,mesh.position);
        mesh.visible=gasMode==='both'||(gasMode==='oxygen')===(mesh.userData.sign===1);
      }
      cells.forEach((cell,i)=>{
        const u=(f+i/cells.length)%1;
        if(stage==='alveoli') {
          const a=mix(PI*.587,PI*2.413,u);
          const t=.988+.025*Math.sin(a*8+1);
          const r=t*(.96+.055*Math.cos(4*a)+.046*Math.sin(3*a+.7));
          cell.position.set(r*Math.cos(a),-.14+r*Math.sin(a)*.92,-.546+.83*t*t+.08*t**3*Math.cos(5*a));
          cell.rotation.z=a+PI*.5;
        } else {
          const x=mix(-1.52,1.52,u);
          cell.position.set(x,ridge(x,.1)-.32,.13);
          cell.rotation.z=.17*Math.cos(x*4+i);
        }
        cell.material.color.setRGB(.29+.47*u,.012+.015*u,.047+.01*u);
      });
      root.updateMatrixWorld(true);
    }
    const describe=() => Array.from(parts.values(),({id,label,tip})=>({id,label,tip}));
    function anchor() {
      const part=parts.get(selected)||parts.values().next().value;
      if(!part)return [0,0,0];
      const target=(part.hit||part.interior)?.clone()||
        vec().fromBufferAttribute(part.mesh.geometry.attributes.position,part.anchorIndex);
      return target.applyMatrix4(root.matrixWorld).toArray();
    }
    function inspect() {
      return {stage,caliber,meshes:root.children.length,
        triangles:root.children.reduce((n,o)=>n+(o.geometry?.index?.count||0)/3,0),
        bulkFlowParticles:flow.length,diffusionParticles:gases.length,
        redCells:cells.length,features:describe().map(p=>p.id),selected,gasMode};
    }
    return {root,build,sync,setCaliber,setIsolated,inspect,describe,anchor,choose,
      surfaces:()=>Array.from(parts.values()).map(p=>p.mesh).filter(Boolean),
      dispose(){clear();swatch.dispose();parent.remove(root);}};
  }
};
