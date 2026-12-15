// 4D visuals: real four-dimensional wireframes (rotated in 4D, projected 4D -> 3D -> 2D) plus a theme switcher.
// Plain canvas, no libraries, no server needed beyond Live Server.
(function(){
const TAU=Math.PI*2, reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 4D shapes: {v:[[x,y,z,w]...], e:[[i,j]...]} ---------- */
function tesseract(){const v=[],e=[];for(let i=0;i<16;i++)v.push([i&1?1:-1,i&2?1:-1,i&4?1:-1,i&8?1:-1].map(n=>n*.58));
  for(let i=0;i<16;i++)for(let b=1;b<16;b<<=1)if(i<(i^b))e.push([i,i^b]);return{v,e}}
function cell24(){const v=[],e=[];[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]].forEach(([a,b])=>[[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([s,t])=>{const p=[0,0,0,0];p[a]=s;p[b]=t;v.push(p.map(n=>n*.7))}));
  const d=(p,q)=>p.reduce((s,n,i)=>s+(n-q[i])**2,0);
  for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++)if(Math.abs(d(v[i],v[j])-2*.49)<1e-6)e.push([i,j]);return{v,e}}
function cell5(){const k=1/Math.sqrt(5),n=1.789,v=[[1,1,1,-k],[1,-1,-1,-k],[-1,1,-1,-k],[-1,-1,1,-k],[0,0,0,4*k]].map(p=>p.map(x=>x/n));
  const e=[];for(let i=0;i<5;i++)for(let j=i+1;j<5;j++)e.push([i,j]);return{v,e}}
function torus(N=18,M=26){const v=[],e=[],r=Math.SQRT1_2;
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=i/N*TAU,b=j/M*TAU;v.push([Math.cos(a)*r,Math.sin(a)*r,Math.cos(b)*r,Math.sin(b)*r])}
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){e.push([i*M+j,i*M+(j+1)%M]);e.push([i*M+j,((i+1)%N)*M+j])}return{v,e}}
const SHAPES={tesseract,cell24,cell5,torus};

/* ---------- math ---------- */
function rot(p,s){ // six rotation planes: xy xz yz xw yw zw
  const pl=[[0,1,s.xy],[0,2,s.xz],[1,2,s.yz],[0,3,s.xw],[1,3,s.yw],[2,3,s.zw]];
  let q=p.slice();for(const[i,j,a]of pl){if(!a)continue;const c=Math.cos(a),n=Math.sin(a),x=q[i],y=q[j];q[i]=x*c-y*n;q[j]=x*n+y*c}return q}
function proj(q,S,cx,cy){const f4=1/(2.6-q[3]);const x=q[0]*f4*2.6,y=q[1]*f4*2.6,z=q[2]*f4*2.6;const f3=1/(3.2-z)*3.2;
  return[cx+x*f3*S,cy+y*f3*S,z,q[3]]}

/* ---------- themes (background colour + 4D line colours) ---------- */
const THEMES={
 aurora:{n:'Aurora',g:['#eef2ff','#fdf2f8','#ecfeff'],nav:['#312e81','#6d28d9'],h:'#4c1d95',b:['#4f46e5','#c026d3'],hue:[250,320],dark:0},
 ocean:{n:'Ocean',g:['#e0f2fe','#ecfeff','#eef2ff'],nav:['#0c4a6e','#0e7490'],h:'#0c4a6e',b:['#0284c7','#06b6d4'],hue:[190,230],dark:0},
 sunset:{n:'Sunset',g:['#fff7ed','#fdf2f8','#fef3c7'],nav:['#9a3412','#be185d'],h:'#9a3412',b:['#ea580c','#db2777'],hue:[10,45],dark:0},
 forest:{n:'Forest',g:['#ecfdf5','#f0fdfa','#f7fee7'],nav:['#065f46','#0f766e'],h:'#065f46',b:['#059669','#0d9488'],hue:[130,175],dark:0},
 midnight:{n:'Midnight',g:['#0b1020','#1a1040','#06222f'],nav:['#1e1b4b','#4c1d95'],h:'#c4b5fd',b:['#6366f1','#d946ef'],hue:[200,320],dark:1}
};
let themeKey='aurora',fxOn=true;
try{themeKey=localStorage.getItem('mg-theme')||themeKey;fxOn=localStorage.getItem('mg-4d')!=='off'}catch(e){}
if(!THEMES[themeKey])themeKey='aurora';
const root=document.documentElement;
function applyTheme(k){themeKey=k;const t=THEMES[k],s=root.style;
  s.setProperty('--g1',t.g[0]);s.setProperty('--g2',t.g[1]);s.setProperty('--g3',t.g[2]);
  s.setProperty('--n1',t.nav[0]);s.setProperty('--n2',t.nav[1]);s.setProperty('--h1',t.h);
  s.setProperty('--b1',t.b[0]);s.setProperty('--b2',t.b[1]);
  root.dataset.theme=k;try{localStorage.setItem('mg-theme',k)}catch(e){}}
