const FORMS=['Tablet','Capsule','Syrup','Injection','Cream','Drops','Inhaler','Other'];
const formOf=m=>{const s=m[0]+' '+m[3];return[['Injection',/injection|vial|ampoule|infusion/i],['Inhaler',/inhaler|rotacap|respule|transcaps/i],['Drops',/drop/i],['Cream',/cream|gel\b|ointment|lotion/i],['Syrup',/syrup|suspension|solution|liquid/i],['Capsule',/capsule/i],['Tablet',/tablet/i]].find(x=>x[1].test(s))?.[0]||'Other'};
const ART={Tablet:'<circle cx="40" cy="40" r="24" fill="#6ea8ff"/><path d="M23 57L57 23" stroke="#fff" stroke-width="4"/>',
Capsule:'<g transform="rotate(-40 40 40)"><rect x="12" y="28" width="56" height="24" rx="12" fill="#f57c12"/><path d="M40 28h16a12 12 0 010 24H40z" fill="#2f6df6"/></g>',
Syrup:'<rect x="30" y="10" width="20" height="14" fill="#64748b"/><rect x="22" y="22" width="36" height="50" rx="8" fill="#b45309"/><rect x="26" y="38" width="28" height="18" fill="#fff"/>',
Injection:'<g transform="rotate(45 40 40)" fill="#14b8a6"><rect x="31" y="20" width="18" height="36"/><rect x="38" y="56" width="4" height="18"/><rect x="28" y="8" width="24" height="5"/><rect x="37" y="13" width="6" height="8"/></g>',
Cream:'<path d="M26 14h28l-6 48H32z" fill="#8b5cf6"/><rect x="32" y="62" width="16" height="9" fill="#475569"/>',
Drops:'<path d="M40 10C52 28 60 39 60 50a20 20 0 01-40 0c0-11 8-22 20-40z" fill="#0ea5e9"/>',
Inhaler:'<path d="M28 10h18v38h20v20H28z" fill="#2563eb"/>',
Other:'<rect x="16" y="24" width="48" height="38" rx="6" fill="#64748b"/><path d="M40 32v22M29 43h22" stroke="#fff" stroke-width="6"/>'};
const pic=f=>`<svg viewBox="0 0 80 80" width="72" height="72" role="img" aria-label="${f} illustration">${ART[f]}</svg>`;
let n=0;
function show(){
  const q=$('mq').value.toLowerCase(),f=$('form').value;
  const found=MEDS.filter(m=>(m[0]+m[2]+m[4]).toLowerCase().includes(q)&&(!f||formOf(m)===f));
  const pages=Math.max(1,Math.ceil(found.length/24));n=Math.min(n,pages-1);
  $('count').textContent=`${found.length} of ${MEDS.length} medicines`;$('pg').textContent=`Page ${n+1} of ${pages}`;$('prev').disabled=n===0;$('next2').disabled=n>=pages-1;
  $('grid').innerHTML=found.slice(n*24,n*24+24).map(m=>`<div class="card med">${pic(formOf(m))}<b>${esc(m[0])}</b><small>Contains: ${esc(m[4]||'not listed')}<br>${esc(m[3])}<br>${esc(m[2])}<br>Listed price: ₹${esc(m[1])}</small></div>`).join('');
}
$('form').innerHTML='<option value="">All forms</option>'+FORMS.map(f=>`<option>${f}</option>`).join('');
$('mq').oninput=$('form').onchange=()=>{n=0;show()};
$('prev').onclick=()=>{n=Math.max(0,n-1);show()};$('next2').onclick=()=>{n++;show()};
show();
