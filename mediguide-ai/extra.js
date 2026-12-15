// Edit any saved record
const FIELDS={patients:{name:'text',age:'number" min="0" max="120',condition:'text',phone:'tel',email:'email'},appointments:{patient:'select',doctor:'select',type:'text',date:'date',time:'time'},
vitals:{hr:'number" min="20" max="250',sys:'number" min="50" max="260',dia:'number" min="30" max="160',spo2:'number" min="50" max="100',temp:'number" step="0.1" min="30" max="45'},people:{name:'text',detail:'text',phone:'tel',email:'email'}};
const box=document.body.appendChild(document.createElement('dialog'));
document.addEventListener('click',e=>{
  const {edit,id}=e.target.dataset;if(!edit)return;
  const rec=db[edit].find(x=>x.id===id);if(!rec)return;
  box.innerHTML='<form><h2>Edit record</h2>'+Object.entries(FIELDS[edit]).map(([k,t])=>t==='select'?`<label>${k}<select name="${k}" ${k==='patient'?'required':''}><option value="">None</option>${(k==='patient'?db.patients:db.people.filter(p=>p.group==='Doctors')).map(o=>`<option value="${o.id}" ${o.id===rec[k]?'selected':''}>${esc(o.name)}</option>`).join('')}</select></label>`:`<label>${k}<input name="${k}" type="${t}" value="${esc(rec[k]??'')}" ${['phone','email'].includes(k)?'':'required'}></label>`).join('')+(['patients','people'].includes(edit)?'<label>photo<input name="photo" type="file" accept="image/*"></label>':'')+'<button>Save</button> <button type="button" class="del">Cancel</button></form>';
  box.querySelector('.del').onclick=()=>box.close();
  box.firstChild.onsubmit=async ev=>{ev.preventDefault();const d=Object.fromEntries(new FormData(ev.target)),file=d.photo;delete d.photo;
    try{if(file?.size)d.photo=await shrink(file)}catch{alert('That file is not a readable image.');return}
    Object.assign(rec,d);save();render();if(typeof portal==='function')portal();box.close()};
  box.showModal();
});

