// Guards every page: no signed-in user -> login page. Adds a profile chip with Sign out.
(function(){
const page=location.pathname.split('/').pop()||'index.html';
let s=null;try{s=JSON.parse(localStorage.getItem('mg-session')||sessionStorage.getItem('mg-session'))}catch(e){}
if(!s||!s.email){location.replace('login.html?next='+encodeURIComponent(page));return}
window.MG_USER=s;
const out=()=>{try{localStorage.removeItem('mg-session');sessionStorage.removeItem('mg-session')}catch(e){}location.replace('login.html')};
addEventListener('storage',e=>{if(e.key==='mg-session'&&!e.newValue&&!sessionStorage.getItem('mg-session'))location.replace('login.html')});
const css=document.createElement('link');css.rel='stylesheet';css.href='auth.css';document.head.append(css);
document.addEventListener('DOMContentLoaded',()=>{
  const esc=t=>String(t).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
  const ini=s.name.split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'?';
  const c=document.createElement('div');c.id='mg-user';
  c.innerHTML=`<button type="button" id="mg-u-btn" aria-expanded="false"><span class="av2">${esc(ini)}</span><span class="nm">${esc(s.name.split(' ')[0])}</span></button><div id="mg-u-menu" hidden><b>${esc(s.name)}</b><small>${esc(s.guest?'Demo visitor (no account)':s.email)}</small><small>${esc(s.role)}</small><button type="button" id="mg-out">Sign out</button></div>`;
  document.body.append(c);
  const b=c.querySelector('#mg-u-btn'),m=c.querySelector('#mg-u-menu');
  b.onclick=e=>{e.stopPropagation();m.hidden=!m.hidden;b.setAttribute('aria-expanded',String(!m.hidden))};
  document.addEventListener('click',()=>{m.hidden=true;b.setAttribute('aria-expanded','false')});
  c.querySelector('#mg-out').onclick=out;
  const h=document.querySelector('main h1');
  if(h&&page==='index.html'){const p=document.createElement('p');p.className='mg-welcome';p.textContent=`Welcome back, ${s.name.split(' ')[0]} · ${s.role}`;h.after(p)}
});
})();
