// La scena 3D: tutto è modellato in codice con three.js r128
var Scena=(()=>{
const {sin,cos,PI,hypot,random,min,max,floor,atan2,abs}=Math;
const V=(x,y,z)=>new THREE.Vector3(x,y,z), cl=(v,a=0,b=1)=>min(b,max(a,v)), sm=(a,b,v)=>{v=cl((v-a)/(b-a));return v*v*(3-2*v)}, mix=(a,b,t)=>a+(b-a)*t;
let seme=11; const R=(a=1,b)=>{seme=(seme*16807)%2147483647;const r=seme/2147483647;return b===undefined?r*a:a+r*(b-a)};
const C=c=>new THREE.Color(c).convertSRGBToLinear();
let T,scene,cam,ren,orol=0,prima=0,matte,luce,sky,neve,albero,stella,team=[],scia,redini,treno=[],fumo,frames=[],pupazzo,omino,lampSlitta,lucine=[],apertura=1,aprendo=false,pLiscio=0,sezioni=[];

/* ---- piccolo modellatore: pezzi -> una sola mesh con colori per vertice ---- */
function mesh(pezzi,mat){
  const pos=[],nor=[],col=[];
  for(const [geo,c,p=[0,0,0],r=[0,0,0],s=1] of pezzi){
    const g=(geo.index?geo.toNonIndexed():geo.clone()), k=Array.isArray(s)?s:[s,s,s];
    g.applyMatrix4(new T.Matrix4().compose(V(...p),new T.Quaternion().setFromEuler(new T.Euler(...r)),V(...k)));
    const q=C(c); for(let i=0;i<g.attributes.position.count;i++)col.push(q.r,q.g,q.b);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
  }
  const b=new T.BufferGeometry();
  b.setAttribute('position',new T.Float32BufferAttribute(pos,3)); b.setAttribute('normal',new T.Float32BufferAttribute(nor,3)); b.setAttribute('color',new T.Float32BufferAttribute(col,3));
  const m=new T.Mesh(b,mat||matte); m.castShadow=!mat; m.receiveShadow=!mat; return m;
}
const box=(x,y,z)=>new T.BoxGeometry(x,y,z), sph=(r,n=18)=>new T.SphereGeometry(r,n,floor(n*.7)), cyl=(a,b,h,n=12)=>new T.CylinderGeometry(a,b,h,n), con=(r,h,n=14)=>new T.ConeGeometry(r,h,n), tor=(r,t,a=PI*2)=>new T.TorusGeometry(r,t,8,28,a);
const tubo=(pts,r,n=30)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),n,r,8);
function bastone(a,b,r,r2){ // cilindro da a a b
  const A=V(...a),B=V(...b),g=cyl(r2??r,r,A.distanceTo(B),7);
  g.applyMatrix4(new T.Matrix4().compose(A.clone().add(B).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),B.clone().sub(A).normalize()),V(1,1,1))); return g;
}
const quota=(x,z)=>{const r=hypot(x,z);return sm(17,48,r)*(2.2+1.9*sin(x*.11+1)*cos(z*.09)+1.2*sin(x*.23+z*.17))+.07*sin(x*.9)*cos(z*.8)};

