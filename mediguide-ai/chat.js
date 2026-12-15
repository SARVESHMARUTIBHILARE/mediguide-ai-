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
const SAFETY=/suicid|kill myself|end my life|self.?harm|hurt myself|want to die|don't want to live|chest pain|can't breathe|cannot breathe|not breathing|difficulty breathing|unconscious|severe bleeding|overdose|poison|heart attack|having a stroke/;
const GENQ=/^(what|why|when|where|explain|define|describe|tell me about|who is|who was|who are)\b/;
const SCOPE=/\b(our|my|we|all|today|tomorrow|upcoming|urgent|latest|current|registered|clinic)\b/;
const SYMP=/\b(i have|i've|i am|i'm|i feel|i got|my|suffering|symptoms?|feeling|which doctor|what doctor|who should i see|doctor for)\b/;


// Page navigation by plain words: "open appointments", "take me to the analytics page", "show me the health check page", "sign out"
const NAV=[
 ['index.html','Dashboard','Alerts, upcoming visits, weekly chart and 3D models.',/dashboard|home(?: page)?|main page/],
 ['departments.html','Departments','Search every department and the conditions it treats.',/departments?|dept/],
 ['patients.html','Patients','Add, search, edit and delete patient records.',/patients?(?: list| records)?|clients?/],
 ['appointments.html','Appointments','Book visits, see each doctor\'s schedule and live charts.',/appointments?|schedule|bookings?|doctor appointments?/],
 ['health.html','Health check','Enter vitals and get a Normal, Review or Urgent result.',/health(?: check)?|vitals?|check vitals/],
 ['analytics.html','Analytics','Charts of conditions, vitals and appointments, and the CSV report.',/analytics|charts?|graphs?|reports?/],
 ['medicines.html','Medicines','Search medicines by name, ingredient or company.',/medicines?|drugs?|pharmacy|tablets?/],
 ['portals.html','Portals','Doctor, staff, director and patient profiles.',/portals?|doctors?|staff|directors?|profiles?/],
 ['assistant.html','AI assistant','This chat.',/(?:ai )?assistant|chat/]];
function navReply(q){
  if(/^(sign ?out|log ?out|log me out|sign me out)$/.test(q)){
    try{localStorage.removeItem('mg-session');sessionStorage.removeItem('mg-session')}catch(e){}
    setTimeout(()=>location.href='login.html',2500);return'Signing you out. Taking you to the **login page**... [Go to login](login.html)';
  }
  if(/^(?:open |go to |take me to )?(?:the )?(?:login|sign ?in) page$/.test(q)){setTimeout(()=>{try{localStorage.removeItem('mg-session');sessionStorage.removeItem('mg-session')}catch(e){}location.href='login.html'},2500);return'Opening the **login page** (you will be signed out). [Go to login](login.html)'}
  let m=q.match(/^(?:(?:please|can you|could you|would you|i want to|i would like to|i'd like to|let'?s|lets|i need to)\s+)*(open|go to|goto|go|take me to|bring me to|navigate to|switch to|jump to|visit|show me|show|see|view|move to)\s+(?:the |my |our |to )*(.+?)(?:\s+(page|section|tab|screen))?(?:\s+(?:please|now))?$/);
  let verb,what,noun;
  if(m){[,verb,what,noun]=m}
  else{const n=q.match(/^(?:the )?(.+?)\s+(page|section|tab|screen)$/);if(!n)return null;verb='open';what=n[1];noun=n[2]}
  const soft=/^(show me|show|see|view)$/.test(verb);
  if(soft&&!noun)return null;            // "show appointments" still lists them
  const hit=NAV.find(([,,,re])=>new RegExp('^(?:'+re.source+')$').test(what));
  if(!hit)return null;
  const[url,title,about]=hit;
  if(location.pathname.split('/').pop()===url||(url==='assistant.html'&&page==='assistant'))return`You are already on the **${title}** page.`;
  setTimeout(()=>location.href=url,3200);
  return`Opening the **${title}** page...\n\n${about}\n\n[Click here if it does not open](${url})`;
}