// Friendly replies for any message
if($('log')||page==='assistant'){
  const prev=answer;
  answer=function(t){
    const q=t.toLowerCase().replace(/’/g,"'");let m;
    if(/suicid|kill myself|end my life|self.?harm|hurt myself|want to die|don't want to live/.test(q))return"I'm really sorry you're feeling this way. You deserve support right now. Please call Tele-MANAS on 14416 (free, 24 hours) or 112 if you are in immediate danger, and tell someone near you so you are not alone.";
    if(/chest pain|can't breathe|cannot breathe|not breathing|difficulty breathing|unconscious|severe bleeding|overdose|poison|heart attack|having a stroke/.test(q))return'This could be an emergency. Call 112 or 108 (ambulance) now, and do not wait for this app.';
    if(m=q.match(/(heart|lungs|brain|tooth|pill|body)/))if(/image|picture|photo|draw|show me/.test(q)){pendingImg=m[1];return`Here is an illustration of the ${m[1]}.`}
    if(/^(hi|hii+|hello|hey|namaste|good (morning|afternoon|evening))\b/.test(q))return'Hello! I can manage records, look up medicines and show pictures. Type "help" for commands.';
    if(/how are you/.test(q))return"I'm working well, thank you. How can I help?";
    if(/thank/.test(q))return"You're welcome!";
    if(/^(bye|goodbye)\b/.test(q))return'Goodbye, take care.';
    if(/who are you|your name/.test(q))return"I'm the MediGuide assistant, a rule-based helper for this demo.";
    const r=prev(t);if(!r.startsWith('Try:'))return r;
    if(/fever|cough|cold|headache|pain|vomit|dizzy|sick|unwell/.test(q))return"I'm sorry you're unwell. I can't diagnose or suggest medicine. Please see a doctor, urgently if it is severe, sudden or getting worse. You can book with: book <name> at 10:30 tomorrow.";
    return`I don't know how to answer "${t.slice(0,80)}" yet. I can help with patients, appointments, alerts, medicines and pictures. Try "help" or "show me a heart image".`;
  };
}

// 3D models: points rotated and drawn on canvas
const dots=(n,f)=>Array.from({length:n},(_,i)=>f(i,n));
const MODELS={
  heart:dots(900,i=>{const t=i*.1337,k=Math.cos(i*2.4),w=Math.sqrt(1-k*k*.8),h=16*Math.sin(t)**3;return[h*5*w,-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*5*w,k*34,'#e11d48']}),
  capsule:dots(900,i=>{const y=i/900*160-80,cap=Math.max(0,Math.abs(y)-45),r=Math.sqrt(Math.max(0,1225-cap*cap)),a=i*2.4;return[Math.cos(a)*r,y,Math.sin(a)*r,y<0?'#f59e0b':'#4f46e5']}),
  atom:[...dots(360,i=>{const a=i*Math.PI/60,p=Math.floor(i/120)*Math.PI/3,x=Math.cos(a)*88,y=Math.sin(a)*28;return[x*Math.cos(p)-y*Math.sin(p),x*Math.sin(p)+y*Math.cos(p),Math.sin(a)*65,'#0ea5e9']}),...dots(120,i=>{const y=1-i/60,r=Math.sqrt(1-y*y);return[Math.cos(i*2.4)*r*18,y*18,Math.sin(i*2.4)*r*18,'#f43f5e']})],
  globe:dots(700,i=>{const y=1-i/350,r=Math.sqrt(1-y*y);return[Math.cos(i*2.4)*r*85,y*85,Math.sin(i*2.4)*r*85,i%3?'#10b981':'#6366f1']})
};
// extra department shapes
const ball=(n,cx,cy,rx,ry,rz,col,bump=0)=>dots(n,i=>{const y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),a=i*2.4,w=1+bump*Math.sin(a*5)*Math.sin(y*14);return[cx+Math.cos(a)*r*rx*w,cy+y*ry*w,Math.sin(a)*r*rz*w,col]});
Object.assign(MODELS,{
  brain:[...ball(450,-34,0,38,62,70,'#a855f7',.12),...ball(450,34,0,38,62,70,'#c084fc',.12)],
  lungs:[...ball(400,-44,12,34,72,36,'#ec4899'),...ball(400,44,12,34,72,36,'#f472b6'),...dots(60,i=>[Math.cos(i*2.4)*7,-90+i*1.4,Math.sin(i*2.4)*7,'#64748b'])],
  bone:[...dots(400,i=>[Math.cos(i*2.4)*16,i/400*120-60,Math.sin(i*2.4)*16,'#a8a29e']),...[[-18,-68],[18,-68],[-18,68],[18,68]].flatMap(([x,y])=>ball(130,x,y,22,22,22,'#d6b88a'))],
  blood:dots(800,i=>{const t=(i+.5)/800*Math.PI,r=62*Math.sin(t)*Math.sin(t/2),a=i*2.4;return[Math.cos(a)*r,-Math.cos(t)*85,Math.sin(a)*r,'#dc2626']}),
  eye:ball(800,0,0,80,80,80,'#94a3b8').map(([x,y,z])=>{const d=Math.hypot(x,y);return[x,y,z,z>0&&d<20?'#0f172a':z>0&&d<42?'#0284c7':'#94a3b8']}),
  kidney:ball(900,0,0,48,80,36,'#b45309').map(([x,y,z,c])=>[x+26*Math.cos(y/80*Math.PI/2)-13,y,z,c])
});
function spin(c){
  const x=c.getContext('2d'),pts=MODELS[c.dataset.model];let a=0,drag=null;
  c.onpointerdown=e=>{drag=e.clientX;c.setPointerCapture(e.pointerId)};c.onpointerup=c.onpointercancel=()=>drag=null;
  c.onpointermove=e=>{if(drag!==null){a+=(e.clientX-drag)/60;drag=e.clientX}};
  new IntersectionObserver(e=>c.seen=e[0].isIntersecting).observe(c);
  (function draw(){
    if(!c.isConnected)return;
    if(c.seen===false){requestAnimationFrame(draw);return}
    if(drag===null)a+=.012;x.clearRect(0,0,220,220);
    pts.map(([px,py,pz,col])=>[px*Math.cos(a)-pz*Math.sin(a),py,px*Math.sin(a)+pz*Math.cos(a),col]).sort((p,q)=>p[2]-q[2]).forEach(([px,py,pz,col])=>{const s=1+pz/400;x.globalAlpha=Math.max(.3,Math.min(1,.65+pz/150));x.fillStyle=col;x.beginPath();x.arc(110+px*s,110+py*s,2.6*s,0,7);x.fill()});
    requestAnimationFrame(draw);
  })();
}
// Department models built from simple shapes: blobs and tubes
{
const B=(x,y,rx,ry,rz,c,n=300,z=0)=>Array.from({length:n},(_,i)=>{const v=1-2*(i+.5)/n,r=Math.sqrt(1-v*v),a=i*2.4;return[x+Math.cos(a)*r*rx,y+v*ry,z+Math.sin(a)*r*rz,c]});
const T=(path,r,c,n=200)=>path.slice(1).flatMap((p,k)=>{const q=path[k];return Array.from({length:n},(_,i)=>{const t=i/n,a=i*2.4;return[q[0]+(p[0]-q[0])*t+Math.cos(a)*r,q[1]+(p[1]-q[1])*t+Math.sin(a*1.7)*r*.6,Math.sin(a)*r,c]})});
const some=(n,f)=>Array.from({length:n},(_,i)=>f(i)).flat();
Object.assign(MODELS,{
  tooth:[...B(0,-30,55,45,40,'#38bdf8',500),...T([[-28,0],[-22,75]],14,'#7dd3fc'),...T([[28,0],[22,75]],14,'#7dd3fc')],
  ear:[...T(some(17,i=>{const a=-2.6+i*.3;return[[Math.cos(a)*50,Math.sin(a)*75]]}),9,'#f59e8b',35),...T([[10,-30],[-18,0],[8,30]],8,'#e11d48',80)],
  stomach:[...B(5,10,55,48,35,'#fb7185',600),...T([[-10,-85],[-15,-20]],11,'#f43f5e'),...T([[-30,35],[-80,45]],11,'#f43f5e')],
  liver:[...B(-20,0,70,48,35,'#9f1239',700),...B(45,-10,45,28,22,'#be123c')],
  gut:T(some(11,i=>[[i%2?60:-60,-75+i*15]]),9,'#fb923c',80),
  spine:some(9,i=>[B(Math.sin(i/2)*14,-80+i*20,28,7,20,'#d6b88a',110),B(Math.sin(i/2)*14,-70+i*20,20,3,15,'#38bdf8',50)].flat()),
  neuron:[...B(0,0,24,24,24,'#8b5cf6'),...some(7,i=>T([[0,0],[Math.cos(i*.9)*85,Math.sin(i*.9)*85]],4,'#a78bfa',70))],
  virus:[...B(0,0,50,50,50,'#16a34a',500),...some(40,i=>{const v=1-(i+.5)/20,r=Math.sqrt(1-v*v),a=i*2.4;return B(Math.cos(a)*r*68,v*68,7,7,7,'#dc2626',20,Math.sin(a)*r*68)})],
  cell:[...B(0,0,85,75,65,'#67e8f9',600),...B(15,5,28,28,28,'#7c3aed')],
  syringe:[...T([[0,-55],[0,35]],18,'#38bdf8',400),...T([[0,35],[0,90]],2,'#475569'),...T([[0,-55],[0,-85]],5,'#475569'),...T([[-24,-85],[24,-85]],5,'#475569')],
  stethoscope:[...T([[-45,-80],[-40,-20],[0,15],[40,-20],[45,-80]],6,'#334155'),...T([[0,15],[0,55],[45,70]],6,'#334155'),...B(55,70,22,22,8,'#0ea5e9')],
  cross:[...T([[0,-70],[0,70]],22,'#dc2626',600),...T([[-70,0],[70,0]],22,'#dc2626',600)],
  testtube:[...T([[0,-80],[0,55]],22,'#bae6fd',300),...T([[0,0],[0,55]],19,'#10b981',300),...B(0,55,22,22,22,'#10b981')],
  microscope:[...T([[-60,75],[60,75]],10,'#475569'),...T([[30,75],[40,10],[5,-45]],10,'#64748b'),...T([[-30,-80],[5,-15]],13,'#4f46e5'),...T([[-45,30],[20,30]],5,'#0ea5e9')],
  redcell:some(900,i=>{const r=Math.sqrt((i+.5)/900),a=i*2.4,h=8+22*Math.sin(Math.min(1,r*1.25)*Math.PI/2)**4*(1-r**6);return[[Math.cos(a)*r*80,(i%2?h:-h),Math.sin(a)*r*80,'#dc2626']]}),
  bacteria:[...T([[-45,0],[45,0]],28,'#65a30d',500),...B(-45,0,28,28,28,'#65a30d'),...B(45,0,28,28,28,'#65a30d'),...T([[70,0],[85,-20],[95,10],[105,-10]],2,'#3f6212',60)],
  baby:[...B(0,-48,30,30,30,'#fbbf85'),...B(0,15,28,40,22,'#60a5fa'),...T([[-60,-5],[-15,0]],9,'#fbbf85'),...T([[15,0],[60,-5]],9,'#fbbf85'),...T([[-35,80],[-10,45]],11,'#fbbf85'),...T([[10,45],[35,80]],11,'#fbbf85')],
  dna:some(60,i=>{const y=-90+i*3,a=i*.25,x=Math.cos(a)*45,z=Math.sin(a)*45;return[...B(x,y,5,5,5,'#2f6df6',18,z),...B(-x,y,5,5,5,'#f57c12',18,-z),...(i%4?[]:T([[x,y],[-x,y]],1,'#94a3b8',40).map(p=>[p[0],p[1],z*p[0]/(x||1),p[3]]))]}),
  thyroid:[...B(-35,0,27,55,20,'#f97316'),...B(35,0,27,55,20,'#f97316'),...T([[-20,18],[20,18]],9,'#ea580c'),...T([[0,-80],[0,80]],9,'#94a3b8')],
  bed:[...some(5,i=>T([[-75,15],[75,15]],3,'#38bdf8',120).map(p=>[p[0],p[1],p[2]-30+i*15,p[3]])),...T([[-75,-35],[-75,65]],6,'#475569'),...T([[75,0],[75,65]],6,'#475569'),...B(-48,0,22,10,30,'#c4b5fd')]
});
}
document.querySelectorAll('[data-model]').forEach(spin);
// Assistant: summaries of every section, and clear history
if($('log')||page==='assistant'){
  const inner=answer;
  answer=function(t){
    const q=t.toLowerCase().trim();
    if(q==='all sections')return`Patients: ${db.patients.length}\nAppointments: ${db.appointments.length}\nReadings: ${db.vitals.length}\nDoctors: ${db.people.filter(x=>x.group==='Doctors').length}\nStaff: ${db.people.filter(x=>x.group==='Staff').length}\nDirectors: ${db.people.filter(x=>x.group==='Directors').length}\nMedicines: ${MEDS.length}\nDepartments: ${30+(db.departments||[]).length}`;
    const m=q.match(/^(?:go to|open) (.+)$/),to={dashboard:'index',departments:'departments',patients:'patients',appointments:'appointments','health check':'health',health:'health',analytics:'analytics',medicines:'medicines',portals:'portals'}[m?.[1]];
    if(to){setTimeout(()=>location.href=to+'.html',500);return`Opening ${m[1]}...`}
    return inner(t);
  };
  if($('clear'))$('clear').onclick=()=>{if(confirm('Clear the whole chat history?')){db.chat=[];save();render()}};
  if($('chips')&&$('log')){const b=document.createElement('button');b.textContent='all sections';b.onclick=()=>ask('all sections');$('chips').prepend(b)}
}
