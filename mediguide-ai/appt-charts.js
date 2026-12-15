// Live appointment charts: every chart is rebuilt from the saved appointments each time
// one is added, edited or deleted (here, via the assistant, or in another open tab).
(function(){
const ymd=d=>d.toLocaleDateString('en-CA');
let range=7,prev=null,fdoc='';
try{range=+localStorage.getItem('mg-range')||7}catch(e){}

/* ---- markup for the appointments + analytics pages ---- */
if(['appointments','analytics'].includes(page)&&!$('ac')){
  const s=document.createElement('section');s.className='card';s.id='ac';
  s.innerHTML='<h2>Live appointment charts <small>update the moment you add, edit or delete an appointment</small></h2>'+
   '<div class="achead"><label>Doctor <select id="ac-doctor"></select></label></div><div class="chips" id="ac-chips"></div>'+
   '<div class="achead"><h3>Appointments per day</h3><label>Show <select id="ac-range"><option value="7">next 7 days</option><option value="14">next 14 days</option><option value="30">next 30 days</option></select></label></div><div id="ac-week"></div>'+
   '<div class="acgrid"><div><h3>By visit type</h3><div id="ac-type"></div></div><div><h3>By doctor</h3><div id="ac-doc"></div></div></div>'+
   '<h3>Busy hours</h3><div id="ac-hour"></div>';
  const anchor=page==='appointments'?$('alist')?.closest('section'):document.querySelector('main section');
  if(page==='appointments'&&anchor)anchor.before(s);else document.querySelector('main').prepend(s);
  if(page==='appointments'){const d=document.createElement('section');d.className='card';d.id='ds';
    d.innerHTML='<h2>Doctors\' appointments <small>every doctor with their booked visits; tap a doctor to filter the charts and list</small></h2><label class="inl"><input type="checkbox" id="ds-all"> also show doctors with no appointments</label><div id="ds-grid" class="dgrid"></div>';s.before(d)}
  $('ac-doctor').onchange=e=>{fdoc=e.target.value;render()};
  const sel=$('ac-range');sel.value=String(range);
  sel.onchange=()=>{range=+sel.value;try{localStorage.setItem('mg-range',range)}catch(e){}charts()};
}

/* ---- builders ---- */
function dayCols(n,compact,src=db.appointments){
  const ds=[...Array(n)].map((_,i)=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+i);const k=ymd(d);
    return{d,list:src.filter(a=>a.date===k).sort((a,b)=>a.time.localeCompare(b.time))}});
  const max=Math.max(1,...ds.map(x=>x.list.length));
  return`<div class="wk">${ds.map((x,i)=>{const n=x.list.length,tip=n?x.list.map(a=>`${a.time} ${name(a.patient)} (${a.type})`).join('\n'):'No appointments';
    return`<div class="col${i?'':' today'}${n?' has':''}" title="${esc(x.d.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'short'})+'\n'+tip)}"><span>${n}</span><div class="trk"><i style="height:${n/max*100}%"></i></div><em>${x.d.toLocaleDateString('en-IN',{weekday:'short'})}</em>${compact?'':`<small>${x.d.getDate()}</small>`}</div>`}).join('')}</div>`;
}
function hbars(o,empty){const e=Object.entries(o).sort((a,b)=>b[1]-a[1]),m=Math.max(1,...e.map(x=>x[1]));
  return e.length?e.map(([k,n])=>`<div class="hb"><span>${esc(k)}</span><div class="tr"><i style="width:${n/m*100}%"></i></div><b>${n}</b></div>`).join(''):`<p class="none">${empty}</p>`}
function hourCols(src){
  const c={};src.forEach(a=>{const h=parseInt(a.time,10);if(!isNaN(h))c[h]=(c[h]||0)+1});
  const hs=Object.keys(c).map(Number);if(!hs.length)return'<p class="none">No appointments yet.</p>';
  const lo=Math.min(8,...hs),hi=Math.max(18,...hs),max=Math.max(...Object.values(c));
  return`<div class="wk">${Array.from({length:hi-lo+1},(_,i)=>lo+i).map(h=>{const n=c[h]||0;
    return`<div class="col${n?' has':''}" title="${n} appointment(s) at ${h}:00"><span>${n}</span><div class="trk"><i style="height:${n/max*100}%"></i></div><em>${h}:00</em></div>`}).join('')}</div>`}