// Health problem -> suggested department and the clinic's own doctors. A keyword match, not a diagnosis.
const AREAS=[
 ['Orthopaedics','Orthopaedic surgeon','bone and joint problems',/\b(bones?|fractures?|fractured|broken|breaks?|broke|legs?|arms?|foot|feet|thigh|heel|joints?|knees?|shoulders?|hips?|ankles?|wrists?|elbows?|arthritis|osteoporosis|sprains?|ligaments?|cartilage|dislocat\w*)\b/],
 ['Spine care','Orthopaedic surgeon','back and neck problems',/\b(back ?pain|backache|spine|spinal|neck pain|slip(ped)? disc|sciatica)\b/],
 ['Cardiology','Cardiologist','heart and blood-pressure problems',/\b(hearts?|cardiac|palpitations?|blood pressure|bp|hypertension|cholesterol)\b/],
 ['Neurology','Neurologist','nerve and brain problems',/\b(headaches?|migraines?|seizures?|epilepsy|dizz\w*|numbness|tingling|memory loss|nerves?|tremors?)\b/],
 ['Pulmonology','General physician','chest and breathing problems',/\b(coughs?|coughing|wheez\w*|asthma|lungs?|breathless\w*|phlegm|bronchitis)\b/],
 ['Dermatology','Dermatologist','skin and hair problems',/\b(skin|rash(es)?|itch\w*|acne|pimples?|eczema|psoriasis|hair fall|dandruff|allergy|allergies)\b/],
 ['Ophthalmology','Ophthalmologist','eye problems',/\b(eyes?|vision|eyesight|cataract|glaucoma)\b/],
 ['Dentistry','Dentist','tooth and gum problems',/\b(tooth|teeth|gums?|dental|toothache|cavity|cavities)\b/],
 ['ENT','ENT specialist','ear, nose and throat problems',/\b(ears?|throat|sinus\w*|nose|tonsils?|hearing)\b/],
 ['Gastroenterology','Gastroenterologist','stomach and digestion problems',/\b(stomach|acidity|gas|vomit\w*|diarrh\w*|constipation|digestion|indigestion|liver|jaundice|ulcers?|bloating)\b/],
 ['Nephrology','Nephrologist','kidney and urine problems',/\b(kidneys?|urine|urinary|kidney stones?)\b/],
 ['Diabetes care','General physician','sugar and thyroid problems',/\b(sugar|diabet\w*|thyroid)\b/],
 ['Psychiatry','Psychiatrist','mental-health concerns',/\b(anxiety|depress\w*|stress|insomnia|sleep problems?|panic|mental health)\b/],
 ['Paediatrics','Paediatrician','children\'s health',/\b(child|children|baby|babies|infant|toddler|kids?|vaccinat\w*)\b/],
 ['Oncology','Oncologist','possible lumps or cancer concerns',/\b(cancer|tumou?rs?|lumps?)\b/],
 ['General medicine','General physician','general illness',/\b(fever|flu|cold|weakness|tired|fatigue|infection|unwell|sick|body ?ache)\b/]];
