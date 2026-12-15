// 10 verbs x (40 conditions x 2 + 20 topics) = 1000 command phrasings
const VERBS=['show','list','view','display','get','find','see','report','give me','tell me'];
const CONDITIONS='hypertension,diabetes,asthma,cardiovascular,anemia,arthritis,migraine,thyroid,obesity,epilepsy,allergy,bronchitis,pneumonia,tuberculosis,dengue,malaria,typhoid,influenza,covid,hepatitis,jaundice,gastritis,ulcer,kidney,liver,stroke,cancer,sinusitis,eczema,psoriasis,glaucoma,cataract,osteoporosis,gout,copd,fracture,appendicitis,hernia,vertigo,infection'.split(',');
const TOPICS=['alerts','urgent alerts','review alerts','normal readings','appointments','today appointments','tomorrow appointments','patients','doctors','staff','directors','organisations','vitals','stats','conditions','dashboard page','patients page','appointments page','health page','analytics page'];
const ALL=VERBS.flatMap(v=>[...CONDITIONS.flatMap(c=>[`${v} ${c} patients`,`${v} ${c} count`]),...TOPICS.map(t=>`${v} ${t}`)]);
const base=answer;
answer=function(t){
  const q=t.toLowerCase().trim(),verb=VERBS.find(v=>q.startsWith(v+' '));
  if(!verb)return base(t);
  const what=q.slice(verb.length+1),m=what.match(/^(.+) (patients|count)$/);
  if(m&&CONDITIONS.includes(m[1])){
    const f=db.patients.filter(p=>p.condition.toLowerCase().includes(m[1]));
    return m[2]==='count'?`${f.length} patient(s) with ${m[1]}.`:f.map(p=>p.name).join(', ')||`No patients with ${m[1]}.`;
  }
  if(!TOPICS.includes(what))return base(t);
  if(what.endsWith(' page'))return base('open '+what.slice(0,-5));
  const day=n=>{const d=new Date();d.setDate(d.getDate()+n);const s=d.toLocaleDateString('en-CA');return db.appointments.filter(a=>a.date===s)};
  const read=level=>latest().filter(v=>level.includes(triage(v).level)).map(v=>`${name(v.patient)}: ${triage(v).level}, ${triage(v).why}`);
  const appts=a=>a.map(a=>`${a.date} ${a.time} ${name(a.patient)}`);
  const group=g=>(db.people||[]).filter(x=>x.group.toLowerCase()===g).map(x=>`${x.name} (${x.detail})`);
  const out={alerts:()=>read(['Urgent','Review']),'urgent alerts':()=>read(['Urgent']),'review alerts':()=>read(['Review']),'normal readings':()=>read(['Normal']),vitals:()=>read(['Urgent','Review','Normal']),
    appointments:()=>appts(upcoming()),'today appointments':()=>appts(day(0)),'tomorrow appointments':()=>appts(day(1)),
    patients:()=>db.patients.map(p=>p.name),stats:()=>[base('stats')],conditions:()=>[...new Set(db.patients.map(p=>p.condition))],
    doctors:()=>group('doctors'),staff:()=>group('staff'),directors:()=>group('directors'),organisations:()=>group('organisations')}[what]();
  return out.join('\n')||`No ${what} found. (Open Portals once to load the sample directory.)`;
};
window.ALL_COMMANDS=ALL;
if($('lib')){
$('total').textContent=ALL.length;
const lib=()=>{const q=$('find').value.toLowerCase();$('lib').innerHTML=ALL.filter(c=>c.includes(q)).slice(0,30).map(c=>`<button class="off" data-cmd="${c}">${c}</button> `).join('')};
$('find').oninput=lib;lib();
$('lib').onclick=e=>{if(e.target.dataset.cmd){ask(e.target.dataset.cmd);scrollTo(0,0)}};
}
// "medicine <name or ingredient>" looks up the medicine list
const before=answer;
answer=function(t){
  const m=t.trim().match(/^medicine (.{3,})$/i);if(!m)return before(t);
  const f=MEDS.filter(x=>(x[0]+x[4]).toLowerCase().includes(m[1].toLowerCase()));
  return f.length?f.slice(0,5).map(x=>`${x[0]}: ${x[4]} (${x[3]})`).join('\n')+`\n${f.length} match(es). Ask a doctor or pharmacist before use.`:'Not in this list.';
};