/* ---- luci puntiformi (scintillano, si accendono dal basso) ---- */
const LUCI_V=`attribute float dim;attribute float fase;attribute vec3 tinta;uniform float t,on,px;varying vec3 c;varying float a;
void main(){vec4 m=modelViewMatrix*vec4(position,1.);c=tinta;a=(.62+.38*sin(t*2.6+fase*6.28))*smoothstep(0.,.12,on*1.12-fase*.0-clamp(position.y/9.5,0.,1.)*step(on,.999));gl_PointSize=min(dim*px/-m.z,px*.12);gl_Position=projectionMatrix*m;}`;
const LUCI_F=`varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float g=pow(max(0.,1.-d),2.6);gl_FragColor=vec4(c*g*1.1+vec3(1.,.95,.85)*smoothstep(.2,.05,d),1.)*a*step(d,1.);}`;
function luci(lista){
  const g=new T.BufferGeometry(),f=(k,n)=>new T.Float32BufferAttribute(lista.flatMap(k),n);
  g.setAttribute('position',f(l=>l.p,3)); g.setAttribute('dim',f(l=>[l.d||.5],1)); g.setAttribute('fase',f(()=>[R()],1)); g.setAttribute('tinta',f(l=>{const c=new T.Color(l.c||'#ffc66b');return[c.r,c.g,c.b]},3));
  const m=new T.ShaderMaterial({uniforms:{t:{value:0},on:{value:1},px:{value:800}},vertexShader:LUCI_V,fragmentShader:LUCI_F,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const p=new T.Points(g,m); p.frustumCulled=false; lucine.push(m); return p;
}

/* ---- cielo, neve, terra ---- */
function cielo(){
  sky=new T.Mesh(new T.SphereGeometry(180,32,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{t:{value:0}},
  vertexShader:`varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 d;uniform float t;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 v=normalize(d);float y=v.y;
   vec3 c=mix(vec3(.95,.62,.56),vec3(.52,.34,.58),smoothstep(-.02,.16,y));c=mix(c,vec3(.17,.19,.44),smoothstep(.12,.42,y));c=mix(c,vec3(.05,.08,.23),smoothstep(.38,.9,y));
   vec2 s=vec2(atan(v.x,v.z)*42.,y*62.);vec2 q=floor(s);float r=h(q);float st=step(.93,r)*smoothstep(.16,.0,length(fract(s)-.5-.3*(vec2(h(q+3.),h(q+7.))-.5)));
   c+=st*smoothstep(.14,.45,y)*(.55+.45*sin(t*1.7+r*400.));
   vec2 o=normalize(v.xz+1e-5);float a=atan(v.x,v.z);float w=n(o*2.4+20.+vec2(t*.04,t*.05))*.24+.36;float b=smoothstep(w-.03,w,y)*smoothstep(w+.34,w,y);
   c+=b*(.45+.55*n(o*22.+50.+t*.2))*mix(vec3(.1,.62,.45),vec3(.45,.2,.6),smoothstep(w,w+.26,y))*.5*smoothstep(-.2,.5,sin(a*2.+2.));
   gl_FragColor=vec4(c,1.);}`}));
  scene.add(sky);
  const lunaPos=V(15,31,-105);
  const luna=new T.Mesh(sph(8,40),new T.ShaderMaterial({vertexShader:`varying vec3 p;void main(){p=position/8.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 p;void main(){float m=0.;m+=smoothstep(.42,.3,length(p.xy-vec2(-.3,.25)));m+=smoothstep(.3,.18,length(p.xy-vec2(.32,.42)));m+=smoothstep(.36,.2,length(p.xy-vec2(.2,-.35)));gl_FragColor=vec4(mix(vec3(1.,.96,.86),vec3(.9,.82,.76),m*.7),1.);}`}));
  luna.position.copy(lunaPos); scene.add(luna); scene.add(luci([{p:[15,31,-107],d:75,c:'#8a6a58'}]));
  const N=1500,b=new Float32Array(N*3); for(let i=0;i<N*3;i++)b[i]=random()*40;
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(b,3));
  neve=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0},px:{value:800},o:{value:V(0,0,0)}},
   vertexShader:`uniform float t,px;uniform vec3 o;varying float a;void main(){vec3 p=position;float k=fract(p.x*7.3);p.y-=t*(.9+k);p.x+=sin(t*.6+k*20.)*.7+t*.25;p=mod(p-o,40.)-20.+o;vec4 m=modelViewMatrix*vec4(p,1.);a=smoothstep(.6,3.,-m.z)*smoothstep(20.,12.,-m.z);gl_PointSize=min((.07+.07*k)*px/-m.z,px*.016);gl_Position=projectionMatrix*m;}`,
   fragmentShader:`varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.98,.97,smoothstep(1.,.2,d)*a*.9);}`}));
  neve.frustumCulled=false; scene.add(neve);
}
function terra(){
  const g=new T.PlaneGeometry(230,230,130,130); g.rotateX(-PI/2); const p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,quota(p.getX(i),p.getZ(i))); g.computeVertexNormals();
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color:C('#e9ecff'),roughness:.95})); m.receiveShadow=true; scene.add(m);
  const monti=[]; for(let i=0;i<30;i++){const a=i/30*PI*2+R(-.08,.08),r=R(100,125),h=R(17,38); const x=sin(a)*r,z=cos(a)*r; monti.push([con(h*.95,h,6),'#6d6aa3',[x,h/2-3,z],[0,R(3),0]],[con(h*.42,h*.44,6),'#f1e4ee',[x,h*.79-3,z],[0,R(3),0]])}
  scene.add(mesh(monti,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1})));
  // bosco
  const pz=[[cyl(.18,.24,1),'#5a3a2c',[0,.4,0]]]; for(let i=0;i<4;i++){const r=1.5-i*.33,y=1.3+i*.95; pz.push([con(r,1.7,9),['#1d4a44','#225650','#28635a','#2f7065'][i],[0,y,0]],[con(r*.72,.95,9),'#f4f3ff',[0,y+.42,0]])}
  const m0=mesh(pz), N=230, im=new T.InstancedMesh(m0.geometry,matte,N), M=new T.Matrix4(),q=new T.Quaternion();
  for(let i=0;i<N;i++){let x,z;do{const a=R(PI*2),r=R(25,72);x=sin(a)*r;z=cos(a)*r}while(z>8&&abs(x)<z*.42+3); const s=R(.9,2.3); M.compose(V(x,quota(x,z)-.1,z),q.setFromEuler(new T.Euler(0,R(6),0)),V(s,s*R(.9,1.25),s)); im.setMatrixAt(i,M)}
  im.frustumCulled=false; scene.add(im);
}

