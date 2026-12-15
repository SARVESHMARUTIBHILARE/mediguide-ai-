// Email sign-in for MediGuide AI. Runs fully in the browser (demo): accounts live in localStorage,
// passwords are salted + hashed (PBKDF2), and the email code is shown on screen instead of being emailed.
(function(){
const $=id=>document.getElementById(id);
const USERS='mg-users',SESS='mg-session',FAIL='mg-fail';
const ROLES=[['Doctor','🩺'],['Staff','🧑‍⚕️'],['Director','🏥'],['Patient','🙂']];
const jget=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch{return d}};
const users=()=>jget(USERS,{});
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const norm=s=>s.trim().toLowerCase();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const newSalt=()=>b64(crypto.getRandomValues(new Uint8Array(16)));
async function hash(pw,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);
  return b64(await crypto.subtle.deriveBits({name:'PBKDF2',salt:unb64(salt),iterations:100000,hash:'SHA-256'},k,256))}
const next=()=>{const n=new URLSearchParams(location.search).get('next');return/^[a-z-]+\.html$/.test(n||'')&&n!=='login.html'?n:'index.html'};
function msg(t,ok){const m=$('msg');m.textContent=t||'';m.className=ok?'ok':''}

// already signed in? go straight in
try{const s=JSON.parse(localStorage.getItem(SESS)||sessionStorage.getItem(SESS));if(s&&s.email)location.replace(next())}catch(e){}
if(!(window.crypto&&crypto.subtle))msg('This browser blocks secure sign-in here. Open the site from Live Server (127.0.0.1 or localhost).');

function startSession(u,remember){
  const s={email:u.email,name:u.name,role:u.role,guest:!!u.guest,at:Date.now()};
  try{localStorage.removeItem(SESS);sessionStorage.removeItem(SESS);(remember?localStorage:sessionStorage).setItem(SESS,JSON.stringify(s));localStorage.setItem('mg-last',u.email||'')}catch(e){msg('Could not save your sign-in. Check that browser storage is allowed.');return}
  msg('Welcome, '+u.name+'!',1);setTimeout(()=>location.replace(next()),450);
}

/* ---- greeting + rotating taglines ---- */
const h=new Date().getHours();$('greet').textContent=(h<12?'Good morning':h<17?'Good afternoon':'Good evening')+' 👋';
const tags=['Spot urgent patients sooner.','One place for patients, visits and vitals.','Charts that update as you type.','Ask the assistant by voice or text.'];let ti=0;
setInterval(()=>{const t=$('tag');t.classList.add('out');setTimeout(()=>{ti=(ti+1)%tags.length;t.textContent=tags[ti];t.classList.remove('out')},400)},3200);

/* ---- tabs ---- */
const forms={in:$('f-in'),up:$('f-up'),otp:$('f-otp')};
function show(k){Object.entries(forms).forEach(([n,f])=>f.hidden=n!==k);$('t-in').classList.toggle('on',k==='in');$('t-up').classList.toggle('on',k==='up');
  document.querySelector('.tabs').hidden=k==='otp';msg('')}
$('t-in').onclick=()=>show('in');$('t-up').onclick=()=>show('up');
document.querySelectorAll('[data-eye]').forEach(b=>b.onclick=()=>{const i=$(b.dataset.eye);i.type=i.type==='password'?'text':'password'});
$('roles').innerHTML=ROLES.map(([r,e],i)=>`<label><input type="radio" name="role" value="${r}" ${i===3?'checked':''}><span>${e}</span>${r}</label>`).join('');
try{const l=localStorage.getItem('mg-last');if(l)$('in-email').value=l}catch(e){}

/* ---- password strength ---- */
function strength(p){let s=0;if(p.length>=8)s++;if(p.length>=12)s++;if(/[a-z]/.test(p)&&/[A-Z]/.test(p))s++;if(/\d/.test(p))s++;if(/[^A-Za-z0-9]/.test(p))s++;return Math.min(4,s)}
$('up-pw').oninput=e=>{const s=strength(e.target.value),m=$('meter');m.style.width=(s*25)+'%';m.style.background=['#ef4444','#ef4444','#f59e0b','#22c55e','#16a34a'][s];
  $('mtxt').textContent=e.target.value?['Too weak','Weak','Fair','Good','Strong'][s]:'Use 8+ characters with letters and numbers.'};

/* ---- demo inbox + one-time code ---- */
let pending=null,timer=0;
function mail(code,to){const m=document.createElement('div');m.className='mail';
  m.innerHTML=`<button class="x" aria-label="Close">&times;</button><b>MediGuide AI</b> <small>to ${to.replace(/</g,'&lt;')}</small><br>Your sign-in code:<b class="code">${code}</b><small>Demo inbox: no real email is sent. Valid for 5 minutes.</small>`;
  m.querySelector('.x').onclick=()=>m.remove();$('inbox').prepend(m);setTimeout(()=>m.remove(),300000)}