function charts(){
  const all=db.appointments,t=today();
  const docs=db.people.filter(p=>p.group==='Doctors');
  if(fdoc&&fdoc!=='none'&&!docs.some(d=>d.id===fdoc))fdoc='';
  const A=!fdoc?all:all.filter(a=>fdoc==='none'?!a.doctor:a.doctor===fdoc);
  const sig=JSON.stringify(all.map(a=>[a.id,a.date,a.time,a.type,a.doctor,a.patient]));
  const changed=prev!==null&&sig!==prev;prev=sig;
  // dashboard / analytics 7-day chart
  if($('week'))$('week').innerHTML=dayCols(7,false,all);
  if($('ac')){
    const w7=new Date();w7.setDate(w7.getDate()+6);
    const chips=[[fdoc?'Appointments':'Total',A.length],['Today',A.filter(a=>a.date===t).length],['Next 7 days',A.filter(a=>a.date>=t&&a.date<=ymd(w7)).length],['Past',A.filter(a=>a.date<t).length]];
    if(!fdoc)chips.push(['Doctors booked',new Set(all.filter(a=>a.doctor).map(a=>a.doctor)).size]);
    const sel=$('ac-doctor'),cnt=id=>all.filter(a=>a.doctor===id).length;
    sel.innerHTML='<option value="">All doctors ('+all.length+')</option><option value="none">No doctor chosen ('+all.filter(a=>!a.doctor).length+')</option>'+docs.map(d=>`<option value="${esc(d.id)}">${esc(d.name)} (${cnt(d.id)})</option>`).join('');sel.value=fdoc;
    $('ac-chips').innerHTML=chips.map(([l,n])=>`<div class="chip"><b>${n}</b>${l}</div>`).join('');
    $('ac-week').innerHTML=dayCols(range,range>7,A);
    const ty={},dc={};A.forEach(a=>{const k=(a.type||'Other').trim()||'Other';ty[k]=(ty[k]||0)+1;const d=a.doctor?docName(a.doctor):'No doctor chosen';dc[d]=(dc[d]||0)+1});
    $('ac-type').innerHTML=hbars(ty,'No appointments yet.');$('ac-doc').innerHTML=hbars(dc,'No appointments yet.');
    $('ac-hour').innerHTML=hourCols(A);
  }
  if($('ds-grid')){
    const showAll=$('ds-all').checked,by={};
    all.forEach(a=>{const k=a.doctor||'none';(by[k]=by[k]||[]).push(a)});
    const cards=docs.filter(d=>showAll||by[d.id]).map(d=>[d.id,d.name,d.detail,by[d.id]||[]]);
    if(by.none)cards.push(['none','No doctor chosen','Unassigned visits',by.none]);
    cards.sort((a,b)=>b[3].length-a[3].length||a[1].localeCompare(b[1]));
    $('ds-grid').innerHTML=cards.map(([id,n,det,l])=>{l=l.slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
      return`<div class="dcard${fdoc===id?' on':''}" data-doc="${esc(id)}" tabindex="0" role="button"><b>${esc(n)}</b><small>${esc(det||'')}</small><span class="cnt">${l.length} appointment${l.length===1?'':'s'}</span>${l.slice(0,4).map(a=>`<div class="dl"><b>${esc(a.date.slice(5))} ${esc(a.time)}</b> ${esc(name(a.patient))}<br><small>${esc(a.type)}</small></div>`).join('')||'<div class="dl"><small>Free</small></div>'}${l.length>4?`<small>+${l.length-4} more</small>`:''}</div>`}).join('')||'<p class="none">No appointments yet.</p>';
  }
  if(page==='appointments'&&fdoc)list('alist',A.map(a=>`<li>${appt(a)}${del('appointments',a.id)}</li>`),'No appointments for this doctor.',10);
  if(changed)['ac','week','ds'].forEach(id=>{const el=$(id);if(!el)return;el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')});
}

/* ---- hook into the app's render() so charts follow every change ---- */
const baseRender=render;
render=function(){baseRender();charts()};
document.addEventListener('click',e=>{const c=e.target.closest('[data-doc]');if(!c)return;const id=c.dataset.doc;fdoc=fdoc===id?'':id;render();$('ac')?.scrollIntoView({behavior:'smooth',block:'start'})});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.doc)e.target.click()});
$('ds-all')?.addEventListener('change',()=>render());
// another tab changed the data: reload it and redraw
addEventListener('storage',e=>{if(e.key!=='mediguide7'||!e.newValue)return;try{db=JSON.parse(e.newValue);render()}catch(x){}});
charts();
})();