/* ---- albero grande ---- */
function faiAlbero(){
  albero=new T.Group(); const H=9, rag=y=>3.5*(1-(y-.9)/(H-.7));
  albero.add(mesh([[cyl(.4,.5,1.4),'#5a3827',[0,.6,0]],[con(2.9,H-1.2,20),'#0f3328',[0,H/2+.4,0]]]));
  const gr=con(.17,1,5); gr.rotateX(PI/2); gr.translate(0,0,.5); gr.scale(1.5,.6,1);
  const N=1500,im=new T.InstancedMesh(gr,new T.MeshStandardMaterial({roughness:.85}),N),M=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ');
  for(let i=0;i<N;i++){const f=i/N, liv=1-Math.sqrt(1-f*.985), y=mix(1,H-.1,liv), a=i*2.39996, r=rag(y), l=mix(1.35,.4,liv)*R(.8,1.15);
    e.set(.42+R(-.12,.2),a,0); M.compose(V(sin(a)*(r-l*.62),y,cos(a)*(r-l*.62)),q.setFromEuler(e),V(1,1,l)); im.setMatrixAt(i,M);
    im.setColorAt(i,R()<.13?C('#dfe9f2'):C(['#1f6b48','#19583d','#2a7d52','#14503a'][floor(R(4))]))}
  im.castShadow=true; im.frustumCulled=false; albero.add(im);
  const pal=(n,cols)=>{const B=new T.InstancedMesh(sph(1,16),new T.MeshPhongMaterial({shininess:120,specular:C('#fff0d0')}),n); for(let i=0;i<n;i++){const y=mix(1.1,H-.9,1-Math.sqrt(1-(i+.5)/n)),a=i*2.39996+1,r=rag(y)+.02,s=R(.12,.2);M.compose(V(sin(a)*r,y-.18,cos(a)*r),q.identity(),V(s,s,s));B.setMatrixAt(i,M);B.setColorAt(i,C(cols[i%cols.length]))}B.frustumCulled=false;return B};
  albero.add(pal(120,['#c9152a','#e2a93c','#c9152a','#f3ece4','#c9152a']));
  const sp=[]; for(let i=0;i<=170;i++){const f=i/170,y=mix(1.2,H-.6,f),a=f*PI*2*6.5; sp.push([sin(a)*(rag(y)+.04),y-.12*sin(i*1.5),cos(a)*(rag(y)+.04)])}
  albero.add(mesh([[tubo(sp,.045,420),'#e8b64c']],new T.MeshPhongMaterial({vertexColors:true,shininess:90,emissive:C('#4a2c06')})));
  const L=[]; for(let i=0;i<330;i++){const y=mix(1,H-.3,1-Math.sqrt(1-(i+.5)/330)),a=i*2.39996+.5,r=rag(y)+.1; L.push({p:[sin(a)*r,y,cos(a)*r],d:R(.42,.7),c:['#ffb84d','#ffd9a0','#ff7a4a','#ffc45e'][i%4]})}
  albero.luci=luci(L); albero.add(albero.luci);
  const s=new T.Shape(); for(let i=0;i<10;i++){const a=i*PI/5,r=i%2?.27:.66;s[i?'lineTo':'moveTo'](sin(a)*r,cos(a)*r)}
  const sg=new T.ExtrudeGeometry(s,{depth:.1,bevelEnabled:true,bevelSize:.05,bevelThickness:.09,bevelSegments:1}); sg.translate(0,0,-.05);
  stella=new T.Group(); stella.add(new T.Mesh(sg,new T.MeshStandardMaterial({color:C('#ffd257'),emissive:C('#e08a1c'),roughness:.35}))); stella.add(stella.al=luci([{p:[0,0,.1],d:5,c:'#ffb04a'}])); stella.position.y=H+.35; albero.add(stella);
  scene.add(albero);
  // regali
  const g=[]; const cols=[['#c4182b','#f3d07c'],['#1d6b4c','#f4efe6'],['#f1e7d8','#c4182b'],['#e0a838','#8d0f1b'],['#355a9e','#f3d07c']];
  for(let i=0;i<17;i++){const a=i/17*PI*2+R(-.1,.1),r=R(3,3.9),w=R(.55,1),h=R(.45,.95),[c,n]=cols[i%5],x=sin(a)*r,z=cos(a)*r,ro=[0,R(3),0];
    g.push([box(w,h,w),c,[x,h/2,z],ro],[box(w*1.02,h*1.01,w*.18),n,[x,h/2,z],ro],[box(w*.18,h*1.01,w*1.02),n,[x,h/2,z],ro],[tor(.13,.04),n,[x-.1,h+.1,z],[0,ro[1],.7]],[tor(.13,.04),n,[x+.1,h+.1,z],[0,ro[1],-.7]])}
  scene.add(mesh(g));
}