const ADV_INTENT=/\b(problems?|issues?|troubles?|pains?|aches?|hurts?|hurting|injur\w*|swell\w*|suggest|recommend|doctors?|specialists?|consult|treat\w*|see a|which|who should|has|have|having|suffering|feeling|feel)\b/;
function doctorAdvice(q){
  if(/\b(3d|models?|images?|pictures?|photos?|draw|how many|patients?|clients?|list|medicines?|price)\b/.test(q))return null;
  if(GENQ.test(q)&&!/\b(doctors?|specialists?|consult|suggest|recommend)\b/.test(q))return null;
  if(!ADV_INTENT.test(q))return null;
  const hit=AREAS.find(a=>a[3].test(q));if(!hit)return null;
  const[dept,spec,about]=hit,docs=db.people.filter(x=>x.group==='Doctors');
  let mine=docs.filter(x=>x.detail===spec),note='';
  if(!mine.length){mine=docs.filter(x=>x.detail==='General physician');note=`No **${spec}** is listed in this clinic yet, so a **General physician** can examine you first and refer you.\n\n`}
  const acc=/\b(accident|accidents|crash|injur\w*|fell|fall|fallen|hit by|road|burn|burns|cut|wound)\b/.test(q)||(/\b(broken|break|broke|fracture\w*)\b/.test(q)&&/\b(leg|arm|hip|thigh|foot|feet|spine|neck|skull)\b/.test(q));
  const urgent=acc?`**After an accident or a suspected broken bone, do not wait for an appointment.** Call **112** or go to the nearest **Emergency** department now. Keep the injured part still and do not try to straighten it.\n\n`:'';
  const shown=mine.slice(0,5).map(d=>`- **${d.name}**, ${d.detail}`).join('\n');
  return{md:`${urgent}For **${about}**, the matching department is **${dept}** and the doctor to see is a **${spec}**.\n\n${note}${note?'Available':'Doctors available'} at this clinic (${mine.length}${mine.length>5?', showing 5':''}):\n${shown}\n\n[Book an appointment](appointments.html) or [see all doctors](portals.html).\n\nThis is a keyword match, not a diagnosis. If the problem is severe or sudden, or follows a serious injury, call **112** or go to Emergency.`,
    chips:['Open appointments page','Open portals page']};
}
function local(raw){
  const t=raw.trim(),q=t.toLowerCase().replace(/[’]/g,"'").replace(/\s+/g,' ').replace(/[?!.]+$/,'').trim();
  if(!q)return null;
  if(SAFETY.test(q))return{md:answer(t)};
  const nav=navReply(q);if(nav)return{md:nav};
  const pm=q.match(/^(?:phone|mobile|contact)(?: numbers?| no\.?)?(?: of| for)? (.{3,})$/)||q.match(/^(.{3,}?)(?:'s)? (?:phone|mobile|contact)(?: numbers?| no\.?)?$/);
  if(pm){const w=pm[1].replace(/^dr\.? /,'').trim();const f=[...db.patients.map(p=>({...p,detail:'Patient'})),...db.people].filter(x=>x.name.toLowerCase().replace(/^dr\. /,'').includes(w));
    if(f.length)return{md:`**${f.length} match${f.length>1?'es':''}**\n\n`+tbl(['Name','Role','Phone'],f.slice(0,10).map(x=>[x.name,x.detail||x.condition,x.phone||'-']))+more(f.length,10,'portals.html','Portals page')}}
  const ds=typeof diseaseCommand==='function'?diseaseCommand(t):null;if(ds)return ds;
  const ed=typeof editCommand==='function'?editCommand(t):null;if(ed)return ed;
  const adv=doctorAdvice(q);if(adv)return adv;
  // commands that change data or move to another page
  const firstNames=new Set(db.patients.map(p=>p.name.split(' ')[0].toLowerCase()));
  const knowsPatient=db.patients.some(p=>q.includes(p.name.toLowerCase()))||q.split(/\W+/).some(w=>firstNames.has(w));
  if(/^(cancel appointment|delete patient |add patient |(open|go to) (dashboard|departments|patients|appointments|health|analytics|medicines|portals)\b)/.test(q)||(/^book\s/.test(q)&&/\d{1,2}:\d{2}/.test(q)&&knowsPatient)||(/^check\s/.test(q)&&(q.match(/\d+(\.\d+)?/g)||[]).length>=5&&knowsPatient)){
    let r=answer(t);save();
    if(/^(I don't know how|Try:)/.test(r))r='I could not find that patient. Type the full name, for example: `book Sarah Johnson at 10:30 tomorrow`.';
    return{md:r.replace(/^(Urgent|Review|Normal)\b/,'**$1**')};
  }
  if(/^(hi|hii+|hello|hey|namaste|good (morning|afternoon|evening))\b/.test(q))return{md:'Hello! Ask me about your patients, appointments, medicines or departments. I can also look things up on the web. Type **help** to see everything I can do.'};
  if(/how are you/.test(q))return{md:"I'm doing well, thank you. What can I help you with?"};
  if(/^thank/.test(q))return{md:"You're welcome!"};
  if(/^(bye|goodbye)\b/.test(q))return{md:'Goodbye, take care.'};
  if(/who are you|your name|what are you/.test(q))return{md:"I'm the MediGuide assistant. I can search this clinic's records, medicines and departments, and look up general questions on the web. I can't diagnose or prescribe."};
  if(/^(help|what can you do|commands)$/.test(q))return{md:HELP_MD};
  if(/^all sections$/.test(q))return{md:answer(t)};

  const genq=GENQ.test(q)&&!SCOPE.test(q)&&!/\bthe (alerts?|appointments?|readings?|vitals|patients|clients|departments|doctors|staff|directors|medicines)\b/.test(q);
  // pictures and 3D models
  const organ=q.match(/\b(heart|lungs|brain|tooth|pill|body)\b/);
  if(organ&&/\b(image|picture|photo|draw|illustration)\b/.test(q)){pendingImg=null;const r=answer(t);return{md:r,img:pendingImg}}
  const keys=typeof MODELS!=='undefined'?Object.keys(MODELS):[];
  if(/\b(3d|model|models)\b/.test(q)){
    const mk=keys.find(k=>new RegExp('\\b'+k+'s?\\b').test(q));
    if(mk)return{md:`Here is a 3D ${mk} model. Drag it to rotate.`,model:mk};
    if(/\b3d\b/.test(q))return{md:'I have these 3D models. Pick one:',chips:keys.slice(0,12).map(k=>'Show a 3D '+k)};
  }
  // medicines
  if(/^(medicines?|drugs?|tablets?) (for|to treat)\b|which medicine|suggest.*medicine/.test(q))return{md:answer(t)};
  let m;
  if(m=q.match(/^(?:medicines?|drugs?|tablets?|capsules?|syrups?)\s+(?:of |containing |named |called )?(.{3,})$/)||q.match(/\b(?:price|cost|composition|ingredients?|salt) of\s+(.{3,})$/)||q.match(/^(?:search|find) (?:medicine|medicines|drug)s? (.{3,})$/)){
    const r=medTable(m[1]);return{md:r||`I could not find "${m[1]}" in the medicines list. Try the generic name, for example paracetamol.`};
  }
  if(/^(medicines?|medicine list|drugs?)$/.test(q))return{md:`There are **${MEDS.length}** medicines in the reference list. Search one by name or ingredient, for example \`medicine paracetamol\`, or browse the [Medicines page](medicines.html).`};
  // one patient
  const fp=findPatient(q);
  if(fp.p&&(!genq||q.includes(fp.p.name.toLowerCase()))){
    if(/\b(book|cancel|delete|check)\b/.test(q)&&!/\bappointments?\b/.test(q))return{md:answer(t)};
    if(/\bappointments?\b/.test(q)&&!/\b(profile|details?)\b/.test(q))return{md:apptList(q,fp.p)};
    return{md:patientCard(fp.p,q)};
  }
  if(fp.many)return{md:`**${fp.many.length} patients** share that name. Type the full name.\n\n`+tbl(['Name','Age','Condition'],fp.many.slice(0,10).map(p=>[p.name,p.age,p.condition]))};
  // data sections
  if(/\b(stats|statistics|overview|analytics|breakdown|insights?)\b/.test(q)&&!genq||q==='summary')return{md:overview()};
  if(/\b(alerts?|urgent|critical|at risk|needing attention|need attention|priority)\b/.test(q)&&!genq)return{md:alertsList(q)};
  if(/\b(vitals|readings?)\b/.test(q)&&!genq){
    const f=latest();
    return{md:f.length?`**Latest readings** (${f.length})\n\n`+tbl(VHEAD,f.slice(0,15).map(vrow))+more(f.length,15,'health.html','Health check page'):'No readings yet. Record one on the [Health check page](health.html).'};
  }
  if(/\bappointments?\b/.test(q)&&(!genq||/\b(our|my|we|today|tomorrow|upcoming)\b/.test(q)))return{md:apptList(q)};
  const d=deptList(q,genq);if(d)return d;
  if(!genq){const pl=peopleList(q);if(pl)return{md:pl}}
  const listy=/^(show|list|view|display|get|find|see|report|how many|give me|tell me)\b/.test(q);
  if((/\b(patients|clients)\b/.test(q)&&(!genq||findCond(q)||hasAge(q)))||(/\bpatient\b/.test(q)&&!genq)||(listy&&(findCond(q)||hasAge(q))&&q.split(' ').length<=6))return{md:patientsList(q)};
  return null;
}
const suggestSafe=t=>{try{return suggest(t)}catch{return null}};
const symptomReply=t=>SYMP.test(t.toLowerCase())||/^medicine for/i.test(t)?suggestSafe(t):null;

/* ---------------------------------------------------------- web + Claude */
async function wiki(q,signal){
  const clean=q.replace(/^(please\s+)?(what is|what are|what's|who is|who was|who are|tell me about|tell me|explain|define|meaning of|describe|search for|search|find|look up|about|how does|how do|why is|why do|when was|where is)\s+/i,'').replace(/^(an?|the)\s+/i,'').replace(/[?!.]+$/,'').trim()||q;
  const u='https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',generator:'search',gsrsearch:clean,gsrlimit:'4',prop:'extracts|pageimages|info',exintro:'1',explaintext:'1',exsentences:'5',piprop:'thumbnail',pithumbsize:'200',inprop:'url',format:'json',formatversion:'2',origin:'*'});
  const r=await fetch(u,{signal});if(!r.ok)throw new Error('Wikipedia returned '+r.status);
  const j=await r.json();
  return{clean,pages:(j.query?.pages||[]).filter(p=>p.extract&&p.extract.trim()).sort((a,b)=>a.index-b.index)};
}
const SYSTEM=()=>`You are MediGuide AI, the assistant inside a small-clinic web app. Answer clearly in Markdown, like a knowledgeable and friendly expert. You can answer general knowledge questions and give general health information. Never diagnose, prescribe or give doses for a specific person: suggest seeing a doctor, and for emergencies tell them to call 112 or 108. The app itself answers questions about this clinic's own patients, appointments and medicine list, so if asked for those, tell the user to ask for them directly in the chat. Clinic summary: ${db.patients.length} patients, ${upcoming().length} upcoming appointments. Keep answers focused. ${window.DISEASE_PROMPT||''}`;
const fileB64=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(f)});
async function claude(text,atts,hist,onText,signal){
  const content=[];
  for(const a of atts){
    if(a.kind==='image')content.push({type:'image',source:{type:'base64',media_type:'image/jpeg',data:toJpeg(await loadImg(a.file),1280,.85).split(',')[1]}});
    else if(a.kind==='pdf')content.push({type:'document',source:{type:'base64',media_type:'application/pdf',data:await fileB64(a.file)}});
    else if(a.text)content.push({type:'text',text:`[File: ${a.name}]\n${a.text}`});
  }
  content.push({type:'text',text:text||'Please look at the attached file and tell me what you see.'});
  const msgs=[];
  for(const m of hist){const role=m.role==='bot'?'assistant':'user',txt=(m.text||'').trim()||'(attachment)';if(msgs.length&&msgs.at(-1).role===role)msgs.at(-1).content+='\n\n'+txt;else msgs.push({role,content:txt})}
  while(msgs.length&&msgs[0].role!=='user')msgs.shift();
  if(msgs.length&&msgs.at(-1).role==='user'){msgs.pop()}
  msgs.push({role:'user',content});
  const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal,headers:{'content-type':'application/json','x-api-key':S.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:S.model,max_tokens:1500,stream:true,system:SYSTEM(),messages:msgs})});
  if(!r.ok){let e='';try{e=(await r.json()).error?.message||''}catch{}throw new Error(`API ${r.status}${e?': '+e:''}`)}
  const rd=r.body.getReader(),dec=new TextDecoder();let buf='',full='';
  for(;;){
    const{done,value}=await rd.read();if(done)break;
    buf+=dec.decode(value,{stream:true});let k;
    while((k=buf.indexOf('\n\n'))>=0){
      const ev=buf.slice(0,k);buf=buf.slice(k+2);
      const line=ev.split('\n').find(l=>l.startsWith('data:'));if(!line)continue;
      let j;try{j=JSON.parse(line.slice(5))}catch{continue}
      if(j.type==='content_block_delta'&&j.delta?.type==='text_delta'){full+=j.delta.text;onText(full)}
      else if(j.type==='error')throw new Error(j.error?.message||'stream error');
    }
  }
  return full;
}

