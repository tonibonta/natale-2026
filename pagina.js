// Intro, foto, lettera, musica
const $=s=>document.querySelector(s), root=document.documentElement;
const CALMO=matchMedia('(prefers-reduced-motion:reduce)').matches;
const DIDASCALIE=['Noi due, nel bosco','Noi due, al sole','Tu e il mare','Io, a riposo','Tu e la montagna'];

$('#fotografie').innerHTML=DIDASCALIE.map((d,i)=>`<section class="foto"><div class="txt"><button class="apri" data-i="${i}" aria-label="Ingrandisci la foto: ${d}"><img alt="${d}"></button><h2>${d}</h2></div></section>`).join('');
document.querySelectorAll('.apri').forEach(b=>{
  b.firstChild.src=FOTO[b.dataset.i].src;
  b.onclick=()=>{const m=$('#zoom img');m.src=FOTO[b.dataset.i].src;m.alt=DIDASCALIE[b.dataset.i];$('#zoom').showModal()};
});
$('#zoom').onclick=()=>$('#zoom').close();

/* ---------- la scritta a mano ---------- */
const NS='http://www.w3.org/2000/svg', el=(n,a,p)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);p&&p.append(e);return e};
let tratti=[];
function preparaScritta(){
  const s=$('#scritta'); s.innerHTML=''; tratti=[];
  // telefono: tre righe; schermo largo: due
  const alto=innerHeight>innerWidth, [a,b,c]=SCRITTA, W=alto?Math.max(a.w,b.w,c.w):b.w+c.w+130, H=alto?1420:1010;
  const posti=alto?[[(W-a.w)/2,360],[(W-b.w)/2,800],[(W-c.w)/2,1230]]:[[(W-a.w)/2,360],[0,830],[b.w+130,830]]; s.setAttribute('viewBox',`-30 0 ${W+60} ${H}`);
  const defs=el('defs',{},s);
  const g=el('linearGradient',{id:'oro',gradientUnits:'userSpaceOnUse',x1:0,y1:-400,x2:0,y2:120},defs);
  [[0,'#fff6d8'],[.5,'#f6d48a'],[1,'#dfa544']].forEach(([o,c])=>el('stop',{offset:o,'stop-color':c},g));
  SCRITTA.forEach((l,li)=>l.g.forEach((c,ci)=>{
    const id=`m${li}_${ci}`, tr=`translate(${posti[li][0]+c.x} ${posti[li][1]})`;
    const m=el('mask',{id,maskUnits:'userSpaceOnUse',x:-300,y:-600,width:1100,height:1100},defs);
    const vis=el('g',{transform:tr},s); el('path',{d:c.d,fill:'url(#oro)',mask:`url(#${id})`},vis);
    c.s.forEach(d=>{
      const p=el('path',{d,fill:'none',stroke:'#fff','stroke-width':c.w,'stroke-linecap':'round','stroke-linejoin':'round'},m);
      const L=p.getTotalLength(); p.style.strokeDasharray=`${L} ${L+200}`; p.style.strokeDashoffset=L; p.style.opacity=0;
      tratti.push({p,L,vis});
    });
  }));
}
const attesa=ms=>new Promise(r=>setTimeout(r,ms));
function scrivi(){
  if(CALMO){tratti.forEach(t=>{t.p.style.opacity=1;t.p.style.strokeDashoffset=0});return attesa(1200)}
  const tot=tratti.reduce((a,t)=>a+t.L+90,0), DUR=5600, pen=$('#pen');
  return new Promise(fine=>{
    let i=0,base=0,t0=0;
    const passo=now=>{
      t0=t0||now; const s=Math.min(1,(now-t0)/DUR)*tot;
      while(i<tratti.length&&s>=base+tratti[i].L+90){const t=tratti[i];t.p.style.opacity=1;t.p.style.strokeDashoffset=0;base+=t.L+90;i++}
      if(i>=tratti.length){pen.style.opacity=0;return fine()}
      const t=tratti[i], q=Math.min(t.L,s-base);
      t.p.style.opacity=1; t.p.style.strokeDashoffset=t.L-q;
      const a=t.p.getPointAtLength(q), m=t.vis.getScreenCTM();
      pen.style.opacity=1; pen.style.transform=`translate(${a.x*m.a+m.e}px,${a.y*m.d+m.f}px)`;
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
}
async function intro(){
  const I=$('#intro'); I.hidden=false; I.classList.remove('open'); root.classList.add('intro'); scrollTo(0,0);
  preparaScritta(); await attesa(350); await scrivi(); await attesa(900);
  I.classList.add('open'); window.Scena&&Scena.apri(); await attesa(CALMO?50:1500);
  root.classList.remove('intro'); await attesa(CALMO?0:1200); I.hidden=true;
}
function avvia(){
  try{ if(!window.THREE) throw Error('three.js non caricato'); Scena.crea() }
  catch(e){ console.error(e); root.classList.add('nogl'); window.Scena=null }
  intro();
}
$('#rivedi').onclick=()=>intro();

/* ---------- la lettera ---------- */
const busta=$('#busta'), lettera=$('#lettera');
const arrivo=new IntersectionObserver(e=>{if(e[0].isIntersecting)busta.classList.remove('via')},{threshold:.35});
arrivo.observe($('#posta'));
let aprendo=false;
busta.onclick=async()=>{
  if(aprendo)return; aprendo=true; busta.classList.add('aperta'); suona(88,0,.2); suona(95,.12,.2);
  await attesa(CALMO?0:1350);
  // sempre dall'inizio: il browser può scorrere da solo verso il pulsante in fondo
  const inizio=()=>{lettera.scrollTop=0};
  lettera.showModal(); $('#carta').focus({preventScroll:true}); inizio(); requestAnimationFrame(inizio);
};
$('#chiudi').onclick=()=>{lettera.scrollTop=0;lettera.close()};
lettera.onclick=e=>{if(e.target===lettera)lettera.close()};
lettera.onclose=()=>{busta.classList.remove('aperta');aprendo=false};

/* ---------- carillon: Jingle Bells (1857) ---------- */
let ac,gen=0;
function suona(nota,quando=0,vol=.14){
  if(!ac)return; const t=ac.currentTime+quando, f=440*2**((nota-69)/12);
  [[1,1,1.6],[3.01,.28,.7],[5.4,.1,.3]].forEach(([k,v,d])=>{
    const o=ac.createOscillator(),g=ac.createGain(); o.frequency.value=f*k; g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(vol*v,t+.006); g.gain.exponentialRampToValueAtTime(.0001,t+d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t+d+.05);
  });
}
// [nota MIDI, durata in quarti]
const A=[[76,1],[76,1],[76,2],[76,1],[76,1],[76,2],[76,1],[79,1],[72,1.5],[74,.5],[76,4],[77,1],[77,1],[77,1.5],[77,.5],[77,1],[76,1],[76,1],[76,.5],[76,.5]];
const MELODIA=[...A,[76,1],[74,1],[74,1],[76,1],[74,2],[79,2],...A,[79,1],[79,1],[77,1],[74,1],[72,4]];
const BASSI=[48,48,48,48,53,48,50,55,48,48,48,48,53,48,55,48];
function giro(id){
  if(id!==gen)return; const q=.36; let b=0;
  MELODIA.forEach(([n,d])=>{suona(n+12,.1+b*q,.11);b+=d});
  BASSI.forEach((n,i)=>[0,7,12,7].forEach((k,j)=>suona(n+12+k,.1+(i*4+j)*q,.045)));
  setTimeout(()=>giro(id),(b+4)*q*1000);
}
$('#musica').onclick=e=>{
  const on=e.currentTarget.getAttribute('aria-pressed')!=='true';
  e.currentTarget.setAttribute('aria-pressed',on); e.currentTarget.textContent=on?'Spegni la musica':'Accendi la musica';
  gen++; if(ac){ac.close();ac=null}
  if(on){ac=new (window.AudioContext||window.webkitAudioContext)();ac.resume();giro(gen)}
};
