// Plain-language EDIT commands for every section: patients, appointments, vitals, doctors/staff/directors, departments.
// editCommand(text) returns {md, chips} when it handled the message, or null. Say "undo" to revert the last change.
(function(){
let undoSnap=null;
const COLL=['patients','appointments','vitals','people','departments'];
const snap=()=>{undoSnap=JSON.stringify(Object.fromEntries(COLL.map(k=>[k,db[k]||[]])));try{sessionStorage.setItem('mg-undo',undoSnap)}catch(e){}};
const commit=()=>{save();try{render()}catch(e){}};
const pad=n=>String(n).padStart(2,'0');
const todayS=()=>new Date().toLocaleDateString('en-CA');
const niceDate=d=>new Date(d+'T12:00:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const titleCase=s=>s.replace(/\b[a-z]/g,c=>c.toUpperCase());
const UNDO={chips:['undo']};
const ok=(md,undo=true)=>({md,chips:undo?['undo']:undefined});

/* ---------- finding people / patients in free text ---------- */
function findPatient(txt){
  const q=' '+txt.toLowerCase().replace(/[’]/g,"'").replace(/'s\b/g,'').replace(/\./g,' ').replace(/\s+/g,' ')+' ';
  const full=db.patients.filter(p=>q.includes(' '+p.name.toLowerCase()+' ')||q.includes(p.name.toLowerCase())).sort((a,b)=>b.name.length-a.name.length)[0];
  if(full)return{p:full};
  const w=new Set(q.split(/\W+/).filter(Boolean));
  let c=db.patients.filter(p=>w.has(p.name.split(' ')[0].toLowerCase()));
  if(c.length>1){const n=c.filter(p=>w.has(p.name.split(' ').slice(-1)[0].toLowerCase()));if(n.length)c=n}
  if(c.length===1)return{p:c[0]};
  if(c.length>1)return{amb:c.slice(0,4).map(p=>p.name),n:c.length};
  return{};
}
function findPerson(txt,groups){
  const q=' '+txt.toLowerCase().replace(/[’]/g,"'").replace(/'s\b/g,'').replace(/\./g,' ').replace(/\s+/g,' ')+' ';
  const ppl=(db.people||[]).filter(p=>!groups||groups.includes(p.group)).map(p=>({p,n:p.name.toLowerCase().replace(/^dr\.?\s+/,'').replace(/\./g,' ').replace(/\s+/g,' ').trim()}));
  const full=ppl.filter(x=>q.includes(x.n)).sort((a,b)=>b.n.length-a.n.length)[0];
  if(full)return{p:full.p};
  const w=new Set(q.split(/\W+/).filter(Boolean));
  const c=ppl.filter(x=>x.n.split(' ').some(t=>t.length>2&&w.has(t)));
  if(c.length===1)return{p:c[0].p};
  if(c.length>1)return{amb:c.slice(0,4).map(x=>x.p.name),n:c.length};
  return{};
}
const ambMsg=(r,what)=>`${r.n} ${what} match that. Please type the full name, for example **${r.amb[0]}**.`;
const needPatient=(r,txt)=>r.amb?ambMsg(r,'patients'):`I could not find a patient in "${txt.trim()}". Type the full name, for example **${db.patients[0].name}**.`;

/* ---------- dates and times ---------- */
const MON=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'],DAY=['sun','mon','tue','wed','thu','fri','sat'];
function parseWhen(s){
  s=s.toLowerCase();let date,time,m;const t0=new Date();t0.setHours(12,0,0,0);
  const iso=d=>d.toLocaleDateString('en-CA'),add=n=>{const d=new Date(t0);d.setDate(d.getDate()+n);return iso(d)};
  const valid=(y,mo,d)=>{const x=new Date(y,mo-1,d);return x.getFullYear()===+y&&x.getMonth()===mo-1&&x.getDate()===+d};
  if(m=s.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/)){if(valid(m[1],+m[2],+m[3]))date=`${m[1]}-${pad(m[2])}-${pad(m[3])}`;else return{bad:'That date does not exist.'}}
  else if(m=s.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/)){if(valid(m[3],+m[2],+m[1]))date=`${m[3]}-${pad(m[2])}-${pad(m[1])}`;else return{bad:'That date does not exist. Use day/month/year or 2026-12-22.'}}
  else if(/\bday after tomorrow\b/.test(s))date=add(2);
  else if(/\btomorrow\b/.test(s))date=add(1);
  else if(/\btoday\b/.test(s))date=add(0);
  else if((m=s.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MON.join('|')})[a-z]*\\b(?:\\s+(\\d{4}))?`)))||(m=s.match(new RegExp(`\\b(${MON.join('|')})[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`)))){
    const dn=+(/^\d/.test(m[1])?m[1]:m[2]),mn=MON.indexOf(/^\d/.test(m[1])?m[2]:m[1])+1;let y=+(m[3]||t0.getFullYear());
    if(!m[3]&&iso(new Date(y,mn-1,dn))<add(0))y++;
    if(!valid(y,mn,dn))return{bad:'That date does not exist.'};date=`${y}-${pad(mn)}-${pad(dn)}`}
  else if(m=s.match(new RegExp(`\\b(?:next |on |this )?(${DAY.join('|')})[a-z]*\\b`))){
    const want=DAY.indexOf(m[1]);let n=(want-t0.getDay()+7)%7;if(n===0)n=7;date=add(n)}
  if(m=s.match(/\b(\d{1,2}):(\d{2})\s*(am|pm)?\b/)){let h=+m[1];const mi=+m[2];if(m[3]==='pm'&&h<12)h+=12;if(m[3]==='am'&&h===12)h=0;if(h>23||mi>59)return{bad:'That time is not valid.'};time=pad(h)+':'+pad(mi)}
  else if(m=s.match(/\b(\d{1,2})\s*(am|pm)\b/)){let h=+m[1];if(h<1||h>12)return{bad:'That time is not valid.'};if(m[2]==='pm'&&h<12)h+=12;if(m[2]==='am'&&h===12)h=0;time=pad(h)+':00'}
  else if(m=s.match(/\bat (\d{1,2})\b(?!\s*(?:st|nd|rd|th|[\/.-]))/)){const h=+m[1];if(h<=23)time=pad(h)+':00'}
  return{date,time};
}
const pickAppt=p=>{const l=db.appointments.filter(a=>a.patient===p.id).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));return{a:l.find(a=>a.date>=todayS())||l.at(-1),n:l.length}};
const apptLine=a=>`**${niceDate(a.date)} at ${a.time}**${a.doctor?' with '+docName(a.doctor):''} (${a.type})`;

/* ---------- field validators ---------- */
const FIELD={
  age:v=>/^\d{1,3}$/.test(v)&&+v<=120?+v:null,
  condition:v=>v.length>0&&v.length<=60?cap(v):null,
  phone:v=>/^[+]?[\d\s-]{7,16}$/.test(v)?v:null,
  email:v=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)?v.toLowerCase():null,
  name:v=>v.length>=2&&v.length<=60?titleCase(v):null,
  detail:v=>v.length>0&&v.length<=60?cap(v):null};
const FALIAS={speciality:'detail',specialty:'detail',role:'detail',detail:'detail',designation:'detail',mobile:'phone','phone number':'phone',number:'phone','e-mail':'email',mail:'email'};
const VITAL={'heart rate':['hr',20,250,'bpm'],pulse:['hr',20,250,'bpm'],hr:['hr',20,250,'bpm'],systolic:['sys',50,260,''],'upper bp':['sys',50,260,''],sys:['sys',50,260,''],diastolic:['dia',30,160,''],'lower bp':['dia',30,160,''],dia:['dia',30,160,''],oxygen:['spo2',50,100,'%'],spo2:['spo2',50,100,'%'],temperature:['temp',30,45,'°C'],temp:['temp',30,45,'°C']};

const EX={
  patient:'`change Sarah Johnson age to 35`, `update patient Sarah Johnson condition to Asthma`, `rename patient Sarah Johnson to Sarah J Johnson`, `set Sarah Johnson phone to 9876543210`',
  appointment:'`reschedule Sarah Johnson appointment to 2026-12-22 at 3pm`, `move Sarah Johnson appointment to tomorrow 11:30`, `change Sarah Johnson appointment type to Follow-up`, `assign Dr. Arjun Desai to Sarah Johnson appointment`, `cancel Sarah Johnson appointment`',
  vitals:'`set Sarah Johnson heart rate to 90`, `change Sarah Johnson oxygen to 96`, `delete latest reading of Sarah Johnson`',
  doctor:'`add doctor Anita Rao, Dentist`, `change Dr. Arjun Desai speciality to Neurologist`, `set Dr. Arjun Desai phone to 9876543210`, `delete doctor Anita Rao`',
  department:'`add department Sleep care for insomnia`, `rename department Sleep care to Sleep clinic`, `delete department Sleep clinic`'};

function editCommand(raw){
  const t=raw.trim().replace(/[?!.]+$/,'').replace(/\s+/g,' '),q=t.toLowerCase().replace(/[’]/g,"'");
  let m,r;

  if(/^undo(?: (?:last|that|the last)(?: change| edit)?)?$/.test(q)){
    if(!undoSnap){try{undoSnap=sessionStorage.getItem('mg-undo')}catch(e){}}
    if(!undoSnap)return ok('Nothing to undo yet.',false);
    const o=JSON.parse(undoSnap);COLL.forEach(k=>db[k]=o[k]);undoSnap=null;try{sessionStorage.removeItem('mg-undo')}catch(e){}commit();return ok('Undone. Your records are back to how they were before the last change.',false)}

  /* ----- departments ----- */
  if(m=t.match(/^(?:add|create|new)\s+department\s+(.+?)\s*(?:,|\bfor\b|\btreating\b|\bto treat\b)\s*(.+)$/i)){
    const name=titleCase(m[1].trim()),cond=m[2].trim();if(name.length<2||!cond)return ok('Use: `add department Sleep care for insomnia`',false);
    snap();db.departments=db.departments||[];db.departments.push({id:uid(),name,condition:cond});commit();return ok(`Added department **${name}** (treats ${cond}). See it on the Departments page.`)}
  if(m=t.match(/^(?:delete|remove)\s+department\s+(.+)$/i)){
    const d=(db.departments||[]).find(x=>x.name.toLowerCase()===m[1].trim().toLowerCase());
    if(!d)return ok(`I can only delete departments you added. There is no added department called "${m[1].trim()}". (The 30 built-in departments are fixed.)`,false);
    if(!confirm(`Delete department ${d.name}?`))return ok('Cancelled.',false);
    snap();db.departments=db.departments.filter(x=>x.id!==d.id);commit();return ok(`Deleted department **${d.name}**.`)}
  if(m=t.match(/^(?:rename|change|update|edit|set)\s+department\s+(.+?)\s+(?:(name|condition)\s+)?(?:to|as)\s+(.+)$/i)){
    const d=(db.departments||[]).find(x=>x.name.toLowerCase()===m[1].trim().toLowerCase());
    if(!d)return ok(`I can only edit departments you added. There is no added department called "${m[1].trim()}".`,false);
    const f=(m[2]||'name').toLowerCase(),old=f==='name'?d.name:d.condition;snap();
    if(f==='name')d.name=titleCase(m[3].trim());else d.condition=m[3].trim();commit();return ok(`Department **${old}** → **${f==='name'?d.name:d.condition}** (${f}).`)}

  /* ----- medicines are a fixed dataset ----- */
  if(/^(?:add|edit|change|update|delete|remove|rename|set)\s+(?:a\s+)?medicines?\b/.test(q))return ok('The medicine list comes from a fixed public dataset, so it cannot be edited here. You can search it with `medicine paracetamol`.',false);

  /* ----- vitals ----- */
  if(m=t.match(/^(?:delete|remove)\s+(?:the\s+)?(?:latest\s+|last\s+)?(?:reading|vitals?|check)s?\s+(?:of|for)\s+(.+)$/i)||t.match(/^(?:delete|remove)\s+(.+?)\s+(?:latest\s+|last\s+)?(?:reading|vitals?)$/i)){
    r=findPatient(m[1]);if(!r.p)return ok(needPatient(r,m[1]),false);
    const v=db.vitals.filter(x=>x.patient===r.p.id).at(-1);if(!v)return ok(`${r.p.name} has no readings.`,false);
    snap();db.vitals=db.vitals.filter(x=>x.id!==v.id);commit();return ok(`Deleted the latest reading of **${r.p.name}** (heart rate ${v.hr}, BP ${v.sys}/${v.dia}).`)}
  if(m=t.match(new RegExp(`^(?:update|change|edit|set|correct|modify)\\s+(.+?)\\s+(${Object.keys(VITAL).join('|')})\\s+(?:to|as|=)\\s+(-?\\d+(?:\\.\\d+)?)\\b`,'i'))){
    r=findPatient(m[1]);if(!r.p)return ok(needPatient(r,m[1]),false);
    const[key,lo,hi,unit]=VITAL[m[2].toLowerCase()],val=+m[3];
    if(val<lo||val>hi)return ok(`${cap(m[2])} must be between ${lo} and ${hi}.`,false);
    const v=db.vitals.filter(x=>x.patient===r.p.id).at(-1);if(!v)return ok(`${r.p.name} has no reading to edit yet. Add one with \`check ${r.p.name} 80 120 80 97 37\`.`,false);
    snap();const old=v[key];v[key]=val;commit();const tr=triage(v);
    return ok(`Updated the latest reading of **${r.p.name}**: ${m[2].toLowerCase()} ${old}${unit} → **${val}${unit}**.\nStatus now: **${tr.level}** (${tr.why}).`)}

  /* ----- appointments ----- */
  const bk=t.match(/^(?:please\s+)?(?:book|schedule|fix|make)\b(.*)$/i);
  if(bk&&/\bappointment\b|\bwith\b|\bfor\b|\bon\b|\bat\b|tomorrow|today/.test(bk[1].toLowerCase())){
    let rest=bk[1],doc=null;const dm=rest.match(/\bwith\s+(?:doctor\s+|dr\.?\s+)?(.+?)(?=\s+(?:for|on|at|tomorrow|today|next)\b|\s*$)/i);
    if(dm){const dr=findPerson(dm[1],['Doctors']);if(dr.amb)return ok(ambMsg(dr,'doctors'),false);if(!dr.p)return ok(`I could not find a doctor called "${dm[1]}". Try the full name, like **Dr. Arjun Desai**.`,false);doc=dr.p;rest=rest.replace(dm[0],' ')}
    r=findPatient(rest);
    if(r.p){
      const w=parseWhen(rest);if(w.bad)return ok(w.bad,false);
      if(!w.date&&!w.time)return ok(`When should I book **${r.p.name}**? For example: \`book ${r.p.name} tomorrow at 10:30\` or \`book ${r.p.name} with Dr. Arjun Desai for ECG on 2026-12-25 at 14:30\`.`,false);
      let type='Consultation';
      for(const x of rest.matchAll(/\bfor\s+(?:an?\s+)?([a-z][a-z -]{2,30}?)(?=\s+(?:on|at|tomorrow|today|next|with)\b|\s*$|\s+\d)/gi)){const c=x[1].trim();if(!/^(an? )?appointment$/i.test(c)&&!findPatient(c).p){type=cap(c);break}}
      const a={id:uid(),patient:r.p.id,type,date:w.date||todayS(),time:w.time||'10:00'};if(doc)a.doctor=doc.id;
      snap();db.appointments.push(a);commit();return ok(`Booked **${r.p.name}**: ${apptLine(a)}.${w.time?'':'\nNo time was given, so I used 10:00.'}`)}
    if(r.amb)return ok(ambMsg(r,'patients'),false);
  }
  const cx=t.match(/^(?:cancel|delete|remove)\s+(?:the\s+)?(?:(.+?)\s+appointments?|appointments?\s+(?:of|for)\s+(.+))$/i);
  if(cx){r=findPatient(cx[1]||cx[2]);if(!r.p)return ok(needPatient(r,cx[1]||cx[2]),false);
    const{a}=pickAppt(r.p);if(!a)return ok(`${r.p.name} has no appointments.`,false);
    snap();db.appointments=db.appointments.filter(x=>x.id!==a.id);commit();return ok(`Cancelled the appointment of **${r.p.name}**: ${apptLine(a)}.`)}
  if(m=t.match(/^(?:assign|give|allot|set)\s+(?:doctor\s+)?(.+?)\s+(?:to|for)\s+(.+?)\s+appointment$/i)){
    const dr=findPerson(m[1],['Doctors']);if(dr.amb)return ok(ambMsg(dr,'doctors'),false);
    r=findPatient(m[2]);
    if(dr.p&&r.p){const{a}=pickAppt(r.p);if(!a)return ok(`${r.p.name} has no appointment. Book one first.`,false);snap();a.doctor=dr.p.id;commit();return ok(`**${dr.p.name}** (${dr.p.detail}) is now assigned to **${r.p.name}**: ${apptLine(a)}.`)}
    if(!dr.p)return ok(`I could not find a doctor called "${m[1]}". Try the full name, like **Dr. Arjun Desai**.`,false);return ok(needPatient(r,m[2]),false)}
  if(m=t.match(/^(?:update|change|edit|set)\s+(.+?)\s+appointment\s+(type|visit type|doctor|date|time)\s+(?:to|as)\s+(.+)$/i)){
    r=findPatient(m[1]);if(!r.p)return ok(needPatient(r,m[1]),false);
    const{a}=pickAppt(r.p);if(!a)return ok(`${r.p.name} has no appointment to edit.`,false);const f=m[2].toLowerCase();
    if(f==='doctor'){const dr=findPerson(m[3],['Doctors']);if(dr.amb)return ok(ambMsg(dr,'doctors'),false);if(!dr.p)return ok(`I could not find a doctor called "${m[3]}".`,false);snap();a.doctor=dr.p.id}
    else if(f==='date'||f==='time'){const w=parseWhen(m[3]);if(w.bad)return ok(w.bad,false);if(!w[f])return ok(`I could not read that ${f}. Try ${f==='date'?'2026-12-22 or tomorrow':'15:30 or 3pm'}.`,false);snap();a[f]=w[f]}
    else{if(m[3].length>40)return ok('Visit type is too long.',false);snap();a.type=cap(m[3].trim())}
    commit();return ok(`Updated the appointment of **${r.p.name}**: ${apptLine(a)}.`)}
  if(m=t.match(/^(?:reschedule|move|shift|postpone|prepone|change|update)\s+(.+?)\s+appointment\s+(?:to|for|on|at)?\s*(.+)$/i)||t.match(/^(?:reschedule|move|shift|postpone|prepone)\s+appointment\s+(?:of|for)\s+(.+?)\s+(?:to|for|on|at)\s+(.+)$/i)){
    r=findPatient(m[1]);if(!r.p)return ok(needPatient(r,m[1]),false);
    const w=parseWhen(m[2]);if(w.bad)return ok(w.bad,false);
    if(!w.date&&!w.time)return ok(`Tell me the new day or time, for example: \`reschedule ${r.p.name} appointment to tomorrow at 3pm\`.`,false);
    const{a,n}=pickAppt(r.p);if(!a)return ok(`${r.p.name} has no appointment to move. Book one with \`book ${r.p.name} tomorrow at 10:30\`.`,false);
    snap();const was=apptLine(a);if(w.date)a.date=w.date;if(w.time)a.time=w.time;commit();
    return ok(`Rescheduled **${r.p.name}**.\nWas: ${was}\nNow: ${apptLine(a)}${n>1?`\n(${r.p.name} has ${n} appointments; I changed the next one.)`:''}`)}

  /* ----- people: add / delete / edit ----- */
  if(m=t.match(/^(?:add|create|new)\s+(doctor|staff|director|nurse)\s+(.+)$/i)){
    const kind=m[1].toLowerCase(),parts=m[2].split(',').map(s=>s.trim()).filter(Boolean);
    let name=parts[0].replace(/^dr\.?\s+/i,''),detail=parts[1]||(kind==='nurse'?'Nurse':kind==='doctor'?'General physician':kind==='director'?'Board member':'Staff'),phone=parts[2]||'';
    name=FIELD.name(name);if(!name)return ok(`Use: ${EX.doctor.split(', ')[0]}`,false);
    if(phone&&!FIELD.phone(phone))return ok('That phone number does not look right.',false);
    const group=kind==='doctor'?'Doctors':kind==='director'?'Directors':'Staff';
    snap();db.people.push({id:uid(),group,name:(group==='Doctors'?'Dr. ':'')+name,detail:cap(detail),phone,email:''});commit();
    return ok(`Added **${group==='Doctors'?'Dr. ':''}${name}** to ${group} (${cap(detail)}). See it on the Portals page.`)}
  if(m=t.match(/^(?:delete|remove)\s+(doctor|staff|director|nurse)\s+(.+)$/i)){
    const g=m[1].toLowerCase()==='doctor'?['Doctors']:m[1].toLowerCase()==='director'?['Directors']:['Staff'];
    r=findPerson(m[2],g);if(r.amb)return ok(ambMsg(r,'people'),false);if(!r.p)return ok(`I could not find a ${m[1]} called "${m[2]}". Type the full name.`,false);
    if(!confirm(`Delete ${r.p.name}?`))return ok('Cancelled.',false);
    snap();db.people=db.people.filter(x=>x.id!==r.p.id);db.appointments.forEach(a=>{if(a.doctor===r.p.id)delete a.doctor});commit();return ok(`Deleted **${r.p.name}**.`)}

  /* ----- generic field edit: patient or person ----- */
  const fm=t.match(/^(?:update|change|edit|set|correct|modify)\s+(?:patient\s+|client\s+)?(.+?)\s+(age|condition|disease|phone(?: number)?|mobile|number|e-?mail|mail|name|speciality|specialty|role|detail|designation)\s+(?:to|as|=)\s+(.+)$/i);
  const rn=t.match(/^rename\s+(?:patient\s+|doctor\s+|staff\s+)?(.+?)\s+(?:to|as)\s+(.+)$/i);
  if(fm||rn){
    let subj=fm?fm[1]:rn[1],field=fm?fm[2].toLowerCase():'name',val=(fm?fm[3]:rn[2]).trim();
    if(field==='disease')field='condition';field=FALIAS[field]||field;
    const personFirst=/\b(dr|doctor|staff|director|nurse)\b/i.test(subj)||['detail'].includes(field);
    let pr=personFirst?findPerson(subj):{},pt=!personFirst||!pr.p?findPatient(subj):{};
    if(!personFirst&&!pt.p&&!pt.amb)pr=findPerson(subj);
    const target=pt.p?{kind:'patient',rec:pt.p}:pr.p?{kind:'person',rec:pr.p}:null;
    if(!target){const a=pt.amb?pt:pr.amb?pr:null;return ok(a?ambMsg(a,'records'):`I could not find "${subj}". Type the full name, for example **${db.patients[0].name}**.`,false)}
    if(target.kind==='patient'&&field==='detail')return ok(`${target.rec.name} is a patient. Use \`change ${target.rec.name} condition to ${val}\`.`,false);
    if(target.kind==='person'&&(field==='age'||field==='condition'))return ok(`${target.rec.name} is a ${target.rec.group.slice(0,-1).toLowerCase()}. ${cap(field)} applies to patients. Try \`change ${target.rec.name} speciality to ${val}\`.`,false);
    const clean=FIELD[field](val);
    if(clean===null)return ok(`That ${field} does not look right (${{age:'0 to 120',phone:'7 to 15 digits',email:'like name@example.com',name:'2 to 60 letters',condition:'1 to 60 characters',detail:'1 to 60 characters'}[field]}).`,false);
    const rec=target.rec,key=field==='detail'?'detail':field;snap();const old=rec[key]||'(empty)';
    rec[key]=(key==='name'&&target.kind==='person'&&rec.group==='Doctors'&&!/^dr\.?\s/i.test(clean))?'Dr. '+clean:clean;commit();
    const label=field==='detail'?(rec.group==='Doctors'?'speciality':'role'):field;return ok(`Updated **${rec.name}**: ${label} ${old} → **${rec[key]}**.`)}

  /* ----- add patient with optional phone / keyword style ----- */
  if(m=t.match(/^add\s+(?:a\s+)?(?:new\s+)?(?:patient|client)\s+(.+)$/i)){
    const parts=m[1].split(',').map(s=>s.trim()).filter(Boolean);
    let name,age,cond,phone='';
    if(parts.length>=3){[name,age,cond,phone]=parts;phone=phone||''}
    else{const k=m[1].match(/^(.+?)\s+age\s+(\d{1,3})\s+(?:condition\s+|with\s+)?(.+)$/i);if(!k)return ok(`Use: \`add patient Ravi Patel, 40, Diabetes\` (optionally add a phone number at the end).`,false);[,name,age,cond]=k}
    const a=FIELD.age(String(age)),n=FIELD.name(name),c=FIELD.condition(cond);
    if(n===null||a===null||c===null)return ok('Use: `add patient Ravi Patel, 40, Diabetes`. Age must be 0 to 120.',false);
    if(phone&&!FIELD.phone(phone))return ok('That phone number does not look right.',false);
    snap();db.patients.push({id:uid(),name:n,age:a,condition:c,phone});commit();return ok(`Added patient **${n}**, ${a}, ${c}.`)}

    /* ----- looks like an edit but I could not read it: show examples instead of guessing ----- */
  if(/^(?:update|change|edit|set|rename|reschedule|move|assign|modify|correct)\b/.test(q)&&(/\b(patients?|clients?|appointments?|doctors?|dr|staff|directors?|nurse|departments?|readings?|vitals?|heart rate|oxygen|age|condition|phone|speciality|specialty)\b/.test(q)||findPatient(q).p||findPatient(q).amb)){
    const e=/appointment|reschedul|book|visit/.test(q)?'appointment':/doctor|dr\b|staff|director|nurse|speciality|specialty/.test(q)?'doctor':/department/.test(q)?'department':/heart|pulse|oxygen|spo2|temperature|bp|reading|vital/.test(q)?'vitals':/patient|client|age|condition|phone|name|sarah/.test(q)||true?'patient':'patient';
    return ok(`I could not understand that change. Here is how to ${e==='doctor'?'edit doctors, staff and directors':'edit '+e+' records'}:\n\n${EX[e].split(', ').map(x=>'- '+x).join('\n')}\n\nSay **help** to see every command.`,false)}
  return null;
}
window.editCommand=editCommand;
window.EDIT_HELP=EX;
})();