/* ---- villaggio ---- */
function villaggio(){
  const p=[],w=[],L=[];
  const casa=(x,z,ry,s,muro,tetto,chiesa)=>{
    const c=cos(ry),n=sin(ry),at=(X,Y,Z)=>[x+(X*c+Z*n)*s,Y*s+quota(x,z)-.05,z+(-X*n+Z*c)*s],add=(l,g,col,P,r=[0,0,0])=>l.push([g,col,at(...P),[r[0],ry,r[2]],s]);
    const t=new T.Shape(); t.moveTo(-1.75,0);t.lineTo(0,1.75);t.lineTo(1.75,0);t.lineTo(-1.75,0); const fr=new T.ExtrudeGeometry(t,{depth:3,bevelEnabled:false}); fr.translate(0,0,-1.5);
    add(p,box(3.2,2.4,3),muro,[0,1.2,0]); add(p,fr,muro,[0,2.35,0]);
    for(const k of[-1,1]){ // falde: legno sotto, neve sopra
      const f=(d,h,col)=>{const g=box(2.75,h,3.7);g.rotateZ(-k*PI/4);g.translate(k*(.98+d*.7),3.28+d*.7,0);p.push([g,col,at(0,0,0),[0,ry,0],s])}; f(0,.14,tetto); f(.15,.2,'#f6f4ff')}
    add(p,box(.5,1.3,.5),'#8a4a3c',[-.95,4.1,-.6]); add(p,box(.62,.16,.62),'#f6f4ff',[-.95,4.8,-.6]);
    add(p,box(.8,1.4,.1),'#6b2a20',[0,.7,1.52]); add(p,tor(.2,.06),'#2a7d52',[0,1.02,1.6]);
    for(const k of[-1,1]){add(w,box(.6,.7,.06),'#ffcf7a',[k*1.02,1.35,1.52]);add(p,box(.76,.1,.16),'#f6f4ff',[k*1.02,.94,1.55]);add(p,box(.06,.7,.09),'#6b2a20',[k*1.02,1.35,1.53]);add(p,box(.6,.06,.09),'#6b2a20',[k*1.02,1.35,1.53]);add(w,box(.06,.7,.8),'#ffcf7a',[k*1.6,1.35,0]);L.push({p:at(k*1.02,1.35,1.8),d:2.2*s,c:'#a8602a'})}
    add(w,cyl(.26,.26,.06,18),'#ffcf7a',[0,3.05,1.52],[PI/2,0,0]);
    for(let i=0;i<=14;i++){const k=i/7-1;L.push({p:at(k*1.95,4.22-abs(k)*1.93,1.92),d:.42,c:['#ff6a4a','#ffd070','#7fe0a0'][i%3]})}
    if(chiesa){add(p,box(1.3,5,1.3),muro,[0,2.5,1.9]);const cu=con(1.15,2.4,4);cu.rotateY(PI/4);add(p,cu,tetto,[0,6.2,1.9]);add(p,sph(.28),'#e8b64c',[0,4.3,2.6]);add(w,box(.5,.9,.06),'#ffcf7a',[0,3.1,2.57]);add(p,box(.08,.7,.08),'#e8b64c',[0,7.7,1.9]);add(p,box(.4,.08,.08),'#e8b64c',[0,7.8,1.9])}
  };
  casa(-7.4,-6,.55,1,'#b8433a','#5b2a2a'); casa(7.6,-6.6,-.5,1.05,'#efe0c8','#7a2f2a'); casa(-13.5,-2.5,.95,1.05,'#3f7f6c','#3b2a35'); casa(13.8,-3,-.95,1,'#d08a4e','#4b2a2a');
  casa(-3.2,-14,.15,1.25,'#efe6dc','#6b3340',1); casa(4.8,-15,-.2,1,'#7a4f8a','#3b2a45'); casa(-11.5,-13,.5,1.1,'#d9a24a','#5b2a2a'); casa(12.8,-13,-.6,1.15,'#a83a44','#402630');
  // lampioni e bastoncini di zucchero
  for(const g of[-48,-16,16,48]){const a=g*PI/180,x=sin(a)*10.6,z=cos(a)*10.6,y=quota(x,z);
    p.push([cyl(.07,.12,2.7),'#2b2438',[x,y+1.35,z]],[cyl(.24,.16,.45,6),'#2b2438',[x,y+3.2,z]],[con(.34,.3,6),'#f6f4ff',[x,y+3.52,z]],[tor(.2,.05),'#2a7d52',[x,y+2.4,z]]); w.push([cyl(.19,.15,.4,6),'#ffd890',[x,y+2.88,z]]); L.push({p:[x,y+2.9,z],d:3.4,c:'#b8722e'});
    for(const o of[-.13,.13]){const b=a+o,X=sin(b)*9.3,Z=cos(b)*9.3; for(let i=0;i<9;i++)p.push([cyl(.09,.09,.17),i%2?'#d01c30':'#fff6f0',[X,.08+i*.165,Z]]); for(let i=0;i<8;i++){const f=i/7*PI;p.push([sph(.1,9),i%2?'#d01c30':'#fff6f0',[X+(.24-.24*cos(f))*cos(b),1.5+.26*sin(f),Z-(.24-.24*cos(f))*sin(b)]])}}}
  scene.add(mesh(p)); scene.add(mesh(w,new T.MeshBasicMaterial({vertexColors:true}))); scene.add(luci(L));
}