function colour(w,alpha){const t=THEMES[themeKey],u=Math.max(0,Math.min(1,(w+1)/2));
  const h=t.hue[0]+(t.hue[1]-t.hue[0])*u;return`hsla(${h},${t.dark?90:75}%,${t.dark?68:46}%,${alpha})`}

/* ---------- drawing a shape ---------- */
function drawShape(x,shape,st,S,cx,cy,o){
  const P=shape.v.map(p=>proj(rot(p,st),S,cx,cy));
  for(const[i,j]of shape.e){const a=P[i],b=P[j],w=(a[3]+b[3])/2,z=(a[2]+b[2])/2;
    x.strokeStyle=colour(w,Math.min(1,o.alpha*(.55+.45*(z+1)/2+.2)));x.lineWidth=o.lw*(.7+.5*(z+1)/2);
    x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke()}
  if(o.dots)for(const p of P){x.fillStyle=colour(p[3],Math.min(1,o.alpha+.25));x.beginPath();x.arc(p[0],p[1],o.dot*(.7+.6*(p[2]+1)/2),0,TAU);x.fill()}
}
const newState=()=>({xy:0,xz:0,yz:0,xw:0,yw:0,zw:0});
const spin=(s,k)=>{s.xw+=.011*k;s.zw+=.007*k;s.yw+=.005*k;s.xy+=.003*k;s.yz+=.002*k};

/* ---------- dashboard objects (drag to rotate in 4D) ---------- */
const cards=[];
document.querySelectorAll('canvas[data-4d]').forEach(c=>{
  const shape=SHAPES[c.dataset['4d']](),st=newState(),x=c.getContext('2d');let drag=null,vis=true;
  new IntersectionObserver(en=>vis=en[0].isIntersecting).observe(c);
  c.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId);c.style.cursor='grabbing'});
  c.addEventListener('pointermove',e=>{if(!drag)return;st.xw+=(e.clientX-drag[0])*.015;st.yw+=(e.clientY-drag[1])*.015;st.xz+=(e.clientX-drag[0])*.004;drag=[e.clientX,e.clientY]});
  c.addEventListener('pointerup',()=>{drag=null;c.style.cursor=''});
  cards.push({c,x,shape,st,vis:()=>vis,drag:()=>drag});
});
function frameCards(){
  for(const k of cards){if(!k.vis())continue;const{c,x}=k,W=c.width,H=c.height;
    if(!reduce&&!k.drag())spin(k.st,1);
    x.clearRect(0,0,W,H);x.globalCompositeOperation=THEMES[themeKey].dark?'lighter':'source-over';
    drawShape(x,k.shape,k.st,W*.30,W/2,H/2,{alpha:.85,lw:1.6,dots:k.c.dataset['4d']!=='torus',dot:3.2});
    x.globalCompositeOperation='source-over'}
}