/* ------------------------------------------------------------ reply flow */
async function reveal(bm,full,signal){
  if(full.length>600||/\n\|/.test(full)||full.includes('```')){bm.text=full;paint(bm);return}
  const step=Math.max(2,Math.ceil(full.length/80));
  for(let i=0;i<full.length;i+=step){if(signal.aborted){bm.text=full.slice(0,i);paint(bm);return}bm.text=full.slice(0,i+step);paint(bm);await sleep(14)}
  bm.text=full;paint(bm);
}
async function remote(text,atts,hist,bm,signal,prefix){
  const join=t=>prefix?prefix+'\n\n---\n\n'+t:t;
  let note='';
  if(S.key){
    try{bm.text=join('');const full=await claude(text,atts,hist,t=>{bm.text=join(t);paint(bm)},signal);bm.text=join(full||'(no answer)');paint(bm);return}
    catch(e){if(e.name==='AbortError')throw e;note=`The Claude API did not answer (${e.message}). Showing a web result instead.\n\n`}
  }
  if(S.wiki){
    try{
      const r=await wiki(text,signal);
      if(r.pages.length){
        const p=r.pages[0],ex=p.extract.trim();
        bm.card=okUrl(p.fullurl)?{url:p.fullurl,title:p.title,img:okUrl(p.thumbnail?.source)?p.thumbnail.source:''}:null;
        bm.chips=r.pages.slice(1,4).map(x=>'Tell me about '+x.title);
        await reveal(bm,join(note+`**${p.title}** · from Wikipedia\n\n${ex}`),signal);return;
      }
    }catch(e){if(e.name==='AbortError')throw e;note+="I couldn't reach the web search just now. Check your internet connection.\n\n"}
  }
  const link=`https://duckduckgo.com/?q=${encodeURIComponent(text.slice(0,120)).replace(/\(/g,'%28').replace(/\)/g,'%29')}`;
  bm.text=join(note+`I couldn't find an answer to that in your clinic data${S.wiki?' or on Wikipedia':''}.\n\nTry rephrasing, type **help** to see what I can do, or [search the web](${link}).`);paint(bm);
}
async function reply(text,atts,hist,bm,signal){
  const vision=atts.some(a=>a.kind==='image'||a.kind==='pdf');
  const body=atts.map(a=>a.text||'').join('\n').trim();
  const notes=[];
  const pat=text&&db.patients.filter(p=>text.toLowerCase().includes(p.name.toLowerCase())).sort((a,b)=>b.name.length-a.name.length)[0];
  if(atts.length&&pat){(pat.files=pat.files||[]).push(...atts.map(a=>({name:a.name,date:today()})));save();notes.push(`Noted the file name${atts.length>1?'s':''} on ${pat.name}'s record.`)}
  if(S.key&&vision)return remote(text,atts,hist,bm,signal,notes.join(' '));
  if(!S.key){
    if(atts.some(a=>a.kind==='image'))notes.push("I received your photo, but I can't examine images without an AI key. You can add one in Settings.");
    if(atts.some(a=>a.kind==='pdf'))notes.push("I received the PDF, but I can't read PDFs without an AI key. You can add one in Settings.");
    if(body)notes.push('I checked the text in your file for keywords.');
  }
  const res=text?local(text):null;
  if(res){bm.img=res.img;bm.model=res.model;bm.chips=res.chips;await reveal(bm,[notes.join(' '),res.md].filter(Boolean).join('\n\n'),signal);return}
  const all=(text+' '+body).trim();
  let prefix=notes.join(' ');
  const sym=all&&(text?symptomReply(all):suggestSafe(body));
  if(sym)prefix=[prefix,sym].filter(Boolean).join('\n\n');
  const med=!sym&&text&&medBare(text.toLowerCase().trim());
  if(med)prefix=[prefix,med].filter(Boolean).join('\n\n');
  if(!text&&body&&!S.key){await reveal(bm,sym?prefix:[prefix,'I did not find symptoms in the file. Type them (for example "skin rash") and I will suggest a department and doctors.'].filter(Boolean).join('\n\n'),signal);return}
  if(!text&&!S.key){bm.text=prefix||'Tell me what you would like to know about this file.';paint(bm);return}
  if(sym&&!S.key){await reveal(bm,prefix,signal);return}
  return remote(text||body.slice(0,300),atts,hist,bm,signal,prefix);
}

