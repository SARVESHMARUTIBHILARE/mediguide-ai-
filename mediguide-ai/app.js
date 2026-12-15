const $=id=>document.getElementById(id),page=document.body.dataset.page;
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const today=()=>new Date().toLocaleDateString('en-CA');
let db;try{db=JSON.parse(localStorage.getItem('mediguide7'))}catch{}
db=db||{patients:[['Sarah Johnson',34,'Hypertension'],['James Williams',58,'Diabetes'],['Olivia Brown',27,'Asthma'],['Michael Davis',46,'Cardiovascular']].map(([name,age,condition],i)=>({id:'p'+i,name,age,condition})),appointments:[],vitals:[],chat:[]};
if(!db.seeded){
  const day=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA')};
  db.seeded=1;
  db.appointments=db.patients.map((p,i)=>({id:'a'+i,patient:p.id,type:['Cardiology','Follow-up','Blood test','X-ray'][i],date:day(i+1),time:'1'+i+':00'}));
  db.vitals=[[72,118,78,98,36.6],[88,146,92,96,36.9],[76,122,80,97,37],[104,132,86,95,37.2]].map(([hr,sys,dia,spo2,temp],i)=>({id:'v'+i,patient:'p'+i,hr,sys,dia,spo2,temp}));
}
const save=()=>{try{localStorage.setItem('mediguide7',JSON.stringify(db));return true}catch{alert('Could not save: browser storage is full or blocked. Try a profile without a photo.');return false}};
// Fictional sample profiles: 50 doctors, 350 clients, 50 staff, 6 directors
if(!db.bulk){
  db.bulk=1;
  const F='Aarav Vivaan Aditya Arjun Sai Krishna Ishaan Rohan Kabir Dhruv Ananya Diya Aadhya Kavya Isha Meera Riya Saanvi Pooja Sneha Nikhil Rahul Vikram Suresh Manish Nisha Priti Komal Hetal Jignesh Bhavin Chirag Mitali Kiran Tejas Urvi Yash Zeel Harsh Krupa'.split(' '),L='Patel Shah Mehta Desai Joshi Trivedi Sharma Verma Nair Iyer Reddy Gupta Kulkarni Pandya Bhatt Rao'.split(' ');
  let k=0;const next=()=>{const i=k++;return`${F[i%40]} ${L[(i+Math.floor(i/40))%16]}`};
  db.people=db.people||[];
  for(const [group,total,roles] of [['Doctors',50,'Cardiologist,General physician,Neurologist,Orthopaedic surgeon,Paediatrician,Dermatologist'],['Staff',50,'Nurse,Reception,Pharmacist,Lab technician,Ward assistant'],['Directors',6,'Chairperson,Managing director,Medical director,Finance director,Operations director,Board member']]){
    const r=roles.split(',');
    for(let i=db.people.filter(x=>x.group===group).length;i<total;i++)db.people.push({id:group+i,group,name:(group==='Doctors'?'Dr. ':'')+next(),detail:r[i%r.length],phone:'',email:''});
  }
  if(!db.people.some(x=>x.group==='Organisations'))db.people.push({id:'org0',group:'Organisations',name:'City Diagnostics',detail:'Partner lab (sample)'});
  const c=['Hypertension','Diabetes','Asthma','Cardiovascular','Arthritis','Migraine'];
  for(let i=db.patients.length;i<350;i++)db.patients.push({id:'c'+i,name:next(),age:18+i*7%65,condition:c[i%6]});
  save();
}
// Demo phone numbers (fictional, edit in Portals): every patient, doctor, staff member, director and organisation gets one.
(function(){
  db.people=db.people||[];
  const orgs=['City Diagnostics|Partner lab (sample)','Sarigam Pharmacy Network|Pharmacy partner (sample)','Valsad Blood Bank|Blood bank (sample)','Laxmi Imaging Centre|Radiology partner (sample)','Gujarat Health Insurance|Insurance partner (sample)','Sarigam Ambulance Service|Emergency transport (sample)'];
  orgs.forEach((o,i)=>{const [name,detail]=o.split('|');if(!db.people.some(x=>x.name===name))db.people.push({id:'org'+i,group:'Organisations',name,detail,phone:'',email:''})});
  let n=0,ch=0;const num=()=>'+91 98765 '+String(10000+(n++*7919)%90000);
  for(const x of [...db.patients,...db.people])if(!x.phone){x.phone=num();ch=1}else n++;
  if(ch)save();
})();
const avatar=x=>{
  if(/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x.photo||''))return`<img class="av" src="${x.photo}" alt="">`;
  const h=[...x.name].reduce((n,c)=>n+c.charCodeAt(0),0)%360,i=x.name.replace('Dr. ','').split(' ').map(w=>w[0]).slice(0,2).join('');
  return`<svg class="av" viewBox="0 0 60 60" aria-hidden="true"><rect width="60" height="60" fill="hsl(${h},65%,85%)"/><circle cx="30" cy="23" r="12" fill="hsl(${h},50%,45%)"/><path d="M8 60c2-30 42-30 44 0z" fill="hsl(${h},50%,45%)"/><text x="30" y="55" text-anchor="middle" font-size="12" fill="#fff">${esc(i)}</text></svg>`;
};
// Shrink an uploaded photo so it fits in browser storage
const shrink=file=>new Promise((ok,no)=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=c.height=160;const s=Math.min(im.width,im.height);c.getContext('2d').drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,160,160);URL.revokeObjectURL(im.src);ok(c.toDataURL('image/jpeg',.75))};im.onerror=no;im.src=URL.createObjectURL(file)});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const name=id=>db.patients.find(p=>p.id===id)?.name||'Unknown';

