let tab='Doctors',pageNo=0,selected='';
const inTab=()=>tab==='Clients'?db.patients:db.people.filter(x=>x.group===tab);
const info=x=>[tab==='Clients'?`Age ${x.age} · ${x.condition}`:x.detail,x.phone,x.email].filter(Boolean).join(' · ');
const profile=x=>`<div class="card med">${avatar(x)}<b>${esc(x.name)}</b><small>${esc(info(x))}</small>${tab==='Clients'?`<button data-open="${x.id}">Open profile</button>`:''}${del(tab==='Clients'?'patients':'people',x.id)}</div>`;
function portal(){
  $('tabs').innerHTML=['Doctors','Clients','Staff','Directors','Organisations'].map(t=>`<button class="${t===tab?'':'off'}" data-tab="${t}">${t}</button> `).join('');
  const c=tab==='Clients',w=$('who');w.detail.placeholder=c?'Health concern':'Role or speciality';w.age.hidden=!c;w.age.required=c;
  const q=$('pq').value.toLowerCase(),found=inTab().filter(x=>(x.name+' '+info(x)).toLowerCase().includes(q));
  const pages=Math.max(1,Math.ceil(found.length/24));pageNo=Math.max(0,Math.min(pageNo,pages-1));
  const ul=a=>`<ul>${a.slice(0,10).map(x=>`<li>${x}</li>`).join('')||'<li>Nothing to show.</li>'}</ul>`;
  const me=c&&db.patients.find(p=>p.id===selected);
  let top=me?`<div class="card">${avatar(me)}<h2>${esc(me.name)}</h2><small>${esc(info(me))}</small><h2>Appointments</h2>${ul(upcoming().filter(a=>a.patient===me.id).map(appt))}<h2>Readings</h2>${ul(db.vitals.filter(v=>v.patient===me.id).map(vital))}</div>`:'';
  if(tab==='Doctors')top=`<h2>Patients needing attention</h2>${ul(latest().filter(v=>triage(v).level!=='Normal').map(vital))}`;
  if(tab==='Staff')top=`<h2>Upcoming schedule</h2>${ul(upcoming().map(appt))}`;
  if(tab==='Directors')top=`<h2>Board summary</h2><p>Clients: ${db.patients.length}, doctors: ${db.people.filter(x=>x.group==='Doctors').length}, staff: ${db.people.filter(x=>x.group==='Staff').length}, upcoming appointments: ${upcoming().length}</p>`;
  $('view').innerHTML=`<a class="btn" href="medicines.html">Medicine details</a>${top}<h2>${tab}: ${found.length}</h2><div id="grid">${found.slice(pageNo*24,pageNo*24+24).map(profile).join('')}</div><div class="pager"><button data-page="-1" ${pageNo<1?'disabled':''}>Previous</button><span>Page ${pageNo+1} of ${pages}</span><button data-page="1" ${pageNo>=pages-1?'disabled':''}>Next</button></div>`;
}
$('view').addEventListener('click',e=>{const d=e.target.dataset;if(d.page)pageNo+=+d.page;if(d.open){selected=d.open;scrollTo(0,0)}});
document.addEventListener('click',e=>{if(e.target.dataset.tab){tab=e.target.dataset.tab;pageNo=0;selected='';$('pq').value=''}portal()});
$('pq').oninput=()=>{pageNo=0;portal()};
$('who').onsubmit=async e=>{
  e.preventDefault();const form=e.target,d=Object.fromEntries(new FormData(form)),file=d.photo;let photo='';
  try{if(file.size)photo=await shrink(file)}catch{alert('That file is not a readable image.');return}
  const id=uid(),rec={id,name:d.name,phone:d.phone,email:d.email,photo};
  const [kind,row]=tab==='Clients'?['patients',{...rec,age:d.age,condition:d.detail}]:['people',{...rec,group:tab,detail:d.detail}];
  db[kind].unshift(row);
  if(!save()){db[kind].shift();return}
  selected=id;pageNo=0;form.reset();render();portal();
};
portal();