/* ---- pupazzo di neve, omino di pan di zenzero, trenino ---- */
function amici(){
  pupazzo=new T.Group(); const b='#fbfaff',k='#221c28';
  const nz=con(.09,.55,10); nz.rotateX(PI/2);
  pupazzo.add(mesh([[sph(.8,26),b,[0,.7,0],[0,0,0],[1,.92,1]],[sph(.58,24),b,[0,1.65,0]],[sph(.42,24),b,[0,2.4,0]],[nz,'#ef7a28',[0,2.38,.6]],[sph(.055,8),k,[-.15,2.52,.38]],[sph(.055,8),k,[.15,2.52,.38]],
    ...[-2,-1,0,1,2].map(i=>[sph(.032,7),k,[i*.075,2.2+abs(i)*.03,.385]]),[sph(.06,8),k,[0,1.85,.55]],[sph(.06,8),k,[0,1.6,.58]],[tor(.4,.12),'#c9152a',[0,2.07,0],[PI/2,0,0]],[box(.2,.75,.09),'#c9152a',[.24,1.72,.54],[-.12,0,.1]],[box(.22,.1,.1),'#f3d07c',[.21,1.45,.6],[-.12,0,.1]],
    [cyl(.52,.52,.06,22),k,[0,2.72,0]],[cyl(.34,.36,.55,22),k,[0,3,0]],[cyl(.37,.37,.12,22),'#c9152a',[0,2.82,0]],[bastone([.5,1.75,0],[1.25,1.4,.1],.04),'#5a3a2c']]));
  const br=pupazzo.br=new T.Group(); br.position.set(-.5,1.75,0); br.add(mesh([[bastone([0,0,0],[-.8,.5,.05],.04),'#5a3a2c'],[bastone([-.62,.38,.04],[-.66,.68,.04],.03),'#5a3a2c'],[bastone([-.62,.38,.04],[-.95,.4,.04],.03),'#5a3a2c'],[sph(.13,10),'#2a7d52',[-.82,.52,.05]]])); pupazzo.add(br);
  pupazzo.position.set(-4.6,0,4.9); pupazzo.rotation.y=-.45; scene.add(pupazzo);
  const z='#b06a35',g='#fff6ea'; omino=new T.Group();
  omino.add(mesh([[sph(.42,22),z,[0,1.62,0],[0,0,0],[1,1,.4]],[sph(.44,22),z,[0,.95,0],[0,0,0],[.9,1.15,.4]],[bastone([-.3,1.15,0],[-.75,1.5,0],.15),z],[bastone([.3,1.15,0],[.75,.95,0],.15),z],[sph(.16),z,[-.77,1.52,0]],[sph(.16),z,[.77,.94,0]],[bastone([-.15,.7,0],[-.28,.15,0],.18),z],[bastone([.15,.7,0],[.28,.15,0],.18),z],
    [sph(.05,8),g,[-.14,1.72,.17]],[sph(.05,8),g,[.14,1.72,.17]],[tor(.16,.028,PI),g,[0,1.58,.17],[0,0,PI]],[sph(.06,8),'#c9152a',[0,1.18,.19]],[sph(.06,8),'#2a9d62',[0,.95,.19]],[sph(.06,8),'#c9152a',[0,.72,.18]],[box(.3,.05,.1),g,[-.27,.28,.13],[0,0,.2]],[box(.3,.05,.1),g,[.27,.28,.13],[0,0,-.2]]]));
  omino.position.set(-2.6,0,6.1); omino.rotation.y=-.3; scene.add(omino);
  const bin=[]; for(let i=0;i<64;i++){const a=i/64*PI*2;bin.push([box(.8,.05,.13),'#6b4430',[sin(a)*4.85,.09,cos(a)*4.85],[0,a+PI/2,0]])} for(const r of[4.6,5.1]){const t=new T.TorusGeometry(r,.035,6,90);t.rotateX(PI/2);bin.push([t,'#b9b3c9',[0,.15,0]])} scene.add(mesh(bin));
  const ruote=(n,c)=>{const o=[];for(let i=0;i<n;i++)for(const s of[-1,1]){const r=cyl(.17,.17,.08,14);r.rotateZ(PI/2);o.push([r,c,[s*.3,.3,-.38+i*.76/(n-1)]])}return o};
  const cald=cyl(.27,.27,.85,18); cald.rotateX(PI/2); const naso=sph(.27,16);
  treno.push(mesh([...ruote(3,'#e8b64c'),[box(.62,.12,1.2),k,[0,.42,0]],[cald,'#1f6b48',[0,.76,.2]],[naso,'#c9152a',[0,.76,.62],[0,0,0],[1,1,.4]],[box(.62,.75,.42),'#c9152a',[0,.85,-.38]],[box(.78,.08,.6),'#f3d07c',[0,1.26,-.38]],[cyl(.13,.08,.4),k,[0,1.18,.42]],[sph(.1),'#e8b64c',[0,1.07,.12]]]));
  [['#c9152a','#f3d07c'],['#e0a838','#c9152a'],['#355a9e','#f4efe6']].forEach(([c,r])=>treno.push(mesh([...ruote(2,'#e8b64c'),[box(.62,.42,1),c,[0,.6,0]],[box(.4,.4,.4),r,[0,.95,.2],[0,.4,0]],[box(.34,.34,.34),'#1f6b48',[.02,.92,-.24],[0,.9,0]],[box(.05,.1,.34),'#c9b89a',[0,.42,.6]]])));
  treno.forEach(t=>scene.add(t));
  fumo=[...Array(7)].map(()=>{const m=new T.Mesh(sph(.2,10),new T.MeshStandardMaterial({color:C('#f3eef8'),transparent:true,roughness:1}));scene.add(m);return m});
}