function triage(v){
  const u=[],r=[];
  if(v.spo2<92)u.push('low oxygen');else if(v.spo2<95)r.push('oxygen slightly low');
  if(v.sys>=180||v.dia>=120)u.push('very high blood pressure');else if(v.sys>=140||v.dia>=90)r.push('high blood pressure');else if(v.sys<90)r.push('low blood pressure');
  if(v.hr<40||v.hr>130)u.push('dangerous heart rate');else if(v.hr<60||v.hr>100)r.push('heart rate outside 60-100');
  if(v.temp>=39.5||v.temp<35)u.push('dangerous temperature');else if(v.temp>=37.8)r.push('fever');
  return{level:u.length?'Urgent':r.length?'Review':'Normal',why:[...u,...r].join(', ')||'all within range'};
}
const latest=()=>db.patients.map(p=>db.vitals.filter(v=>v.patient===p.id).at(-1)).filter(Boolean);
const upcoming=()=>db.appointments.filter(a=>a.date>=today()).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
const svg=b=>`<svg viewBox="0 0 80 80" width="130" height="130">${b}</svg>`;
const IMG={heart:svg('<path d="M40 70C4 46 8 14 26 14c8 0 12 5 14 10 2-5 6-10 14-10 18 0 22 32-14 56z" fill="#e11d48"/>'),
lungs:svg('<path d="M37 26C12 24 8 70 18 70s19-6 19-16zM43 26c25-2 29 44 19 44s-19-6-19-16z" fill="#f472b6"/><path d="M40 8v30" stroke="#64748b" stroke-width="5"/>'),
brain:svg('<g fill="#c084fc"><circle cx="30" cy="32" r="17"/><circle cx="50" cy="32" r="17"/><circle cx="28" cy="48" r="14"/><circle cx="52" cy="48" r="14"/></g><path d="M40 18v44" stroke="#fff" stroke-width="3"/>'),
tooth:svg('<path d="M22 16c10-6 12 3 18 3s8-9 18-3-1 25-4 36-5 20-9 14-2-18-5-18-1 12-5 18-7-3-9-14-14-30-4-36z" fill="#bae6fd" stroke="#0284c7" stroke-width="3"/>'),
pill:svg('<g transform="rotate(-40 40 40)"><rect x="10" y="28" width="60" height="24" rx="12" fill="#f59e0b"/><path d="M40 28h18a12 12 0 010 24H40z" fill="#4f46e5"/></g>'),
body:'<img src="body.jpg" alt="Human anatomy" width="160">'};
let pendingImg=null;
const del=(kind,id)=>`<span class="acts"><button data-edit="${kind}" data-id="${id}">Edit</button> <button class="del" data-kind="${kind}" data-id="${id}">Delete</button></span>`;
const list=(el,rows,empty,size)=>{if(!$(el))return;if(size){const p=paged(el,rows,size);rows=p.items;pager(el,p.pages)}$(el).innerHTML=rows.join('')||`<li>${empty}</li>`};
const docName=id=>(db.people||[]).find(x=>x.id===id)?.name||'Doctor not set';
const appt=a=>`<span><b>${esc(a.date)} ${esc(a.time)}</b> ${esc(name(a.patient))}<br><small>${esc(a.type)}${a.doctor?' · '+esc(docName(a.doctor)):''}</small></span>`;
const vital=v=>`<span><b>${esc(name(v.patient))}</b> <span class="${triage(v).level}">${triage(v).level}</span><br><small>${triage(v).why}</small></span>`;
const bars=o=>Object.entries(o).map(([k,n])=>`${esc(k)}: ${n}<div class="bar" style="width:${n/Math.max(1,...Object.values(o))*100}%"></div>`).join('');