/* ------------------------------------------------------------ rendering */
const CARDS=()=>{const p=db.patients[0]?.name||'Sarah Johnson';return[
 ['users','Patients',[['List patients with diabetes'],['Patients older than 60'],['Add patient Ravi Patel, 40, Diabetes','fill']]],
 ['calendar','Appointments',[['Show appointments tomorrow'],[`Book ${p} at 10:30 tomorrow`,'fill']]],
 ['alert','Alerts and vitals',[['Show urgent alerts'],[`Check ${p} 80 120 80 97 37`,'fill']]],
 ['stethoscope','Doctors and staff',[['Show cardiologists'],['Show directors']]],
 ['building','Departments',[['List departments'],['Neurology department']]],
 ['pill','Medicines',[['Medicine paracetamol'],['Price of azithromycin']]],
 ['chart','Analytics',[['Give me an overview'],['Conditions breakdown']]],
 ['heartbeat','Symptoms',[['I have a skin rash and itching'],['Which doctor for knee pain?']]],
 ['globe','Ask anything',[['What is hypertension?'],['Explain how vaccines work']]],
 ['cube','3D models',[['Show a 3D heart'],['Show a 3D brain']]]]};
function hero(){
  const h=new Date().getHours(),g=h<12?'Good morning':h<18?'Good afternoon':'Good evening';
  return`<div class="hero-in"><img class="hero-logo" src="${logo()}" alt="MediGuide AI"><h2>${g}. How can I help?</h2><p>Ask about your patients, appointments, medicines and departments, or anything else you want to know.</p><div class="cards">${CARDS().map(([i,t,ps])=>`<section class="cat"><h3>${ic(i,18)}<span>${t}</span></h3>${ps.map(([p,m])=>`<button type="button" class="prompt" data-${m==='fill'?'fill':'send'}="${esc(p)}">${esc(p)}</button>`).join('')}</section>`).join('')}</div></div>`;
}
const tools=m=>`<button type="button" class="tool" data-copy title="Copy" aria-label="Copy answer">${ic('copy',17)}</button><button type="button" class="tool" data-regen title="Try again" aria-label="Try again">${ic('refresh',17)}</button>`;
function botHTML(m){
  const typing=live.has(m)&&!m.text;
  let h=typing?'<div class="dots" aria-label="Thinking"><i></i><i></i><i></i></div>':`<div class="md">${md(m.text)}</div>`;
  if(m.card&&okUrl(m.card.url))h+=`<a class="wcard" href="${esc(m.card.url)}" target="_blank" rel="noopener noreferrer">${okUrl(m.card.img)?`<img src="${esc(m.card.img)}" alt="">`:''}<span><b>${esc(m.card.title)}</b><small>Read more on Wikipedia</small></span></a>`;
  if(m.img&&Object.hasOwn(IMG,m.img))h+=`<div class="art">${IMG[m.img]}</div>`;
  if(m.model&&!live.has(m)&&Object.hasOwn(MODELS,m.model))h+=`<canvas class="m3d" data-model="${esc(m.model)}" width="220" height="220" aria-label="3D ${esc(m.model)} model"></canvas>`;
  if(m.chips?.length&&!live.has(m))h+=`<div class="chips2">${m.chips.map(c=>`<button type="button" class="chip" data-send="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
  return h;
}
function paint(m){
  const d=els.get(m);if(!d||m.role==='user')return;
  d.querySelector('.content').innerHTML=botHTML(m);
  d.querySelector('.tools').innerHTML=live.has(m)?'':tools(m);
  d.querySelectorAll('canvas[data-model]').forEach(c=>{if(typeof spin==='function')spin(c)});
  if(stick)scrollEl.scrollTop=scrollEl.scrollHeight;
}
function mount(m){
  const d=document.createElement('div');d.className='msg '+m.role;els.set(m,d);
  if(m.role==='user'){
    d.innerHTML=`<div class="bubble">${(m.photos||[]).filter(okThumb).map(p=>`<img class="up" src="${p}" alt="Attached photo">`).join('')}${m.docs?.length?`<div class="docs">${m.docs.map(n=>`<span>${ic('file',15)}${esc(n)}</span>`).join('')}</div>`:''}${m.text?`<div>${esc(m.text).replace(/\n/g,'<br>')}</div>`:''}</div>`;
  }else{
    d.innerHTML=`<img class="avatar" src="${logo()}" alt="MediGuide AI"><div class="bot"><div class="content"></div><div class="tools"></div></div>`;
  }
  thread.append(d);paint(m);
}
function renderHistory(){
  const q=$i('chatq').value.toLowerCase();
  const rows=chats.filter(c=>c.messages.length&&c.title.toLowerCase().includes(q)).sort((a,b)=>b.t-a.t);
  $i('clearhist').disabled=!chats.some(c=>c.messages.length);
  $i('history').innerHTML=rows.map(c=>`<div class="hi ${c===cur?'on':''}"><button type="button" class="open" data-chat="${esc(c.id)}">${esc(c.title)}</button><button type="button" class="x" data-delchat="${esc(c.id)}" aria-label="Delete chat" title="Delete chat">${ic('trash',16)}</button></div>`).join('')||`<p class="none">${q?'No matching chats':'No chats yet'}</p>`;
}
function renderAll(){
  const has=cur&&cur.messages.length;
  thread.innerHTML='';heroEl.hidden=!!has;thread.hidden=!has;
  heroEl.innerHTML=has?'':hero();
  if(has)cur.messages.forEach(mount);
  $i('title').textContent=cur?.title||'New chat';
  renderHistory();stick=true;scrollEl.scrollTop=has?scrollEl.scrollHeight:0;
}