/* ---- slitta e renne: ognuna segue la stessa rotta in un punto diverso ---- */
const rotta=a=>V(sin(a)*15,11.2+1.1*sin(a*2+.6),cos(a)*15);
const orienta=(o,a)=>{o.position.copy(rotta(a));o.lookAt(rotta(a+.02))};
function renna(rossa){
  const g=new T.Group(),m='#8a5637',s='#6e4129',c='#ecd6b8',k='#1f1618',p=[];
  p.push([sph(.42,20),m,[0,1.2,-.05],[0,0,0],[.85,.92,1.55]],[sph(.36,18),c,[0,1.08,.38],[0,0,0],[.8,.95,.9]],[bastone([0,1.32,.42],[0,1.95,.78],.24,.16),m],[sph(.23,18),m,[0,2.05,.88],[.3,0,0],[.88,.95,1.2]],[sph(.15,14),c,[0,1.95,1.13],[.2,0,0],[.95,.85,1.2]],[sph(.14,10),c,[0,1.38,-.72]],
    [tor(.35,.05),'#c9152a',[0,1.2,.14],[0,0,0],[.98,1.08,1]],[tor(.24,.05),'#c9152a',[0,1.6,.58],[-1,0,0]],[sph(.075,8),'#f0c04c',[0,1.36,.79]]);
  for(const x of[-1,1]){p.push([sph(.045,8),k,[x*.16,2.12,1.04]],[con(.08,.27,8),m,[x*.27,2.17,.78],[0,0,-x*1.25]]);
    const A=[x*.1,2.22,.8],B=[x*.3,2.6,.66],D=[x*.42,3.02,.8]; p.push([bastone(A,B,.04,.034),s],[bastone(B,D,.034,.018),s],[bastone(B,[x*.6,2.76,.6],.028,.014),s],[bastone([x*.18,2.38,.75],[x*.2,2.52,1.08],.028,.014),s],[bastone([x*.37,2.84,.74],[x*.62,3.04,.95],.022,.012),s])}
  p.push([sph(rossa?.1:.065,12),rossa?'#ff2a22':k,[0,1.99,1.33]]);
  g.add(mesh(p)); g.gambe=[];
  for(const [x,z]of[[-.18,.42],[.18,.42],[-.18,-.48],[.18,-.48]]){const l=new T.Group(); l.position.set(x,1.05,z); l.add(mesh([[bastone([0,0,0],[0,-.48,.03],.105,.065),m],[bastone([0,-.48,.03],[0,-.92,-.03],.06,.045),c],[cyl(.06,.075,.12),k,[0,-.97,-.03]]])); g.add(l); g.gambe.push(l)}
  if(rossa)g.add(luci([{p:[0,1.99,1.42],d:2.2,c:'#ff3a26'}]));
  return g;
}
function slitta(){
  const g=new T.Group(),s=new T.Shape(); s.moveTo(-1.25,.5);s.lineTo(.75,.5);s.bezierCurveTo(1.25,.5,1.35,.95,1.3,1.45);s.bezierCurveTo(1.05,1.15,.8,1,.35,1);s.bezierCurveTo(-.2,1,-.35,1.2,-.55,1.6);s.bezierCurveTo(-.8,2.05,-1.3,2.1,-1.6,1.95);s.bezierCurveTo(-1.35,1.6,-1.6,.9,-1.25,.5);
  const lato=d=>{const e=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:2,curveSegments:14});e.translate(0,0,-d/2);e.rotateY(-PI/2);return e};
  const bordo=[[-1.6,1.98],[-1.2,2.05],[-.8,1.9],[-.55,1.62],[-.3,1.2],[.1,1.03],[.5,1.02],[.9,1.14],[1.3,1.5]];
  const p=[[lato(.08),'#b5121f',[-.62,0,0]],[lato(.08),'#b5121f',[.62,0,0]],[box(1.3,.12,2),'#7c0d18',[0,.55,-.2]],[box(1.25,.85,.1),'#b5121f',[0,1.02,1.12],[.35,0,0]],[box(1.25,1.35,.12),'#8d0f1b',[0,1.3,-1.42],[-.12,0,0]],[box(1.2,.35,.6),'#8d0f1b',[0,.85,-.35]]];
  for(const x of[-.66,.66]){p.push([tubo(bordo.map(([z,y])=>[x,y,z]),.05),'#eebc52'],[tubo([[x,.18,-1.7],[x,.14,-.6],[x,.14,.8],[x,.22,1.5],[x,.6,1.85],[x,.88,1.62],[x,.72,1.42]],.055,40),'#eebc52']); for(const z of[-.95,0,.8])p.push([bastone([x,.15,z],[x,.55,z*.92],.04),'#eebc52'])}
  // sacco e doni
  p.push([sph(.62,20),'#7a4a2c',[0,1.55,-.98],[0,0,0],[.95,1.15,.8]],[cyl(.3,.42,.3),'#7a4a2c',[0,2.25,-.98]],[tor(.31,.05),'#eebc52',[0,2.18,-.98],[PI/2,0,0]],[box(.4,.4,.4),'#1f6b48',[-.2,2.5,-.95],[.3,.5,.2]],[box(.42,.08,.42),'#f3d07c',[-.2,2.5,-.95],[.3,.5,.2]],[box(.32,.36,.32),'#f1e7d8',[.24,2.48,-1],[0,.3,-.3]],[box(.34,.07,.34),'#c9152a',[.24,2.48,-1],[0,.3,-.3]]);
  // Babbo Natale
  const r='#cf1a2b',b='#fdfaf6',f='#f0b896';
  p.push([sph(.5,22),r,[0,1.38,-.2],[0,0,0],[1,1.08,.9]],[tor(.485,.055),'#241a1c',[0,1.3,-.2],[PI/2,0,0],[1,.92,1]],[box(.2,.16,.06),'#eebc52',[0,1.3,.27]],[sph(.29,20),f,[0,2.08,-.14]],[sph(.31,20),b,[0,1.92,-.06],[0,0,0],[1,1.08,.95]],[sph(.2,14),b,[0,1.68,.08],[0,0,0],[1,1.2,.8]],[sph(.075,10),'#e88f78',[0,2.08,.18]],[sph(.1,10),b,[-.09,1.99,.18],[0,0,.4],[1.4,.6,.7]],[sph(.1,10),b,[.09,1.99,.18],[0,0,-.4],[1.4,.6,.7]],[sph(.035,8),'#241a1c',[-.1,2.17,.13]],[sph(.035,8),'#241a1c',[.1,2.17,.13]],
    [tor(.27,.085),b,[0,2.27,-.16],[PI/2-.15,0,0]],[con(.27,.5,16),r,[0,2.5,-.2],[-.25,0,0]],[bastone([0,2.66,-.26],[.16,2.62,-.56],.1,.05),r],[sph(.1,12),b,[.18,2.58,-.62]],[bastone([.4,1.62,-.12],[.42,1.36,.42],.15,.12),r],[sph(.13),'#241a1c',[.42,1.36,.54]],[tor(.12,.05),b,[.42,1.37,.42]]);
  g.add(mesh(p)); const br=g.br=new T.Group(); br.position.set(-.4,1.65,-.15); br.add(mesh([[bastone([0,0,0],[-.3,.58,.08],.15,.12),r],[tor(.12,.05),b,[-.29,.56,.08],[PI/2,-.45,0]],[sph(.13),'#241a1c',[-.35,.7,.1]]])); g.add(br);
  return g;
}
function convoglio(){
  const s=slitta(); team.push({o:s,off:0,x:0}); const passo=.145;
  for(let i=0;i<7;i++){const cop=floor(i/2),capo=i===6; team.push({o:renna(capo),off:.235+cop*passo,x:capo?0:(i%2?.55:-.55),f:R(6)})}
  team.forEach(m=>{const g=new T.Group();g.add(m.o);m.o.position.x=m.x;m.g=g;scene.add(g)});
  lampSlitta=new T.PointLight(C('#ffc48a'),1.5,16,1.6); scene.add(lampSlitta);
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(new Float32Array(12*3),3)); redini=new T.LineSegments(g,new T.LineBasicMaterial({color:C('#f0c04c')})); redini.frustumCulled=false; scene.add(redini);
  scia=luci([...Array(170)].map((_,i)=>({p:[0,0,0],d:R(.25,.6)*(1-i/200),c:['#ffc45e','#ffe6b8','#ff9a6a'][i%3]}))); scia.j=[...Array(170)].map(()=>[R(-.7,.7),R(-.5,.5),R(-.7,.7)]); scene.add(scia);
}