// Previous / Page X of Y / Next, used by every long list
const PG={};
const paged=(id,arr,size)=>{const pages=Math.max(1,Math.ceil(arr.length/size));PG[id]=Math.max(0,Math.min(PG[id]||0,pages-1));return{items:arr.slice(PG[id]*size,PG[id]*size+size),start:PG[id]*size,pages}};
function pager(id,pages){
  const anchor=$(id).closest('.scroll')||$(id);let box=document.getElementById('pager-'+id);
  if(!box){box=document.createElement('div');box.id='pager-'+id;box.className='pager';anchor.after(box)}
  box.hidden=pages<2;
  box.innerHTML=`<button type="button" data-pgid="${id}" data-pgdir="-1" ${PG[id]<1?'disabled':''}>Previous</button><span>Page ${PG[id]+1} of ${pages}</span><button type="button" data-pgid="${id}" data-pgdir="1" ${PG[id]>=pages-1?'disabled':''}>Next</button>`;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-pgid]');if(!b)return;
  PG[b.dataset.pgid]=(PG[b.dataset.pgid]||0)+ +b.dataset.pgdir;
  render();if(typeof departments==='function'&&b.dataset.pgid==='depts')departments();
});
function render(){
  const flagged=latest().filter(v=>triage(v).level!=='Normal').sort((a,b)=>triage(b).level.localeCompare(triage(a).level));
  if($('stats'))$('stats').innerHTML=[['Patients',db.patients.length],['Upcoming',upcoming().length],['Alerts',flagged.length]].map(([l,n])=>`<div class="card">${l}<b>${n}</b></div>`).join('');
  list('alerts',flagged.map(v=>`<li>${vital(v)}</li>`),'No alerts. Use Health check to record vitals.');
  list('next',upcoming().slice(0,3).map(a=>`<li>${appt(a)}</li>`),'No appointments yet.');
  const q=($('search')?.value||'').toLowerCase();
  if($('plist')){const pp=paged('plist',db.patients.filter(p=>(p.name+p.condition).toLowerCase().includes(q)),15);pager('plist',pp.pages);$('plist').innerHTML=pp.items.map((p,i)=>`<tr><td>${pp.start+i+1}</td><td><b>${esc(p.name)}</b></td><td>${esc(p.age)}</td><td>${esc(p.condition)}</td><td>${esc(p.phone||'-')}</td><td>${del('patients',p.id)}</td></tr>`).join('')||'<tr><td colspan="6">No patients found.</td></tr>'}
  list('alist',db.appointments.map(a=>`<li>${appt(a)}${del('appointments',a.id)}</li>`),'No appointments yet.',10);
  list('vlist',db.vitals.slice().reverse().map(v=>`<li>${vital(v)}${del('vitals',v.id)}</li>`),'No readings yet.',10);
  if($('cond')){
    const c={};db.patients.forEach(p=>c[p.condition]=(c[p.condition]||0)+1);$('cond').innerHTML=bars(c);
    const s={Urgent:0,Review:0,Normal:0};latest().forEach(v=>s[triage(v).level]++);$('status').innerHTML=bars(s);
  }
  if($('donut')){
    const c={};db.patients.forEach(p=>c[p.condition]=(c[p.condition]||0)+1);
    const col=['#2f6df6','#1fbf84','#8b5cf6','#f59e0b','#ef4444','#64748b'];let at=0;
    const parts=Object.entries(c).map(([k,n],i)=>{const from=at;at+=n/db.patients.length*100;return[k,n,col[i%6],from,at]});
    $('donut').style.background=parts.length?`conic-gradient(${parts.map(x=>`${x[2]} ${x[3]}% ${x[4]}%`)})`:'#eef';
    $('legend').innerHTML=parts.map(x=>`<span style="color:${x[2]}">●</span> ${esc(x[0])}: ${x[1]}<br>`).join('');
  }
  if($('week')){
    const days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()+i);return[d.toLocaleDateString('en-IN',{weekday:'short'}),db.appointments.filter(a=>a.date===d.toLocaleDateString('en-CA')).length]});
    const max=Math.max(1,...days.map(d=>d[1]));
    $('week').innerHTML=days.map(([d,n])=>`<div>${n}<i style="height:${n/max*90}px"></i>${d}</div>`).join('');
  }
  if($('line'))$('line').innerHTML=latest().map(v=>`${esc(name(v.patient))}: ${esc(v.hr)} bpm<div class="bar" style="width:${Math.min(100,v.hr/1.8)}%;background:#ef4444"></div>`).join('')||'No readings yet.';
  if($('log')){$('log').innerHTML=db.chat.map(m=>`<p class="${m.me?'me':''}">${esc(m.text)}${/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(m.photo||'')?`<br><img src="${m.photo}" alt="Uploaded photo" style="max-width:100%;border-radius:8px">`:''}${IMG[m.img]?'<br>'+IMG[m.img]:''}</p>`).join('');$('log').scrollTop=1e6}
}