/* ----------------------------------------------------------- sending */
function setBusy(on){sendBtn.innerHTML=ic(on?'stop':'send');sendBtn.setAttribute('aria-label',on?'Stop':'Send');updateSend()}
function updateSend(){sendBtn.disabled=!busy&&!input.value.trim()&&!pending.length}
async function send(text){
  if(busy)return;
  text=(text||'').trim();
  const atts=pending.splice(0,pending.length);renderPreviews();
  if(!text&&!atts.length)return;
  if(!cur)cur={id:uid(),title:'New chat',t:Date.now(),messages:[]};
  const first=!cur.messages.length;
  const um={role:'user',text,photos:atts.filter(a=>a.thumb).map(a=>a.thumb),docs:atts.filter(a=>a.kind!=='image').map(a=>a.name)};
  const bm={role:'bot',text:''};
  const hist=cur.messages.slice(-12);
  cur.messages.push(um,bm);cur.t=Date.now();
  if(first){cur.title=(text||atts[0].name).replace(/\s+/g,' ').slice(0,48);if(!chats.includes(cur))chats.unshift(cur)}
  live.add(bm);busy=new AbortController();setBusy(true);stick=true;
  if(first)renderAll();else{mount(um);mount(bm)}
  $i('title').textContent=cur.title;renderHistory();
  const signal=busy.signal;
  try{await sleep(280+Math.random()*250);await reply(text,atts,hist,bm,signal)}
  catch(e){if(e.name!=='AbortError')bm.text=(bm.text?bm.text+'\n\n':'')+'Sorry, something went wrong: '+(e.message||e)}
  finally{
    if(!bm.text)bm.text='_Stopped._';
    live.delete(bm);busy=null;setBusy(false);paint(bm);persist();renderHistory();
  }
}
function regen(){
  if(busy||!cur)return;
  const m=cur.messages,b=m.length-1;
  if(m[b]?.role!=='bot'||m[b-1]?.role!=='user')return;
  const u=m[b-1];if(u.photos?.length||u.docs?.length){toast('Attach the file again to retry');return}
  m.splice(b-1,2);renderAll();send(u.text);
}
function clearHistory(){
  if(busy)busy.abort();
  if(!chats.some(c=>c.messages.length)){toast('There is no history to clear');return}
  if(!confirm('Clear all chat history? This cannot be undone.'))return;
  chats=[];cur=null;try{db.chat=[];save()}catch{}persist();renderAll();toast('History cleared');app.classList.remove('open');
}
$i('clearhist').onclick=clearHistory;
const newChat=()=>{if(busy)return;cur=null;renderAll();input.focus();app.classList.remove('open')};