/* ---- foto appese ---- */
function foto(){
  FOTO.forEach((f,i)=>{
    const g=new T.Group(),or=f.w>f.h,h=or?2.55:3.35,w=h*f.w/f.h; const im=new Image(),t=new T.Texture(im); t.encoding=T.sRGBEncoding; t.minFilter=T.LinearFilter; t.generateMipmaps=false; im.onload=()=>{t.needsUpdate=true}; im.src=f.src;
    const y=h/2+.2, fi=[[-.42,.12,.35],[.42,.12,-.35]];
    g.add(mesh([[box(w+.3,h+.62,.07),'#fffaf0',[0,-.16,-.045]],[box(w+.5,h+.82,.05),'#b5121f',[0,-.16,-.1]],...fi.map(([x,Y,r])=>[tor(.24,.075),'#c9152a',[x*.62,y+.14+Y*.4,.06],[0,0,r],[1.35,.85,1]]),[sph(.13),'#e8b64c',[0,y+.16,.1]],[box(.16,.62,.04),'#c9152a',[-.17,y-.2,.04],[0,0,-.28]],[box(.16,.62,.04),'#c9152a',[.17,y-.2,.04],[0,0,.28]]]));
    g.add(new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,fog:false})));
    const L=[],W=w/2+.22,Hs=h/2+.4,n=26; for(let k=0;k<n;k++){const u=k/n*4,s=floor(u),v=(u-s)*2-1;L.push({p:[[v*W,Hs-.16],[W,-v*Hs-.16],[-v*W,-Hs-.16],[-W,v*Hs-.16]][s].concat(.06),d:.5,c:['#ffc45e','#ff8a5a'][k%2]})} g.add(luci(L));
    const a=(-64+i*32)*PI/180; g.a=a; g.w=w+.5; g.h=h+.9; g.visible=false; scene.add(g); frames.push(g);
  });
}