const HELP=['help','stats','show alerts','appointments','Sarah','how many diabetes','book Sarah at 10:30 tomorrow','cancel appointment Sarah','check Sarah 80 120 80 97 37','add patient Ravi Patel, 40, Diabetes','delete patient Ravi Patel','open analytics'];
function answer(t){
  const q=t.toLowerCase();let m;
  if(q==='help')return'Commands:\n'+HELP.join('\n')+'\n(check = heart rate, upper BP, lower BP, oxygen, temperature)';
  if(m=q.match(/^open (dashboard|departments|medicines|portals|patients|appointments|health|analytics)/)){setTimeout(()=>location.href=(m[1]==='dashboard'?'index':m[1])+'.html',500);return`Opening ${m[1]}...`}
  if(q==='stats')return`${db.patients.length} patients, ${upcoming().length} upcoming appointments, ${latest().filter(v=>triage(v).level!=='Normal').length} alerts.`;
  if(m=q.match(/^how many (?!patients)(.+?)\??$/)){const n=db.patients.filter(p=>p.condition.toLowerCase().includes(m[1])).length;return`${n} patient(s) with ${m[1]}.`}
  if(m=t.match(/^add patient ([^,]+),\s*(\d{1,3}),\s*(.+)$/i)){
    if(+m[2]>120)return'Age must be 0 to 120.';
    db.patients.push({id:uid(),name:m[1].trim(),age:+m[2],condition:m[3].trim()});return`Added ${m[1].trim()}.`;
  }
  let p=db.patients.filter(p=>q.includes(p.name.toLowerCase())).sort((a,b)=>b.name.length-a.name.length)[0];
  if(!p){const w=q.split(/\W+/),same=db.patients.filter(p=>w.includes(p.name.split(' ')[0].toLowerCase()));if(same.length>1)return`${same.length} clients share that first name. Type the full name, for example: ${same[0].name}`;p=same[0]}
  if(p&&q.startsWith('delete patient ')){
    if(q.slice(15).trim()!==p.name.toLowerCase())return`Type the full name: delete patient ${p.name}`;
    if(!confirm(`Delete ${p.name} and their records?`))return'Cancelled.';
    remove('patients',p.id);return`Deleted ${p.name}.`;
  }
  if(p&&q.startsWith('cancel appointment')){const a=upcoming().find(a=>a.patient===p.id);if(!a)return'No upcoming appointment.';remove('appointments',a.id);return`Cancelled ${p.name} on ${a.date} at ${a.time}.`}
  if(p&&q.startsWith('check ')){
    const n=(q.match(/\d+(\.\d+)?/g)||[]).map(Number),[hr,sys,dia,spo2,temp]=n;
    if(n.length!==5||hr<20||hr>250||sys<50||sys>260||dia<30||dia>160||spo2<50||spo2>100||temp<30||temp>45)return`Use: check ${p.name} 80 120 80 97 37`;
    const v={id:uid(),patient:p.id,hr,sys,dia,spo2,temp};db.vitals.push(v);const r=triage(v);
    return`${r.level}: ${r.why}.${r.level==='Urgent'?' Seek medical care immediately.':''}`;
  }
  if(p&&(m=q.match(/book.*?(\d{1,2}):(\d{2})/))){
    if(+m[1]>23||+m[2]>59)return'That time is not valid.';
    const time=m[1].padStart(2,'0')+':'+m[2],d=new Date();if(q.includes('tomorrow'))d.setDate(d.getDate()+1);
    db.appointments.push({id:uid(),patient:p.id,type:'Consultation',date:d.toLocaleDateString('en-CA'),time});
    return`Booked ${p.name} at ${time} ${q.includes('tomorrow')?'tomorrow':'today'}.`;
  }
  if(p){const v=db.vitals.filter(v=>v.patient===p.id).at(-1);return`${p.name}, ${p.age} years, ${p.condition}.\n${v?`Latest check: ${triage(v).level} (${triage(v).why}).`:'No vitals recorded yet.'}`}
  if(/alert|urgent|critical|risk/.test(q))return latest().filter(v=>triage(v).level!=='Normal').map(v=>`${name(v.patient)}: ${triage(v).level}, ${triage(v).why}`).join('\n')||'No alerts in recorded vitals.';
  if(q.includes('appointment'))return upcoming().map(a=>`${a.date} ${a.time} ${name(a.patient)}`).join('\n')||'No upcoming appointments.';
  if(q.includes('patient'))return`${db.patients.length} patients: ${db.patients.map(p=>p.name).join(', ')}.`;
  return'Try: "show alerts", "appointments", "Sarah", "book Sarah at 10:30 tomorrow", or "add patient Ravi Patel, 40, Diabetes".';
}
function remove(kind,id){
  db[kind]=db[kind].filter(x=>x.id!==id);
  if(kind==='patients')['appointments','vitals'].forEach(k=>db[k]=db[k].filter(x=>x.patient!==id));
}
const ask=t=>{pendingImg=null;const text=answer(t.trim());db.chat.push({me:1,text:t},{text,img:pendingImg});db.chat=db.chat.slice(-30);save();render()};