/* --------------------------------------------------------- attachments */
function loadImg(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);ok(im)};im.onerror=()=>{URL.revokeObjectURL(u);no(new Error('bad image'))};im.src=u})}
function toJpeg(im,max,q){const s=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)}
function square(im,size){const c=document.createElement('canvas');c.width=c.height=size;const s=Math.min(im.width,im.height),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,size,size);x.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,size,size);return c.toDataURL('image/jpeg',.85)}
async function addFiles(list){
  for(const f of list){
    if(pending.length>=4){toast('You can attach up to 4 files at a time');break}
    try{
      if(f.type.startsWith('image/')){const im=await loadImg(f);pending.push({kind:'image',name:f.name,file:f,thumb:toJpeg(im,360,.7)})}
      else if(/\.(txt|csv)$/i.test(f.name)||f.type==='text/plain'||f.type==='text/csv')pending.push({kind:'text',name:f.name,text:(await f.text()).slice(0,8000)});
      else if(/\.pdf$/i.test(f.name)||f.type==='application/pdf'){if(f.size>8e6){toast('That PDF is larger than 8 MB');continue}pending.push({kind:'pdf',name:f.name,file:f})}
      else toast('You can attach images, PDF, TXT and CSV files');
    }catch{toast('That file could not be read')}
  }
  renderPreviews();
}
function renderPreviews(){
  const box=$i('previews');box.hidden=!pending.length;
  box.innerHTML=pending.map((a,i)=>`<div class="pv">${a.thumb?`<img src="${a.thumb}" alt="">`:`<span class="ficon">${ic('file',22)}</span>`}<span class="n">${esc(a.name)}</span><button type="button" class="rm" data-rm="${i}" aria-label="Remove ${esc(a.name)}">${ic('x',14)}</button></div>`).join('');
  updateSend();
}

