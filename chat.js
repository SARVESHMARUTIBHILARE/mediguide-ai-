// MediGuide AI assistant: chat screen, answer engine, web search and optional Claude API.
// Relies on globals from the other scripts: db, save, triage, latest, upcoming, name, docName, today, uid,
// answer (command parser), suggest (symptom -> department), MEDS, BASE, MODELS, spin, IMG, CONDITIONS.
(()=>{
'use strict';
const KEY='mediguide-chats',SKEY='mediguide-ai-settings';
const $i=id=>document.getElementById(id);
const jget=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch{return d}};
const jset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const okThumb=s=>/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(s||'');
const okUrl=u=>/^https:\/\/[^\s"'<>]+$/.test(u||'');

/* ------------------------------------------------------------------ icons */
const ICON={
plus:'<path d="M12 5v14M5 12h14"/>',send:'<path d="M12 19V5M5 12l7-7 7 7"/>',stop:'<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>',
mic:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
paperclip:'<path d="M20 11l-8.5 8.5a5 5 0 01-7-7L13 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L14 7"/>',
menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>',
refresh:'<path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
settings:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 7M18 14a6 6 0 013.5 6"/>',
calendar:'<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
alert:'<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
pill:'<g transform="rotate(-45 12 12)"><rect x="2.5" y="8.5" width="19" height="7" rx="3.5"/><path d="M12 8.5v7"/></g>',
building:'<path d="M4 21V5a1 1 0 011-1h9a1 1 0 011 1v16M15 10h4a1 1 0 011 1v10M2 21h20M8 8h3M8 12h3M8 16h3"/>',
stethoscope:'<path d="M6 3v6a4 4 0 008 0V3M10 13v2a5 5 0 0010 0v-1"/><circle cx="20" cy="12" r="2"/>',
chart:'<path d="M4 20V4M4 20h16M8 16v-5M13 16V7M18 16v-8"/>',heartbeat:'<path d="M3 12h4l2-5 4 10 2-5h6"/>',
globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
cube:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
file:'<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>'};
const ic=(n,s=20)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
document.querySelectorAll('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',ic(el.dataset.i)));

/* --------------------------------------------------------------- settings */
const S=Object.assign({model:'claude-sonnet-5-5',wiki:true,theme:'auto',key:'',logo:''},jget(SKEY,{}));
const saveS=()=>jset(SKEY,S);
const applyTheme=()=>S.theme==='auto'?document.documentElement.removeAttribute('data-theme'):document.documentElement.setAttribute('data-theme',S.theme);
const okLogo=s=>/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(s||'');
const logo=()=>okLogo(S.logo)?S.logo:'logo.jpg';
const applyLogo=()=>document.querySelectorAll('img[data-logo]').forEach(i=>i.src=logo());
applyTheme();applyLogo();

/* ------------------------------------------------------------------ state */
let chats=jget(KEY,[]).filter(c=>c&&Array.isArray(c.messages));
let cur=null,busy=null,pending=[],stick=true;
const els=new WeakMap(),live=new Set();
const scrollEl=$i('scroll'),thread=$i('thread'),heroEl=$i('hero'),input=$i('input'),sendBtn=$i('send'),app=$i('app');

function persist(){
  const keep=chats.filter(c=>c.messages.length).sort((a,b)=>b.t-a.t).slice(0,40);
  if(!jset(KEY,keep)){keep.forEach(c=>c.messages.forEach(m=>delete m.photos));jset(KEY,keep)}
}
const toast=(t)=>{const e=$i('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2600)};

/* --------------------------------------------------------------- markdown */
function inline(s){
  s=esc(s);
  s=s.replace(/`([^`]+)`/g,'<code>$1</code>');
  s=s.replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>');
  s=s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g,'$1<i>$2</i>');
  s=s.replace(/\[([^\]]+)\]\(((?:https?:\/\/|[\w-]+\.html)[^\s)]*)\)/g,(_,t,u)=>/^https?:/.test(u)?`<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`:`<a href="${u}">${t}</a>`);
  return s;
}
const cellHTML=c=>/^(Urgent|Review|Normal)$/.test(c)?`<span class="pill ${c}">${c}</span>`:inline(c);
const splitRow=l=>l.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
function fence(lang,buf){
  if(lang==='stats')return`<div class="tiles">${buf.filter(Boolean).map(l=>{const[a,b]=l.split('|');return`<div class="tile"><span>${esc(a)}</span><b>${esc(b??'')}</b></div>`}).join('')}</div>`;
  if(lang==='bars'){const rows=buf.filter(Boolean).map(l=>l.split('|')),max=Math.max(1,...rows.map(r=>+r[1]||0));return`<div class="brows">${rows.map(([a,b])=>`<div class="brow"><span>${esc(a)}</span><span class="t"><span class="f" style="width:${(+b||0)/max*100}%"></span></span><em>${esc(b??'')}</em></div>`).join('')}</div>`}
  return`<pre><code>${esc(buf.join('\n'))}</code></pre>`;
}
function md(src){
  const L=String(src||'').replace(/\r/g,'').split('\n');let out='',i=0;
  const isRow=l=>/^\s*\|.*\|\s*$/.test(l),isSep=l=>/^\s*\|[\s:|-]+\|\s*$/.test(l);
  const special=l=>/^```/.test(l)||/^#{1,4}\s/.test(l)||/^\s*[-*•]\s+/.test(l)||/^\s*\d+[.)]\s+/.test(l)||/^>\s?/.test(l)||/^---+\s*$/.test(l)||isRow(l);
  while(i<L.length){
    const l=L[i];
    if(!l.trim()){i++;continue}
    if(/^```/.test(l)){const lang=l.slice(3).trim(),buf=[];i++;while(i<L.length&&!/^```/.test(L[i]))buf.push(L[i++]);i++;out+=fence(lang,buf);continue}
    if(isRow(l)&&i+1<L.length&&isSep(L[i+1])){
      const head=splitRow(l);i+=2;const rows=[];while(i<L.length&&isRow(L[i]))rows.push(splitRow(L[i++]));
      out+=`<div class="tw"><table><thead><tr>${head.map(h=>`<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${head.map((_,k)=>`<td>${cellHTML(r[k]??'')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;continue}
    let m;
    if(m=l.match(/^(#{1,4})\s+(.*)$/)){const n=Math.min(4,m[1].length+1);out+=`<h${n}>${inline(m[2])}</h${n}>`;i++;continue}
    if(/^---+\s*$/.test(l)){out+='<hr>';i++;continue}
    if(/^>\s?/.test(l)){const b=[];while(i<L.length&&/^>\s?/.test(L[i]))b.push(L[i++].replace(/^>\s?/,''));out+=`<blockquote>${b.map(inline).join('<br>')}</blockquote>`;continue}
    if(/^\s*[-*•]\s+/.test(l)){const b=[];while(i<L.length&&/^\s*[-*•]\s+/.test(L[i]))b.push(L[i++].replace(/^\s*[-*•]\s+/,''));out+=`<ul>${b.map(x=>`<li>${inline(x)}</li>`).join('')}</ul>`;continue}
    if(/^\s*\d+[.)]\s+/.test(l)){const b=[];while(i<L.length&&/^\s*\d+[.)]\s+/.test(L[i]))b.push(L[i++].replace(/^\s*\d+[.)]\s+/,''));out+=`<ol>${b.map(x=>`<li>${inline(x)}</li>`).join('')}</ol>`;continue}
    const p=[];while(i<L.length&&L[i].trim()&&(p.length===0||!special(L[i])))p.push(L[i++]);
    out+=`<p>${p.map(inline).join('<br>')}</p>`;
  }
  return out;
}

/* ------------------------------------------------------- clinic data tools */
const tbl=(head,rows)=>'| '+head.join(' | ')+' |\n|'+head.map(()=>'---').join('|')+'|\n'+rows.map(r=>'| '+r.map(c=>String(c??'').replace(/\|/g,'/').replace(/\s*\n\s*/g,' ')||'-').join(' | ')+' |').join('\n');
const lastV=p=>db.vitals.filter(v=>v.patient===p.id).at(-1);
const lvl=p=>{const v=lastV(p);return v?triage(v).level:'-'};
const more=(total,n,page,label)=>total>n?`\n\nShowing ${n} of ${total}. See everything on the [${label}](${page}).`:'';
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const vrow=v=>[name(v.patient),v.hr,`${v.sys}/${v.dia}`,v.spo2+'%',v.temp+' °C',triage(v).level,triage(v).why];
const VHEAD=['Patient','HR','BP','SpO₂','Temp','Status','Notes'];
const allDepts=()=>[...BASE,...(db.departments||[]).map(d=>[d.name,'atom',[String(d.condition||'').toLowerCase()],d.name,d.id])];
const deptStats=d=>{
  const pts=db.patients.filter(p=>d[2].some(c=>p.condition.toLowerCase().includes(c)));
  const docs=db.people.filter(x=>x.group==='Doctors'&&x.detail.toLowerCase()===String(d[3]).toLowerCase());
  return{pts,docs};
};
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

function patientCard(p,q){
  const v=lastV(p),appts=db.appointments.filter(a=>a.patient===p.id).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  let o=`**${p.name}** · ${p.age} years · ${p.condition}`;
  if(p.phone)o+=` · ${p.phone}`;
  if(!/\b(appointments?|visits?)\b/.test(q)||/\b(vitals?|readings?|profile|details?)\b/.test(q)){
    o+='\n\n'+(v?'**Latest reading**\n\n'+tbl(VHEAD,[vrow(v)]):'No vitals recorded yet. Try: `check '+p.name+' 80 120 80 97 37`');
  }
  if(!/\b(vitals?|readings?)\b/.test(q)||/\b(appointments?|profile|details?)\b/.test(q)){
    o+='\n\n**Appointments**\n\n'+(appts.length?tbl(['Date','Time','Type','Doctor'],appts.map(a=>[a.date,a.time,a.type,a.doctor?docName(a.doctor):'-'])):'None booked yet.');
  }
  if(p.files?.length)o+='\n\n**Files noted**: '+p.files.map(f=>f.name).join(', ');
  return o;
}
const findPatient=q=>{
  const full=db.patients.filter(p=>q.includes(p.name.toLowerCase())).sort((a,b)=>b.name.length-a.name.length)[0];
  if(full)return{p:full};
  const w=q.split(/\W+/).filter(Boolean);
  if(w.length&&w.length<=2){const f=db.patients.filter(p=>w.includes(p.name.split(' ')[0].toLowerCase()));if(f.length===1)return{p:f[0]};if(f.length>1)return{many:f}}
  return{};
};
const findCond=q=>[...new Set([...db.patients.map(p=>p.condition.toLowerCase()),...(typeof CONDITIONS!=='undefined'?CONDITIONS:[])])].filter(c=>q.includes(c)).sort((a,b)=>b.length-a.length)[0];
const hasAge=q=>/\b(older|younger|over|under|above|below|more|less)\s+(than\s+)?\d/.test(q);
function patientsList(q){
  const cond=findCond(q);
  let f=db.patients.slice(),lab=[],m;
  if(cond){f=f.filter(p=>p.condition.toLowerCase().includes(cond));lab.push(cond)}
  if(m=q.match(/\b(?:older than|over|above|more than|aged over)\s+(\d{1,3})/)){f=f.filter(p=>p.age>+m[1]);lab.push('older than '+m[1])}
  if(m=q.match(/\b(?:younger than|under|below|less than)\s+(\d{1,3})/)){f=f.filter(p=>p.age<+m[1]);lab.push('younger than '+m[1])}
  const what=lab.length?` (${lab.join(', ')})`:'';
  if(/\b(how many|count|number of|total)\b/.test(q))return`**${plural(f.length,'patient')}**${what}.`;
  if(!f.length)return`No patients found${what}.`;
  const n=15;
  return`**${plural(f.length,'patient')}**${what}\n\n`+tbl(['#','Name','Age','Condition','Phone','Latest check'],f.slice(0,n).map((p,i)=>[i+1,p.name,p.age,p.condition,p.phone||'-',lvl(p)]))+more(f.length,n,'patients.html','Patients page');
}
function alertsList(q){
  let f=latest().filter(v=>triage(v).level!=='Normal');
  if(/\b(urgent|critical)\b/.test(q))f=f.filter(v=>triage(v).level==='Urgent');
  f.sort((a,b)=>triage(b).level.localeCompare(triage(a).level));
  if(!f.length){
    const rest=latest().filter(v=>triage(v).level!=='Normal').length;
    return(/\b(urgent|critical)\b/.test(q)?'No urgent alerts right now.'+(rest?` There ${rest===1?'is':'are'} ${rest} more to review. Ask "show alerts" to see ${rest===1?'it':'them'}.`:' Every recorded reading is within a safe range.'):'No alerts. Every recorded reading is within range.')+'\n\nRecord a new reading on the [Health check page](health.html) or type `check Sarah Johnson 80 120 80 97 37`.';
  }
  return`**${plural(f.length,'alert')}** needing attention\n\n`+tbl(VHEAD,f.map(vrow));
}
function apptList(q,p){
  const day=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA')};
  let list,lab;
  if(/\btoday\b/.test(q)){list=db.appointments.filter(a=>a.date===day(0));lab='today'}
  else if(/\btomorrow\b/.test(q)){list=db.appointments.filter(a=>a.date===day(1));lab='tomorrow'}
  else if(/\b(all|every|past|history)\b/.test(q)){list=db.appointments.slice();lab='in total'}
  else{list=upcoming();lab='upcoming'}
  if(p)list=list.filter(a=>a.patient===p.id);
  list=list.slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  if(!list.length)return`No ${lab==='in total'?'':lab+' '}appointments${p?' for '+p.name:''}.`;
  const n=15;
  return`**${plural(list.length,'appointment')}** ${lab}${p?' for '+p.name:''}\n\n`+tbl(['Date','Time','Patient','Type','Doctor'],list.slice(0,n).map(a=>[a.date,a.time,name(a.patient),a.type,a.doctor?docName(a.doctor):'-']))+more(list.length,n,'appointments.html','Appointments page');
}
function peopleList(q){
  q=q.replace(/pediatric/g,'paediatric').replace(/orthopedic/g,'orthopaedic');
  let g;
  if(/\b(directors?|chairperson|board)\b/.test(q))g='Directors';
  else if(/\b(staff|nurses?|pharmacists?|receptionists?|lab technicians?|ward assistants?)\b/.test(q))g='Staff';
  else if(/\borgani[sz]ations?\b/.test(q))g='Organisations';
  else if(/\b(doctors?|physicians?|specialists?|surgeons?|cardiologists?|neurologists?|dermatologists?|paediatricians?|ophthalmologists?|nephrologists?|dentists?|orthopaedic)\b/.test(q))g='Doctors';
  if(!g)return null;
  const term=(q.match(/\b(cardiolog|neurolog|dermatolog|paediatric|ophthalmolog|nephrolog|dentist|orthopaedic|general physician|nurse|pharmacist|receptionist|lab technician|ward assistant|chairperson|managing director|medical director|finance director|operations director|board member|surgeon)/)||[])[1];
  let f=db.people.filter(x=>x.group===g);
  if(term)f=f.filter(x=>x.detail.toLowerCase().includes(term));
  if(!f.length)return`No ${g.toLowerCase()}${term?' ('+term+')':''} found. Open the [Portals page](portals.html) once to load the sample directory.`;
  const n=12,roles={};f.forEach(x=>roles[x.detail]=(roles[x.detail]||0)+1);
  let o=`**${f.length} ${g.toLowerCase()}**${term?` matching "${term}"`:''}\n\n`;
  if(!term&&g!=='Organisations'&&Object.keys(roles).length>1)o+='```bars\n'+Object.entries(roles).map(([k,v])=>k+'|'+v).join('\n')+'\n```\n';
  return o+tbl(['Name','Role','Phone'],f.slice(0,n).map(x=>[x.name,x.detail,x.phone||'-']))+more(f.length,n,'portals.html','Portals page');
}
function deptList(q,genq){
  const D=allDepts();
  const hit=genq?null:D.find(d=>new RegExp('\\b'+reEsc(d[0].toLowerCase())+'\\b').test(q));
  if(hit&&(/\bdepartments?\b/.test(q)||q.split(/\s+/).length<=3)){
    const{pts,docs}=deptStats(hit);
    return{md:`**${hit[0]}** department · treats ${hit[2].join(', ')}\n\n\`\`\`stats\nDoctors|${docs.length}\nClients|${pts.length}\nSpecialist|${hit[3]}\n\`\`\`\n`+
      (docs.length?'**Doctors**\n\n'+tbl(['Name','Role'],docs.slice(0,6).map(x=>[x.name,x.detail]))+'\n\n':'No doctors listed yet.\n\n')+
      (pts.length?'**Clients**\n\n'+tbl(['Name','Age','Condition'],pts.slice(0,6).map(p=>[p.name,p.age,p.condition])):'No clients yet.')+
      `\n\nSee the [Departments page](departments.html) or ask me to book an appointment.`,model:MODELS[hit[1]]?hit[1]:undefined};
  }
  if(!/\bdepartments?\b/.test(q))return null;
  return{md:`**${D.length} departments**\n\n`+tbl(['Department','Specialist','Doctors','Clients'],D.map(d=>{const s=deptStats(d);return[d[0],d[3],s.docs.length,s.pts.length]}))+`\n\nAsk about one, for example "Neurology department". Add or remove departments on the [Departments page](departments.html).`};
}
function overview(){
  const flagged=latest().filter(v=>triage(v).level!=='Normal'),c={},s={Urgent:0,Review:0,Normal:0};
  db.patients.forEach(p=>c[p.condition]=(c[p.condition]||0)+1);latest().forEach(v=>s[triage(v).level]++);
  const top=Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,8);
  return`**Clinic overview**\n\n\`\`\`stats\nPatients|${db.patients.length}\nDoctors|${db.people.filter(x=>x.group==='Doctors').length}\nStaff|${db.people.filter(x=>x.group==='Staff').length}\nUpcoming appointments|${upcoming().length}\nAlerts|${flagged.length}\nMedicines|${MEDS.length}\nDepartments|${allDepts().length}\n\`\`\`\n**Patients by condition**\n\n\`\`\`bars\n${top.map(([k,n])=>k+'|'+n).join('\n')}\n\`\`\`\n**Latest readings**\n\n\`\`\`bars\n${Object.entries(s).map(([k,n])=>k+'|'+n).join('\n')}\n\`\`\`\nMore charts on the [Analytics page](analytics.html).`;
}
function medTable(term,n=8){
  const t=term.toLowerCase().trim();
  const f=MEDS.filter(x=>(x[0]+' '+x[4]).toLowerCase().includes(t));
  if(!f.length)return null;
  return`**${plural(f.length,'medicine')}** matching "${term.trim()}"\n\n`+tbl(['Medicine','Price (₹)','Pack','Composition'],f.slice(0,n).map(x=>[x[0],x[1],x[3],x[4]]))+`\n\nThis is reference information only. Ask a doctor or pharmacist before use. Browse all on the [Medicines page](medicines.html).`;
}
function medBare(q){
  if(q.length<4||q.split(/\s+/).length>3||/^(what|who|why|how|when|where)\b/.test(q))return null;
  const f=MEDS.filter(x=>x[0].toLowerCase().startsWith(q)||x[4].toLowerCase().split(/[^a-z]+/).some(w=>w.length>=5&&w.startsWith(q)));
  return f.length?medTable(q,5):null;
}

const HELP_MD=`**Here is what I can do**\n\n`+tbl(['Area','Try asking'],[
 ['Patients','"List patients with asthma", "Patients older than 60", "Sarah Johnson", "How many diabetes patients"'],
 ['Add or delete','`add patient Ravi Patel, 40, Diabetes`, `delete patient Ravi Patel`, `add doctor Anita Rao, Dentist`, `delete doctor Anita Rao`, `add department Sleep care for insomnia`'],
 ['Edit patients','`change Sarah Johnson age to 35`, `update Sarah Johnson condition to Asthma`, `set Sarah Johnson phone to 9876543210`, `rename patient Sarah Johnson to Sarah J Johnson`'],
 ['Edit appointments','`reschedule Sarah Johnson appointment to 2026-12-22 at 3pm`, `move Sarah Johnson appointment to tomorrow 11:30`, `assign Dr. Arjun Desai to Sarah Johnson appointment`, `book Sarah Johnson with Dr. Arjun Desai for ECG on 2026-12-25 at 14:30`, `cancel Sarah Johnson appointment`'],
 ['Edit vitals','`set Sarah Johnson heart rate to 90`, `change Sarah Johnson oxygen to 96`, `delete latest reading of Sarah Johnson`'],
 ['Edit doctors and staff','`change Dr. Arjun Desai speciality to Neurologist`, `set Dr. Arjun Desai phone to 9876543210`'],
 ['Edit departments','`rename department Sleep care to Sleep clinic`, `delete department Sleep clinic`'],
 ['Undo','`undo` reverses the last change I made'],
 ['Appointments','"Appointments tomorrow", `book Sarah Johnson at 10:30 tomorrow`, `cancel appointment Sarah Johnson`'],
 ['Alerts and vitals','"Show urgent alerts", "Latest readings", `check Sarah Johnson 80 120 80 97 37`'],
 ['Doctors and staff','"Show cardiologists", "List nurses", "Show directors", "Organisations"'],
 ['Departments','"List departments", "Neurology department"'],
 ['Medicines','`medicine paracetamol`, "Price of azithromycin"'],
 ['Overview','"Give me an overview", "Conditions breakdown"'],
 ['Pictures and 3D','"Show a heart image", "Show a 3D brain"'],
 ['Symptoms','"I have a skin rash" suggests a department and doctors. It is not a diagnosis.'],
 ['Anything else','General questions are searched on Wikipedia. Add a Claude API key in Settings for full AI answers and for reading photos and PDFs.'],
 ['Pages','Say where to go, for example `open patients`, `take me to the analytics page`, `go to health check`, or `sign out`. I will open it for you.']]);

/* ------------------------------------------------------------ the router */