document.querySelector(`[data-p="${page}"]`).className='on';
document.querySelectorAll('select[name=doctor]').forEach(s=>s.innerHTML='<option value="">Select doctor (optional)</option>'+db.people.filter(p=>p.group==='Doctors').map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join(''));
document.querySelectorAll('select[name=patient]').forEach(s=>s.innerHTML='<option value="">Select patient</option>'+db.patients.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join(''));
const onForm=(id,fn)=>{if($(id))$(id).onsubmit=e=>{e.preventDefault();fn(Object.fromEntries(new FormData(e.target)),e.target);save();render()}};
onForm('pf',(d,f)=>{db.patients.push({...d,id:uid()});f.reset()});
onForm('af',(d,f)=>{db.appointments.push({...d,id:uid()});f.reset()});
onForm('vf',(d,f)=>{db.vitals.push({...d,id:uid()});const t=triage(d);$('result').className=t.level;$('result').textContent=`${t.level}: ${t.why}${t.level==='Urgent'?'. Seek medical care immediately.':''}`;f.reset()});
document.addEventListener('click',e=>{
  const {kind,id}=e.target.dataset;if(!kind||!confirm('Delete this record?'))return;
  remove(kind,id);save();render();
});
if($('search'))$('search').oninput=()=>{PG.plist=0;render()};
if($('csv'))$('csv').onclick=()=>{
  const cell=s=>`"${String(s).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')}"`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([[['Name','Age','Condition'],...db.patients.map(p=>[p.name,p.age,p.condition])].map(r=>r.map(cell).join(',')).join('\n')]));a.download='patients.csv';a.click();
};
if($('cf')){
  $('cf').onsubmit=e=>{e.preventDefault();ask($('msg').value);$('msg').value=''};
  HELP.forEach(t=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{$('msg').value=t;$('msg').focus()};$('chips').append(b)});
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR)$('mic').hidden=true;else $('mic').onclick=()=>{const r=new SR();r.lang='en-IN';r.onresult=e=>{$('msg').value=e.results[0][0].transcript};r.start()};
}
render();
addEventListener('storage',()=>location.reload());

// Rotating 3D DNA model drawn on canvas; drag to spin
if($('dna')){
  const c=$('dna'),x=c.getContext('2d');let a=0,drag=null;
  c.onpointerdown=e=>drag=e.clientX;onpointerup=onpointercancel=()=>drag=null;
  c.onpointermove=e=>{if(drag!==null){a+=(e.clientX-drag)/60;drag=e.clientX}};
  (function draw(){
    if(drag===null)a+=.015;x.clearRect(0,0,320,320);
    for(let i=0;i<22;i++){
      const pts=[0,Math.PI].map(o=>{const t=a+i*.45+o,z=Math.sin(t),s=1+z*.25;return{x:160+Math.cos(t)*80*s,y:20+i*13.3,z,s,c:o?'#f57c12':'#2f6df6'}});
      x.strokeStyle='#b8c4e0';x.beginPath();x.moveTo(pts[0].x,pts[0].y);x.lineTo(pts[1].x,pts[1].y);x.stroke();
      pts.sort((p,q)=>p.z-q.z).forEach(p=>{const g=x.createRadialGradient(p.x-2,p.y-2,1,p.x,p.y,7*p.s);g.addColorStop(0,'#fff');g.addColorStop(1,p.c);x.fillStyle=g;x.beginPath();x.arc(p.x,p.y,7*p.s,0,7);x.fill()});
    }
    requestAnimationFrame(draw);
  })();
}