/* ---- regia: un'inquadratura per ogni sezione ---- */
const FOV=50, tan=Math.tan(FOV*PI/360);
let ang=0;
function shot(i){
  const as=cam.aspect, v=as<.8;
  if(i===0)return[V(0,5.2,v?36:32),V(0,v?8.2:7.2,0)];
  const loc=(a,x,y,z)=>{const m=new T.Object3D();orienta(m,a);m.updateMatrixWorld();return V(x,y,z).applyMatrix4(m.matrixWorld)};
  if(i===1)return[loc(ang+(v?.4:.62),v?-4.6:-6.4,v?3.1:2.8,0),loc(ang+(v?.03:.2),0,v?2:1.5,0)];
  if(i===2)return[loc(ang-(v?.62:.5),0,v?5.4:4.4,0),loc(ang+(v?.16:.3),0,v?.6:.8,0)];
  if(i===3)return[V(-7.2,2.3,v?14.5:12),V(v?-3.3:-2.2,v?2.1:1.2,3)];
  if(i===4)return[V(0,2.2,v?17.5:14.5),V(0,v?4.4:3.6,0)];
  if(i<10){const f=frames[i-5],d=max(f.w/(.86*2*tan*as),f.h/((v?.68:.6)*2*tan)),r=8+d; return[V(sin(f.a)*r,3.75,cos(f.a)*r),V(sin(f.a)*8,v?3.5:2.75,cos(f.a)*8)]}
  return[V(0,3.4,v?27:23),V(0,6.6,0)];
}
function camera(p){
  const i=min(9,floor(p)),t=sm(.12,.88,p-i),A=shot(i),B=shot(min(10,i+1)); let P,L;
  if(i>=3){const po=q=>[atan2(q.x,q.z),hypot(q.x,q.z)],[a,r]=po(A[0]),[b,s]=po(B[0]),an=mix(a,b,t),ra=mix(r,s,t);P=V(sin(an)*ra,mix(A[0].y,B[0].y,t),cos(an)*ra)}
  else P=A[0].lerp(B[0],t);
  L=A[1].lerp(B[1],t);
  if(apertura>0){const k=apertura*apertura*(3-2*apertura);P.add(V(0,k*9,k*26))}
  P.y=max(P.y,quota(P.x,P.z)+1.2); cam.position.copy(P); cam.lookAt(L);
}
function progresso(){
  const c=scrollY; let i=0; while(i<sezioni.length-2&&c>=sezioni[i+1])i++;
  return cl(i+cl((c-sezioni[i])/(sezioni[i+1]-sezioni[i])),0,10);
}
function misura(){
  const w=innerWidth,h=$('#scena').clientHeight||innerHeight; ren.setPixelRatio(min(devicePixelRatio||1,w<800?1.75:1.5)); ren.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix();
  // il testo è fermo al centro per mezza schermata: lì la cinepresa è sull'inquadratura
  const s=[...document.querySelectorAll('main section')],fine=root.scrollHeight-innerHeight; sezioni=s.map((e,i)=>i===0?0:min(fine,e.getBoundingClientRect().top+scrollY+innerHeight*.22)); sezioni[10]=min(fine,sezioni[10]);
  const px=h*ren.getPixelRatio()/tan/2; lucine.forEach(m=>m.uniforms.px.value=px); neve.material.uniforms.px.value=px;
}
function quadro(dt){
  orol+=CALMO?0:dt; const t=orol; ang=.35+t*.2;
  const bers=progresso(); pLiscio=CALMO?bers:pLiscio+(bers-pLiscio)*(1-Math.exp(-dt*5)); const p=pLiscio;
  if(aprendo)apertura=CALMO?0:max(0,apertura-dt/4.2);
  // slitta
  team.forEach((m,i)=>{const a=ang+m.off; orienta(m.g,a); m.o.position.y=.12*sin(t*2.4+i); if(m.o.gambe){m.o.rotation.x=.05*sin(t*6+m.f); m.o.gambe.forEach((g,k)=>g.rotation.x=(k<2?-.25:.3)+.6*sin(t*6+m.f+(k<2?0:PI*.8)+(k%2)*.6))} m.g.updateMatrixWorld(true)});
  team[0].o.br.rotation.z=.28*sin(t*5); lampSlitta.position.copy(team[1].g.position).add(V(0,3.5,0)).multiplyScalar(1.12);
  const rp=redini.geometry.attributes.position; let n=0; const pt=(m,x,y,z)=>V(x,y,z).applyMatrix4(m.o.matrixWorld);
  for(const s of[0,1]){const c=[pt(team[0],s?.42:-.2,1.36,.6),pt(team[1+s],0,1.55,.1),pt(team[3+s],0,1.55,.1),pt(team[5+s],0,1.55,.1)]; for(let k=0;k<3;k++){rp.setXYZ(n++,...c[k].toArray());rp.setXYZ(n++,...c[k+1].toArray())}} // coppie
  rp.needsUpdate=true;
  const sp=scia.geometry.attributes.position; for(let i=0;i<170;i++){const d=i/170,q=rotta(ang-.1-d*1.15),j=scia.j[i],w=.5+d*2; sp.setXYZ(i,q.x+j[0]*w,q.y+.6-d*2.4+j[1]*w+.15*sin(t*2+i),q.z+j[2]*w)} sp.needsUpdate=true;
  // villaggio
  treno.forEach((m,i)=>{const a=t*.32-i*.262;m.position.set(sin(a)*4.85,0,cos(a)*4.85);m.rotation.y=a+PI/2});
  fumo.forEach((m,i)=>{const f=(t*.55+i/7)%1,a=t*.32-f*.45+.09;m.position.set(sin(a)*4.85,1.45+f*1.7,cos(a)*4.85);m.scale.setScalar(.35+f*1.5);m.material.opacity=.75*(1-f)});
  pupazzo.br.rotation.z=.35*sin(t*4.2); pupazzo.rotation.z=.03*sin(t*2.1); omino.rotation.z=.12*sin(t*3.4); omino.position.y=.18*abs(sin(t*3.4));
  // l'albero si spegne arrivando e si riaccende dal basso
  const on=p<3?1-sm(2.3,3,p):sm(3.35,4,p); albero.luci.material.uniforms.on.value=on; const st=p<3?on:sm(3.85,4.05,p); stella.al.material.uniforms.on.value=1; stella.al.scale.setScalar(1); stella.al.visible=st>.02; stella.children[0].material.emissiveIntensity=.15+st; stella.rotation.y=.5*sin(t*.8); luce.intensity=.25+1.35*on;
  frames.forEach((g,i)=>{const d=abs(p-5-i),k=sm(.95,.35,d); g.visible=k>.01; const e=k*(1+.18*sin(k*PI)); g.scale.setScalar(max(.001,e)); g.position.set(sin(g.a)*8,3.6+(1-k)*3+.07*sin(t*1.3+i),cos(g.a)*8); g.rotation.set(0,g.a+(1-k)*2.6+.05*sin(t*.9+i),.018*sin(t*1.1+i*2))});
  camera(p); sky.position.copy(cam.position); sky.material.uniforms.t.value=t; neve.material.uniforms.t.value=t; neve.material.uniforms.o.value.copy(cam.position); lucine.forEach(m=>m.uniforms.t.value=t);
  ren.render(scene,cam);
}
function crea(){
  T=THREE; ren=new T.WebGLRenderer({canvas:$('#scena'),antialias:true,powerPreference:'high-performance'}); ren.outputEncoding=T.sRGBEncoding; ren.shadowMap.enabled=true; ren.shadowMap.type=T.PCFSoftShadowMap;
  scene=new T.Scene(); scene.fog=new T.Fog(C('#b98aa8'),38,150); cam=new T.PerspectiveCamera(FOV,1,.1,400); matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.72});
  scene.add(new T.HemisphereLight(C('#b9b6ff'),C('#7a6fa8'),.85));
  const sole=new T.DirectionalLight(C('#ffd9cf'),1.05); sole.position.set(-16,22,20); sole.castShadow=true; sole.shadow.mapSize.set(1024,1024); Object.assign(sole.shadow.camera,{left:-22,right:22,top:22,bottom:-22,far:80}); sole.shadow.bias=-.002; sole.shadow.normalBias=.05; scene.add(sole);
  luce=new T.PointLight(C('#ff9a4a'),1.6,24,1.5); luce.position.set(0,3.2,5.2); scene.add(luce);
  const l2=new T.PointLight(C('#ff9a50'),1.4,22,1.5); l2.position.set(0,4,-9); scene.add(l2);
  cielo(); terra(); faiAlbero(); villaggio(); amici(); convoglio(); foto();
  misura(); addEventListener('resize',misura); document.fonts&&document.fonts.ready.then(misura);
  frames.forEach(f=>f.visible=true); quadro(0);
  const giro=now=>{const dt=min(.05,(now-(prima||now))/1000);prima=now;if(!document.hidden&&!$('#lettera').open)quadro(dt);requestAnimationFrame(giro)}; requestAnimationFrame(giro);
}
return{crea,apri(){misura();apertura=1;aprendo=true;pLiscio=0},_vai(p,t){orol=t;apertura=0;aprendo=false;pLiscio=p;const s=progresso;progresso=()=>p;quadro(0);progresso=s}};
})();