function sendCode(email,purpose,data){
  const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');
  pending={email,purpose,data,code,exp:Date.now()+300000,tries:0};
  $('otp-to').textContent=email;mail(code,email);show('otp');
  $('otp').innerHTML=[...Array(6)].map((_,i)=>`<input inputmode="numeric" maxlength="1" autocomplete="${i?'off':'one-time-code'}" aria-label="Digit ${i+1}">`).join('');
  const bx=[...$('otp').children];bx[0].focus();
  bx.forEach((b,i)=>{b.oninput=()=>{b.value=b.value.replace(/\D/g,'');if(b.value&&bx[i+1])bx[i+1].focus()};
    b.onkeydown=e=>{if(e.key==='Backspace'&&!b.value&&bx[i-1])bx[i-1].focus()};
    b.onpaste=e=>{const t=(e.clipboardData.getData('text')||'').replace(/\D/g,'').slice(0,6);if(!t)return;e.preventDefault();[...t].forEach((c,j)=>bx[j].value=c);bx[Math.min(t.length,5)].focus()}});
  $('otp-resend').disabled=true;let n=30;clearInterval(timer);$('otp-resend').textContent=`Resend code in ${n}s`;
  timer=setInterval(()=>{n--;if(n<=0){clearInterval(timer);$('otp-resend').disabled=false;$('otp-resend').textContent='Resend code'}else $('otp-resend').textContent=`Resend code in ${n}s`},1000);
}
$('otp-resend').onclick=()=>pending&&sendCode(pending.email,pending.purpose,pending.data);
$('otp-back').onclick=()=>{const up=pending&&pending.purpose==='up';pending=null;clearInterval(timer);show(up?'up':'in')};
$('f-otp').onsubmit=async e=>{e.preventDefault();if(!pending)return show('in');
  const v=[...$('otp').children].map(b=>b.value).join('');
  if(v.length<6)return msg('Enter all 6 digits.');
  if(Date.now()>pending.exp){pending=null;show('in');return msg('That code has expired. Request a new one.')}
  if(v!==pending.code){if(++pending.tries>=5){pending=null;show('in');return msg('Too many wrong codes. Start again.')}return msg('That code is not right. Try again.')}
  const p=pending;pending=null;
  if(p.purpose==='up'){const all=users();all[p.email]=p.data;localStorage.setItem(USERS,JSON.stringify(all));startSession({email:p.email,...p.data},true)}
  else startSession({email:p.email,...users()[p.email]},$('in-rem').checked)};

/* ---- create account ---- */
$('f-up').onsubmit=async e=>{e.preventDefault();msg('');
  const name=$('up-name').value.trim(),email=norm($('up-email').value),pw=$('up-pw').value,role=document.querySelector('[name=role]:checked').value;
  if(name.length<2)return msg('Please enter your name.');
  if(!EMAIL.test(email))return msg('Enter a valid email address, like you@example.com.');
  if(users()[email])return msg('That email already has an account. Use Sign in.');
  if(pw.length<8||!/\d/.test(pw)||!/[A-Za-z]/.test(pw))return msg('Password needs 8+ characters with letters and numbers.');
  if(pw!==$('up-pw2').value)return msg('The two passwords do not match.');
  $('up-go').disabled=true;
  try{const salt=newSalt();sendCode(email,'up',{name,role,salt,hash:await hash(pw,salt),created:Date.now()})}
  catch(x){msg('Could not create the account in this browser.')}
  $('up-go').disabled=false};

/* ---- sign in ---- */
const fails=()=>jget(FAIL,{});
$('f-in').onsubmit=async e=>{e.preventDefault();msg('');
  const email=norm($('in-email').value),pw=$('in-pw').value;
  if(!EMAIL.test(email))return msg('Enter the email address you signed up with.');
  const u=users()[email];if(!u)return msg('No account found for that email. Choose Create account.');
  const f=fails()[email]||{n:0,until:0};
  if(Date.now()<f.until)return msg(`Too many tries. Wait ${Math.ceil((f.until-Date.now())/1000)}s, or use a one-time code.`);
  if(!pw)return msg('Enter your password.');
  $('in-go').disabled=true;
  let ok=false;try{ok=await hash(pw,u.salt)===u.hash}catch(x){}
  $('in-go').disabled=false;
  const all=fails();
  if(!ok){const n=(f.n||0)+1;all[email]={n:n>=5?0:n,until:n>=5?Date.now()+30000:0};localStorage.setItem(FAIL,JSON.stringify(all));return msg(n>=5?'Too many wrong passwords. Locked for 30 seconds.':`Wrong password (${n} of 5).`)}
  delete all[email];localStorage.setItem(FAIL,JSON.stringify(all));
  startSession({email,...u},$('in-rem').checked)};
$('in-otp').onclick=()=>{const email=norm($('in-email').value);
  if(!EMAIL.test(email))return msg('Type your email first, then ask for a code.');
  if(!users()[email])return msg('No account found for that email. Choose Create account.');
  sendCode(email,'in')};
$('guest').onclick=()=>startSession({email:'guest@demo.local',name:'Guest',role:'Demo visitor',guest:true},false);
})();