/* -------------------------------------------------------------- wiring */
$i('composer').addEventListener('submit',e=>{
  e.preventDefault();
  if(busy){busy.abort();return}
  const t=input.value;input.value='';autosize();send(t);
});
function autosize(){input.style.height='auto';input.style.height=Math.min(200,input.scrollHeight)+'px';updateSend()}
input.addEventListener('input',autosize);
input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!busy)$i('composer').requestSubmit()}});
input.addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])];if(f.length){e.preventDefault();addFiles(f)}});
$i('attach').onclick=()=>$i('file').click();
$i('file').onchange=e=>{addFiles([...e.target.files]);e.target.value=''};
scrollEl.addEventListener('scroll',()=>{stick=scrollEl.scrollHeight-scrollEl.scrollTop-scrollEl.clientHeight<90});
$i('chatq').oninput=renderHistory;
$i('newchat').onclick=newChat;$i('newchat2').onclick=newChat;
$i('openside').onclick=()=>app.classList.add('open');
$i('closeside').onclick=$i('scrim').onclick=()=>app.classList.remove('open');
addEventListener('keydown',e=>{if(e.key==='Escape')app.classList.remove('open')});

document.addEventListener('click',e=>{
  const b=e.target.closest('button,a');if(!b)return;
  const d=b.dataset;
  if(d.send!==undefined){send(d.send);return}
  if(d.fill!==undefined){input.value=d.fill;autosize();input.focus();input.setSelectionRange(d.fill.length,d.fill.length);return}
  if(d.rm!==undefined){pending.splice(+d.rm,1);renderPreviews();return}
  if(d.chat){if(busy)return;const c=chats.find(c=>c.id===d.chat);if(c){cur=c;renderAll();app.classList.remove('open')}return}
  if(d.delchat){const i=chats.findIndex(c=>c.id===d.delchat);if(i<0||!confirm('Delete this chat?'))return;if(chats[i]===cur){if(busy)return;cur=null}chats.splice(i,1);persist();renderAll();return}
  if(d.copy!==undefined||d.regen!==undefined){
    const row=b.closest('.msg'),m=cur?.messages[[...thread.children].indexOf(row)];if(!m)return;
    if(d.regen!==undefined){regen();return}
    const done=()=>toast('Copied');
    (navigator.clipboard?.writeText(m.text||'').then(done,()=>toast('Could not copy'))||toast('Could not copy'));
  }
});

// drag and drop
let dragDepth=0;
addEventListener('dragenter',e=>{if([...(e.dataTransfer?.types||[])].includes('Files')){dragDepth++;$i('drop').classList.add('on')}});
addEventListener('dragleave',()=>{dragDepth=Math.max(0,dragDepth-1);if(!dragDepth)$i('drop').classList.remove('on')});
addEventListener('dragover',e=>e.preventDefault());
addEventListener('drop',e=>{e.preventDefault();dragDepth=0;$i('drop').classList.remove('on');if(e.dataTransfer?.files?.length)addFiles([...e.dataTransfer.files])});

// voice input
{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition,mic=$i('mic');
  if(!SR)mic.hidden=true;else{let r=null;mic.onclick=()=>{
    if(r){r.stop();return}
    r=new SR();r.lang='en-IN';r.interimResults=false;mic.classList.add('on');
    r.onresult=e=>{input.value=(input.value+' '+e.results[0][0].transcript).trim();autosize()};
    r.onend=r.onerror=()=>{mic.classList.remove('on');r=null};
    try{r.start()}catch{mic.classList.remove('on');r=null}
  }}
}

// settings
{
  const dlg=$i('dlg'),f=$i('sform');
  const open=()=>{f.theme.value=S.theme;f.wiki.checked=S.wiki;f.model.value=S.model;f.key.value='';$i('keystate').textContent=S.key?'A key is saved in this browser. Leave the box empty to keep it.':'No key saved. Answers use your clinic data and Wikipedia.';dlg.showModal()};
  $i('opensettings').onclick=open;$i('sclose').onclick=()=>dlg.close();
  f.onsubmit=e=>{
    e.preventDefault();
    S.theme=f.theme.value;S.wiki=f.wiki.checked;S.model=f.model.value.trim()||'claude-sonnet-5-5';
    if(f.key.value.trim())S.key=f.key.value.trim();
    saveS();applyTheme();applyLogo();dlg.close();renderAll();toast('Settings saved');
  };
  $i('rmkey').onclick=()=>{S.key='';saveS();$i('keystate').textContent='Key removed.';toast('Key removed')};
  $i('logoreset').onclick=()=>{S.logo='';saveS();applyLogo();renderAll()};
  $i('logofile').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{S.logo=square(await loadImg(file),256);saveS();applyLogo();renderAll();toast('Logo updated')}catch{toast('That image could not be read')}
  };
  $i('clearall').onclick=()=>{dlg.close();clearHistory()};
}

setBusy(false);renderAll();autosize();
})();
