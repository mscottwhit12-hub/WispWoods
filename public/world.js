/* Wispwoods 3D world (Three.js r128). Exposes window.W3 for the UI. */
{
const $=id=>document.getElementById(id);
/* ---------- 3D world: five places miles apart, mountains between, fast flights ---------- */
const W3=window.W3={ok:false,paused:false,still:false,goTo(){},onArrive(){}};
if(window.THREE)try{
  const T=THREE,cv=$('bg');
  const R=new T.WebGLRenderer({canvas:cv,antialias:true,logarithmicDepthBuffer:true});
  R.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
  const scene=new T.Scene();scene.fog=new T.Fog(0x8aa8b0,140,1600);
  const cam=new T.PerspectiveCamera(55,1,1,14000);
  let seed=11;const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const rnd=(a,b)=>a+rand()*(b-a),pick=a=>a[Math.floor(rand()*a.length)];
  const C=h=>new T.Color(h);
  const ss=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k)};
  const gs=(x,z,c,s)=>Math.exp(-((x-c[0])**2+(z-c[1])**2)/(2*s*s));
  const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)};
  const vn=(x,z)=>{const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf),a=hash(xi,zi),b=hash(xi+1,zi),c=hash(xi,zi+1),d=hash(xi+1,zi+1);return (a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v)*2-1};
  const fbm=(x,z)=>{let s=0,a=1,f=1;for(let i=0;i<4;i++){s+=vn(x*f,z*f)*a;a*=.5;f*=2.03}return s/1.875};
  const ridge=(x,z)=>{let s=0,a=1,f=1;for(let i=0;i<4;i++){s+=(1-Math.abs(vn(x*f+31,z*f-17)))**2*a;a*=.5;f*=2.1}return s/1.875};

  /* places */
  const P={
    glade:{c:[0,0],rin:140,rout:340,name:'Firefly Glade',fog:0x3d6a66,top:0x122733,hor:0x5a8a7e,glow:0xe8b26a,hs:0xcfe8d8,hg:0x24402c,sun:0xffd29a,si:1.05,ground:[0x4f8a47,0x467f40,0x3f7a45,0x568f45],
      loc:(x,z)=>(Math.sin(x*.025)*4+Math.cos(z*.022)*4+Math.sin((x-z)*.06)*1.3)*(1-.85*gs(x,z,[0,0],70))},
    citadel:{c:[0,-1750],rin:400,rout:760,name:'The Wispwood Citadel',fog:0xd8c49a,top:0x3d6fa8,hor:0xf2d2a0,glow:0xffe0a0,hs:0xfff0d8,hg:0x55603a,sun:0xfff0c8,si:1.3,ground:[0x6f9a4a,0x7ca552,0x5f8a44,0x86ad58],
      loc:(x,z)=>2*Math.sin(x*.02)+2*Math.cos(z*.025)+16*gs(x,z,[0,-1750],70)},
    hollow:{c:[1550,-900],rin:170,rout:420,name:'Crystal Hollow',fog:0x2c2858,top:0x0b0a22,hor:0x3b3577,glow:0x7fe9ff,hs:0x9c94ff,hg:0x1a1838,sun:0x9fd8ff,si:.55,ground:[0x2e2a5a,0x3a3470,0x27304f,0x34407a],
      loc:(x,z)=>-14*gs(x,z,[1550,-900],95)+2*Math.sin(x*.05)},
    vale:{c:[-1550,-900],rin:190,rout:440,name:'Emberleaf Vale',fog:0xb07a5a,top:0x4a2e48,hor:0xf0a070,glow:0xffc070,hs:0xffd8b0,hg:0x5a3a22,sun:0xffb070,si:1,ground:[0xc9a13e,0xb88d36,0xd2a94a,0x9a7a30],
      loc:(x,z)=>6*Math.sin(x*.06)*Math.cos(z*.05)},
    isles:{c:[0,1450],rin:270,rout:540,name:'Skyfall Isles',fog:0xa8d4dc,top:0x4a8ac0,hor:0xd8eef0,glow:0xfff2c0,hs:0xe8f6ff,hg:0x4a7a6a,sun:0xfff0d0,si:1.1,ground:[0x6fae6a,0x5e9e5a,0x7fbf72,0x4f8f52],
      loc:(x,z)=>-16*gs(x,z,[0,1450],200)+3}
  };
  const WILD={fog:0x8aa8b0,top:0x2f5f90,hor:0xbcd8e0,glow:0xffe6b0,hs:0xe0f0ff,hg:0x3a4a3a,sun:0xfff0d8,si:1.15};
  const PK=Object.keys(P),LAKE=-4,CC=P.citadel.c;
  const pathX=z=>Math.sin(z*.045)*7;
  const place=(x,z)=>{let best=0,bk=null;for(const k of PK){const p=P[k],d=Math.hypot(x-p.c[0],z-p.c[1]);if(d>=p.rout)continue;const v=ss(p.rout,p.rin,d);if(v>best){best=v;bk=k}}return [bk,best]};
  const mount=(x,z)=>25+fbm(x/700,z/700)*45+ridge(x/420,z/420)*250;
  const hgt0=(x,z)=>{const [k,v]=place(x,z);if(!k)return mount(x,z);return v>=1?P[k].loc(x,z):mount(x,z)*(1-v)+P[k].loc(x,z)*v};
  /* cave mouths: the ground is cut away wherever it would poke into the first stretch of a tunnel */
  const carves=[];
  const hgt=(x,z)=>{let h=hgt0(x,z);for(const pl of carves)for(let i=0;i<pl.length-1;i++){const a=pl[i],b=pl[i+1],dx=b[0]-a[0],dz=b[2]-a[2],u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz)));
    if(Math.hypot(x-a[0]-u*dx,z-a[2]-u*dz)<16){const cy=a[1]+(b[1]-a[1])*u;if(h>cy-14&&h<cy+16)h=cy-14}}return h};

  const faceCol=(geo,fn)=>{geo=geo.toNonIndexed();const p=geo.attributes.position,c=new Float32Array(p.count*3);for(let i=0;i<p.count;i+=3){const col=fn((p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3,(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3);for(let k=0;k<3;k++){c[(i+k)*3]=col.r;c[(i+k)*3+1]=col.g;c[(i+k)*3+2]=col.b}}geo.setAttribute('color',new T.BufferAttribute(c,3));geo.computeVertexNormals();return geo};

  /* sky */
  const skyGeo=new T.SphereGeometry(9000,24,16).toNonIndexed();
  const sp=skyGeo.attributes.position,sc=new Float32Array(sp.count*3);skyGeo.setAttribute('color',new T.BufferAttribute(sc,3));
  const faces=[];for(let i=0;i<sp.count;i+=3)faces.push([new T.Vector3((sp.getX(i)+sp.getX(i+1)+sp.getX(i+2))/3,(sp.getY(i)+sp.getY(i+1)+sp.getY(i+2))/3,(sp.getZ(i)+sp.getZ(i+1)+sp.getZ(i+2))/3).normalize(),rnd(-.02,.02)]);
  const sunDir=new T.Vector3(.45,.14,-1).normalize(),tc=new T.Color();
  const paintSky=(top,hor,glow)=>{faces.forEach(([v,j],f)=>{tc.copy(hor).lerp(top,Math.max(0,Math.min(1,(v.y+.03)/.55)));tc.lerp(glow,Math.max(0,v.dot(sunDir))**6*.8);tc.offsetHSL(0,0,j);for(let k=0;k<3;k++){const o=(f*3+k)*3;sc[o]=tc.r;sc[o+1]=tc.g;sc[o+2]=tc.b}});skyGeo.attributes.color.needsUpdate=true};
  const sky=new T.Mesh(skyGeo,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false}));sky.renderOrder=-1;scene.add(sky);
  const hemi=new T.HemisphereLight(0xcfe8d8,0x24402c,.75);scene.add(hemi);
  const sun=new T.DirectionalLight(0xffd29a,1.05);sun.position.set(600,450,-1600);scene.add(sun);
  const fill=new T.DirectionalLight(0x8fb8c8,.3);fill.position.set(-400,300,600);scene.add(fill);

  /* stations */
  const clear=[],clr=(x,z,r)=>clear.push([x,z,r]),isFree=(x,z)=>!clear.some(c=>Math.hypot(x-c[0],z-c[1])<c[2]);
  const S3={};
  const station=(v,k,dx,dz,dy,lx,lz,ly)=>{const c=P[k].c,px=c[0]+dx,pz=c[1]+dz,qx=c[0]+lx,qz=c[1]+lz;const p=new T.Vector3(px,Math.max(hgt(px,pz)+dy,LAKE+6),pz),l=new T.Vector3(qx,hgt(qx,qz)+ly,qz);S3[v]={k,p,l};for(let i=0;i<=6;i++){const q=p.clone().lerp(l,i/6);clr(q.x,q.z,7+i*1.4)}};
  station('picker','glade',0,30,4,0,-8,3.5);clr(0,18,12);
  station('library','citadel',30,440,55,0,0,30);
  station('manage','hollow',-12,52,7,6,-12,7);
  station('create','vale',30,22,3.5,0,-2,3);clr(P.vale.c[0],P.vale.c[1],15);
  station('add','isles',0,110,6,0,0,26);
  S3.play=S3.library;

  /* tree-of-life cavern under the mountains between the Glade and the Citadel (login cinematic) */
  const CV={x:0,z:-800,R:380,H:380};
  {let mn=1e9;for(let x=-CV.R-20;x<=CV.R+20;x+=40)for(let z=-CV.R-20;z<=CV.R+20;z+=40){if(Math.hypot(x,z)<=CV.R+20)mn=Math.min(mn,hgt(CV.x+x,CV.z+z))}CV.F=mn-CV.H-30}
  const wallR=h=>CV.R*Math.sqrt(Math.max(0,1-(h/CV.H)**2));
  const cav=(r,a,h)=>new T.Vector3(CV.x+Math.cos(a)*r,CV.F+h,CV.z+Math.sin(a)*r);
  const V3=(x,y,z)=>new T.Vector3(x,y,z);
  const ENT=cav(wallR(209),Math.PI/2,209),EXT=cav(wallR(209),0,209);
  const MA=V3(0,hgt0(0,-175)+6,-175),MB=V3(230,hgt0(230,-1295)+7,-1295);
  carves.push([[0,MA.y,-165],[0,MA.y,-200],[-4,MA.y-4,-228],[-30,MA.y-45,-272]],[[222,MB.y,-1299],[262,MB.y-3,-1285],[288,MB.y-30,-1270]]);
  for(let z=30;z>=-300;z-=15)clr(0,z,15);clr(MA.x,MA.z,45);clr(MB.x,MB.z,50);
  for(let i=0;i<=10;i++){const f=i/10;clr(MB.x+(S3.library.p.x-MB.x)*f,MB.z+(S3.library.p.z-MB.z)*f,20)}

  /* ground: one huge faceted landscape */
  const PATCH=[['glade',260,175],['citadel',470,150],['hollow',230,100],['vale',230,100],['isles',330,110]];
  const ALP=[0x5f7a44,0x6a8a4a,0x4f6a3c,0x7a8a50],ROCK=[0x7a7f80,0x6a7072,0x8a8f8c],FIELD=[0xd8b84a,0x9ab84e,0x7a8a3a,0xb89a5a,0x6fa04a];
  const isRoad=(x,z)=>{const dx=x-CC[0],dz=z-CC[1],r=Math.hypot(dx,dz);if(Math.abs(r-122)<5||Math.abs(r-210)<5)return r<420;if(r<98||r>430)return false;const a=Math.atan2(dz,dx),k=Math.round(a/(Math.PI/3));return Math.abs(a-k*Math.PI/3)*r<5};
  const groundCol=(x,y,z)=>{
    const [k,v]=place(x,z);
    if(k==='isles'&&y<LAKE+1)return C(0xd8c890).offsetHSL(0,0,rnd(-.03,.03));
    if(k==='glade'&&Math.abs(x-pathX(z))<2.2&&z<30&&z>-90)return C(0x8f8d62).offsetHSL(0,0,rnd(-.04,.03));
    if(k==='citadel'&&v>.7){if(isRoad(x,z))return C(0xcdbb8a).offsetHSL(0,0,rnd(-.03,.02));const r=Math.hypot(x-CC[0],z-CC[1]);if(r>250&&r<410)return C(FIELD[Math.floor(hash(Math.floor(x/40),Math.floor(z/40))*5)]).offsetHSL(0,0,rnd(-.02,.02))}
    if(k&&rand()<v*1.15)return C(pick(P[k].ground)).offsetHSL(0,0,rnd(-.035,.035));
    if(y>190+rnd(-15,15))return C(0xeef2f2).offsetHSL(0,0,rnd(-.03,0));
    if(y>105+rnd(-15,15))return C(pick(ROCK)).offsetHSL(0,0,rnd(-.03,.03));
    return C(pick(ALP)).offsetHSL(0,0,rnd(-.035,.035))};
  const gMat=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,shininess:0});
  /* coarse land everywhere, sunk a little under the detailed patches around each place */
  {const gp=new T.PlaneGeometry(8400,8400,250,250);gp.rotateX(-Math.PI/2);gp.translate(0,0,-250);const pa=gp.attributes.position;
    for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i);let sink=0;for(const [k,h] of PATCH){const c=P[k].c,d=Math.max(Math.abs(x-c[0]),Math.abs(z-c[1]));sink=Math.max(sink,d<h-.5?1:0)}pa.setY(i,hgt(x,z)-sink*7+rnd(-.4,.4))}
    scene.add(new T.Mesh(faceCol(gp,groundCol),gMat))}
  for(const [k,h,n] of PATCH){const c=P[k].c,gp=new T.PlaneGeometry(h*2,h*2,n,n);gp.rotateX(-Math.PI/2);gp.translate(c[0],0,c[1]);const pa=gp.attributes.position;
    for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i),edge=Math.max(Math.abs(x-c[0]),Math.abs(z-c[1]))>h-1;pa.setY(i,hgt(x,z)+(edge?0:rnd(-.25,.25)))}
    scene.add(new T.Mesh(faceCol(gp,groundCol),gMat))}

  /* horizon: giant snow-capped peaks, hazed toward the sky colour */
  const ringMats=[0x56737b,0x4a6873,0x627f86].map(c=>({m:new T.MeshPhongMaterial({color:c,flatShading:true,shininess:0,fog:false}),base:C(c)}));
  const snowMat={m:new T.MeshPhongMaterial({color:0xf2f6f8,flatShading:true,shininess:0,fog:false}),base:C(0xf2f6f8)};
  for(let i=0;i<54;i++){const a=i/54*6.283+rnd(-.05,.05),d=rnd(3700,4500),x=Math.cos(a)*d,z=Math.sin(a)*d-250,h=rnd(700,1600),r=rnd(450,800),sg=pick([5,6,7]);
    const g=new T.ConeGeometry(r,h,sg);const m=new T.Mesh(g,pick(ringMats).m);m.position.set(x,h/2-80,z);m.rotation.y=rnd(0,3);scene.add(m);
    const cap=new T.Mesh(new T.ConeGeometry(r*.3*1.05,h*.3*1.05,sg),snowMat.m);cap.position.set(x,h-80-h*.315/2+3,z);cap.rotation.y=m.rotation.y;scene.add(cap)}

  /* instanced batches */
  const G={ico:new T.IcosahedronGeometry(1,0),cone:new T.ConeGeometry(1,1,6),cyl:new T.CylinderGeometry(.6,1,1,5),dode:new T.DodecahedronGeometry(1,0),oct:new T.OctahedronGeometry(1,0),box:new T.BoxGeometry(1,1,1),hex:new T.CylinderGeometry(1,1,1,6),hex8:new T.CylinderGeometry(1,1,1,8),cap:new T.ConeGeometry(1,1,8),pyr:new T.ConeGeometry(1,1,4)};
  const dummy=new T.Object3D();
  const batch=(geo,mat)=>{const L=[];return{add(x,y,z,sx,sy,sz,col,ry,rx,rz){L.push([x,y,z,sx,sy,sz,col,rx||0,ry==null?rand()*6:ry,rz||0])},build(){if(!L.length)return;const m=new T.InstancedMesh(geo,mat,L.length);m.frustumCulled=false;L.forEach((a,i)=>{dummy.position.set(a[0],a[1],a[2]);dummy.scale.set(a[3],a[4],a[5]);dummy.rotation.set(a[7],a[8],a[9]);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,C(a[6]))});m.instanceMatrix.needsUpdate=true;scene.add(m)}}};
  const flatM=()=>new T.MeshPhongMaterial({flatShading:true,shininess:0});
  const glowM=e=>new T.MeshPhongMaterial({flatShading:true,shininess:60,emissive:e});
  const BT={trunk:batch(G.cyl,flatM()),ico:batch(G.ico,flatM()),cone:batch(G.cone,flatM()),rock:batch(G.dode,flatM()),box:batch(G.box,flatM()),hex:batch(G.hex8,flatM()),roof:batch(G.cap,flatM()),pyr:batch(G.pyr,flatM()),win:batch(G.box,new T.MeshBasicMaterial()),cry:batch(G.oct,glowM(0x2a1d70)),cap:batch(G.cap,glowM(0x1c2c55)),stem:batch(G.cyl,flatM()),shroom:batch(G.cone,flatM())};
  const pine=(x,z,y,h,c)=>{BT.trunk.add(x,y+h*.12,z,h*.03,h*.25,h*.03,0x4a3428);for(let k=0;k<3;k++){const w=h*(.32-k*.07);BT.cone.add(x,y+h*(.32+k*.22),z,w,h*.42,w,c[k%2])}};
  const tree=(x,z,y,r,p,trunk)=>{BT.trunk.add(x,y+r*.75,z,r*.12,r*1.5,r*.12,trunk||0x5a3b2a);BT.ico.add(x,y+r*1.9,z,r,r*.9,r,p[0],rand()*6,rand()*3);BT.ico.add(x+r*.5,y+r*1.6,z+r*.3,r*.65,r*.6,r*.65,p[1])};
  const rock=(x,z,y,s,c)=>BT.rock.add(x,y+s*.3,z,s,s*.7,s,c,rand()*6,rand()*3);
  const crys=(x,z,y,s,c)=>{for(let k=0;k<4;k++)BT.cry.add(x+rnd(-1,1)*s,y+.5*s,z+rnd(-1,1)*s,rnd(.25,.45)*s,rnd(.9,1.7)*s,rnd(.25,.45)*s,c,rand()*3,rnd(-.4,.4),rnd(-.4,.4))};
  const mush=(x,z,y,s,c)=>{BT.stem.add(x,y+s*.6,z,s*.18,s*1.2,s*.18,0xe9e1cc);BT.shroom.add(x,y+s*1.3,z,s*.6,s*.5,s*.6,c)};
  const scatter=(k,R,n,fn)=>{const c=P[k].c;let i=0,g=0;while(i<n&&g++<n*25){const a=rand()*6.283,r=Math.sqrt(rand())*R,x=c[0]+Math.cos(a)*r,z=c[1]+Math.sin(a)*r;if(!isFree(x,z))continue;if(fn(x,z,hgt(x,z),r)!==false)i++}};
  const GREEN=[[0x8cc152,0x5e9e4f],[0x5e9e4f,0x3f7a45],[0x4f8f42,0x2f6a3a]],AUT=[[0xf0a24e,0xd9783a],[0xe9c85a,0xc9a13e],[0xc8452f,0x9a3424],[0xf2c46a,0xd99a3a]],PINE=[[0x4c8a4a,0x33663a],[0x3e7a44,0x285430]];
  const M={};const mat=(h,e)=>M[h+'_'+(e||0)]||(M[h+'_'+(e||0)]=new T.MeshPhongMaterial({color:h,flatShading:true,shininess:e?60:0,emissive:e||0}));
  const mesh=(g,m,x,y,z,sx,sy,sz,par)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);(par||scene).add(o);return o};
  const lights=[];const plight=(col,x,y,z,d)=>{const l=new T.PointLight(col,1.2,d);l.position.set(x,y,z);scene.add(l);lights.push(l);return l};

  /* wild land between places: forests, meadows, lakes, rock spires and hamlets, densest along the flight routes */
  const centres=PK.map(k=>P[k].c),segs=[];for(let i=0;i<centres.length;i++)for(let j=i+1;j<centres.length;j++)segs.push([centres[i],centres[j]]);
  const corridor=(x,z)=>{let m=1e9;for(const [a,b] of segs){const dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));m=Math.min(m,Math.hypot(x-a[0]-u*dx,z-a[1]-u*dz))}return m};
  const wild=(n,fn)=>{for(let i=0,g=0;i<n&&g<n*40;g++){const x=rnd(-3600,3600),z=rnd(-3900,3400);if(place(x,z)[1]>.3||!isFree(x,z))continue;const cd=corridor(x,z);if(rand()>(cd<260?1:cd<650?.5:.18))continue;if(fn(x,z,hgt(x,z))!==false)i++}};
  wild(11000,(x,z,y)=>{if(y>170||y<LAKE+2)return false;const forest=ss(-.25,.25,fbm(x/520+7,z/520-3));if(rand()>.15+.85*forest)return false;
    if(y>95||rand()<.6)pine(x,z,y,rnd(12,28),pick(PINE));else tree(x,z,y,rnd(3.5,7),rand()<.25?pick(AUT):pick(GREEN))});
  wild(900,(x,z,y)=>rock(x,z,y,rnd(4,16),pick(ROCK)));
  wild(260,(x,z,y)=>{if(y<25||y>170)return false;const h=rnd(35,95),r=rnd(6,14);BT.cone.add(x,y+h/2-4,z,r,h,r,pick(ROCK),rand()*6);if(rand()<.5)BT.cone.add(x+r*.9,y+h*.3-4,z+r*.4,r*.6,h*.55,r*.6,pick(ROCK))});
  wild(45,(x,z,y)=>{if(y>70||y<LAKE+3)return false;const n=Math.floor(rnd(5,13));for(let k=0;k<n;k++){const hx=x+rnd(-28,28),hz=z+rnd(-28,28),hy=hgt(hx,hz),w=rnd(4,7),h=rnd(3,5),yaw=rnd(0,6);BT.box.add(hx,hy+h/2,hz,w,h,w,pick([0xe8dcc0,0xd8c8a8,0xc9b89a]),yaw);BT.pyr.add(hx,hy+h+w*.3,hz,w*.78,w*.6,w*.78,pick([0xa25a3f,0x8a4a3a,0x6a4a3a]),yaw+.785)}
    const fx=x+rnd(-60,60),fz=z+rnd(-60,60);for(let k=0;k<4;k++){const px=fx+rnd(-30,30),pz=fz+rnd(-30,30);BT.box.add(px,hgt(px,pz)+.3+k*.18,pz,rnd(22,40),.8,rnd(18,30),pick([0xd8b84a,0x9ab84e,0xb89a5a]),rnd(0,3))}});
  const lakeM=new T.MeshPhongMaterial({color:0x3f98b8,specular:0x99ddee,shininess:80,flatShading:true,transparent:true,opacity:.9});
  wild(34,(x,z,y)=>{if(y>80||y<LAKE+4)return false;const r=rnd(35,90),m=new T.Mesh(new T.CylinderGeometry(r,r,1,14),lakeM);m.position.set(x,y+3,z);m.rotation.y=rnd(0,3);scene.add(m)});
  /* Firefly Glade */
  scatter('glade',150,280,(x,z,y)=>{if(Math.abs(x-pathX(z))<3.8&&z<30&&z>-90)return false;rand()<.45?pine(x,z,y,rnd(5,12),pick(PINE)):tree(x,z,y,rnd(1.6,3.4),rand()<.2?pick(AUT):pick(GREEN))});
  scatter('glade',90,50,(x,z,y)=>rock(x,z,y,rnd(.4,1.4),pick([0x7c8590,0x66707b,0x555e68])));
  for(let i=0;i<40;i++){const z=rnd(-80,25),x=pathX(z)+pick([-1,1])*rnd(2.6,6);mush(x,z,hgt(x,z),rnd(.25,.55),pick([0xd2543a,0xa93e2b]))}
  [[-6,14],[7,-4],[-5,-38]].forEach(([x,z])=>crys(x,z,hgt(x,z),1,0x8e7cf0));plight(0x9b8cff,-6,hgt(-6,14)+2,14,12);

  /* The Wispwood Citadel: a bustling castle town in a wide valley */
  const cx=CC[0],cz=CC[1],y0=hgt(cx,cz);
  const ROOF=[0x3a5aa8,0xb8453a,0x2f8a8a,0x3a5aa8],STONE=0xa8adab;
  mesh(G.dode,mat(0x8a8f8c),cx,y0-8,cz,44,14,44);
  const ring=(r,n,h,tr,th)=>{for(let i=0;i<n;i++){const a=i/n*6.283,a2=(i+1)/n*6.283,x1=cx+Math.cos(a)*r,z1=cz+Math.sin(a)*r,x2=cx+Math.cos(a2)*r,z2=cz+Math.sin(a2)*r,len=Math.hypot(x2-x1,z2-z1),yb=Math.min(hgt(x1,z1),hgt(x2,z2));
    BT.box.add((x1+x2)/2,yb+h/2-1,(z1+z2)/2,len,h+2,3,0x9aa0a0,-Math.atan2(z2-z1,x2-x1));
    for(let m=0;m<Math.floor(len/4);m++){const f=(m+.5)/Math.floor(len/4);BT.box.add(x1+(x2-x1)*f,yb+h+1.6,z1+(z2-z1)*f,1.6,1.6,3.2,0x9aa0a0,-Math.atan2(z2-z1,x2-x1))}
    const ty=hgt(x1,z1);BT.hex.add(x1,ty+th/2,z1,tr,th,tr,STONE,0);BT.roof.add(x1,ty+th+tr*1.2,z1,tr*1.35,tr*2.4,tr*1.35,ROOF[i%4],0);BT.win.add(x1+Math.cos(a)*tr,ty+th*.6,z1+Math.sin(a)*tr,.8,1.4,.8,0xffc86b,0)}};
  ring(46,16,12,4.5,22);ring(100,24,8,3.6,15);
  const tower=(x,z,r,h,roof)=>{const y=hgt(x,z);BT.hex.add(x,y+h/2,z,r,h,r,STONE,0);BT.roof.add(x,y+h+r*1.4,z,r*1.3,r*2.8,r*1.3,roof,0);for(let k=0;k<4;k++)BT.win.add(x+Math.cos(k*1.57)*r*.98,y+h*(.45+k*.1),z+Math.sin(k*1.57)*r*.98,.9,1.8,.9,0xffd88a,k*1.57)};
  tower(cx,cz,9,72,0x3a5aa8);[0,1,2,3].forEach(k=>tower(cx+Math.cos(k*1.57+.78)*20,cz+Math.sin(k*1.57+.78)*20,5,46,ROOF[k]));
  BT.box.add(cx+12,y0+9,cz-4,26,18,16,0xb8b8ac,.3);BT.pyr.add(cx+12,y0+24,cz-4,15,12,15,0xb8453a,.3+.785);
  const flags=[];[[cx,cz,y0+72+9*2.8+4],...[0,1,2,3].map(k=>[cx+Math.cos(k*1.57+.78)*20,cz+Math.sin(k*1.57+.78)*20,hgt(cx+Math.cos(k*1.57+.78)*20,cz+Math.sin(k*1.57+.78)*20)+46+14+3])].forEach(([x,z,y],i)=>{mesh(G.box,mat(0x4a3428),x,y,z,.4,8,.4);const f=new T.Group();f.position.set(x,y+2.6,z);mesh(G.box,mat(pick([0xffc86b,0xb8453a,0x3a5aa8])),3,0,0,6,3,.2,f);scene.add(f);flags.push([f,rnd(0,6)])});
  /* town houses inside and outside the walls */
  const house=(x,z)=>{const y=hgt(x,z),w=rnd(4,8),h=rnd(3,6),yaw=Math.atan2(z-cz,x-cx)+rnd(-.2,.2);BT.box.add(x,y+h/2,z,w,h,w,pick([0xe8dcc0,0xd8c8a8,0xc9b89a,0xeae2d0]),yaw);BT.pyr.add(x,y+h+w*.3,z,w*.78,w*.6,w*.78,pick([0xa25a3f,0x8a4a3a,0x5a6a8a,0x6a4a3a,0xb8453a]),yaw+.785);if(rand()<.35)BT.win.add(x,y+h*.6,z,w+.1,1,.8,0xffd88a,yaw)};
  for(let i=0,g=0;i<170&&g<4000;g++){const a=rnd(0,6.283),r=rnd(56,92),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;if(isRoad(x,z)||!isFree(x,z))continue;i++;house(x,z)}
  for(let i=0,g=0;i<380&&g<8000;g++){const a=rnd(0,6.283),r=rnd(108,240),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;if(isRoad(x,z)||!isFree(x,z))continue;i++;house(x,z)}
  scatter('citadel',700,420,(x,z,y,r)=>{if(r<250||isRoad(x,z))return false;if(r<410&&rand()<.85)return false;rand()<.5?tree(x,z,y,rnd(2.5,4.5),pick(GREEN)):pine(x,z,y,rnd(8,16),pick(PINE))});
  /* windmills */
  const mills=[];for(let i=0;i<7;i++){const a=i/7*6.283+.3,r=rnd(290,380),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,y=hgt(x,z);mesh(G.cone,mat(0xe8dcc0),x,y+9,z,4,18,4);mesh(G.pyr,mat(0xa25a3f),x,y+20,z,3.6,4,3.6);const b=new T.Group();b.position.set(x,y+17,z);b.lookAt(cx,y+17,cz);const hub=new T.Group();b.add(hub);for(let k=0;k<4;k++){const bl=mesh(G.box,mat(0xf2ead8),0,0,0,1.2,14,.3,hub);bl.position.set(Math.cos(k*1.57)*7,Math.sin(k*1.57)*7,1.8);bl.rotation.z=k*1.57+1.57}scene.add(b);mills.push([hub,rnd(.35,.6)])}
  /* townsfolk and carts on the roads */
  const folk=[];
  for(let i=0;i<260;i++){const cart=rand()<.18;const f={cart,col:cart?pick([0x7a5232,0x8a6a42]):pick([0xb8453a,0x3a5aa8,0xe9c85a,0x5e9e4f,0xe8dcc0,0x8e7cf0,0xd9783a]),sp:(cart?rnd(1.8,2.6):rnd(1.3,2.2))*pick([-1,1])};
    if(rand()<.5){f.ring=pick([122,210])+rnd(-2.5,2.5);f.a=rnd(0,6.283)}else{f.dir=Math.floor(rnd(0,6))*Math.PI/3+rnd(-.008,.008);f.r=rnd(100,420)}folk.push(f)}
  const folkM=new T.InstancedMesh(G.box,flatM(),folk.length);folkM.frustumCulled=false;folk.forEach((f,i)=>folkM.setColorAt(i,C(f.col)));scene.add(folkM);
  const moveFolk=dt=>{folk.forEach((f,i)=>{let x,z,yaw;if(f.ring){f.a+=f.sp*dt/f.ring;x=cx+Math.cos(f.a)*f.ring;z=cz+Math.sin(f.a)*f.ring;yaw=-f.a}else{f.r+=f.sp*dt;if(f.r>420||f.r<100)f.sp*=-1;x=cx+Math.cos(f.dir)*f.r;z=cz+Math.sin(f.dir)*f.r;yaw=-f.dir+1.57}
    const s=f.cart?[3.6,2.4,2.2]:[1.3,2.6,1.3];dummy.position.set(x,hgt(x,z)+s[1]/2,z);dummy.scale.set(s[0],s[1],s[2]);dummy.rotation.set(0,yaw,0);dummy.updateMatrix();folkM.setMatrixAt(i,dummy.matrix)});folkM.instanceMatrix.needsUpdate=true};moveFolk(0);
  /* a dragon circling the keep, and hot-air balloons */
  const dragon=new T.Group();{const red=mat(0xb8453a),dark=mat(0x7a2a24);mesh(G.oct,red,0,0,0,2.4,2.2,11,dragon);mesh(G.cone,dark,0,.6,9.5,1.4,4,1.4,dragon).rotation.x=Math.PI/2;mesh(G.cone,red,0,0,-12,1,10,1,dragon).rotation.x=-Math.PI/2;
    const wingGeo=new T.BufferGeometry();wingGeo.setAttribute('position',new T.BufferAttribute(new Float32Array([0,0,3,0,0,-4,14,0,-6]),3));wingGeo.computeVertexNormals();const wm=new T.MeshPhongMaterial({color:0xd9683a,flatShading:true,side:T.DoubleSide});
    const wl=new T.Mesh(wingGeo,wm),wr=new T.Mesh(wingGeo,wm);wr.scale.x=-1;dragon.add(wl,wr);dragon.userData={wl,wr}}scene.add(dragon);
  const balloons=[];for(let i=0;i<5;i++){const b=new T.Group();mesh(G.ico,mat(pick([0xe9c85a,0xb8453a,0x3a5aa8,0x8e7cf0,0x5e9e4f])),0,0,0,7,8,7,b);mesh(G.box,mat(0x7a5232),0,-10,0,2.4,2,2.4,b);scene.add(b);balloons.push([b,rnd(0,6.283),rnd(220,340),rnd(70,120),rnd(.02,.05)])}

  /* Crystal Hollow */
  scatter('hollow',170,75,(x,z,y)=>{const h=rnd(6,18);BT.stem.add(x,y+h/2,z,h*.07,h,h*.07,0xd8d0e8);BT.cap.add(x,y+h+h*.08,z,h*.38,h*.18,h*.38,pick([0x7fe9ff,0xff8ac8,0x9b8cff,0x8ff0c8]))});
  scatter('hollow',170,100,(x,z,y)=>crys(x,z,y,rnd(1.5,6),pick([0x8e7cf0,0x6fd6ff,0xc59bff])));
  scatter('hollow',200,90,(x,z,y)=>pine(x,z,y,rnd(7,14),[0x24465a,0x1a3444]));
  scatter('hollow',130,90,(x,z,y)=>mush(x,z,y,rnd(.4,.9),pick([0x7fe9ff,0xff8ac8])));
  scatter('hollow',170,40,(x,z,y)=>rock(x,z,y,rnd(1,3),pick([0x3a3f5a,0x2f344a])));
  {const [hx,hz]=P.hollow.c;plight(0x7fe9ff,hx,hgt(hx,hz+5)+6,hz+5,45);plight(0xc59bff,hx+20,hgt(hx+20,hz-30)+6,hz-30,40)}

  /* Emberleaf Vale */
  scatter('vale',190,300,(x,z,y)=>tree(x,z,y,rnd(1.8,3.6),pick(AUT)));
  scatter('vale',160,60,(x,z,y)=>tree(x,z,y,rnd(1.2,2),[0xf2d36a,0xe0b84a],0xe8e2d0));
  scatter('vale',130,60,(x,z,y)=>mush(x,z,y,rnd(.3,.7),pick([0xd2543a,0xf0a24e])));
  {const [hx,hz]=P.vale.c;for(let k=0;k<10;k++){const a=k/10*6.283,x=hx+Math.cos(a)*10,z=hz+Math.sin(a)*10,y=hgt(x,z);BT.box.add(x,y+3,z,1.8,6.5,1.1,pick([0x8a8f8c,0x7a7f80,0x969b94]),-a);if(k%2===0){const a2=(k+1)/10*6.283;BT.box.add(hx+Math.cos((a+a2)/2)*10,y+6.6,hz+Math.sin((a+a2)/2)*10,4.2,1,1.2,0x8a8f8c,-(a+a2)/2+Math.PI/2)}}crys(hx,hz,hgt(hx,hz),1.4,0xffc86b)}

  /* Skyfall Isles */
  const wc=document.createElement('canvas');wc.width=32;wc.height=128;{const x=wc.getContext('2d');for(let i=0;i<32;i++){x.fillStyle=`rgba(${200+rnd(0,55)|0},${235+rnd(0,20)|0},255,${rnd(.55,1)})`;x.fillRect(i,0,1,128)}for(let i=0;i<40;i++){x.fillStyle='rgba(255,255,255,.9)';x.fillRect(rnd(0,32),rnd(0,128),rnd(1,3),rnd(6,20))}}
  const wtex=new T.CanvasTexture(wc);wtex.wrapS=wtex.wrapT=T.RepeatWrapping;
  const fallM=new T.MeshBasicMaterial({map:wtex,transparent:true,opacity:.9,side:T.DoubleSide});
  const IC=P.isles.c;
  const wg=new T.PlaneGeometry(760,760,64,64);wg.rotateX(-Math.PI/2);
  const water=new T.Mesh(wg,new T.MeshPhongMaterial({color:0x3fa8c0,specular:0x99ddee,shininess:90,flatShading:true,transparent:true,opacity:.88}));water.position.set(IC[0],LAKE,IC[1]);scene.add(water);
  const wp=wg.attributes.position;
  scatter('isles',330,260,(x,z,y)=>{if(y<LAKE+1.2)return false;rand()<.4?pine(x,z,y,rnd(6,12),pick(PINE)):tree(x,z,y,rnd(1.8,3.2),pick(GREEN))});
  const isles=[];
  for(let i=0,g=0;i<12&&g<300;g++){const a=rand()*6.283,r=rnd(25,230),x=IC[0]+Math.cos(a)*r,z=IC[1]+Math.sin(a)*r;if(Math.hypot(x-S3.add.p.x,z-S3.add.p.z)<55)continue;i++;
    const isl=new T.Group(),s=rnd(6,16),base=rnd(18,70);isl.position.set(x,base,z);
    const bottom=mesh(G.cone,mat(pick([0x7c8590,0x66707b])),0,-s*.8,0,s,s*1.6,s,isl);bottom.rotation.x=Math.PI;
    mesh(G.hex,mat(0x6fae6a),0,0,0,s,.9,s,isl);
    for(let k=0;k<rnd(2,6);k++){const tx=rnd(-.6,.6)*s,tz=rnd(-.6,.6)*s,tr=rnd(.9,1.8);if(rand()<.5){mesh(G.cyl,mat(0x5a3b2a),tx,tr*.75,tz,.25,tr*1.5,.25,isl);mesh(G.ico,mat(pick([0x8cc152,0x5e9e4f,0xf0a24e])),tx,tr*1.9,tz,tr,tr*.9,tr,isl)}else{for(let t=0;t<3;t++)mesh(G.cone,mat(t%2?0x33663a:0x4c8a4a),tx,tr*(.8+t*.6),tz,tr*(.8-t*.2),tr*1.1,tr*(.8-t*.2),isl)}}
    if(rand()<.6){const f=new T.Mesh(new T.PlaneGeometry(1.8,base+6),fallM);f.position.set(s*.93,-(base+6)/2,0);f.rotation.y=Math.PI/2;isl.add(f)}
    scene.add(isl);isles.push([isl,base,rnd(0,6)])}

  /* particles */
  const dot=shape=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');if(shape){x.fillStyle='#fff';x.beginPath();x.moveTo(32,6);x.lineTo(54,32);x.lineTo(32,58);x.lineTo(10,32);x.fill()}else{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.6)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}return new T.CanvasTexture(c)};
  const glow=dot(0),leaf=dot(1);const systems=[];
  const parts=(k,n,Rr,y0,y1,col,size,mode,tex,rise)=>{const c=P[k].c,pos=new Float32Array(n*3),bs=[];for(let i=0;i<n;i++){const a=rand()*6.283,r=Math.sqrt(rand())*Rr,x=c[0]+Math.cos(a)*r,z=c[1]+Math.sin(a)*r;bs.push([x,Math.max(hgt(x,z),LAKE)+rnd(y0,y1),z,rnd(0,6)])}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));const add=tex!==leaf;
    const p=new T.Points(g,new T.PointsMaterial({size,map:tex||glow,color:col,transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,alphaTest:add?0:.4}));p.frustumCulled=false;scene.add(p);
    const span=rise||14;
    const upd=t=>{for(let i=0;i<n;i++){const [x,y,z,ph]=bs[i],o=i*3;
      if(mode==='wander'){pos[o]=x+Math.sin(t*.5+ph)*.8;pos[o+1]=y+Math.sin(t*.8+ph*2)*.5;pos[o+2]=z+Math.cos(t*.4+ph)*.8}
      else if(mode==='rise'){pos[o]=x+Math.sin(t*.6+ph)*.6*span/14;pos[o+1]=y+((t*.7*span/14+ph*3)%span);pos[o+2]=z}
      else if(mode==='fall'){pos[o]=x+Math.sin(t*.9+ph)*2.2;pos[o+1]=y+14-((t*1.6+ph*5)%16);pos[o+2]=z+Math.cos(t*.7+ph)*1.6}
      else{pos[o]=x+Math.sin(t*.15+ph)*7;pos[o+1]=y+Math.sin(t*.3+ph)*1.5;pos[o+2]=z+Math.cos(t*.12+ph)*7}}g.attributes.position.needsUpdate=true};
    upd(0);systems.push(upd)};
  parts('glade',320,95,.6,5,0xffd98a,.55,'wander');
  parts('hollow',320,130,0,3,0x8ff6ff,.6,'rise');
  parts('vale',380,130,2,10,0xe8823a,.7,'fall',leaf);
  parts('citadel',160,230,6,10,0xd8d0c4,5,'rise',null,40);
  parts('isles',300,240,6,60,0xffffff,1,'drift');

  /* ===== the cavern: dome with a skylight, tree of life, terraced cliff villages, two tunnels ===== */
  const PASTEL=[0xffb8e6,0xd9b8ff,0xf2a6d8,0xb8a6ff,0xffc8f0];
  const WOOD=[0x8a6a42,0x7a5a36,0x9a7448],JUNGLE=[0x5fb87a,0x4fa86a,0x7fd08a,0x3f9a5a,0x8ae0a0];
  const cavMat=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,shininess:0,side:T.BackSide});
  // dome: a jittered half-sphere seen from inside, open at the top, with holes where the tunnels arrive
  {const g=new T.SphereGeometry(1,40,24,0,Math.PI*2,.2,Math.PI/2+.25-.2);g.scale(CV.R,CV.H,CV.R);g.translate(CV.x,CV.F,CV.z);
    const pa=g.attributes.position,seen=new Map();
    for(let i=0;i<pa.count;i++){const k=`${pa.getX(i).toFixed(1)},${pa.getY(i).toFixed(1)},${pa.getZ(i).toFixed(1)}`;if(!seen.has(k))seen.set(k,rnd(.95,1.03));const j=seen.get(k);pa.setXYZ(i,CV.x+(pa.getX(i)-CV.x)*j,CV.F+(pa.getY(i)-CV.F)*j,CV.z+(pa.getZ(i)-CV.z)*j)}
    let geo=faceCol(g,(x,y,z)=>{const h=(y-CV.F)/CV.H;if(h<.12)return C(pick([0x3f6a3a,0x4f7a42,0x456f3c]));if(h>.8&&rand()<.6)return C(pick([0x4f8a4a,0x5f9a52]));return C(rand()<.15?pick([0x7a6a8a,0x8a7298]):pick([0x6a6458,0x7a7266,0x5e584e])).offsetHSL(0,0,rnd(-.04,.04))});
    const P0=geo.attributes.position,C0=geo.attributes.color,keep=[],kc=[];
    for(let i=0;i<P0.count;i+=3){const cx=(P0.getX(i)+P0.getX(i+1)+P0.getX(i+2))/3,cy=(P0.getY(i)+P0.getY(i+1)+P0.getY(i+2))/3,cz=(P0.getZ(i)+P0.getZ(i+1)+P0.getZ(i+2))/3;
      if(Math.hypot(cx-ENT.x,cy-ENT.y,cz-ENT.z)<24||Math.hypot(cx-EXT.x,cy-EXT.y,cz-EXT.z)<24)continue;
      for(let k=0;k<3;k++){keep.push(P0.getX(i+k),P0.getY(i+k),P0.getZ(i+k));kc.push(C0.getX(i+k),C0.getY(i+k),C0.getZ(i+k))}}
    const d=new T.BufferGeometry();d.setAttribute('position',new T.Float32BufferAttribute(keep,3));d.setAttribute('color',new T.Float32BufferAttribute(kc,3));d.computeVertexNormals();
    const m=new T.Mesh(d,cavMat);m.frustumCulled=false;scene.add(m)}
  // jungle floor with a pool around the roots
  {const g=new T.CircleGeometry(CV.R+12,64,0,Math.PI*2);g.rotateX(-Math.PI/2);g.translate(CV.x,CV.F,CV.z);const pa=g.attributes.position;
    for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i),r=Math.hypot(x-CV.x,z-CV.z);pa.setY(i,CV.F+(r<85?-2:Math.sin(x*.05)*2+Math.cos(z*.06)*2)+ss(CV.R-90,CV.R+12,r)*28+rnd(-.6,.6))}
    const m=new T.Mesh(faceCol(g,(x,y,z)=>C(Math.hypot(x-CV.x,z-CV.z)<88?pick([0x6a5a3a,0x5a4a32]):pick(JUNGLE)).offsetHSL(0,0,rnd(-.04,.03))),new T.MeshPhongMaterial({vertexColors:true,flatShading:true,shininess:0}));m.frustumCulled=false;scene.add(m)}
  {const w=new T.Mesh(new T.CylinderGeometry(84,84,1,28),new T.MeshPhongMaterial({color:0x4fc0c8,specular:0xbff6ff,shininess:90,flatShading:true,transparent:true,opacity:.85}));w.position.set(CV.x,CV.F+.6,CV.z);scene.add(w)}
  // skylight shaft of light
  {const top=CV.H*Math.cos(.2)-6,g=new T.CylinderGeometry(CV.R*Math.sin(.2)*.9,140,top-30,28,1,true);const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xfff4d0,transparent:true,opacity:.09,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}));m.position.set(CV.x,CV.F+30+(top-30)/2,CV.z);scene.add(m)}
  // helper: a tapered cylinder between two points
  const UP=new T.Vector3(0,1,0);
  const limb=(a,b,r1,r2,mt)=>{const d=b.clone().sub(a),len=d.length(),m=new T.Mesh(new T.CylinderGeometry(r2,r1,len,7),mt);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UP,d.normalize());scene.add(m);return m};
  // the tree of life: twisted trunk, wrapping strands, roots into the pool, pale glowing branch tips, pastel canopy, hanging lights
  const bark=mat(0x6a4a32),bark2=mat(0x7a5a3a),glowBranch=new T.MeshBasicMaterial({color:0xfff0d6}),TH=330;
  const trunkR=h=>36*Math.pow(1-h/TH,.6)+7,trunkAt=h=>V3(CV.x+Math.sin(h*.018)*9,CV.F+h,CV.z+Math.cos(h*.018)*9);
  for(let i=0;i<18;i++){const h0=i/18*TH,h1=(i+1)/18*TH;limb(trunkAt(h0),trunkAt(h1),trunkR(h0),trunkR(h1),i%2?bark:bark2)}
  for(const ph of [0,Math.PI]){for(let i=0;i<30;i++){const h0=i/30*TH*.92,h1=(i+1)/30*TH*.92,s0=trunkAt(h0),s1=trunkAt(h1),a0=h0*.035+ph,a1=h1*.035+ph;
    limb(s0.clone().add(V3(Math.cos(a0)*trunkR(h0)*.85,0,Math.sin(a0)*trunkR(h0)*.85)),s1.clone().add(V3(Math.cos(a1)*trunkR(h1)*.85,0,Math.sin(a1)*trunkR(h1)*.85)),trunkR(h0)*.32,trunkR(h1)*.32,mat(ph?0xb08a5a:0x9a7a50))}}
  for(let k=0;k<9;k++){const a=k/9*6.283+rnd(-.2,.2);let p=trunkAt(8);let r=13;for(let s=0;s<3;s++){const q=p.clone().add(V3(Math.cos(a)*30,s<2?-4:-8,Math.sin(a)*30));limb(p,q,r,r*.6,bark);p=q;r*=.6}}
  const blobs=[],fruitPts=[];
  for(let k=0;k<13;k++){const h=rnd(190,320),a=k/13*6.283+rnd(-.25,.25);let p=trunkAt(h),dir=V3(Math.cos(a),rnd(.15,.5),Math.sin(a)).normalize(),r=Math.max(3,trunkR(h)*.45);
    for(let s=0;s<4;s++){const len=rnd(24,34),q=p.clone().addScaledVector(dir,len);limb(p,q,r,r*.7,s>=2?glowBranch:bark);blobs.push(q.clone());p=q;r*=.7;dir.y+=rnd(.1,.25);dir.normalize()}}
  blobs.forEach((b,i)=>{if(i%4===0)return;const s=rnd(10,20);BT.ico.add(b.x+rnd(-8,8),b.y+rnd(-4,8),b.z+rnd(-8,8),s,s*.75,s,i%3?pick(JUNGLE):pick(PASTEL));fruitPts.push(b)});
  const glowBall=batch(G.ico,new T.MeshBasicMaterial());
  fruitPts.forEach(b=>{for(let j=0;j<3;j++){const x=b.x+rnd(-14,14),z=b.z+rnd(-14,14),len=rnd(8,26);BT.trunk.add(x,b.y-len/2,z,.25,len,.25,0x4f8a4a,0);glowBall.add(x,b.y-len-1.5,z,1.8,1.8,1.8,pick([0xffd88a,0xffb8e6,0xffe6a0]))}});
  plight(0xffc8f0,CV.x,CV.F+240,CV.z,700);
  /* ----- the Rootkin: the people of the Heartroot cavern -----
     They came down the cave roads from the valley generations ago and stayed: the Heartroot (the tree) keeps
     the cavern warm, its fruit glows and feeds them, the skylight lets sun reach their gardens, the falls give water.
     They carved the steep cliff into terraces: flat ground for homes and gardens, each level one clan, all facing the tree.
     Rope bridges carry daily offerings and fruit harvests to the trunk; basket lifts haul water and food between levels;
     carved stairs link the terraces; each clan level has a council hearth where they meet and cook together, and the smoke
     rises out through the skylight. Crystals mined in the cave roads become lamps. Lantern strings light every terrace. */
  const ropeM0=new T.LineBasicMaterial({color:0x4a3a26});
  const fires=[],smokeSrc=[],TERR={},PEOPLE=[0xb8453a,0x3a5aa8,0xe9c85a,0x5e9e4f,0xe8dcc0,0x8e7cf0,0xd9783a,0xf2a6d8,0x6ad0c8];
  const folkS=batch(G.box,flatM());
  const person=(x,y,z,yaw)=>{folkS.add(x,y+1.3,z,1.2,2.6,1.2,pick(PEOPLE),yaw);glowBall.add(x,y+2.9,z,.55,.55,.55,pick([0xe8c8a0,0xc89a70,0x8a6a4a]))};
  const nearHole=(a,h)=>Math.abs(h-209)<45&&(Math.abs(Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2)))<.35||Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.35);
  const awayFromPath=(a,h)=>h<130||(Math.abs(Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2)))>.7&&Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))>.7);
  const at=(r,a,h)=>[CV.x+Math.cos(a)*r,CV.F+h,CV.z+Math.sin(a)*r];
  const hearth=(x,y,z,big)=>{for(let k=0;k<8;k++){const q=k/8*6.283;BT.box.add(x+Math.cos(q)*(big?3.2:2.2),y+.5,z+Math.sin(q)*(big?3.2:2.2),1.2,1,1.2,0x7a7f80,q)}
    glowBall.add(x,y+1.6,z,big?2.6:1.8,big?3.6:2.6,big?2.6:1.8,0xff9a3a);fires.push(V3(x,y+3.5,z));smokeSrc.push(V3(x,y+6,z));
    BT.trunk.add(x+1.8,y+3,z,.2,6,.2,0x4a3428,0,0,-.35);BT.trunk.add(x-1.8,y+3,z,.2,6,.2,0x4a3428,0,0,.35);glowBall.add(x,y+5,z,1.7,1.4,1.7,0x2a2622)};
  const hut=(x,y,z,face)=>{const hr=rnd(7,11),hh=rnd(9,14);BT.hex.add(x,y+hh/2,z,hr,hh,hr,pick(WOOD),0);glowBall.add(x,y+hh*.55,z,hr*1.04,.8,hr*1.04,0xffd88a);
    BT.roof.add(x,y+hh+hr*.6,z,hr*1.35,hr*1.3,hr*1.35,pick([0xc8a060,0x7a9a4a,0xb8865a,0xa87a9a]),0);
    BT.box.add(x+Math.cos(face)*hr*.98,y+3,z+Math.sin(face)*hr*.98,.6,6,3.4,0x3a2a1e,-face);
    if(rand()<.3){const cx=x-Math.cos(face)*hr*.4,cz=z-Math.sin(face)*hr*.4;BT.box.add(cx,y+hh+hr*.9,cz,1.6,5,1.6,0x6a6458,0);smokeSrc.push(V3(cx,y+hh+hr*1.5,cz))}};
  const plaza=(h,a)=>{const t=TERR[h],r=t.rin-9,[x,y,z]=at(r,a,h);
    const m=new T.Mesh(G.hex8,mat(0x968672));m.position.set(x,y-1.5,z);m.scale.set(19,3,19);scene.add(m);
    BT.hex.add(x,y+.25,z,17.5,.5,17.5,0x6fae5a,0); /* mossy floor */
    hearth(x,y,z,true);
    for(let k=0;k<7;k++){const q=k/7*6.283+.2;BT.box.add(x+Math.cos(q)*10,y+.7,z+Math.sin(q)*10,1.4,1.4,6,0x7a5a36,-q)}
    for(let k=0;k<9;k++){const q=rnd(0,6.283),d=rnd(6,14);person(x+Math.cos(q)*d,y,z+Math.sin(q)*d,q)}
    // a market stall at the plaza edge
    const sq=a+.08,[sx,,sz]=at(t.rin+8,sq,h);BT.box.add(sx,y+1.6,sz,6,3.2,3,0x8a6a42,-sq);BT.box.add(sx,y+5.4,sz,7.5,.4,4.6,pick(PASTEL),-sq,0,.25)};
  // terraces: stone ledges with a parapet, homes against the cliff, gardens at the edge, crystal lamps, kitchens
  for(const h of [40,95,150,205,255,300]){const rw=wallR(h)-3,depth=h>250?32:44,rin=rw-depth,n=56;TERR[h]={h,rw,rin,depth};let lamp=[];
    for(let i=0;i<n;i++){const a=i/n*6.283;if(nearHole(a,h)){lamp=[];continue}const rm=(rw+rin)/2,len=2*Math.PI*rm/n+1.5,[x,,z]=at(rm,a,h);
      BT.box.add(x,CV.F+h-4,z,depth,8,len,pick([0x8a7a68,0x7a6c5c,0x968672]),-a);BT.box.add(x,CV.F+h+.2,z,depth-1.2,.6,len-.4,pick([0x5f9a4a,0x6fae5a,0x7a8a5a]),-a);
      BT.box.add(...at(rin+.8,a,h+1.4),1.4,2.4,len,0x7a6c5c,-a);
      const y=CV.F+h+.5,slot=i%4;
      if(slot!==3){const [hx,,hz]=at(rw-rnd(9,13),a+rnd(-.015,.015),h);hut(hx,y,hz,a+Math.PI)}
      if(slot===1||slot===2){for(const dr of [6,11]){const [px,,pz]=at(rin+dr,a,h);BT.box.add(px,y+.6,pz,3,1.2,len*.7,0x6a4a32,-a);for(let k=0;k<4;k++){const [cx,,cz]=at(rin+dr,a+(k-1.5)*len*.17/rm,h);BT.ico.add(cx,y+2,cz,1.2,1.4,1.2,pick([0x8ac85a,0xd8c84a,0x6fae4a,0xe89a5a]))}}}
      if(slot===3){if(rand()<.45){const [kx,,kz]=at(rin+14,a,h);hearth(kx,y,kz,false);person(kx+2.5,y,kz+2,a)}else{const [sx,,sz]=at(rin+12,a,h);BT.box.add(sx,y+1.6,sz,3,3.2,6,0x8a6a42,-a);BT.box.add(sx,y+5.2,sz,4.6,.4,7.5,pick(PASTEL),-a,0,.2)}}
      if(i%2===0){const [lx,,lz]=at(rin+3,a,h);BT.trunk.add(lx,y+4,lz,.25,8,.25,0x4a3428,0);glowBall.add(lx,y+8.4,lz,1.2,1.6,1.2,pick(PASTEL));lamp.push(V3(lx,y+8,lz))}
      if(lamp.length>=2){const A=lamp[lamp.length-2],B=lamp[lamp.length-1],pts=[];for(let k=0;k<=6;k++){const u=k/6;pts.push(A.clone().lerp(B,u).add(V3(0,-2.2*4*u*(1-u),0)))}
        scene.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0x4a3a26})));glowBall.add(pts[2].x,pts[2].y-.6,pts[2].z,.7,.7,.7,0xffd88a);glowBall.add(pts[4].x,pts[4].y-.6,pts[4].z,.7,.7,.7,0xffb8e6)}}}
  // council hearths: one or two per clan level, on round platforms that jut out toward the tree
  [[40,1.2],[40,3.9],[95,2.4],[95,5.0],[150,2.9],[150,4.6],[255,3.4]].forEach(([h,a])=>{if(awayFromPath(a,h)&&!nearHole(a,h))plaza(h,a)});
  // carved stairs between levels, hugging the cliff
  const lv=[40,95,150,205,255,300];
  for(let j=0;j<lv.length-1;j++)for(const a0 of [.9+j*.7,2.7+j*.5,4.5+j*.6]){if(nearHole(a0,lv[j+1])||nearHole(a0,lv[j]))continue;const n=16;
    for(let k=1;k<n;k++){const u=k/n,h=lv[j]+(lv[j+1]-lv[j])*u,a=a0+u*.16,[x,y,z]=at(wallR(h)-7,a,h);BT.box.add(x,y-.6,z,6,1.4,4,0x8a7a68,-a)}}
  // basket lifts hauling water and food between levels
  const lifts=[];
  [[40,95,2.0],[95,150,3.6],[150,205,1.4],[150,205,4.0],[205,255,3.0],[40,95,5.6]].forEach(([h0,h1,a])=>{if(nearHole(a,h1))return;const r=Math.min(TERR[h0].rin+5,TERR[h1].rw-4),[x,,z]=at(r,a,0);
    scene.add(new T.Line(new T.BufferGeometry().setFromPoints([V3(x,CV.F+h0,z),V3(x,CV.F+h1+12,z)]),ropeM0));BT.box.add(x,CV.F+h1+12,z,5,.6,.6,0x6a4a32,-a);
    const b=new T.Mesh(G.box,mat(0x9a7448));b.scale.set(3,2.4,3);scene.add(b);lifts.push([b,x,z,h0+1.2,h1+1.2,rnd(0,6)])});
  // shrine rings on the trunk where the bridges arrive, with lanterns; standing stones and pilgrims around the pool
  for(const h of [40,95,150]){const c=trunkAt(h),r=trunkR(h)+10,m=new T.Mesh(G.hex8,mat(0x8a6a42));m.position.set(c.x,c.y-1,c.z);m.scale.set(r,2,r);scene.add(m);
    for(let k=0;k<10;k++){const q=k/10*6.283;glowBall.add(c.x+Math.cos(q)*(r-1),c.y+2.5,c.z+Math.sin(q)*(r-1),.9,1.4,.9,pick([0xffd88a,0xffb8e6]))}}
  for(let k=0;k<14;k++){const q=k/14*6.283,[x,y,z]=at(97,q,0);BT.box.add(x,y+5,z,2.4,10,1.6,pick([0x8a8f8c,0x7a7f80]),-q);glowBall.add(x+Math.cos(q)*-2,y+.8,z+Math.sin(q)*-2,.8,.8,.8,0xffd88a)}
  // prayer-flag strings from the top terrace up into the canopy
  for(let k=0;k<12;k++){const a=k/12*6.283+.13,A=V3(...at(TERR[300].rin+2,a,302)),tp=trunkAt(322),B=V3(tp.x+Math.cos(a)*(trunkR(322)+2),tp.y,tp.z+Math.sin(a)*(trunkR(322)+2)),pts=[];
    for(let i=0;i<=20;i++){const u=i/20;pts.push(A.clone().lerp(B,u).add(V3(0,-10*4*u*(1-u),0)))}scene.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),ropeM0));
    pts.forEach((p,i)=>{if(i%2)BT.box.add(p.x,p.y-1.2,p.z,1.6,2.2,.2,pick([0xffb8e6,0xd9b8ff,0xffd88a,0x8ae0a0,0xff9a7a]),-a+Math.PI/2)})}
  // the people: walking their terraces, and pilgrims circling the pool
  const walkers=[];
  for(const h of [40,95,150,205,255,300]){const t=TERR[h];for(let k=0;k<26;k++){let a=rnd(0,6.283);if(nearHole(a,h))a+=.8;walkers.push({h,r:t.rin+rnd(15,t.depth-14),a,sp:rnd(.9,1.8)*pick([-1,1]),c:pick(PEOPLE)})}}
  for(let k=0;k<30;k++)walkers.push({h:0,r:rnd(102,112),a:rnd(0,6.283),sp:rnd(.8,1.4),c:pick([0xe8dcc0,0xf2e8d8,0xd8c8e8])});
  const walkM=new T.InstancedMesh(G.box,flatM(),walkers.length);walkM.frustumCulled=false;walkers.forEach((w,i)=>walkM.setColorAt(i,C(w.c)));scene.add(walkM);
  const moveWalkers=dt=>{walkers.forEach((w,i)=>{const na=w.a+w.sp*dt/w.r;if(w.h&&nearHole(na,w.h))w.sp*=-1;else w.a=na;const [x,y,z]=at(w.r,w.a,w.h);
    const fy=w.h?y+.5:CV.F+Math.sin(x*.05)*2+Math.cos(z*.06)*2;dummy.position.set(x,fy+1.3,z);dummy.scale.set(1.2,2.6,1.2);dummy.rotation.set(0,-w.a,0);dummy.updateMatrix();walkM.setMatrixAt(i,dummy.matrix)});walkM.instanceMatrix.needsUpdate=true};moveWalkers(0);
  // wooden bridges with rope rails between terraces and the tree (kept clear of the camera's path)
  const plank=mat(0x8a6a42),ropeM=ropeM0;
  const bridge=(h,a)=>{const rw=TERR[h].rin,A=V3(CV.x+Math.cos(a)*rw,CV.F+h,CV.z+Math.sin(a)*rw),tp=trunkAt(h),B=V3(tp.x+Math.cos(a)*(trunkR(h)+10),CV.F+h,tp.z+Math.sin(a)*(trunkR(h)+10));
    const n=10,sag=Math.min(9,A.distanceTo(B)*.035),pts=[];for(let i=0;i<=n;i++){const u=i/n;pts.push(A.clone().lerp(B,u).add(V3(0,-sag*4*u*(1-u),0)))}
    for(let i=0;i<n;i++){const d=pts[i+1].clone().sub(pts[i]),m=new T.Mesh(G.box,plank);m.position.copy(pts[i]).addScaledVector(d,.5);m.scale.set(4.2,.7,d.length()+.3);m.lookAt(pts[i+1]);scene.add(m)}
    const side=V3(-Math.sin(a),0,Math.cos(a));for(const s of [-2.2,2.2]){const rp=pts.map((p,i)=>p.clone().addScaledVector(side,s).add(V3(0,3.2-sag*.3*4*(i/n)*(1-i/n),0)));scene.add(new T.Line(new T.BufferGeometry().setFromPoints(rp),ropeM))}
    if(rand()<.6)person(pts[4].x,pts[4].y-sag*.1,pts[4].z,a)};
  [[40,.4],[40,2.2],[40,4.1],[95,1.1],[95,3.3],[95,5.4],[150,.55],[205,.95],[255,2.6],[255,4.7],[300,1.4],[300,3.8]].forEach(([h,a])=>bridge(h,a));
  // hanging vines and ropes from the ceiling (short where the camera flies)
  for(let i=0;i<170;i++){const a=rnd(0,6.283),pol=rnd(.22,1.05),r=CV.R*Math.sin(pol)*.96,top=CV.F+CV.H*Math.cos(pol)*.96,x=CV.x+Math.cos(a)*r,z=CV.z+Math.sin(a)*r;
    let len=rnd(25,150);if(r>150&&r<270)len=Math.min(len,Math.max(8,top-(CV.F+245)));BT.trunk.add(x,top-len/2,z,.35,len,.35,pick([0x3f8a4a,0x4f9a52,0x5a7a3a]),0);if(rand()<.4)glowBall.add(x,top-len-1.2,z,1.4,1.4,1.4,pick([0xffd88a,0xffb8e6]))}
  // jungle plants and pastel crystals on the floor
  for(let i=0;i<220;i++){const a=rnd(0,6.283),r=rnd(95,CV.R-20),x=CV.x+Math.cos(a)*r,z=CV.z+Math.sin(a)*r,y=CV.F+Math.sin(x*.05)*2+Math.cos(z*.06)*2+ss(CV.R-90,CV.R+12,r)*28;
    if(rand()<.55){const s=rnd(3,8);BT.ico.add(x,y+s*.6,z,s,s*.8,s,pick(JUNGLE))}else if(rand()<.6){const h=rnd(8,18);BT.cone.add(x,y+h/2,z,rnd(1.5,3),h,rnd(1.5,3),pick(JUNGLE),rand()*6,rnd(-.3,.3),rnd(-.3,.3))}else crys(x,z,y,rnd(1.5,4),pick(PASTEL))}
  // waterfalls from ledges high on the wall
  [[.6,300],[2.9,290],[4.4,310]].forEach(([a,h])=>{const r=wallR(h)-10,m=new T.Mesh(new T.PlaneGeometry(9,h),fallM);m.position.set(CV.x+Math.cos(a)*r,CV.F+h/2,CV.z+Math.sin(a)*r);m.lookAt(CV.x,CV.F+h/2,CV.z);scene.add(m)});
  // tunnels: rough rock tubes lined with pastel crystals; rock outcrops frame both cave mouths
  const tunA=new T.CatmullRomCurve3([MA.clone(),V3(0,MA.y,-200),V3(-4,MA.y-4,-228),V3(-30,MA.y-45,-272),V3(-80,(MA.y+ENT.y)/2,-345),V3(-35,ENT.y+55,-445),ENT.clone()],false,'centripetal');
  const tunB=new T.CatmullRomCurve3([EXT.clone(),V3(420,CV.F+225,-850),V3(470,CV.F+245,-990),V3(420,CV.F+270,-1150),V3(330,(CV.F+270+MB.y)/2,-1235),V3(288,MB.y-30,-1270),V3(262,MB.y-3,-1285),MB.clone()],false,'centripetal');
  const tubeMat=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,shininess:0,side:T.BackSide});
  for(const cu of [tunA,tunB]){const g=new T.TubeGeometry(cu,170,13,9,false),pa=g.attributes.position;for(let i=0;i<pa.count;i++)pa.setXYZ(i,pa.getX(i)+rnd(-1.4,1.4),pa.getY(i)+rnd(-1.4,1.4),pa.getZ(i)+rnd(-1.4,1.4));
    const m=new T.Mesh(faceCol(g,()=>C(rand()<.12?pick([0x6a5a7a,0x7a6a8a]):pick([0x4a4238,0x5a5044,0x3e3a34])).offsetHSL(0,0,rnd(-.03,.03))),tubeMat);m.frustumCulled=false;scene.add(m);
    for(let t=.06;t<.96;t+=.035){const p=cu.getPointAt(t),tg=cu.getTangentAt(t),n=V3(rnd(-1,1),rnd(-1,1),rnd(-1,1)).cross(tg).normalize();const q=p.addScaledVector(n,10.5);crys(q.x,q.z,q.y-.6,1.1,pick(PASTEL))}
    for(let t=.04;t<.98;t+=.03){const p=cu.getPointAt(t),tg=cu.getTangentAt(t),up=V3(0,1,0).addScaledVector(tg,-tg.y).normalize();const q=p.clone().addScaledVector(up,9.5);BT.trunk.add(q.x,q.y+1.2,q.z,.12,2.4,.12,0x4a3a26,0);glowBall.add(q.x,q.y-.4,q.z,.9,1.3,.9,0xffd88a)}}
  // cave mouths: an arch of boulders round the opening, rock walls either side, a roof over the first stretch, a mound behind; every rock rests on the ground
  const outcrop=(M,cu,fromStart)=>{const len=cu.getLength(),pt=d=>cu.getPointAt(fromStart?Math.min(1,d/len):Math.max(0,1-d/len));
    const d0=pt(20).sub(M).setY(0).normalize(),side=V3(-d0.z,0,d0.x);
    for(let k=0;k<13;k++){const a=-.25+k/12*(Math.PI+.5),p=M.clone().addScaledVector(side,Math.cos(a)*23).add(V3(0,Math.sin(a)*19+3,0)).addScaledVector(d0,rnd(2,6));const s=rnd(9,14);rock(p.x,p.z,Math.max(p.y-6,hgt(p.x,p.z)),s,pick(ROCK))}
    for(let d=8;d<=40;d+=8){const c=pt(d),g=hgt(c.x,c.z);
      for(const sd of [-1,1]){const q=c.clone().addScaledVector(side,sd*rnd(22,28));rock(q.x,q.z,hgt(q.x,q.z),rnd(12,19),pick(ROCK))}
      if(c.y+13>g-6){const s=rnd(13,17);rock(c.x,c.z,Math.max(g,c.y+13)+s*.1,s,pick(ROCK))}}
  };
  outcrop(MA,tunA,true);outcrop(MB,tunB,false);
  // drifting pink motes around the tree
  {const n=380,pos=new Float32Array(n*3),bs=[];for(let i=0;i<n;i++){const a=rnd(0,6.283),r=rnd(20,300);bs.push([CV.x+Math.cos(a)*r,CV.F+rnd(15,340),CV.z+Math.sin(a)*r,rnd(0,6)])}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));const p=new T.Points(g,new T.PointsMaterial({size:1.6,map:glow,color:0xffc8f0,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));p.frustumCulled=false;scene.add(p);
    systems.push(t=>{for(let i=0;i<n;i++){const [x,y,z,ph]=bs[i],o=i*3;pos[o]=x+Math.sin(t*.3+ph)*3;pos[o+1]=y+Math.sin(t*.5+ph*2)*2.5;pos[o+2]=z+Math.cos(t*.25+ph)*3}g.attributes.position.needsUpdate=true})}
  {const per=6,n=Math.min(smokeSrc.length,90)*per,pos=new Float32Array(n*3),bs=[];for(let i=0;i<n;i++){const s0=smokeSrc[Math.floor(i/per)];bs.push([s0.x,s0.y,s0.z,rnd(0,6)])}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));const pm=new T.Points(g,new T.PointsMaterial({size:5,map:glow,color:0xb8b0a8,transparent:true,opacity:.45,depthWrite:false}));pm.frustumCulled=false;scene.add(pm);
    systems.push(t=>{for(let i=0;i<n;i++){const [x,y,z,ph]=bs[i],o=i*3,u=((t*.12+ph/6)%1);pos[o]=x+Math.sin(t*.7+ph)*u*4;pos[o+1]=y+u*38;pos[o+2]=z+Math.cos(t*.6+ph)*u*4}g.attributes.position.needsUpdate=true})}
  // fire glows that flicker
  const fireSprites=fires.slice(0,70).map(f=>{const s=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xffa040,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));s.position.copy(f);s.scale.set(18,18,1);scene.add(s);return [s,rnd(0,6)]});
  if(fires.length)plight(0xffa050,fires[0].x,fires[0].y+4,fires[0].z,260);
  glowBall.build();folkS.build();
  /* wisps along the glade path */
  const wisps=[];
  for(let i=0;i<8;i++){const g=new T.Group();g.add(new T.Mesh(new T.IcosahedronGeometry(.22,1),new T.MeshBasicMaterial({color:0xd8fdff})));const s=new T.Sprite(new T.SpriteMaterial({map:glow,color:0x7fe9ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));s.scale.set(2.4,2.4,1);g.add(s);if(i<2)g.add(new T.PointLight(0x7fe9ff,1.1,10));scene.add(g);wisps.push([g,rnd(-90,22),rnd(0,6),rnd(.6,1.2)])}
  Object.values(BT).forEach(b=>b.build());

  /* atmosphere blends with position */
  const CAVATM={fog:0x6a9a80,top:0x7fb8e8,hor:0xe8f4f0,glow:0xfff2c0,hs:0xf2dcff,hg:0x2f5a3a,sun:0xfff0d8,si:.75};let under=0;
  const atm={};['fog','top','hor','glow','hs','hg','sun'].forEach(k=>atm[k]=new T.Color());const ac=new T.Color(),lastB=new T.Vector3(1e9,0,0);
  const blend=p=>{if(p.distanceTo(lastB)<.6)return;lastB.copy(p);const srcs=PK.map(k=>[P[k],gs(p.x,p.z,P[k].c,P[k].rout*.75)]);srcs.push([WILD,.04]);const tot=srcs.reduce((s,a)=>s+a[1],0);
    Object.keys(atm).forEach(key=>{atm[key].setRGB(0,0,0);srcs.forEach(([b,w])=>{ac.set(b[key]);atm[key].r+=ac.r*w/tot;atm[key].g+=ac.g*w/tot;atm[key].b+=ac.b*w/tot})});
    under=ss(-30,-170,p.y);sun.intensity=srcs.reduce((s,[b,w])=>s+b.si*w/tot,0)*(1-under)+CAVATM.si*under;if(under>0)Object.keys(atm).forEach(k=>atm[k].lerp(ac.set(CAVATM[k]),under));scene.fog.color.copy(atm.fog);hemi.color.copy(atm.hs);hemi.groundColor.copy(atm.hg);sun.color.copy(atm.sun);paintSky(atm.top,atm.hor,atm.glow);
    ringMats.forEach(r=>r.m.color.copy(r.base).lerp(atm.hor,.55));snowMat.m.color.copy(snowMat.base).lerp(atm.hor,.35)};

  /* flights: climb, rocket across the land, dive in */
  const cp=new T.Vector3(),cl=new T.Vector3();let fl=null,started=false,calm=1;
  W3.goTo=v=>{cine=null;if(roam){roam=null;keys.clear()}const s=S3[v]||S3.picker,name=P[s.k].name;
    if(!started||W3.still){cp.copy(s.p);cl.copy(s.l);fl=null;W3.onArrive(name);return}
    const a=cp.clone(),b=s.p.clone(),dist=Math.hypot(b.x-a.x,b.z-a.z);
    if(dist<2){fl={simple:1,t:0,dur:.8,p0:a,p1:b,l0:cl.clone(),l1:s.l.clone(),name};return}
    /* one smooth arc: ease up to a cruise height above every ridge on the route, hold it, ease down */
    const N=Math.max(24,Math.round(dist/30)),ux=(b.x-a.x)/dist,uz=(b.z-a.z)/dist,gnd=[];
    for(let i=0;i<=N;i++){const f=i/N,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f;let g=-1e9;for(const o of [-40,0,40])g=Math.max(g,hgt(x-o*uz,z+o*ux));gnd.push(g)}
    const cruise=Math.max(...gnd.slice(1,N),a.y,b.y)+45;
    const up=(w,f)=>a.y+(cruise-a.y)*ss(0,w,f),down=(w,f)=>b.y+(cruise-b.y)*ss(1,1-w,f);
    const clears=(fn,w,from,to)=>{for(let i=1;i<N;i++){const f=i/N;if(f<from||f>to)continue;if(fn(w,f)<gnd[i]+12)return false}return true};
    let wu=.06,wd=.06;for(const w of [.32,.24,.17,.11,.06])if(clears(up,w,0,.5)){wu=w;break}
    for(const w of [.32,.24,.17,.11,.06])if(clears(down,w,.5,1)){wd=w;break}
    fl={at:f=>new T.Vector3(a.x+(b.x-a.x)*f,f<.5?up(wu,f):down(wd,f),a.z+(b.z-a.z)*f),t:0,dur:4.6+dist/1300,l0:cl.clone(),l1:s.l.clone(),name};W3.onArrive('')};

  /* login cinematic: Glade → cave → cavern around the tree of life → cave → out into the Citadel valley */
  let cine=null,CINE=null;
  const buildCine=()=>{const st=S3.picker.p,en=S3.library.p,pts=[st.clone(),V3(0,st.y+3,-50),V3(0,MA.y+3,-125),V3(MA.x,MA.y+1,MA.z+25)];
    for(let i=0;i<=12;i++)pts.push(tunA.getPointAt(i/12));
    pts.push(cav(255,Math.PI/2,200));
    for(let a=Math.PI/2+.35;a<Math.PI*2-.3;a+=.3){const u=(a-Math.PI/2)/(1.5*Math.PI);pts.push(cav(232+14*Math.sin(u*Math.PI*3),a,200-75*Math.sin(u*Math.PI)))}
    pts.push(cav(255,Math.PI*2,203));
    for(let i=0;i<=14;i++)pts.push(tunB.getPointAt(i/14));
    pts.push(MB.clone().add(V3(-30,2,-8)),V3(110,(MB.y+en.y)/2-8,-1312),en.clone());
    const curve=new T.CatmullRomCurve3(pts,false,'centripetal'),len=curve.getLength(),N=900,ts=[0];
    for(let i=1;i<=N;i++){const f=(i-.5)/N,q=curve.getPointAt(f),dh=Math.hypot(q.x-CV.x,q.z-CV.z),inCav=ss(CV.R+20,CV.R-60,dh)*ss(CV.F+CV.H,CV.F+CV.H-60,q.y);
      const v=(150-30*inCav)*(.22+.78*ss(0,.05,f))*(.3+.7*ss(1,.94,f));ts.push(ts[i-1]+len/N/v)}
    return {curve,len,ts,T:ts[N],N}};
  W3.cinematic=done=>{CINE=CINE||buildCine();cine={...CINE,t:0,done};fl=null;cp.copy(S3.picker.p);cl.copy(S3.picker.l);lastB.set(1e9,0,0);W3.onArrive('')};
  W3.skipCinematic=()=>{if(cine)cine.t=cine.T};
  W3.inCinematic=()=>!!cine;
  const clT=new T.Vector3();

  /* free roam: arrows/WASD move, mouse looks, Space/Shift up/down, 1–5 speed */
  let roam=null;const keys=new Set(),SPEEDS=[0,10,30,90,260,750];
  const tunPts=[...[0,1].flatMap(i=>[tunA,tunB][i].getSpacedPoints(160))];
  const inCaves=p=>{const dh=Math.hypot(p.x-CV.x,p.z-CV.z);if(dh<CV.R&&p.y>CV.F&&p.y<CV.F+CV.H)return 'cavern';for(const q of tunPts)if(q.distanceToSquared(p)<169)return 'tunnel';return null};
  W3.roam=on=>{if(on){cine=null;fl=null;const d=cl.clone().sub(cp).normalize();roam={yaw:Math.atan2(d.x,d.z),pitch:Math.asin(Math.max(-1,Math.min(1,d.y))),speed:3,v:new T.Vector3()};W3.paused=false;W3.onArrive('')}else roam=null;keys.clear();return !!roam};
  W3.look=(dx,dy)=>{if(!roam)return;roam.yaw-=dx*.0025;roam.pitch=Math.max(-1.45,Math.min(1.45,roam.pitch-dy*.0025))};
  W3.roamSpeed=()=>roam?roam.speed:0;
  const MOVE=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight'];
  addEventListener('keydown',e=>{if(!roam||/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||''))return;
    if(/^Digit[1-5]$/.test(e.code)||/^Numpad[1-5]$/.test(e.code)){roam.speed=+e.code.slice(-1);W3.onRoamSpeed&&W3.onRoamSpeed(roam.speed)}
    if(MOVE.includes(e.code)){keys.add(e.code);e.preventDefault()}});
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());

  let mx=0,my=0;addEventListener('pointermove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5});
  const size=()=>{R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};size();addEventListener('resize',size);
  let last=performance.now(),t=0,placed=false;
  const tick=now=>{requestAnimationFrame(tick);const raw=Math.min(.25,(now-last)/1000),dt=Math.min(.05,raw);last=now;started=true;if(W3.paused)return;
    let rush=0;
    if(fl){fl.t=Math.min(1,fl.t+raw/fl.dur);const k=fl.t,A=.2,V=1/(1-A),e=k<A?V*k*k/(2*A):k>1-A?1-V*(1-k)**2/(2*A):V*(k-A/2);
      if(fl.simple){cp.lerpVectors(fl.p0,fl.p1,e);cl.lerpVectors(fl.l0,fl.l1,e)}
      else{rush=Math.min(1,k/A,(1-k)/A);cp.copy(fl.at(e));const ah=fl.at(Math.min(1,e+.025));ah.y-=14;if(e<.06)cl.lerpVectors(fl.l0,ah,ss(0,.06,e));else if(e>.92)cl.lerpVectors(ah,fl.l1,ss(.92,1,e));else cl.copy(ah)}
      if(fl.t>=1){W3.onArrive(fl.name);fl=null}}
    if(cine){cine.t=Math.min(cine.T,cine.t+raw);let lo=0,hi=cine.N;while(hi-lo>1){const m=(lo+hi)>>1;if(cine.ts[m]<=cine.t)lo=m;else hi=m}
      const f=Math.min(1,(lo+(cine.t-cine.ts[lo])/Math.max(1e-6,cine.ts[hi]-cine.ts[lo]))/cine.N);
      cp.copy(cine.curve.getPointAt(f));const ah=cine.curve.getPointAt(Math.min(1,f+25/cine.len));
      const dh=Math.hypot(cp.x-CV.x,cp.z-CV.z);ah.lerp(V3(CV.x,cp.y+12,CV.z),.16*ss(CV.R-10,CV.R-90,dh)*ss(CV.F+CV.H,CV.F+CV.H-50,cp.y));
      if(f<.03)clT.lerpVectors(S3.picker.l,ah,ss(0,.03,f));else if(f>.93)clT.lerpVectors(ah,S3.library.l,ss(.93,1,f));else clT.copy(ah);
      cl.lerp(clT,f>.985?1:1-Math.exp(-raw*7));
      if(cine.t>=cine.T){const d=cine.done;cine=null;cp.copy(S3.library.p);cl.copy(S3.library.l);d&&d()}}
    if(roam){const f=V3(Math.sin(roam.yaw)*Math.cos(roam.pitch),Math.sin(roam.pitch),Math.cos(roam.yaw)*Math.cos(roam.pitch)),r=V3(-Math.cos(roam.yaw),0,Math.sin(roam.yaw)),mv=V3();
      if(keys.has('ArrowUp')||keys.has('KeyW'))mv.add(f);if(keys.has('ArrowDown')||keys.has('KeyS'))mv.sub(f);if(keys.has('ArrowLeft')||keys.has('KeyA'))mv.sub(r);if(keys.has('ArrowRight')||keys.has('KeyD'))mv.add(r);
      if(keys.has('Space'))mv.y+=1;if(keys.has('ShiftLeft')||keys.has('ShiftRight'))mv.y-=1;
      if(mv.lengthSq()>0)mv.normalize().multiplyScalar(SPEEDS[roam.speed]);roam.v.lerp(mv,1-Math.exp(-raw*6));cp.addScaledVector(roam.v,raw);
      {const dx=cp.x,dz=cp.z+250,d=Math.hypot(dx,dz);if(d>3300){cp.x=dx/d*3300;cp.z=dz/d*3300-250}}cp.y=Math.min(2000,cp.y);
      const g=hgt(cp.x,cp.z)+2.5;if(cp.y<g){const c=inCaves(cp);if(c==='cavern')cp.y=Math.max(cp.y,CV.F+3);else if(!c)cp.y=g}
      cl.copy(cp).add(f)}
    cam.fov=55+12*rush;cam.updateProjectionMatrix();scene.fog.far=(1600+500*rush)*(1-under)+900*under;scene.fog.near=140*(1-under)+25*under;
    if(!W3.still)t+=dt;
    calm+=((fl||cine||roam||W3.still?0:1)-calm)*Math.min(1,dt*1.5);
    cam.position.set(cp.x+(Math.sin(t*.12)*.8+mx*1.6)*calm,cp.y+(Math.sin(t*.17)*.3-my*.8)*calm,cp.z);cam.lookAt(cl);sky.position.copy(cam.position);
    blend(cp);
    if(!W3.still||!placed){placed=true;
      systems.forEach(u=>u(t));moveFolk(W3.still?0:dt);
      for(const w of wisps){const z=((w[1]+t*w[3]*2+90)%115)-90,x=pathX(z)+Math.sin(t*w[3]+w[2])*3;w[0].position.set(x,hgt(x,z)+1.6+Math.sin(t*1.7+w[2])*.5,z)}
      for(let i=0;i<wp.count;i++){const x=wp.getX(i),z=wp.getZ(i);wp.setY(i,Math.sin(x*.05+t)*.4+Math.cos(z*.045+t*1.3)*.4)}wp.needsUpdate=true;
      isles.forEach(([g,b,ph])=>{g.position.y=b+Math.sin(t*.4+ph)*1.5;g.rotation.y=t*.02+ph});
      mills.forEach(([h,s])=>h.rotation.z=t*s);flags.forEach(([f,ph])=>f.rotation.y=Math.sin(t*2+ph)*.35);
      {const a=t*.12;dragon.position.set(cx+Math.cos(a)*170,y0+105+Math.sin(t*.7)*12,cz+Math.sin(a)*170);dragon.rotation.set(0,-a,Math.sin(t*.7)*.12);const fl2=Math.sin(t*5)*.7;dragon.userData.wl.rotation.z=fl2;dragon.userData.wr.rotation.z=-fl2}
      balloons.forEach(([b,a0,r,h,s])=>{const a=a0+t*s;b.position.set(cx+Math.cos(a)*r,y0+h+Math.sin(t*.5+a0)*4,cz+Math.sin(a)*r)});
      wtex.offset.y=-t*1.4;moveWalkers(W3.still?0:dt);lifts.forEach(([b,x,z,h0,h1,ph])=>{const u=.5-.5*Math.cos(t*.25+ph);b.position.set(x,CV.F+h0+(h1-h0)*u,z)});fireSprites.forEach(([s,ph])=>{const k=18*(1+.18*Math.sin(t*13+ph)+.1*Math.sin(t*7.3+ph*2));s.scale.set(k,k,1)});lights.forEach((l,i)=>l.intensity=1.1+Math.sin(t*1.5+i)*.3)}
    R.render(scene,cam)};
  requestAnimationFrame(tick);W3.ok=true;
}catch(e){console.log('3D scene unavailable',e)}
}
