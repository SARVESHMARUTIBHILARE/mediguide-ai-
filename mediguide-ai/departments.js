function departments(){
  const all=[...BASE,...(db.departments||[]).map(d=>[d.name,'atom',[d.condition.toLowerCase()],d.name,d.id])];
  const q=$('dq').value.toLowerCase();
  const pp=paged('depts',all.filter(d=>d[0].toLowerCase().includes(q)),9);pager('depts',pp.pages);
  $('depts').innerHTML=pp.items.map(([n,m,conds,role,id])=>{
    const pts=db.patients.filter(p=>conds.some(c=>p.condition.toLowerCase().includes(c)));
    const docs=db.people.filter(x=>x.group==='Doctors'&&x.detail.toLowerCase()===role.toLowerCase());
    const show=(a)=>a.slice(0,5).map(x=>esc(x.name)).join(', ')||'none yet';
    return`<div class="card dept"><h2>${esc(n)}</h2><canvas data-model="${m}" width="220" height="220" aria-label="3D ${m} model"></canvas><p><b>${pts.length}</b> clients, <b>${docs.length}</b> doctors</p><small>Doctors: ${show(docs)}<br>Clients: ${show(pts)}</small><br><a class="btn" href="appointments.html">Book appointment</a>${id?` <button class="del" data-kind="departments" data-id="${id}">Delete</button>`:''}</div>`;
  }).join('');
  $('depts').querySelectorAll('canvas').forEach(spin);
}
db.departments=db.departments||[];
onForm('nd',(d,f)=>{db.departments.push({...d,id:uid()});f.reset();departments()});
document.addEventListener('click',e=>{if(e.target.dataset.kind==='departments')departments()});
departments();
$('dq').oninput=()=>{PG.depts=0;departments()};