/* ---------- full-page 4D background ---------- */
const bg=document.createElement('canvas');bg.id='fx-bg';document.body.prepend(bg);
const bx=bg.getContext('2d');let BW=0,BH=0,mouse={x:.5,y:.5},scroll=0;
function size(){const d=Math.min(devicePixelRatio||1,2);BW=innerWidth;BH=innerHeight;bg.width=BW*d;bg.height=BH*d;bx.setTransform(d,0,0,d,0,0)}
addEventListener('resize',size);size();
addEventListener('pointermove',e=>{mouse.x=e.clientX/innerWidth;mouse.y=e.clientY/innerHeight},{passive:true});
const scene=[
 {s:SHAPES.tesseract(),st:newState(),fx:.82,fy:.22,r:.30,k:1},
 {s:SHAPES.cell24(),st:newState(),fx:.16,fy:.72,r:.34,k:-.8},
 {s:SHAPES.cell5(),st:newState(),fx:.9,fy:.86,r:.22,k:1.3},
 {s:SHAPES.torus(14,20),st:newState(),fx:.12,fy:.14,r:.18,k:.7}
];
const parts=Array.from({length:70},()=>[0,1,2,3].map(()=>Math.random()*2-1));
const pst=newState();
function frameBg(t){
  bx.clearRect(0,0,BW,BH);if(!fxOn)return;
  const dark=THEMES[themeKey].dark,m=Math.min(BW,BH);
  bx.globalCompositeOperation=dark?'lighter':'source-over';
  const my=(mouse.x-.5)*1.2,mx=(mouse.y-.5)*1.2;
  for(const o of scene){if(!reduce)spin(o.st,o.k);
    const st={...o.st,xw:o.st.xw+my,yw:o.st.yw+mx};
    const small=BW<700?.75:1;
    drawShape(bx,o.s,st,Math.max(m,420)*o.r*small,BW*o.fx+(mouse.x-.5)*-30,BH*o.fy+(mouse.y-.5)*-30,{alpha:dark?.55:.38,lw:1.3,dots:o.s.e.length<120,dot:2.6})}
  if(!reduce)spin(pst,.6);
  for(const p of parts){const q=rot(p,{...pst,xw:pst.xw+my}),pr=proj(q,Math.max(m,420)*.62,BW/2,BH/2);
    bx.fillStyle=colour(pr[3],dark?.55:.35);bx.beginPath();bx.arc(pr[0],pr[1],1.1+1.3*(pr[2]+1)/2,0,TAU);bx.fill()}
  bx.globalCompositeOperation='source-over';
}
let last=0;function loop(t){requestAnimationFrame(loop);if(document.hidden||t-last<30)return;last=t;frameBg(t);frameCards()}

/* ---------- theme / 4D switcher ---------- */
const ui=document.createElement('div');ui.id='fx-ui';
ui.innerHTML='<button id="fx-toggle" type="button" aria-expanded="false" aria-controls="fx-panel" title="Background &amp; 4D settings">&#127912; Theme</button>'+
 '<div id="fx-panel" hidden><b>Background colour</b><div id="fx-sw"></div><label><input type="checkbox" id="fx-on"> 4D animated background</label></div>';
document.body.append(ui);
const sw=ui.querySelector('#fx-sw');
Object.entries(THEMES).forEach(([k,t])=>{const b=document.createElement('button');b.type='button';b.title=t.n;b.dataset.k=k;
  b.style.background=`linear-gradient(135deg,${t.nav[0]},${t.b[1]})`;b.innerHTML=`<span>${t.n}</span>`;sw.append(b)});
const on=ui.querySelector('#fx-on');on.checked=fxOn;
function mark(){sw.querySelectorAll('button').forEach(b=>b.classList.toggle('sel',b.dataset.k===themeKey))}
sw.onclick=e=>{const b=e.target.closest('button');if(!b)return;applyTheme(b.dataset.k);mark();if(reduce){frameBg();frameCards()}};
on.onchange=()=>{fxOn=on.checked;try{localStorage.setItem('mg-4d',fxOn?'on':'off')}catch(e){};frameBg()};
const tg=ui.querySelector('#fx-toggle'),pn=ui.querySelector('#fx-panel');
tg.onclick=()=>{pn.hidden=!pn.hidden;tg.setAttribute('aria-expanded',String(!pn.hidden))};
applyTheme(themeKey);mark();
if(reduce){frameBg();frameCards()}
requestAnimationFrame(loop);
})();
