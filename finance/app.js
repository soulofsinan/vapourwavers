'use strict';
const SUPA='https://hcxxcqytnkdvdztnonjw.supabase.co', KEY='sb_publishable_4q2xwGO4aDCN3xZXa9Ru5A_tdsmHLn6';
// Standalone finance session; never store passwords or share Admin browser storage.
const API_BASE='/api/', SESSION_KEY='vapourledger.session', APP_URL='https://vapourledger.m-sinu2005-3.workers.dev/';
const $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), money=p=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(p/100), iso=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const kinds={sale:'Delivered / invoiced',payment:'Payment received',expense:'Expense',opening:'Opening due'}, services={video:'Video',design:'Poster Design',other:'Other'},workTypes={shoot_edit:'Shoot + Edit',edit_only:'Edit Only',shoot_only:'Shoot Only'};
let state={customers:[],entries:[],schedules:[],loanAccounts:[],loanEntries:[],profile:null},session=null,current='home',selected=null,selectedLoan=null,modalAction=null,toastTimer,refreshing=null,epoch=0;
function notify(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4500)}
function storedSession(){try{const s=JSON.parse(localStorage.getItem(SESSION_KEY)||'null');return s&&typeof s.access_token==='string'&&typeof s.refresh_token==='string'&&Number.isFinite(s.expires_at)?s:null}catch{return null}}
function setSession(s){session=s;try{if(s)localStorage.setItem(SESSION_KEY,JSON.stringify(s));else localStorage.removeItem(SESSION_KEY);sessionStorage.removeItem(SESSION_KEY)}catch{}}
function clearSession(remove=true){epoch++;if(remove)setSession(null);else session=null;$('sessionCheck').hidden=true;state={customers:[],entries:[],schedules:[],loanAccounts:[],loanEntries:[],profile:null};selected=null;selectedLoan=null;members=[];resetScheduleCalendar();setOverviewTab('finance');$('profileName').textContent='STUDIO FINANCE';$('membersPanel').hidden=true;$('signedInAs').textContent='';$('showDeleted').checked=false;$('workspace').hidden=true;$('login').hidden=false;$('modal').close();$('modalFields').querySelectorAll('input[type=password]').forEach(x=>x.value='');$('billDialog').close();$('waDialog').close();$('quoteDialog').close();resetQuote();$('waEntries').replaceChildren();$('waPreview').replaceChildren();$('waRaw').value='';$('waRaw').hidden=true;waDraft=null;waText='';$('billRows').replaceChildren();$('billPreview').width=1;for(const id of ['metrics','dueList','recentList','customerList','detail','entryList','reportMetrics','reportRows','homeChart','reportChart','outstandingChart','upcomingScheduleSummary','upcomingScheduleList','overviewVideoMetrics','overviewVideoTypes','overviewVideoCustomers','overviewVideoRecent','scheduleCalendarDays','calendarSelectedLabel','calendarSelectedCount','calendarMonthLabel','scheduleList','scheduleCustomer','loanList','loanMetrics','loanDetail','loanReportAsOf','loanReportBalances','loanReportPeriod','loanReportActivity','loanReportAccounts','memberList'])$(id).replaceChildren()}
async function supa(path,body){const res=await fetch(SUPA+'/auth/v1/token?grant_type='+path,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});if(!res.ok){const err=Error(path==='password'?'Unable to sign in. Check your email and password.':'Session could not refresh. Sign in again if it has expired.');err.authInvalid=res.status===400||res.status===401||res.status===403;throw err}const s=await res.json();if(!s.access_token||!s.refresh_token)throw Error('Login unavailable');return {access_token:s.access_token,refresh_token:s.refresh_token,expires_at:Date.now()+Number(s.expires_in||3600)*1000}}
async function access(){
 if(!session)throw Error('Sign in first');if(session.expires_at>Date.now()+30000)return session.access_token;
 const generation=epoch;
 const refresh=async()=>{if(generation!==epoch)throw Error('Session changed');const latest=storedSession();if(latest)session=latest;if(!session)throw Error('Sign in first');if(session.expires_at>Date.now()+30000)return session.access_token;
 const next=await supa('refresh_token',{refresh_token:session.refresh_token});if(generation!==epoch)throw Error('Session changed');setSession(next);return next.access_token};
 if(!refreshing)refreshing=(navigator.locks?navigator.locks.request('vapourledger-refresh',refresh):refresh()).catch(e=>{if(e.authInvalid&&epoch===generation)clearSession();throw e}).finally(()=>refreshing=null);return refreshing
}
async function api(path,options={}){const generation=epoch,token=await access();if(generation!==epoch)throw Error('Session changed');const res=await fetch(API_BASE+path,{...options,credentials:'omit',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},cache:'no-store'});let data;try{data=await res.json()}catch{throw Error('Cloud response unavailable. Please try again.')}if(generation!==epoch)throw Error('Session changed');if(res.status===401||res.status===403){clearSession();throw Error('This account cannot open this private finance workspace.')}if(!res.ok)throw Error(data.error||'Cloud request failed');return data}
async function sync(){state=await api('snapshot');if($('waDialog').open)$('waDialog').close();render()}
async function enter(){await sync();$('sessionCheck').hidden=true;$('login').hidden=true;$('workspace').hidden=false;show('home')}
$('loginForm').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;$('loginError').textContent='Signing in…';try{const credentials={email:$('email').value.trim(),password:$('password').value};setSession(await supa('password',credentials));$('password').value='';await enter();$('loginError').textContent=''}catch(err){clearSession();$('loginError').textContent=err.message}finally{b.disabled=false}};
$('logout').onclick=async()=>{let token=session?.access_token;clearSession();if(token)try{await fetch(SUPA+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token}})}catch{}};
let recoveryToken=null,recoveryMode=false;
const authHeaders=token=>({apikey:KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})});
function checkPassword(a,b){if(a.length<8)throw Error('Use at least 8 characters.');if(a!==b)throw Error('Passwords do not match.')}
async function updatePassword(token,password){const r=await fetch(SUPA+'/auth/v1/user',{method:'PUT',headers:authHeaders(token),body:JSON.stringify({password}),cache:'no-store'});if(!r.ok)throw Error('Password could not be changed. Use a different strong password or request a fresh reset link.')}
async function signOutEverywhere(token){try{const r=await fetch(SUPA+'/auth/v1/logout?scope=global',{method:'POST',headers:authHeaders(token),cache:'no-store'});return r.ok}catch{return false}}
$('forgot').onclick=()=>openModal('Forgot Password',field('Verified account email','recovery_email','email',$('email').value,'required autocomplete="email"')+'<p class="muted">If the email belongs to an account, a secure reset link will be sent.</p>',async f=>{
 const email=String(f.get('recovery_email')).trim(),r=await fetch(SUPA+'/auth/v1/recover?redirect_to='+encodeURIComponent(APP_URL+'?recovery=1'),{method:'POST',headers:authHeaders(),body:JSON.stringify({email}),cache:'no-store'});
 if(!r.ok)throw Error('Unable to request a reset right now. Please retry later.');$('loginError').textContent='If your account exists, check your email for the password reset link.';
},'Send reset link');
$('changePassword').onclick=()=>openModal('Change Password',field('Current password','current_password','password','','required autocomplete="current-password"')+field('New password','new_password','password','','required minlength="8" autocomplete="new-password"')+field('Confirm password','confirm_password','password','','required minlength="8" autocomplete="new-password"'),async f=>{
 const p=String(f.get('new_password')),conf=String(f.get('confirm_password'));checkPassword(p,conf);
 const account=state.profile?.email;if(!account||!session)throw Error('Sign in again.');
 const generation=epoch,verified=await supa('password',{email:account,password:f.get('current_password')});if(generation!==epoch)throw Error('Session changed.');
 await updatePassword(verified.access_token,p);
 const revoked=await signOutEverywhere(verified.access_token);clearSession();$('loginError').textContent=revoked?'Password changed. Sign in with your new password.':'Password changed. Sign in again; other sessions could not be revoked.';
},'Change password');
function endRecovery(message=''){recoveryToken=null;recoveryMode=false;$('resetPassword').value='';$('confirmResetPassword').value='';$('recoveryView').hidden=true;clearSession();$('loginError').textContent=message}
$('cancelRecovery').onclick=()=>endRecovery();
$('recoveryForm').onsubmit=async e=>{e.preventDefault();const btn=$('resetSubmit');btn.disabled=true;try{if(!recoveryToken)throw Error('Request a new reset link.');const p=$('resetPassword').value;checkPassword(p,$('confirmResetPassword').value);await updatePassword(recoveryToken,p);const revoked=await signOutEverywhere(recoveryToken);endRecovery(revoked?'Password reset. Sign in with your new password.':'Password reset. Sign in again; other sessions could not be revoked.')}catch(err){$('resetStatus').textContent=err.message}finally{btn.disabled=false}};
async function recoveryArrival(){
 const query=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1)),type=hash.get('type'),hasAuth=hash.has('access_token')||hash.has('error')||hash.has('error_code');
 if(query.get('recovery')==='1'||type==='recovery'){
  const token=hash.get('access_token');history.replaceState(null,'',location.pathname);clearSession();recoveryMode=true;
  if(type!=='recovery'||!token||!/^[-A-Za-z0-9._]{20,8000}$/.test(token)){endRecovery('Reset link is invalid or expired. Request a new one.');return true}
  $('login').hidden=true;$('sessionCheck').hidden=false;
  try{const r=await fetch(API_BASE+'account-access',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit'});if(!r.ok)throw Error('Reset link is invalid, expired or not approved. Request a new one.');recoveryToken=token;$('sessionCheck').hidden=true;$('recoveryView').hidden=false;$('resetStatus').textContent=''}catch(err){endRecovery(err.message)}
  return true
 }
 if(query.get('verified')==='1'||hasAuth){history.replaceState(null,'',location.pathname);if(query.get('verified')==='1'||type==='signup'){clearSession();$('loginError').textContent=hash.has('error')?'Email verification expired. Try again.':'If email verification succeeded, sign in to your account.';return true}}
 return false
}
const customer=id=>state.customers.find(c=>c.id===id), active=entries=>entries.filter(e=>!e.voided_at), sum=(r,k)=>r.filter(e=>e.kind===k).reduce((s,e)=>s+e.amount,0), totals=r=>({sales:sum(r,'sale'),paid:sum(r,'payment'),expense:sum(r,'expense'),opening:sum(r,'opening'),videos:r.filter(e=>e.kind==='sale'&&e.service==='video').reduce((s,e)=>s+e.qty,0),designs:r.filter(e=>e.kind==='sale'&&e.service==='design').reduce((s,e)=>s+e.qty,0)}), balance=t=>t.sales+t.opening-t.paid, ledger=id=>state.entries.filter(e=>e.customer_id===id), order=rows=>[...rows].sort((a,b)=>b.date.localeCompare(a.date)||b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id)), within=(rows,f,t)=>rows.filter(e=>(!f||e.date>=f)&&(!t||e.date<=t));
const metric=(name,value,color='')=>'<article class="metric"><small>'+esc(name)+'</small><strong class="'+color+'">'+esc(value)+'</strong></article>';
const empty=m=>'<p class="empty">'+esc(m)+'</p>';
function rows(entries,{customerName=true,canVoid=false}={}){return entries.length?order(entries).map(e=>'<div class="row '+(e.voided_at?'voided':'')+'"><div><b>'+esc(e.title)+'</b><small>'+esc(e.date)+' · '+esc(kinds[e.kind])+(e.kind==='sale'?' · '+esc(e.qty)+' '+(e.service==='video'?'videos':e.service==='design'?'posters':'items')+' × '+esc(money(e.unit))+(e.work_type?' · '+esc(workTypes[e.work_type]):''):'')+(customerName&&e.customer_id?' · '+esc(customer(e.customer_id)?.name||'Customer'):'')+(e.method?' · '+esc(e.method):'')+(e.voided_at?(e.replaced_by?' · Edited (previous version)':' · Deleted'):'')+'</small>'+(e.matter?'<small class="matter">Matter: '+esc(e.matter)+'</small>':'')+(e.shoot_date?'<small>Shoot date: '+esc(e.shoot_date)+'</small>':'')+(e.note?'<small>'+esc(e.note)+'</small>':'')+'</div><div class="entry-actions"><span class="amount '+(e.kind==='payment'?'green':e.kind==='expense'?'danger':'')+'">'+esc(money(e.amount))+'</span>'+(canVoid&&!e.voided_at?(e.kind!=='expense'?'<button class="ghost" data-action="entry-bill" data-id="'+esc(e.id)+'" aria-label="Generate bill '+esc(e.title)+'">Bill</button>':'')+'<button class="ghost" data-action="edit-entry" data-id="'+esc(e.id)+'" aria-label="Edit '+esc(e.title)+'">Edit</button><button class="ghost" data-action="delete-entry" data-id="'+esc(e.id)+'" aria-label="Delete '+esc(e.title)+'">Delete</button>':'')+'</div></div>').join(''):empty('No entries yet.')}
function periods(r,rolling=false){
 const buckets=new Map(),today=iso(),df=$('reportFrom').value,dt=$('reportTo').value;
 if(rolling){for(let n=5;n>=0;n--){let d=new Date(today+'T12:00:00Z');d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-n);buckets.set(d.toISOString().slice(0,7),[])}}
 const monthMode=rolling||!df||!dt||df.slice(0,7)!==dt.slice(0,7),rangeYears=!rolling&&r.length&&Math.max(...r.map(e=>Number(e.date.slice(0,4))))-Math.min(...r.map(e=>Number(e.date.slice(0,4))))>=1;
 const group=e=>rangeYears?e.date.slice(0,4):monthMode?e.date.slice(0,7):e.date.slice(0,7)+'-'+String(Math.floor((Number(e.date.slice(8,10))-1)/7)*7+1).padStart(2,'0');
 for(const e of r){const k=group(e);if(rolling&&!buckets.has(k))continue;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(e)}
 return [...buckets].sort(([a],[b])=>a.localeCompare(b)).map(([k,rs])=>({label:k.length===7?k.slice(5)+'/'+k.slice(2,4):k.length===10?'Day '+Number(k.slice(8)):k,t:totals(rs)}))
}
function cashChart(r,rolling=false){
 const p=periods(r,rolling);if(!p.length||!p.some(({t})=>t.sales||t.paid||t.expense))return empty('No billed, received or expense entries for this period.');
 const step=78,w=Math.max(340,step*p.length+50),height=182,base=142,max=Math.max(1,...p.flatMap(({t})=>[t.sales,t.paid,t.expense]));
 const compact=n=>new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(n/100);
 let bars=p.map(({label,t},i)=>{const x=35+step*i;return ['sales','paid','expense'].map((k,j)=>{const h=108*t[k]/max;return '<rect class="bar-'+k+'" x="'+(x+j*17)+'" y="'+(base-h)+'" width="13" height="'+h+'" rx="3"><title>'+esc(label+' '+k+': '+money(t[k]))+'</title></rect>'}).join('')+'<text class="chart-label" x="'+(x+23)+'" y="162" text-anchor="middle">'+esc(label)+'</text>'}).join('');
 return '<div class="chart-legend"><span class="legend-sales">Billed</span><span class="legend-paid">Received</span><span class="legend-expense">Expenses</span></div><div class="chart-scroll"><svg class="cash-chart" viewBox="0 0 '+w+' '+height+'" role="img" aria-label="Billed, received, and expenses by period"><line x1="26" y1="34" x2="'+(w-8)+'" y2="34"/><line x1="26" y1="88" x2="'+(w-8)+'" y2="88"/><line x1="26" y1="'+base+'" x2="'+(w-8)+'" y2="'+base+'"/><text class="chart-label" x="2" y="29">₹'+esc(compact(max))+'</text>'+bars+'</svg></div><details class="chart-details"><summary>Exact amounts</summary>'+p.map(({label,t})=>'<div class="row"><b>'+esc(label)+'</b><small>Billed '+esc(money(t.sales))+' · Received '+esc(money(t.paid))+' · Expenses '+esc(money(t.expense))+'</small></div>').join('')+'</details>'
}
function outstandingChart(){const all=state.customers.map(c=>({name:c.name,b:balance(totals(active(ledger(c.id))))})).filter(c=>c.b>0).sort((a,b)=>b.b-a.b).slice(0,5);if(!all.length)return empty('No outstanding balances.');const max=all[0].b;return all.map(c=>'<div class="balance-bar"><div><b>'+esc(c.name)+'</b><span>'+esc(money(c.b))+'</span></div><meter min="0" max="'+max+'" value="'+c.b+'">'+c.b+'</meter></div>').join('')}
function renderHome(){const r=active(state.entries),t=totals(r),due=state.customers.reduce((s,c)=>s+Math.max(0,balance(totals(active(ledger(c.id))))),0);$('metrics').innerHTML=[metric('Total billed',money(t.sales)),metric('Received',money(t.paid),'green'),metric('Outstanding',money(due),'gold')].join('');$('dueList').innerHTML=state.customers.map(c=>({c,b:balance(totals(active(ledger(c.id))))})).filter(x=>x.b>0).sort((a,b)=>b.b-a.b).slice(0,8).map(({c,b})=>'<div class="row"><div><b>'+esc(c.name)+'</b><small>Balance due</small></div><button class="ghost" data-action="view-customer" data-id="'+esc(c.id)+'">'+esc(money(b))+' →</button></div>').join('')||empty('No outstanding balances.');$('recentList').innerHTML=rows(order(r).slice(0,6));$('homeChart').innerHTML=cashChart(r,true);$('outstandingChart').innerHTML=outstandingChart();renderUpcomingSchedule();renderOverviewVideos()}
function renderCustomers(){const q=$('customerSearch').value.toLowerCase().trim();$('customerList').innerHTML=state.customers.filter(c=>[c.name,c.phone,c.email].join(' ').toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name)).map(c=>{let t=totals(active(ledger(c.id))),b=balance(t);return '<button class="customer-card" data-action="view-customer" data-id="'+esc(c.id)+'"><div class="customer-avatar">'+esc(c.name.slice(0,2).toUpperCase())+'</div><h2>'+esc(c.name)+'</h2><p>'+esc(c.phone||c.email||'Customer account')+' · '+t.videos+' videos</p><strong class="'+(b<=0?'green':'')+'">'+esc(money(Math.abs(b)))+'</strong><small class="muted">'+(b<0?'Credit':b===0?'Settled':'Balance due')+'</small></button>'}).join('')||empty('No customers found. Add your first customer.')}
function renderDetail(){const c=customer(selected);if(!c){show('customers');return}const r=ledger(selected),t=totals(active(r)),b=balance(t);$('detail').innerHTML='<button class="ghost" data-view="customers">← Customers</button><div class="lead"><div><p class="eyebrow">CUSTOMER LEDGER</p><h1>'+esc(c.name)+'</h1><p class="muted">'+esc([c.phone,c.email].filter(Boolean).join(' · ')||'Customer account')+'</p></div><button class="pill" data-action="edit-customer" data-id="'+esc(c.id)+'">Edit</button></div>'+(c.notes?'<p class="muted">'+esc(c.notes)+'</p>':'')+'<div class="metrics">'+metric('Billed',money(t.sales))+metric('Received',money(t.paid),'green')+metric(b<0?'Credit':'Outstanding',money(Math.abs(b)),b>0?'gold':'green')+metric('Videos delivered',t.videos)+'</div><div class="detail-actions"><button class="primary" data-action="new-sale">+ Delivery</button><button class="pill" data-action="new-payment">+ Payment</button><button class="pill" data-action="invoice">Generate Bill</button><button class="pill" data-action="customer-quote">Quotation</button><button class="pill wa-action" data-action="wa-bill">Send WhatsApp Bill</button><button class="pill" data-action="new-customer-schedule">+ Schedule</button><button class="pill" data-action="customer-schedule">View Schedule</button><button class="pill" data-action="customer-csv">Export CSV</button></div><article class="panel"><h2>Account statement</h2>'+rows(active(r),{customerName:false,canVoid:true})+'</article>'+ (r.some(e=>e.voided_at)?'<details class="panel deleted-history"><summary>Entry history ('+r.filter(e=>e.voided_at).length+')</summary>'+rows(r.filter(e=>e.voided_at),{customerName:false})+'</details>':'')}
function renderEntries(){const k=$('entryFilter').value;$('entryList').innerHTML=rows(within(state.entries,$('entryFrom').value,$('entryTo').value).filter(e=>(!k||e.kind===k)&&($('showDeleted').checked||!e.voided_at)),{canVoid:true})}
function reportRows(){return active(within(state.entries,$('reportFrom').value,$('reportTo').value))}
function loanReport(accounts,entries,from,to){
 const invalid=Boolean(from&&to&&from>to);
 const movements=r=>({lent:sum(r,'lent'),collected:sum(r,'collected'),borrowed:sum(r,'borrowed'),repaid:sum(r,'repaid')});
 const emptyAmounts=()=>({lent:0,collected:0,borrowed:0,repaid:0,receivable:0,payable:0,excessReceived:0,excessPaid:0});
 const totals=emptyAmounts();
 const byAccount=new Map(accounts.map(a=>[a.id,[]]));
 for(const e of active(entries)){if(byAccount.has(e.account_id))byAccount.get(e.account_id).push(e)}
 const rows=invalid?[]:[...accounts].sort((a,b)=>a.name.localeCompare(b.name)).map(a=>{
  const list=byAccount.get(a.id),period=movements(within(list,from,to)),asOf=movements(within(list,'',to));
  const receivable=asOf.lent-asOf.collected,payable=asOf.borrowed-asOf.repaid;
  const result={id:a.id,name:a.name,...period,receivable:Math.max(0,receivable),payable:Math.max(0,payable),excessReceived:Math.max(0,-receivable),excessPaid:Math.max(0,-payable)};
  for(const key of Object.keys(totals))totals[key]+=result[key];
  return result;
 });
 return {invalid,from,to,totals,rows};
}
function currentLoanReport(){return loanReport(state.loanAccounts,state.loanEntries,$('reportFrom').value,$('reportTo').value)}
function renderLoanReport(){
 const report=currentLoanReport(),t=report.totals;
 $('loanReportExport').disabled=report.invalid||!report.rows.length;
 $('loanReportAsOf').textContent=report.invalid?'Choose an end date on or after the start date.':report.to?'Outstanding through '+report.to+' (including earlier dates)':'Outstanding · all recorded dates';
 $('loanReportBalances').innerHTML=report.invalid?'':metric('Loan receivable',money(t.receivable),'gold')+metric('Loan payable',money(t.payable));
 $('loanReportPeriod').textContent=report.invalid?'':report.from&&report.to?'Movements · '+report.from+' to '+report.to:report.from?'Movements · from '+report.from:report.to?'Movements · through '+report.to:'Movements · all recorded dates';
 const amounts=[['Money lent',t.lent],['Money borrowed',t.borrowed],['Repayment received',t.collected],['Repayment paid',t.repaid]];
 $('loanReportActivity').innerHTML=report.invalid?'':amounts.map(([label,value])=>'<div><small>'+esc(label)+'</small><b>'+esc(money(value))+'</b></div>').join('');
 $('loanReportAccounts').innerHTML=report.invalid?empty('Invalid date range.'):report.rows.map(a=>'<div class="loan-report-row"><button class="ghost loan-report-name" data-action="view-loan" data-id="'+esc(a.id)+'">'+esc(a.name)+' →</button><div class="loan-report-values"><span><small>Receivable</small><b class="gold">'+esc(money(a.receivable))+'</b></span><span><small>Payable</small><b>'+esc(money(a.payable))+'</b></span></div>'+((a.excessReceived||a.excessPaid)?'<p class="muted loan-report-warning">Unmatched repayment: '+(a.excessReceived?esc(money(a.excessReceived))+' received':'')+(a.excessReceived&&a.excessPaid?' · ':'')+(a.excessPaid?esc(money(a.excessPaid))+' paid':'')+'. Check this account.</p>':'')+'</div>').join('')||empty('No loan accounts yet.');
}
function loanReportCSV(report){
 const cell=x=>{let v=String(x??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
 const keys=['lent','borrowed','collected','repaid','receivable','payable','excessReceived','excessPaid'];
 const row=(name,a)=>[name,report.from||'All earlier dates',report.to||'All dates',...keys.map(k=>(a[k]/100).toFixed(2))];
 const lines=[['Loan account','Period from','Period to / balance as of','Lent INR','Borrowed INR','Repayment received INR','Repayment paid INR','Outstanding receivable INR','Outstanding payable INR','Unmatched repayment received INR','Unmatched repayment paid INR'],...report.rows.map(a=>row(a.name,a)),row('TOTAL',report.totals)];
 return new Blob(['\ufeff'+lines.map(l=>l.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
}
function renderReports(){const r=reportRows(),t=totals(r);$('reportMetrics').innerHTML=[metric('Sales billed',money(t.sales)),metric('Cash received',money(t.paid),'green'),metric('Expenses',money(t.expense)),metric('Net cash',money(t.paid-t.expense),t.paid>=t.expense?'green':'gold'),metric('Videos delivered',t.videos),metric('Posters / designs delivered',t.designs)].join('');$('reportChart').innerHTML=cashChart(r);$('reportRows').innerHTML=state.customers.map(c=>{let z=totals(r.filter(e=>e.customer_id===c.id)),b=balance(totals(active(ledger(c.id))));return '<div class="row"><div><b>'+esc(c.name)+'</b><small>'+z.videos+' videos · Billed '+esc(money(z.sales))+' · Received '+esc(money(z.paid))+'</small></div><div class="amount">'+esc(money(b))+'<small>All-time balance</small></div></div>'}).join('')||empty('No customer records yet.');renderLoanReport()}
function render(){renderHome();renderCustomers();renderEntries();renderReports();renderSchedule();renderLoans();$('profileName').textContent=(state.profile?.name||'STUDIO FINANCE').toUpperCase();$('membersPanel').hidden=!state.profile?.owner;$('adminShortcut').hidden=!state.profile?.owner;$('signedInAs').textContent=state.profile?.name+' · '+state.profile?.email;if(current==='detail')renderDetail();if(current==='loan-detail'){document.querySelectorAll('.view').forEach(e=>e.hidden=e.id!=='view-loan-detail');renderLoanDetail()}}
function show(v){if(!['home','customers','detail','entries','reports','settings','schedule','loans','loan-detail'].includes(v))return;current=v;document.querySelectorAll('.view').forEach(e=>e.hidden=e.id!=='view-'+v);document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===(['detail','loans','loan-detail'].includes(v)?'customers':v==='reports'?'home':v)));if(v==='home')setOverviewTab(overviewSelection);if(v==='schedule')renderSchedule();if(v==='detail')renderDetail();if(v==='loan-detail')renderLoanDetail();if(v==='settings'&&state.profile?.owner)void renderMembers();window.scrollTo(0,0)}
const scheduleStatuses={planned:'Planned',completed:'Completed',cancelled:'Cancelled'};
// Use the same India-local date and planned status as Schedule → Upcoming.
let overviewSelection='finance';
const overviewTabs=Array.from(document.querySelectorAll('[data-overview-tab]'));
function setOverviewTab(name,focus=false){
 if(!['finance','schedule','videos'].includes(name))return;
 overviewSelection=name;
 for(const tab of overviewTabs){const selected=tab.dataset.overviewTab===name;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;$(tab.getAttribute('aria-controls')).hidden=!selected;if(selected&&focus)tab.focus()}
 if(name==='schedule')renderUpcomingSchedule();
}
for(const tab of overviewTabs){
 tab.onclick=()=>setOverviewTab(tab.dataset.overviewTab);
 tab.onkeydown=e=>{const i=overviewTabs.indexOf(tab),next=e.key==='ArrowRight'?(i+1)%overviewTabs.length:e.key==='ArrowLeft'?(i+overviewTabs.length-1)%overviewTabs.length:e.key==='Home'?0:e.key==='End'?overviewTabs.length-1:-1;if(next<0)return;e.preventDefault();setOverviewTab(overviewTabs[next].dataset.overviewTab,true)};
}
function renderOverviewVideos(){
 const delivered=active(state.entries).filter(e=>e.kind==='sale'),videos=delivered.filter(e=>e.service==='video'),quantity=rows=>rows.reduce((n,e)=>n+e.qty,0);
 const total=quantity(videos),posters=quantity(delivered.filter(e=>e.service==='design'));
 $('overviewVideoMetrics').innerHTML=metric('Videos delivered',total)+metric('Poster / designs delivered',posters);
 const group=(key,name)=>'<div class="video-total-row"><span>'+esc(name)+'</span><strong>'+esc(quantity(videos.filter(key)))+'</strong></div>';
 $('overviewVideoTypes').innerHTML=Object.entries(workTypes).map(([key,name])=>group(e=>e.work_type===key,name)).join('')+group(e=>!workTypes[e.work_type],'Not specified');
 const customers=new Map();for(const e of videos){const id=e.customer_id||'';customers.set(id,(customers.get(id)||0)+e.qty)}
 $('overviewVideoCustomers').innerHTML=[...customers].sort((a,b)=>b[1]-a[1]).map(([id,n])=>'<div class="video-total-row"><span>'+esc(customer(id)?.name||'Other')+'</span><strong>'+esc(n)+'</strong></div>').join('')||empty('No video deliveries yet.');
 $('overviewVideoRecent').innerHTML=order(videos).slice(0,8).map(e=>'<div class="row"><div><b>'+esc(e.title)+'</b><small>'+esc(e.date)+' · '+esc(customer(e.customer_id)?.name||'Other')+(workTypes[e.work_type]?' · '+esc(workTypes[e.work_type]):'')+'</small></div><strong class="video-delivered-count">'+esc(e.qty)+' '+(e.qty===1?'video':'videos')+'</strong></div>').join('')||empty('No video deliveries recorded.');
}
function upcomingSchedules(items,today=iso()){
 return [...items].filter(s=>s.status==='planned'&&s.date>=today).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'99:99').localeCompare(b.time||'99:99')||a.title.localeCompare(b.title));
}
function renderUpcomingSchedule(){
 const today=iso(),all=upcomingSchedules(state.schedules||[],today),todayCount=all.filter(s=>s.date===today).length,shown=all;
 $('upcomingScheduleSummary').textContent=all.length?(todayCount?todayCount+' today · ':'')+all.length+' upcoming':'Nothing scheduled yet';
 $('upcomingScheduleList').innerHTML=shown.length?shown.map(s=>{
  const label=s.date===today?'Today':new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:s.date.slice(0,4)!==today.slice(0,4)?'numeric':undefined,timeZone:'UTC'}).format(new Date(s.date+'T12:00:00Z'));
  const context=[customer(s.customer_id)?.name||s.contact_name||'Other / no customer',s.location].filter(Boolean).join(' · ');
  return '<div class="upcoming-card'+(s.date===today?' today':'')+'"><button type="button" class="upcoming-item" data-action="edit-schedule" data-id="'+esc(s.id)+'"><span class="upcoming-when"><b>'+esc(label)+'</b><small>'+esc(s.time||'No time')+'</small></span><span class="upcoming-event"><strong>'+esc(s.title)+'</strong><small>'+esc(context)+'</small></span><span class="upcoming-chevron" aria-hidden="true">›</span></button>'+calendarButton(s)+'</div>';
 }).join(''):empty('Add your next shoot, edit or meeting to stay on track.');
}
$('overviewViewSchedule').onclick=()=>{clearCalendarDate(false);$('scheduleCustomer').value='';$('scheduleFilter').value='upcoming';renderSchedule();show('schedule')};
$('overviewAddSchedule').onclick=()=>{clearCalendarDate(false);$('scheduleCustomer').value='';scheduleForm()};


// RFC 5545: escape text, fold each logical line at UTF-8 octet boundaries.
function calendarText(value){
 return String(value??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g,'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
}
function foldCalendarLine(line){
 const encoder=new TextEncoder();let result='',width=0;
 for(const char of line){const n=encoder.encode(char).length;if(width+n>75){result+='\r\n ';width=1}result+=char;width+=n}
 return result;
}
function calendarStamp(date){return date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z')}
function scheduleICS(schedule,contactName='',now=new Date()){
 // Ledger stores date and optional HH:mm (no end time), in India local time.
 const id=String(schedule.id),date=String(schedule.date),time=String(schedule.time||'');
 if(!/^[A-Za-z0-9_-]{1,100}$/.test(id)||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid schedule.');
 const day=new Date(date+'T00:00:00Z');
 if(!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==date)throw Error('Invalid schedule date.');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//VapourLedger//Schedule//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:schedule-'+id+'@vapourledger.m-sinu2005-3.workers.dev','DTSTAMP:'+calendarStamp(now)];
 if(time){
  if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Invalid schedule time.');
  // Explicit offset (IST +05:30) then UTC works across Calendar devices and zones.
  const start=new Date(date+'T'+time+':00+05:30');
  lines.push('DTSTART:'+calendarStamp(start),'DTEND:'+calendarStamp(new Date(start.getTime()+3600000)));
 }else{
  const next=new Date(day.getTime()+86400000);
  lines.push('DTSTART;VALUE=DATE:'+date.replace(/-/g,''),'DTEND;VALUE=DATE:'+next.toISOString().slice(0,10).replace(/-/g,''));
 }
 lines.push('SUMMARY:'+calendarText(schedule.title||'Scheduled work'),'CLASS:PRIVATE','STATUS:TENTATIVE');
 // Only the visible contact name and location are exported, never phone/email,
 // hidden notes, invoices, account details, login tokens, or other records.
 if(contactName)lines.push('DESCRIPTION:'+calendarText(contactName));
 if(schedule.location)lines.push('LOCATION:'+calendarText(schedule.location));
 lines.push('END:VEVENT','END:VCALENDAR');
 return lines.map(foldCalendarLine).join('\r\n')+'\r\n';
}
function calendarButton(schedule){
 return schedule.status==='planned'?'<button type="button" class="ghost calendar-action" data-action="calendar-schedule" data-id="'+esc(schedule.id)+'" aria-label="Calendar: '+esc(schedule.title)+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5"/></svg><span>Calendar</span></button>':'';
}
async function exportScheduleCalendar(id){
 const s=state.schedules.find(item=>item.id===id&&item.status==='planned');
 if(!s){notify('This schedule is no longer planned.');return}
 try{
  const data=scheduleICS(s,customer(s.customer_id)?.name||s.contact_name||'');
  const file=new File([data],'VapourLedger-'+s.date+'-'+safeName(s.title||'schedule')+'.ics',{type:'text/calendar;charset=utf-8'});
  const payload={files:[file]};
  let supportsShare=false;try{supportsShare=typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare(payload)}catch{}
  if(supportsShare){
   try{await navigator.share(payload);notify('Calendar file ready. Review and save in Calendar.');return}catch(error){if(error?.name==='AbortError')return}
  }
  download(file,file.name,60000);notify('Calendar file downloaded. Open it to review and save.');
 }catch(error){notify(error.message||'Calendar file could not be created.')}
}

// Work calendar is a read-only local projection of this authenticated workspace's
// existing schedules. Dates are local India dates; UTC only simplifies day math.
let calendarMonth=iso().slice(0,7),selectedCalendarDate='',calendarFocus='',calendarPreviousFilters=null;
const calendarDateLabel=date=>new Intl.DateTimeFormat('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
function resetScheduleCalendar(){
 calendarMonth=iso().slice(0,7);selectedCalendarDate='';calendarFocus='';calendarPreviousFilters=null;
 $('calendarSelection').hidden=true;
 $('scheduleFilter').value='upcoming';$('scheduleCustomer').value='';
}
function clearCalendarDate(restore=true){
 if(restore&&calendarPreviousFilters){$('scheduleCustomer').value=calendarPreviousFilters.customer;$('scheduleFilter').value=calendarPreviousFilters.status}
 selectedCalendarDate='';calendarPreviousFilters=null;
 $('calendarSelection').hidden=true;
}
function chooseCalendarDate(date){
 if(!selectedCalendarDate)calendarPreviousFilters={customer:$('scheduleCustomer').value,status:$('scheduleFilter').value};
 selectedCalendarDate=date;calendarMonth=date.slice(0,7);calendarFocus=date;
 $('scheduleCustomer').value='';$('scheduleFilter').value='all';
 renderSchedule();
 $('scheduleCalendarDays').querySelector('[data-calendar-day="'+date+'"]')?.focus({preventScroll:true});
}
function shiftCalendarMonth(direction){
 const first=new Date(calendarMonth+'-01T12:00:00Z');first.setUTCMonth(first.getUTCMonth()+direction);
 const next=first.toISOString().slice(0,7);
 if(!/^\d{4}-\d{2}$/.test(next))return;
 if(selectedCalendarDate)clearCalendarDate();
 calendarMonth=next;calendarFocus='';
 renderSchedule();
}
function renderScheduleCalendar(items,visible){
 const today=iso(),first=new Date(calendarMonth+'-01T12:00:00Z'),monthStart=first.getUTCDay(),end=new Date(first);
 end.setUTCMonth(end.getUTCMonth()+1);end.setUTCDate(0);
 $('calendarMonthLabel').textContent=new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'}).format(first);
 const counts=new Map();
 for(const item of items){if(!['planned','completed'].includes(item.status)||!item.date.startsWith(calendarMonth+'-'))continue;const c=counts.get(item.date)||{planned:0,completed:0};c[item.status]++;counts.set(item.date,c)}
 const focus=(calendarFocus&&calendarFocus.startsWith(calendarMonth+'-')?calendarFocus:selectedCalendarDate&&selectedCalendarDate.startsWith(calendarMonth+'-')?selectedCalendarDate:today.startsWith(calendarMonth+'-')?today:calendarMonth+'-01');
 let html='<span class="calendar-blank" aria-hidden="true"></span>'.repeat(monthStart);
 for(let day=1;day<=end.getUTCDate();day++){
  const date=calendarMonth+'-'+String(day).padStart(2,'0'),c=counts.get(date)||{planned:0,completed:0},total=c.planned+c.completed;
  const label=calendarDateLabel(date)+(date===today?', today':'')+(total?', '+c.planned+' planned, '+c.completed+' completed':', no work');
  html+='<button type="button" class="calendar-day'+(total?' has-work':'')+(date===today?' is-today':'')+'" data-calendar-day="'+date+'" aria-label="'+esc(label)+'" aria-pressed="'+String(date===selectedCalendarDate)+'" '+(date===today?'aria-current="date" ':'')+'tabindex="'+(date===focus?'0':'-1')+'"><span>'+day+'</span><span class="calendar-markers" aria-hidden="true">'+(c.planned?'<i class="planned-marker"></i>':'')+(c.completed?'<i class="completed-marker"></i>':'')+(total?'<small>'+total+'</small>':'')+'</span></button>';
 }
 $('scheduleCalendarDays').innerHTML=html;
 $('calendarSelection').hidden=!selectedCalendarDate;
 if(selectedCalendarDate){$('calendarSelectedLabel').textContent=calendarDateLabel(selectedCalendarDate);$('calendarSelectedCount').textContent=visible.length+' '+(visible.length===1?'schedule':'schedules')}
 else{$('calendarSelectedLabel').textContent='';$('calendarSelectedCount').textContent=''}
}
$('calendarPrevious').onclick=()=>shiftCalendarMonth(-1);
$('calendarNext').onclick=()=>shiftCalendarMonth(1);
$('calendarToday').onclick=()=>chooseCalendarDate(iso());
$('calendarClear').onclick=()=>{clearCalendarDate();renderSchedule()};
$('scheduleCalendarDays').onclick=e=>{const day=e.target.closest('[data-calendar-day]');if(day)chooseCalendarDate(day.dataset.calendarDay)};
$('scheduleCalendarDays').onkeydown=e=>{
 const b=e.target.closest('[data-calendar-day]');if(!b)return;
 const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};if(!(e.key in offsets))return;
 e.preventDefault();const d=new Date(b.dataset.calendarDay+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offsets[e.key]);const date=d.toISOString().slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
 if(date.slice(0,7)!==calendarMonth){clearCalendarDate();calendarMonth=date.slice(0,7)}
 calendarFocus=date;renderSchedule();$('scheduleCalendarDays').querySelector('[data-calendar-day="'+date+'"]')?.focus({preventScroll:true});
};
function renderSchedule(){
 const r=state.schedules||[],sel=$('scheduleCustomer'),before=sel.value;
 sel.innerHTML='<option value="">All schedules</option><option value="__other">Other / no customer</option>'+state.customers.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('');
 sel.value=before==='__other'||state.customers.some(c=>c.id===before)?before:'';
 const filter=$('scheduleFilter').value,chosen=sel.value,visible=r.filter(x=>(!selectedCalendarDate||x.date===selectedCalendarDate)&&(!chosen||(chosen==='__other'?!x.customer_id:x.customer_id===chosen))&&(filter==='all'||filter==='upcoming'&&x.status==='planned'&&x.date>=iso()||filter===x.status)).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'99:99').localeCompare(b.time||'99:99')||a.title.localeCompare(b.title));
 renderScheduleCalendar(r,visible);
 $('scheduleList').innerHTML=visible.length?visible.map(x=>'<div class="row schedule-row"><div><b>'+esc(x.title)+'</b><small>'+esc(x.date)+(x.time?' · '+esc(x.time):'')+' · '+esc(customer(x.customer_id)?.name||x.contact_name||'Other')+'</small>'+(x.location?'<small>'+esc(x.location)+'</small>':'')+(x.note?'<small>'+esc(x.note)+'</small>':'')+'</div><div class="schedule-actions"><span class="schedule-status '+esc(x.status)+'">'+esc(scheduleStatuses[x.status])+'</span>'+calendarButton(x)+'<button class="ghost" data-action="edit-schedule" data-id="'+esc(x.id)+'">Edit</button><button class="ghost" data-action="delete-schedule" data-id="'+esc(x.id)+'">Delete</button></div></div>').join(''):empty(selectedCalendarDate?'No work matches this date and filters.':'No schedules here. Add a customer schedule to get started.');
}
function scheduleForm(existing=null,customerId=''){
 const x=existing||{},id=x.id||crypto.randomUUID(),newId=crypto.randomUUID(),chosen=x.customer_id||customerId||$('scheduleCustomer').value;
 const mode=existing?(x.customer_id?'customer':'other'):chosen&&chosen!=='__other'?'customer':'other';
 const options=state.customers.map(c=>'<option value="'+esc(c.id)+'" '+(chosen===c.id?'selected':'')+'>'+esc(c.name)+'</option>').join('');
 const status=Object.entries(scheduleStatuses).map(([k,v])=>'<option value="'+k+'" '+((x.status||'planned')===k?'selected':'')+'>'+v+'</option>').join('');
 openModal(existing?'Edit schedule':'New schedule','<label>Schedule for<select name="contact_mode" id="scheduleMode"><option value="customer" '+(mode==='customer'?'selected':'')+'>Existing customer</option><option value="new">New customer</option><option value="other" '+(mode==='other'?'selected':'')+'>Other / no customer</option></select></label><label id="scheduleExisting">Customer<select name="customer_id" id="scheduleCustomerPick"><option value="">Select a customer</option>'+options+'</select></label><div id="scheduleNew" class="inline-customer" hidden>'+field('Customer name','new_name','text','','maxlength="150"')+'<div class="pair">'+field('Phone','new_phone','tel','','maxlength="40"')+field('Email','new_email','email','','maxlength="150"')+'</div></div><div id="scheduleOther">'+field('Name (optional)','contact_name','text',x.contact_name,'maxlength="150" placeholder="Person or organization"')+'</div>'+field('Work / event','title','text',x.title,'required maxlength="150" placeholder="Shoot, edit, meeting…"')+'<div class="pair">'+field('Date','date','date',x.date||(current==='schedule'?selectedCalendarDate:'')||iso(),'required')+field('Time (optional)','time','time',x.time)+'</div>'+field('Location (optional)','location','text',x.location,'maxlength="200"')+'<label>Status<select name="status">'+status+'</select></label><label>Note (optional)<textarea name="note" maxlength="1000">'+esc(x.note)+'</textarea></label>',async f=>{const d=Object.fromEntries(f),m=d.contact_mode,c=m==='new'?newId:m==='customer'?d.customer_id:null;await api('schedules',{method:'POST',body:JSON.stringify({...d,id,customer_id:c,contact_name:m==='other'?d.contact_name||'':'',new_customer:m==='new'?{id:newId,name:d.new_name,phone:d.new_phone||'',email:d.new_email||'',notes:''}:undefined})});if(selectedCalendarDate&&current==='schedule'){selectedCalendarDate=d.date;calendarMonth=d.date.slice(0,7);calendarFocus=d.date}else{clearCalendarDate(false);calendarMonth=d.date.slice(0,7)}$('scheduleFilter').value='all';$('scheduleCustomer').value='';show('schedule');},existing?'Save changes':'Save schedule');
 const update=()=>{const m=$('scheduleMode').value;$('scheduleExisting').hidden=m!=='customer';$('scheduleCustomerPick').required=m==='customer';$('scheduleCustomerPick').disabled=m!=='customer';$('scheduleNew').hidden=m!=='new';$('scheduleNew').querySelectorAll('input').forEach(el=>{el.disabled=m!=='new';el.required=m==='new'&&el.name==='new_name'});$('scheduleOther').hidden=m!=='other';$('scheduleOther').querySelector('input').disabled=m!=='other'};
 $('scheduleMode').onchange=update;update()
}
$('scheduleCustomer').onchange=$('scheduleFilter').onchange=renderSchedule;
const loanKinds={lent:'Money lent',collected:'Repayment received',borrowed:'Money borrowed',repaid:'Repayment paid'};
const loanBy=id=>state.loanAccounts.find(a=>a.id===id);
const loanRows=id=>state.loanEntries.filter(r=>r.account_id===id&&!r.voided_at);
function loanTotals(r){const sum=k=>r.filter(x=>x.kind===k).reduce((a,x)=>a+x.amount,0);return {receivable:sum('lent')-sum('collected'),payable:sum('borrowed')-sum('repaid')}}
function renderLoans(){let r=state.loanEntries.filter(x=>!x.voided_at),t=loanTotals(r);$('loanMetrics').innerHTML=metric('Loan receivable',money(t.receivable),'gold')+metric('Loan payable',money(t.payable));$('loanList').innerHTML=state.loanAccounts.map(a=>{let t=loanTotals(loanRows(a.id));return '<button class="customer-card" data-action="view-loan" data-id="'+esc(a.id)+'"><div class="customer-avatar">'+esc(a.name.slice(0,2).toUpperCase())+'</div><h2>'+esc(a.name)+'</h2><p>'+esc(a.phone||'Loan account')+'</p><small>To receive</small><strong>'+esc(money(t.receivable))+'</strong><small>To repay '+esc(money(t.payable))+'</small></button>'}).join('')||empty('No loan accounts. Add someone you lend to or borrow from.')}
function renderLoanDetail(){const a=loanBy(selectedLoan);if(!a){show('loans');return}let r=loanRows(a.id),t=loanTotals(r);$('loanDetail').innerHTML='<button class="ghost" data-view="loans">← Loan accounts</button><div class="lead"><div><p class="eyebrow">LOAN ACCOUNT</p><h1>'+esc(a.name)+'</h1><p class="muted">'+esc(a.phone||'')+'</p></div><button class="pill" data-action="edit-loan">Edit</button></div>'+ (a.note?'<p class="muted">'+esc(a.note)+'</p>':'')+'<div class="metrics">'+metric('To receive',money(t.receivable),'gold')+metric('To repay',money(t.payable))+'</div><div class="detail-actions"><button class="primary" data-action="loan-entry">+ Transaction</button></div><article class="panel"><h2>Loan statement</h2>'+(r.length?r.map(x=>'<div class="row"><div><b>'+esc(loanKinds[x.kind])+'</b><small>'+esc(x.date)+'</small>'+(x.note?'<small>'+esc(x.note)+'</small>':'')+'</div><div class="entry-actions"><span class="amount">'+esc(money(x.amount))+'</span><button class="ghost" data-action="edit-loan-entry" data-id="'+esc(x.id)+'">Edit</button><button class="ghost" data-action="delete-loan-entry" data-id="'+esc(x.id)+'">Delete</button></div></div>').join(''):empty('No transactions yet.'))+'</article>'}
function loanForm(a=null){const id=a?.id||crypto.randomUUID();openModal(a?'Edit loan account':'New loan account',field('Name','name','text',a?.name,'required maxlength="150"')+field('Phone (optional)','phone','tel',a?.phone,'maxlength="40"')+'<label>Note (optional)<textarea name="note" maxlength="1000">'+esc(a?.note)+'</textarea></label>',async f=>{await api('loan-accounts',{method:'POST',body:JSON.stringify({...Object.fromEntries(f),id})});selectedLoan=id;current='loan-detail';},'Save')}
function loanEntryForm(x=null){const id=x?.id||crypto.randomUUID(),account=selectedLoan;openModal(x?'Edit transaction':'Loan transaction','<label>Type<select name="kind">'+Object.entries(loanKinds).map(([k,n])=>'<option value="'+k+'" '+(k===x?.kind?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+field('Date','date','date',x?.date||iso(),'required')+field('Amount (₹)','amount','number',x?x.amount/100:'','required min="0.01" step="0.01" inputmode="decimal"')+'<label>Note (optional)<textarea name="note" maxlength="1000">'+esc(x?.note)+'</textarea></label>',async f=>{const d=Object.fromEntries(f);await api('loan-entries',{method:'POST',body:JSON.stringify({...d,id,account_id:account,amount:Math.round(Number(d.amount)*100)})});},x?'Save changes':'Save')}
let members=[];
async function renderMembers(){try{const d=await api('members');members=d.members;$('memberList').innerHTML=members.map(m=>'<div class="row"><div><b>'+esc(m.name)+'</b><small>'+esc(m.email)+' · '+(m.active?(m.registered?'Active':'Awaiting sign-up'):'Disabled')+'</small></div><button class="ghost" data-action="toggle-member" data-id="'+esc(m.email)+'">'+(m.active?'Disable':'Enable')+'</button></div>').join('')||empty('No additional finance accounts yet.')}catch(e){notify(e.message)}}
function memberForm(){openModal('Add finance account',field('Name','name','text','','required maxlength="100"')+field('Email','email','email','','required maxlength="150"')+'<p class="muted">This grants access only to their private workspace. They can sign up or sign in with this email.</p>',async f=>{await api('members',{method:'POST',body:JSON.stringify({...Object.fromEntries(f),active:1})});await renderMembers()},'Approve account')}
$('signup').onclick=async()=>{const email=$('email').value.trim(),password=$('password').value;if(!email||password.length<8){$('loginError').textContent='Enter your approved email and a password of at least 8 characters.';return}if(!$('email').checkValidity())return;$('signup').disabled=true;try{const r=await fetch(SUPA+'/auth/v1/signup?redirect_to='+encodeURIComponent(APP_URL+'?verified=1'),{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({email,password}),cache:'no-store'});if(!r.ok)throw Error('Unable to create account. Check the email and password, or sign in if you already have an account.');$('loginError').textContent='Check your email to confirm the account, then sign in here.';$('password').value=''}catch(e){$('loginError').textContent=e.message}finally{$('signup').disabled=false}};
function field(label,name,type='text',value='',extra=''){return '<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>'}
function openModal(title,fields,action,label='Save',next=false){$('modalTitle').textContent=title;$('modalFields').innerHTML=fields;$('formError').textContent='';$('saveModal').textContent=label;$('saveNext').hidden=!next;modalAction=action;if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0}
function editCustomer(c){const v=c||{},customerId=c?.id||crypto.randomUUID();openModal(c?'Edit customer':'New customer',field('Customer name','name','text',v.name,'required maxlength="150"')+field('Phone','phone','tel',v.phone,'maxlength="40"')+field('Email','email','email',v.email,'maxlength="150"')+'<label>Notes<textarea name="notes" maxlength="1000">'+esc(v.notes)+'</textarea></label>',async f=>api('customers',{method:'POST',body:JSON.stringify({...Object.fromEntries(f),id:customerId})}))}
function entryForm(kind='sale',id='',edit=null,seed={}){
 const entryId=crypto.randomUUID(),newCustomerId=crypto.randomUUID(),v=edit||seed,chosen=edit?.customer_id||id||'',isEditing=Boolean(edit);
 const options=(values,selected)=>values.map(([k,n])=>'<option value="'+esc(k)+'" '+(k===selected?'selected':'')+'>'+esc(n)+'</option>').join('');
 const customerOptions='<option value="">Select a customer</option><option value="__new" '+(!state.customers.length?'selected':'')+'>+ New customer</option>'+options(state.customers.map(c=>[c.id,c.name]),chosen);
 const fields='<div class="pair"><label>Entry type<select name="kind" id="kind">'+options(Object.entries(kinds),kind)+'</select></label>'+field('Date','date','date',v.date||iso(),'required')+'</div>'+
 field('Matter (optional)','matter','text',v.matter,'maxlength="150" placeholder="School, Podcast, Wedding…"')+
 '<div id="customerField" class="customer-pick"><label>Customer<select name="customer_id" id="entryCustomer">'+customerOptions+'</select></label><button id="addEntryCustomer" type="button" class="pill">+ New customer</button></div>'+
 '<div id="inlineCustomer" class="inline-customer" hidden><h2>New customer details</h2>'+field('Customer name','new_name','text','','maxlength="150"')+'<div class="pair">'+field('Phone','new_phone','tel','','maxlength="40"')+field('Email','new_email','email','','maxlength="150"')+'</div><label>Customer notes (optional)<input name="new_notes" maxlength="1000"></label></div>'+
 '<label id="serviceField">Service<select name="service" id="entryService">'+options(Object.entries(services),v.service||'video')+'</select></label><div id="videoOptions" class="pair"><label>Video work type<select name="work_type" id="workType">'+options([['','Not specified'],...Object.entries(workTypes)],v.work_type||'')+'</select></label>'+field('Shoot date (optional)','shoot_date','date',v.shoot_date)+'</div>'+
 '<div class="pair"><label id="qtyField"><span id="qtyLabel">Quantity</span><input name="qty" id="qty" type="number" min="1" max="10000" step="1" value="'+esc(edit?.qty||1)+'" required></label><label><span id="rateLabel">Rate (₹)</span><input name="rate" id="rate" type="number" inputmode="decimal" min="0.01" max="10000000" step="0.01" required placeholder="0.00" value="'+esc(edit?edit.unit/100:'')+'"></label></div>'+
 '<label id="methodField">Payment method<select name="method">'+options([['','Select method (optional)'],...['UPI','Cash','Bank transfer','Card','Other'].map(x=>[x,x])],v.method||'')+'</select></label>'+
 field('Description (optional)','title','text',edit?.title,'maxlength="200" placeholder="What was delivered?"')+
 '<label>Note (optional)<textarea name="note" maxlength="1000" rows="2">'+esc(edit?.note)+'</textarea></label><p id="entryTotal" class="total-preview"></p>';
 openModal(isEditing?'Edit ledger entry':'New ledger entry',fields,async f=>{
  const d=Object.fromEntries(f),unit=Math.round(Number(d.rate)*100),isNew=d.kind!=='expense'&&d.customer_id==='__new',customerId=d.kind==='expense'?null:isNew?newCustomerId:d.customer_id;
  const new_customer=isNew?{id:newCustomerId,name:d.new_name,phone:d.new_phone,email:d.new_email,notes:d.new_notes}:undefined;
  await api(isEditing?'entries/'+edit.id+'/edit':'entries',{method:'POST',body:JSON.stringify({id:entryId,kind:d.kind,customer_id:customerId,new_customer,date:d.date,matter:d.matter,title:d.title,service:d.kind==='sale'?d.service:'',work_type:d.kind==='sale'&&d.service==='video'?d.work_type:'',shoot_date:d.kind==='sale'&&d.service==='video'?d.shoot_date:'',qty:d.kind==='sale'?Number(d.qty):1,unit,method:d.kind==='payment'||d.kind==='expense'?d.method:'',note:d.note})});
  return {kind:d.kind,id:customerId,seed:{date:d.date,matter:d.matter,service:d.service,method:d.method,work_type:d.work_type,shoot_date:d.shoot_date}};
 },isEditing?'Save changes':'Save',!isEditing);
 const update=()=>{const k=$('kind').value,isSale=k==='sale',isExpense=k==='expense',svc=$('entryService').value,isVideo=isSale&&svc==='video',isNew=!isExpense&&$('entryCustomer').value==='__new';$('customerField').hidden=isExpense;$('entryCustomer').required=!isExpense;$('addEntryCustomer').hidden=isExpense||isNew;$('inlineCustomer').hidden=!isNew;$('inlineCustomer').querySelectorAll('input,textarea').forEach(el=>{el.disabled=!isNew;el.required=isNew&&el.name==='new_name'});$('saveModal').textContent=isEditing?'Save changes':isNew?'Save customer & entry':'Save';$('serviceField').hidden=!isSale;$('videoOptions').hidden=!isVideo;$('videoOptions').querySelectorAll('input,select').forEach(el=>el.disabled=!isVideo);$('qtyLabel').textContent=svc==='video'?'Number of videos':svc==='design'?'Number of posters':'Quantity';$('qtyField').hidden=!isSale;$('qty').disabled=!isSale;$('methodField').hidden=k!=='expense'&&k!=='payment';$('rateLabel').textContent=isSale?(svc==='video'?'Per video (₹)':svc==='design'?'Per poster (₹)':'Rate (₹)'):'Amount (₹)';$('entryTotal').textContent='Total: '+money(Math.round(Number($('rate').value||0)*100)*(isSale?Number($('qty').value||1):1))};
 $('kind').onchange=update;$('entryService').onchange=update;$('entryCustomer').onchange=update;$('addEntryCustomer').onclick=()=>{$('entryCustomer').value='__new';update();$('inlineCustomer').querySelector('input').focus()};$('rate').oninput=update;$('qty').oninput=update;update()
}
let saving=false;$('modal').addEventListener('close',()=>{$('modalFields').querySelectorAll('input[type=password]').forEach(x=>x.value='')});
$('modalForm').onsubmit=async e=>{
 e.preventDefault();if(saving)return;saving=true;const next=e.submitter?.id==='saveNext',buttons=['saveModal','saveNext','cancelModal','closeModal'].map($);buttons.forEach(b=>b.disabled=true);$('formError').textContent='Saving…';
 try{const v=await modalAction(new FormData(e.target));$('modal').close();if(!session)return;try{await sync();notify('Saved to cloud');if(next&&v){entryForm(v.kind,v.id||'',null,v.seed);$('rate').focus()}}catch(err){notify('Saved. Refresh cloud data to update the screen.')}}catch(err){$('formError').textContent=err.message}finally{saving=false;buttons.forEach(b=>b.disabled=false)}
};
$('modal').addEventListener('cancel',e=>{if(saving)e.preventDefault()});
$('cancelModal').onclick=$('closeModal').onclick=()=>$('modal').close();
function download(b,name,revokeAfter=1000){const url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),revokeAfter)}
function safeName(s){return s.replace(/[^\p{L}\p{N}.-]+/gu,'-').slice(0,80)||'customer'}
function csv(rows){const cols=['date','customer','entry','service','work type','shoot date','matter','description','qty','unit INR','amount INR','method','note','status'];const cell=x=>{let v=String(x??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};const lines=[cols,...order(rows).map(e=>[e.date,customer(e.customer_id)?.name||'',kinds[e.kind],e.service,workTypes[e.work_type]||'',e.shoot_date||'',e.matter||'',e.title,e.qty,(e.unit/100).toFixed(2),(e.amount/100).toFixed(2),e.method,e.note,e.voided_at?(e.replaced_by?'Edited':'Deleted'):'Active'])];return new Blob(['\ufeff'+lines.map(l=>l.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})}
// The reference invoice layout uses white paper, navy text/table, and green accents.
// All invoice-editor changes are local draft choices, not ledger writes.
const invoiceMoney=p=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:p%100?2:0,maximumFractionDigits:2}).format(p/100);

let billDraft=null,billCounter=0,billRaf=0;
const documentModeNames={pending:'Pending Bill',invoice:'Invoice',receipt:'Payment Received receipt'};
const modeRows=(entries,mode)=>entries.filter(e=>mode==='receipt'?e.kind==='payment':mode==='invoice'?e.kind==='sale':['sale','opening','payment'].includes(e.kind));
const modeForEntry=e=>e.kind==='payment'?'receipt':e.kind==='opening'?'pending':'invoice';
function lineDescription(e){
 const title=[e.matter,e.title].filter(Boolean).join(' · ')||kinds[e.kind];
 if(e.kind==='sale')return title+' ('+e.qty+' '+(e.service==='video'?'Video'+(e.qty===1?'':'s'):e.service==='design'?'Poster'+(e.qty===1?'':'s'):'items')+' × '+invoiceMoney(e.unit)+')'+(e.work_type?' · '+(workTypes[e.work_type]||''):'')+' · '+waDate(e.date)+(e.shoot_date?' · Shoot '+e.shoot_date:'');
 return (e.kind==='payment'?'Payment received · ':'Opening due · ')+waDate(e.date)+' · '+title+(e.method?' · '+e.method:'');
}
function invoice(c,focusEntry=null){
 if(!c)return;
 const entries=order(active(ledger(c.id)).filter(e=>['sale','opening','payment'].includes(e.kind))).reverse();
 billDraft={customer:c.name,entries:focusEntry?[focusEntry]:entries,single:Boolean(focusEntry),mode:focusEntry?modeForEntry(focusEntry):'pending',lines:[]};
 $('billTypeSelectField').hidden=billDraft.single;$('billAutomaticType').hidden=!billDraft.single;
 $('billTo').value=c.name;$('billDate').value=iso();
 configureBillType(billDraft.mode);
 $('billDialog').showModal();scheduleBill();
}
function configureBillType(mode){
 if(!billDraft||!documentModeNames[mode])return;
 billDraft.mode=mode;
 const lines=modeRows(billDraft.entries,mode);
 billDraft.lines=lines.map(e=>({id:e.id,kind:e.kind,enabled:true,description:lineDescription(e),label:e.title||kinds[e.kind],detail:waDate(e.date)+' · '+(kinds[e.kind]||'')+(e.kind==='sale'?' · '+e.qty+' × '+invoiceMoney(e.unit):'')+(e.method?' · '+e.method:''),amount:e.amount/100,source:true}));
 billDraft.sourceCount=lines.length;
 $('billTypeSelect').value=mode;$('billType').textContent=documentModeNames[mode];
 const editable=mode==='invoice';$('billTo').readOnly=!editable;$('billTo').value=billDraft.customer;$('billToLabel').textContent=mode==='receipt'?'Received from':'Billed To';
 $('billPaidField').hidden=!editable;$('billPaid').value='0.00';
 $('billAdd').hidden=!editable;$('billCustom').value='';$('billCustomField').hidden=true;
 $('billLinesTitle').textContent=mode==='receipt'?'Recorded payments':mode==='pending'?'Charges & payments':'Bill line items';
 const video=lines.filter(e=>e.kind==='sale'&&e.service==='video'),types=new Set(video.map(e=>e.work_type).filter(Boolean));
 $('billService').disabled=!editable;$('billServiceField').hidden=!editable;
 $('billService').value=mode==='receipt'?'Payment Received':mode==='pending'?'Pending Balance':lines.some(e=>e.service==='design')&&!video.length?'Poster Design':types.size===1&&video.every(e=>e.work_type)?(types.has('edit_only')?'Video Editing':types.has('shoot_only')?'Video Production':'Video Production & Editing'):'Video Production & Editing';
 renderBillRows();scheduleBill();
}
$('billTypeSelect').onchange=()=>{if(!billDraft?.single)configureBillType($('billTypeSelect').value)};

function renderBillRows(){
 if(!billDraft)return;const readonly=billDraft.mode!=='invoice';
 $('billRows').classList.toggle('recorded',readonly);
 $('billRows').innerHTML=billDraft.lines.map((l,i)=>{
  const checkbox='<label class="bill-check"><input type="checkbox" data-included '+(l.enabled?'checked':'')+' aria-label="Include line '+(i+1)+'"></label>';
  if(readonly)return '<div class="bill-line recorded-line'+(l.kind==='payment'?' bill-payment-line':'')+'" data-line="'+esc(l.id)+'">'+checkbox+'<div class="recorded-description"><b>'+esc(l.label)+'</b><small>'+esc(l.detail)+'</small></div><strong class="recorded-amount">'+(billDraft.mode==='pending'&&l.kind==='payment'?'−':'')+esc(invoiceMoney(Math.round(Number(l.amount)*100)))+'</strong></div>';
  return '<div class="bill-line" data-line="'+esc(l.id)+'">'+checkbox+'<label><span class="sr-only">Description '+(i+1)+'</span><input data-description value="'+esc(l.description)+'" maxlength="200" placeholder="Description"></label><label><span class="sr-only">Amount '+(i+1)+'</span><input data-amount type="number" step="0.01" min="0" max="1000000000" inputmode="decimal" value="'+esc(l.amount)+'" aria-label="Amount '+(i+1)+'"></label><button type="button" class="ghost" data-bill-remove aria-label="Remove line '+(i+1)+'">×</button></div>';
 }).join('')||empty(billDraft.mode==='receipt'?'No recorded payments.':'No billable entries.');
}
function clearPendingPayments(l){
 if(billDraft.mode==='pending'&&l.kind!=='payment'){
  for(const row of billDraft.lines)if(row.kind==='payment')row.enabled=false;
  renderBillRows();
 }
}
$('billRows').oninput=e=>{
 if(!billDraft)return;const row=e.target.closest('[data-line]');if(!row)return;
 const l=billDraft.lines.find(x=>x.id===row.dataset.line);if(!l)return;
 if(e.target.matches('[data-included]')){
  l.enabled=e.target.checked;
  if(billDraft.mode==='pending')clearPendingPayments(l);
  // Do not carry a manual allocation from a previous invoice line selection.
  if(billDraft.mode==='invoice')$('billPaid').value='0.00';
 }else if(billDraft.mode==='invoice'){l.description=row.querySelector('[data-description]').value;l.amount=row.querySelector('[data-amount]').value;$('billPaid').value='0.00'}
 scheduleBill();
};
$('billRows').onclick=e=>{const b=e.target.closest('[data-bill-remove]');if(!b||billDraft?.mode!=='invoice')return;billDraft.lines=billDraft.lines.filter(x=>x.id!==b.closest('[data-line]').dataset.line);$('billPaid').value='0.00';renderBillRows();scheduleBill()};
$('billAdd').onclick=()=>{if(billDraft?.mode!=='invoice')return;billDraft.lines.push({id:'manual-'+(++billCounter),kind:'sale',description:'',amount:'',enabled:true,source:false});$('billPaid').value='0.00';renderBillRows();$('billRows').lastElementChild.querySelector('[data-description]').focus();scheduleBill()};
function selectBillLines(include){if(!billDraft)return;for(const l of billDraft.lines)l.enabled=include;if(billDraft.mode==='invoice')$('billPaid').value='0.00';renderBillRows();scheduleBill()}
$('billAll').onclick=()=>selectBillLines(true);$('billNone').onclick=()=>selectBillLines(false);
$('billPaid').oninput=scheduleBill;
$('billService').onchange=()=>{$('billCustomField').hidden=$('billService').value!=='Custom';scheduleBill()};
for(const id of ['billCustom','billTo','billDate'])$(id).oninput=scheduleBill;
function scheduleBill(){cancelAnimationFrame(billRaf);billRaf=requestAnimationFrame(renderBill)}
function billValues(){
 const mode=billDraft?.mode||'invoice',receipt=mode==='receipt',pending=mode==='pending',single=billDraft?.single;
 const lines=(billDraft?.lines||[]).filter(l=>l.enabled).map(l=>({kind:l.kind,description:l.description.trim(),amount:Math.round(Number(l.amount)*100),valid:l.amount!==''&&Number.isFinite(Number(l.amount))&&Number(l.amount)>=0&&Number(l.amount)<=1000000000}));
 const all=!single&&lines.length===billDraft?.sourceCount&&billDraft.lines.length===billDraft.sourceCount;
 const charges=lines.filter(l=>l.kind!=='payment'),payments=lines.filter(l=>l.kind==='payment');
 const subtotal=(receipt?payments:charges).reduce((a,l)=>a+l.amount,0),paid=receipt?subtotal:pending?payments.reduce((a,l)=>a+l.amount,0):Math.round(Number($('billPaid').value)*100),name=$('billTo').value.trim(),date=$('billDate').value,type=receipt?'Receipt':pending?'Pending Bill':'Invoice',service=($('billService').value==='Custom'?$('billCustom').value:$('billService').value).trim(),due=subtotal-paid;
 let error=(!name||!date||!service)?'Enter issued-to, issue date and service.':!lines.length?'Select at least one bill line.':lines.length>60?'Limit each JPEG to 60 lines.':lines.some(l=>!l.description||!l.valid)?'Complete the description and amount for each included line.':!Number.isSafeInteger(paid)||paid<0||!Number.isSafeInteger(subtotal)||(!receipt&&!pending&&($('billPaid').value===''||paid>subtotal))?'Enter a valid draft payment no higher than the invoice total.':pending&&(!charges.length||due<=0)?'No positive pending balance for these entries. Choose a receipt or invoice.':receipt&&paid<=0?'Select a recorded payment.':'';
 return {lines,paid,name,date,type,service,subtotal,due,error,receipt,pending,all,mode}
}
function renderBill(){
 if(!billDraft)return;const v=billValues();
 $('billTotals').textContent=v.receipt?'Payment received '+invoiceMoney(v.paid||0):'Subtotal '+invoiceMoney(v.subtotal||0)+' · '+(v.pending?'Received ':'Draft applied ')+invoiceMoney(v.paid||0)+' · '+(v.pending?(v.all?'Balance due ':'Selected balance '):'Invoice due ')+invoiceMoney(v.due||0);
 $('billStatus').textContent=v.error||(v.receipt?'Only the selected recorded payments are included.':v.pending?(v.all?'Full account balance, including recorded opening due and payments.':'Selected balance, not the full account due. Select only applicable payments.'):'Delivery items only. No historical payments are automatically applied. Draft changes do not alter ledger records.');
 $('billDownload').disabled=Boolean(v.error);
 if(v.error){$('billPreview').hidden=true;return}$('billPreview').hidden=false;drawBill(v,$('billPreview'))
}
// Exact Vapourwavers website mark geometry from assets/mark.svg (SHA256 6b6f85e9e044e5b129df2fc5c432f4c41d34796c7be75ce9b0a5c5f511913076).
 // Its single cream stroke is rendered in document ink for white paper. No external
 // image request, background tile, redraw, or gold Ledger app icon is involved.
const companyMarkPaths=["M12 22 45 3 Q50 0 55 3L88 22M8 49V75Q8 80 14 83L45 101Q50 104 55 101L86 83Q92 80 92 75V49","M2 26H9Q18 26 21 34L31 56 42 31Q50 20 58 31L68 55 79 33Q83 26 91 26H98L76 75Q69 85 60 75L54 61M48 50 38 74Q31 86 23 74Z","M8 30Q14 30 17 37L27 59Q31 67 36 57L45 38Q51 27 58 37L67 57Q70 64 74 54L83 36Q86 30 92 30L74 69Q68 79 63 69L56 55","M17 57Q27 78 39 59L47 42Q52 34 58 44L65 59Q70 69 78 57M25 71Q33 77 39 65L48 46Q54 36 59 51L64 62Q68 72 76 63"];
let companyMarkGeometry;
function drawCompanyBrand(ctx,x,y,subtitle=''){
 const markHeight=80,scale=markHeight/105;
 companyMarkGeometry??=companyMarkPaths.map(d=>new Path2D(d));
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.strokeStyle='#112c41';ctx.lineWidth=3.3;ctx.lineJoin='round';ctx.lineCap='butt';
 for(const path of companyMarkGeometry)ctx.stroke(path);ctx.restore();
 ctx.save();ctx.textAlign='left';ctx.fillStyle='#112c41';ctx.font='700 38px Arial, Helvetica, sans-serif';ctx.fillText('Vapourwavers',x+92,y+(subtitle?33:49),680);
 if(subtitle){ctx.fillStyle='#08796a';ctx.font='600 28px Arial, Helvetica, sans-serif';ctx.fillText(subtitle,x+92,y+73,700)}
 ctx.restore();
}
function drawBill(v,canvas){
 const w=1448,rowH=183,top=318,headerH=92,margin=90,footerH=202,footerY=Math.max(1150,top+headerH+v.lines.length*rowH+60),h=footerY+footerH+96;
 canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d'),ink='#112c41',green='#12b895',muted='#637886',line='#d7e1e4';
 const font=(size,weight=400)=>{ctx.font=weight+' '+size+'px Arial, Helvetica, sans-serif'};
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);drawCompanyBrand(ctx,margin,52,v.service);ctx.textAlign='left';
 ctx.fillStyle=ink;font(105,700);ctx.fillText(v.type,margin,228);const tw=ctx.measureText(v.type).width;ctx.fillStyle=green;ctx.beginPath();ctx.arc(margin+tw+14,219,10,0,Math.PI*2);ctx.fill();
 ctx.textAlign='right';ctx.fillStyle=muted;font(23,700);ctx.fillText(v.receipt?'RECEIVED FROM':'BILLED TO',w-margin,89);ctx.fillStyle=ink;font(42,700);ctx.fillText(v.name,w-margin,135,410);ctx.fillStyle=muted;font(22,700);ctx.fillText('ISSUE DATE',w-margin,188);ctx.fillStyle=ink;font(32,500);ctx.fillText(new Date(v.date+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),w-margin,228);
 ctx.fillStyle=ink;ctx.fillRect(margin,top,w-2*margin,headerH);ctx.fillStyle='#fff';font(24,700);ctx.textAlign='left';ctx.fillText('NO.',125,top+55);ctx.fillText('DESCRIPTION',236,top+55);ctx.textAlign='right';ctx.fillText('AMOUNT',w-125,top+55);
 v.lines.forEach((l,i)=>{const y=top+headerH+i*rowH,mid=y+rowH/2+14;ctx.textAlign='left';ctx.fillStyle=muted;font(32,400);ctx.fillText(String(i+1).padStart(2,'0'),125,mid);ctx.fillStyle=ink;font(39,400);const words=l.description.split(/\s+/),wrapped=[];let current='';for(const word of words){if(current&&ctx.measureText(current+' '+word).width>860){wrapped.push(current);current=word}else current+=(current?' ':'')+word}if(current)wrapped.push(current);if(wrapped.length>3)wrapped.splice(2,wrapped.length-2,wrapped.slice(2).join(' '));wrapped.forEach((line,j)=>ctx.fillText(line,236,mid+(j-(wrapped.length-1)/2)*43,870));font(39,700);ctx.textAlign='right';ctx.fillText((v.pending&&l.kind==='payment'?'-':'')+invoiceMoney(l.amount),w-125,mid);ctx.strokeStyle=line;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(margin,y+rowH);ctx.lineTo(w-margin,y+rowH);ctx.stroke()});

 ctx.fillStyle=ink;ctx.fillRect(margin,footerY,w-2*margin,footerH);ctx.fillStyle='#46e2b3';ctx.fillRect(margin,footerY,w-2*margin,7);ctx.textAlign='left';ctx.fillStyle='#fff';font(26,700);
 ctx.fillText(v.receipt?'RECORDED PAYMENTS':v.pending?'TOTAL CHARGES':'INVOICE SUBTOTAL',125,footerY+54);
 ctx.textAlign='right';font(32,700);ctx.fillText(v.receipt?String(v.lines.length):invoiceMoney(v.subtotal),w-125,footerY+52);
 if(!v.receipt){ctx.textAlign='left';font(25,700);ctx.fillText(v.pending?'PAYMENTS RECEIVED':'DRAFT PAYMENT APPLIED',125,footerY+96);ctx.textAlign='right';font(32,700);ctx.fillText((v.paid>0?'-':'')+invoiceMoney(v.paid),w-125,footerY+96)}
 ctx.strokeStyle='#4f697b';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(125,footerY+113);ctx.lineTo(w-125,footerY+113);ctx.stroke();
 ctx.fillStyle='#46e2b3';ctx.textAlign='left';font(28,700);ctx.fillText(v.receipt?'PAYMENT RECEIVED':v.pending?(v.all?'OUTSTANDING':'SELECTED BALANCE'):'AMOUNT DUE ON INVOICE',125,footerY+165);ctx.textAlign='right';ctx.fillStyle='#fff';font(62,700);ctx.fillText(invoiceMoney(v.receipt?v.paid:v.due),w-125,footerY+173);

}
$('billDownload').onclick=()=>{const v=billValues();if(v.error){renderBill();return}drawBill(v,$('billPreview'));$('billPreview').toBlob(b=>{if(b)download(b,'Vapourwavers-'+safeName(v.name)+'-'+safeName(v.type)+'-'+v.date+'.jpg')},'image/jpeg',.98)};
$('billClose').onclick=()=>$('billDialog').close();
$('billDialog').addEventListener('close',()=>{billDraft=null;cancelAnimationFrame(billRaf);$('billRows').replaceChildren();$('billTo').value='';$('billPaid').value='';$('billCustom').value='';$('billTotals').textContent='';$('billPreview').width=1});
// WhatsApp bill drafts are calculated locally; nothing is sent until the user presses Send in WhatsApp.
let waDraft=null,waText='';
const waSafe=v=>String(v??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/[*_`~]/g,c=>({'*':'＊','_':'＿','`':'｀','~':'～'}[c])).replace(/\s+/g,' ').trim();
const waDate=v=>new Date(v+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
function waPhone(input){
 const raw=String(input??'').trim();if(!raw||!/^\+?[\d\s().-]+$/.test(raw))return '';
 let number=raw.replace(/\D/g,'');if(raw.startsWith('+'))return /^[1-9]\d{7,14}$/.test(number)?number:'';
 if(number.startsWith('00'))number=number.slice(2);
 else if(/^0[6-9]\d{9}$/.test(number))number='91'+number.slice(1);
 else if(/^[6-9]\d{9}$/.test(number))number='91'+number;
 else if(number.length<=10)return '';
 return /^[1-9]\d{7,14}$/.test(number)?number:''
}

function waBill(c){
 if(!c)return;
 const entries=order(active(ledger(c.id)).filter(e=>['sale','opening','payment'].includes(e.kind))).reverse();
 waDraft={id:c.id,sourceEntries:entries,mode:'pending',ids:new Set(),entries:[]};
 $('waCustomer').textContent=c.name;$('waPhone').textContent=waPhone(c.phone)?'+'+waPhone(c.phone):c.phone||'No WhatsApp number saved';
 configureWaType('pending');$('waDialog').showModal();renderWa();
}
function configureWaType(mode){
 if(!waDraft||!documentModeNames[mode])return;
 waDraft.mode=mode;waDraft.entries=modeRows(waDraft.sourceEntries,mode);waDraft.ids=new Set(waDraft.entries.map(e=>e.id));$('waType').value=mode;
 $('waEntries').innerHTML=waDraft.entries.length?waDraft.entries.map(e=>'<label class="wa-entry"><input type="checkbox" data-wa-entry="'+esc(e.id)+'" checked><span><b>'+esc(e.title)+'</b><small>'+esc(waDate(e.date))+' · '+esc(kinds[e.kind])+(e.kind==='sale'?' · '+esc(e.qty)+' × '+esc(invoiceMoney(e.unit)):'')+'</small></span><strong class="'+(e.kind==='payment'?'green':'')+'">'+esc(invoiceMoney(e.amount))+'</strong></label>').join(''):empty(mode==='receipt'?'No recorded payments.':'No billable entries.');
 renderWa();
}
$('waType').onchange=()=>configureWaType($('waType').value);
function waDocument(c,entries,all,mode){
 const t=totals(entries),charges=entries.filter(e=>e.kind!=='payment'),payments=entries.filter(e=>e.kind==='payment'),receipt=mode==='receipt',pending=mode==='pending';
 if(!entries.length)return null;
 if(pending&&(!charges.length||balance(t)<=0))return null;
 if(receipt&&t.paid<=0)return null;
 const v=[];const add=(s,format='')=>v.push({s,format});const blank=()=>add('');
 add('VAPOURWAVERS','bold');add(receipt?'PAYMENT RECEIVED':pending?'PENDING BILL':'INVOICE','italic');blank();
 add('Customer: '+waSafe(c.name),'quote');add('Date: '+waDate(iso()),'quote');if(!all)add(pending?'Selected entries only, not full account balance':'Selected entries only','italic');blank();
 charges.forEach((e,i)=>{const label=[waSafe(e.matter),waSafe(e.title)].filter(Boolean).join(' · ');add(String(i+1).padStart(2,'0')+'. '+label,'bold');
 if(e.kind==='sale'){let type=e.service==='video'?(workTypes[e.work_type]||'Video'):services[e.service]||'Other';add(waDate(e.date)+' · '+type,'italic');add(e.qty+' × '+invoiceMoney(e.unit)+' = '+invoiceMoney(e.amount));if(e.shoot_date)add('Shoot: '+waDate(e.shoot_date),'italic')}
 else {add(waDate(e.date)+' · Opening due','italic');add(invoiceMoney(e.amount))}
 blank()});
 if(payments.length){if(!receipt)add('PAYMENTS RECEIVED','italic');payments.forEach(e=>{add(waDate(e.date)+' · '+waSafe(e.title)+(e.method?' · '+waSafe(e.method):'')+' — '+invoiceMoney(e.amount))});blank()}
 if(receipt)add('Total received: '+invoiceMoney(t.paid),'bold');
 else if(pending){add('Subtotal: '+invoiceMoney(t.sales+t.opening),'bold');add('Payment received: '+invoiceMoney(t.paid));add((all?'Balance due: ':'Selected balance: ')+invoiceMoney(balance(t)),'bold')}
 else add('Invoice total: '+invoiceMoney(t.sales),'bold');
 blank();add('Thank you!','italic');
 const plain=v.map(({s,format})=>format==='bold'?'*'+s+'*':format==='italic'?'_'+s+'_':format==='quote'?'> '+s:s).join('\n');
 const preview=v.map(({s,format})=>s?format==='bold'?'<strong>'+esc(s)+'</strong>':format==='italic'?'<em>'+esc(s)+'</em>':format==='quote'?'<span class="wa-quote">'+esc(s)+'</span>':esc(s):'').join('\n');
 return {plain,preview}
}
function renderWa(){
 if(!waDraft)return;const c=customer(waDraft.id);if(!c){$('waDialog').close();return}
 const entries=waDraft.entries.filter(e=>waDraft.ids.has(e.id)),all=entries.length===waDraft.entries.length,phone=waPhone(c.phone),d=waDocument(c,entries,all,waDraft.mode);
 const emptyMessage=!entries.length?'Select at least one entry.':waDraft.mode==='pending'?'No positive pending balance for these entries. Choose a receipt or invoice.':'Select a recorded payment.';
 waText=d?.plain||'';$('waRaw').value=waText;$('waPreview').innerHTML=d?.preview||esc(emptyMessage);
 $('waCount').textContent=entries.length+' of '+waDraft.entries.length+' selected';
 const href=d&&phone?'https://wa.me/'+phone+'?text='+encodeURIComponent(waText):'';
 $('waSend').disabled=!href||href.length>8000;$('waCopy').disabled=!waText;
 $('waStatus').textContent=!d?emptyMessage:!phone?'Add a valid WhatsApp number in Edit customer. You can still copy the bill.':href.length>8000?'Message is too long for a WhatsApp link. Select fewer items or copy the bill.':waDraft.mode==='pending'&&!all?'Selected balance only. Include just the payments that apply.':'Review the bill before opening WhatsApp. No message is sent automatically.';
}
$('waEntries').onchange=e=>{
 if(!waDraft||!e.target.matches('[data-wa-entry]'))return;const id=e.target.dataset.waEntry;
 if(e.target.checked)waDraft.ids.add(id);else waDraft.ids.delete(id);
 if(waDraft.mode==='pending'&&waDraft.entries.find(x=>x.id===id)?.kind!=='payment'){
  for(const p of waDraft.entries.filter(x=>x.kind==='payment'))waDraft.ids.delete(p.id);
  $('waEntries').querySelectorAll('[data-wa-entry]').forEach(x=>x.checked=waDraft.ids.has(x.dataset.waEntry));
 }
 renderWa();
};
function waSelectAll(include){if(!waDraft)return;waDraft.ids=new Set(include?waDraft.entries.map(e=>e.id):[]);$('waEntries').querySelectorAll('[data-wa-entry]').forEach(x=>x.checked=include);renderWa()}
$('waAll').onclick=()=>waSelectAll(true);$('waNone').onclick=()=>waSelectAll(false);
$('waCopy').onclick=async()=>{if(!waText)return;try{await navigator.clipboard.writeText(waText);$('waStatus').textContent='Bill copied.'}catch{const field=$('waRaw');field.hidden=false;field.value=waText;field.select();$('waStatus').textContent='Select and copy the bill text.'}};
$('waSend').onclick=()=>{if(!waDraft||!waText)return;const phone=waPhone(customer(waDraft.id)?.phone),url='https://wa.me/'+phone+'?text='+encodeURIComponent(waText);if(phone&&url.length<=8000)window.open(url,'_blank','noopener,noreferrer')};
$('waClose').onclick=()=>$('waDialog').close();
$('waDialog').addEventListener('close',()=>{waDraft=null;waText='';$('waEntries').replaceChildren();$('waPreview').replaceChildren();$('waCustomer').textContent='';$('waPhone').textContent='';$('waRaw').value='';$('waRaw').hidden=true;$('waStatus').textContent=''});


// Quotations are independent local drafts, never ledger entries or payment claims.
const quoteServices={shoot_edit:'Video Shoot + Edit',edit_only:'Video Editing',shoot_only:'Video Shooting',design:'Poster Design',custom:'Other / custom'};
let quoteDraft=null,quoteCounter=0,quoteRaf=0,quoteText='';
const freshQuoteLine=()=>({id:'q'+(++quoteCounter),service:'shoot_edit',custom:'',qty:'1',rate:''});
function resetQuote(){
 quoteDraft=null;quoteText='';cancelAnimationFrame(quoteRaf);
 for(const id of ['quoteName','quotePhone','quoteDate','quoteUntil','quoteNote','quoteRaw'])$(id).value='';
 $('quoteRaw').hidden=true;$('quoteLines').replaceChildren();$('quoteWaPreview').replaceChildren();$('quoteTotal').textContent='';$('quoteStatus').textContent='';$('quotePreview').width=1;
 $('quoteDownload').disabled=$('quoteCopy').disabled=$('quoteSend').disabled=true;
}
function quoteDatePlus(date,days){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}
function openQuotation(c=null){
 resetQuote();quoteDraft={lines:[freshQuoteLine()]};
 $('quoteName').value=c?.name||'';$('quotePhone').value=c?.phone||'';$('quoteDate').value=iso();$('quoteUntil').value=quoteDatePlus(iso(),14);
 setQuotePreview('jpeg');renderQuoteLines();$('quoteDialog').showModal();$('quoteDialog').scrollTop=0;scheduleQuote();
}
function renderQuoteLines(){
 if(!quoteDraft)return;
 $('quoteLines').innerHTML=quoteDraft.lines.map((l,i)=>'<article class="quote-line" data-quote-line="'+esc(l.id)+'"><div class="quote-line-head"><small>Service '+(i+1)+'</small><button type="button" class="ghost" data-remove-quote aria-label="Remove service '+(i+1)+'" '+(quoteDraft.lines.length===1?'disabled':'')+'>Remove</button></div><label>Service<select data-field="service">'+Object.entries(quoteServices).map(([key,name])=>'<option value="'+key+'" '+(l.service===key?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label><label class="quote-custom" '+(l.service==='custom'?'':'hidden')+'>Custom service<input data-field="custom" maxlength="100" value="'+esc(l.custom)+'" placeholder="Service name"></label><div class="pair"><label>Quantity<input type="number" min="1" max="9999" step="1" inputmode="numeric" data-field="qty" value="'+esc(l.qty)+'"></label><label>Rate per unit (₹)<input type="text" inputmode="decimal" maxlength="14" data-field="rate" value="'+esc(l.rate)+'" placeholder="0.00"></label></div><p class="quote-line-total" data-quote-total></p></article>').join('');
 $('quoteAdd').disabled=quoteDraft.lines.length>=20;
}
function quotePaise(input){
 const raw=String(input).trim();if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw))return null;
 const [whole,dec='']=raw.split('.'),n=Number(whole||'0')*100+Number(dec.padEnd(2,'0')||'0');
 return Number.isSafeInteger(n)&&n>=0&&n<=100000000000?n:null;
}
function quoteValidDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value}
function quoteValues(){
 const name=$('quoteName').value.trim(),phone=waPhone($('quotePhone').value),date=$('quoteDate').value,until=$('quoteUntil').value,note=$('quoteNote').value.trim();
 const lines=(quoteDraft?.lines||[]).map(l=>{
  const qty=Number(l.qty),rate=quotePaise(l.rate),service=l.service==='custom'?l.custom.trim():quoteServices[l.service],valid=Boolean(service)&&/^\d+$/.test(String(l.qty))&&Number.isSafeInteger(qty)&&qty>=1&&qty<=9999&&rate!==null&&Number.isSafeInteger(qty*rate);
  return {id:l.id,key:l.service,service,qty,rate,amount:valid?qty*rate:0,valid};
 });
 const total=lines.reduce((n,l)=>n+l.amount,0);
 const error=!name?'Enter a customer or prospect name.':!quoteValidDate(date)||!quoteValidDate(until)||until<date?'Choose a valid issue date and validity date.':!lines.length||lines.some(l=>!l.valid)?'Choose each service, positive whole quantity and a valid rate (up to 2 decimals).':!Number.isSafeInteger(total)?'Quotation total is too large.':'';
 return {name,phone,date,until,note,lines,total,error};
}
$('quoteLines').oninput=e=>{
 if(!quoteDraft)return;const row=e.target.closest('[data-quote-line]'),key=e.target.dataset.field;if(!row||!key)return;
 const l=quoteDraft.lines.find(x=>x.id===row.dataset.quoteLine);if(!l)return;l[key]=e.target.value;
 if(key==='service')row.querySelector('.quote-custom').hidden=l.service!=='custom';
 scheduleQuote();
};
$('quoteLines').onclick=e=>{const b=e.target.closest('[data-remove-quote]');if(!b||!quoteDraft||quoteDraft.lines.length===1)return;quoteDraft.lines=quoteDraft.lines.filter(l=>l.id!==b.closest('[data-quote-line]').dataset.quoteLine);renderQuoteLines();scheduleQuote()};
$('quoteAdd').onclick=()=>{if(!quoteDraft||quoteDraft.lines.length>=20)return;quoteDraft.lines.push(freshQuoteLine());renderQuoteLines();$('quoteLines').lastElementChild.querySelector('select').focus();scheduleQuote()};
for(const id of ['quoteName','quotePhone','quoteDate','quoteUntil','quoteNote'])$(id).oninput=scheduleQuote;
function setQuotePreview(mode){
 $('quotePreview').hidden=mode!=='jpeg';$('quoteWaWrapper').hidden=mode!=='wa';
 $('quoteShowJPEG').setAttribute('aria-pressed',String(mode==='jpeg'));$('quoteShowWA').setAttribute('aria-pressed',String(mode==='wa'));if(quoteDraft)renderQuotation();
}
$('quoteShowJPEG').onclick=()=>setQuotePreview('jpeg');$('quoteShowWA').onclick=()=>setQuotePreview('wa');
function scheduleQuote(){cancelAnimationFrame(quoteRaf);quoteRaf=requestAnimationFrame(renderQuotation)}
function quotationWADocument(v){
 const rows=[],add=(s,f='')=>rows.push({s,f}),blank=()=>add('');
 add('VAPOURWAVERS','bold');add('QUOTATION','italic');blank();add('Customer: '+waSafe(v.name),'quote');add('Date: '+waDate(v.date),'quote');add('Valid until: '+waDate(v.until),'quote');blank();
 v.lines.forEach((l,i)=>{add(String(i+1).padStart(2,'0')+'. '+waSafe(l.service),'bold');const unit=l.key==='design'?(l.qty===1?'poster':'posters'):l.key==='custom'?(l.qty===1?'item':'items'):(l.qty===1?'video':'videos');add(l.qty+' '+unit+' × '+invoiceMoney(l.rate)+' = '+invoiceMoney(l.amount));blank()});
 add('Quotation total: '+invoiceMoney(v.total),'bold');if(v.note){blank();add('Note: '+waSafe(v.note))}blank();add('Estimate only · subject to confirmation.','italic');
 return {plain:rows.map(({s,f})=>f==='bold'?'*'+s+'*':f==='italic'?'_'+s+'_':f==='quote'?'> '+s:s).join('\n'),preview:rows.map(({s,f})=>!s?'':f==='bold'?'<strong>'+esc(s)+'</strong>':f==='italic'?'<em>'+esc(s)+'</em>':f==='quote'?'<span class="wa-quote">'+esc(s)+'</span>':esc(s)).join('\n')};
}
function renderQuotation(){
 if(!quoteDraft)return;const v=quoteValues(),valid=!v.error;
 for(const line of v.lines){const row=$('quoteLines').querySelector('[data-quote-line="'+line.id+'"] [data-quote-total]');if(row)row.textContent=line.valid?invoiceMoney(line.amount):'—'}
 $('quoteTotal').textContent='Quotation total '+invoiceMoney(v.total);
 const d=valid?quotationWADocument(v):null;quoteText=d?.plain||'';$('quoteRaw').value=quoteText;$('quoteWaPreview').innerHTML=d?.preview||esc(v.error);
 const url=v.phone&&quoteText?'https://wa.me/'+v.phone+'?text='+encodeURIComponent(quoteText):'';
 $('quoteDownload').disabled=!valid;$('quoteCopy').disabled=!valid;$('quoteSend').disabled=!valid||!url||url.length>8000;
 $('quoteStatus').textContent=v.error||(!v.phone?'Add a WhatsApp number to open a draft, or copy the text.':url.length>8000?'Text is long; use Copy text.':'Draft estimate only. No customer, payment or ledger record is created.');
 const canvas=$('quotePreview');if(valid){drawQuotation(v,canvas);canvas.classList.remove('quote-invalid')}else{canvas.width=1;canvas.classList.add('quote-invalid')}
}
function drawQuotation(v,canvas){
 const w=1448,margin=90,top=320,headerH=80,rowH=150,ink='#112c41',muted='#637886',green='#12b895',line='#d7e1e4',footerH=170;
 canvas.width=w;canvas.height=200;let ctx=canvas.getContext('2d');const font=(size,weight=400)=>{ctx.font=weight+' '+size+'px Arial, Helvetica, sans-serif'};
 function wrap(text,max){let rows=[],current='';for(const word of String(text).split(/\s+/)){if(current&&ctx.measureText(current+' '+word).width>max){rows.push(current);current=word}else current+=(current?' ':'')+word}if(current)rows.push(current);return rows}
 font(29);const noteRows=v.note?wrap(v.note,1170):[];
 const tableBottom=top+headerH+v.lines.length*rowH,noteHeight=noteRows.length?60+noteRows.length*38:0,footerY=Math.max(930,tableBottom+noteHeight+70);
 canvas.height=footerY+footerH+90;ctx=canvas.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,canvas.height);
 drawCompanyBrand(ctx,margin,52);ctx.textAlign='left';
 ctx.fillStyle=ink;font(105,700);ctx.fillText('Quotation',margin,229);ctx.fillStyle=green;ctx.beginPath();ctx.arc(margin+ctx.measureText('Quotation').width+18,218,10,0,Math.PI*2);ctx.fill();
 ctx.textAlign='right';ctx.fillStyle=muted;font(22,700);ctx.fillText('PREPARED FOR',w-margin,72);ctx.fillStyle=ink;font(40,700);ctx.fillText(v.name,w-margin,117,420);
 ctx.fillStyle=muted;font(22,700);ctx.fillText('ISSUE DATE',w-margin,160);ctx.fillStyle=ink;font(28,500);ctx.fillText(waDate(v.date),w-margin,194);ctx.fillStyle=muted;font(22,700);ctx.fillText('VALID UNTIL',w-margin,233);ctx.fillStyle=ink;font(29,600);ctx.fillText(waDate(v.until),w-margin,267);
 ctx.fillStyle=ink;ctx.fillRect(margin,top,w-2*margin,headerH);ctx.fillStyle='#fff';font(24,700);ctx.textAlign='left';ctx.fillText('NO.',125,top+51);ctx.fillText('SERVICE',220,top+51);ctx.textAlign='right';ctx.fillText('QTY',875,top+51);ctx.fillText('RATE',1080,top+51);ctx.fillText('AMOUNT',w-125,top+51);
 v.lines.forEach((l,i)=>{const y=top+headerH+i*rowH,mid=y+rowH/2+13;ctx.textAlign='left';ctx.fillStyle=muted;font(29);ctx.fillText(String(i+1).padStart(2,'0'),125,mid);ctx.fillStyle=ink;font(34,500);let wrapped=wrap(l.service,540);if(wrapped.length>3)wrapped.splice(2,wrapped.length-2,wrapped.slice(2).join(' '));wrapped.forEach((text,j)=>ctx.fillText(text,220,mid+(j-(wrapped.length-1)/2)*36,540));ctx.textAlign='right';font(32,500);ctx.fillText(String(l.qty),875,mid,95);ctx.fillText(invoiceMoney(l.rate),1080,mid,180);font(34,700);ctx.fillText(invoiceMoney(l.amount),w-125,mid,225);ctx.strokeStyle=line;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(margin,y+rowH);ctx.lineTo(w-margin,y+rowH);ctx.stroke()});
 if(noteRows.length){ctx.textAlign='left';ctx.fillStyle=muted;font(25,700);ctx.fillText('NOTE',margin,tableBottom+45);ctx.fillStyle=ink;font(29);noteRows.forEach((text,i)=>ctx.fillText(text,margin,tableBottom+85+i*38,1170))}
 ctx.fillStyle=ink;ctx.fillRect(margin,footerY,w-2*margin,footerH);ctx.fillStyle='#46e2b3';ctx.fillRect(margin,footerY,w-2*margin,7);
 ctx.textAlign='left';font(27,700);ctx.fillText('QUOTED TOTAL',125,footerY+76);ctx.fillStyle='#e0e7ec';font(23);ctx.fillText('Estimate only · subject to confirmation.',125,footerY+127);
 ctx.textAlign='right';ctx.fillStyle='#fff';font(58,700);ctx.fillText(invoiceMoney(v.total),w-125,footerY+91,590);
}
$('quoteDownload').onclick=()=>{const v=quoteValues();if(v.error)return;drawQuotation(v,$('quotePreview'));$('quotePreview').toBlob(b=>{if(b)download(b,'Vapourwavers-'+safeName(v.name)+'-Quotation-'+v.date+'.jpg')},'image/jpeg',.98)};
$('quoteCopy').onclick=async()=>{if(!quoteText)return;try{await navigator.clipboard.writeText(quoteText);$('quoteStatus').textContent='Quotation copied.'}catch{const f=$('quoteRaw');f.hidden=false;f.value=quoteText;f.select();$('quoteStatus').textContent='Select and copy the quotation text.'}};
$('quoteSend').onclick=()=>{const v=quoteValues();if(v.error||!v.phone||!quoteText)return;const url='https://wa.me/'+v.phone+'?text='+encodeURIComponent(quoteText);if(url.length<=8000)window.open(url,'_blank','noopener,noreferrer')};
$('quoteClose').onclick=()=>$('quoteDialog').close();$('quoteDialog').addEventListener('close',resetQuote);
document.addEventListener('click',e=>{const b=e.target.closest('[data-view],[data-action]');if(!b)return;if(b.dataset.view){show(b.dataset.view);return}const a=b.dataset.action,id=b.dataset.id;if(a==='new-loan')loanForm();if(a==='view-loan'){selectedLoan=id;show('loan-detail')}if(a==='edit-loan')loanForm(loanBy(selectedLoan));if(a==='loan-entry')loanEntryForm();if(a==='edit-loan-entry')loanEntryForm(state.loanEntries.find(x=>x.id===id));if(a==='delete-loan-entry'&&confirm('Delete this loan transaction?'))api('loan-entries/'+id+'/void',{method:'POST',body:'{}'}).then(sync).then(()=>notify('Transaction deleted')).catch(err=>notify(err.message));if(a==='invite-member')memberForm();if(a==='toggle-member'){const m=members.find(x=>x.email===id);if(m)api('members',{method:'POST',body:JSON.stringify({email:m.email,name:m.name,active:m.active?0:1})}).then(renderMembers).catch(err=>notify(err.message))}if(a==='new-customer')editCustomer();if(a==='edit-customer')editCustomer(customer(id));if(a==='view-customer'){selected=id;show('detail')}if(a==='new-entry')entryForm();if(a==='new-schedule')scheduleForm();if(a==='new-customer-schedule')scheduleForm(null,selected);if(a==='customer-schedule'){clearCalendarDate(false);show('schedule');$('scheduleCustomer').value=selected;$('scheduleFilter').value='all';renderSchedule()}if(a==='calendar-schedule')void exportScheduleCalendar(id);if(a==='edit-schedule'){const x=state.schedules.find(z=>z.id===id);if(x)scheduleForm(x)}if(a==='delete-schedule'&&confirm('Delete this schedule?'))api('schedules/'+id+'/delete',{method:'POST',body:'{}'}).then(sync).then(()=>notify('Schedule deleted')).catch(err=>notify(err.message));if(a==='edit-entry'){const entry=state.entries.find(x=>x.id===id&&!x.voided_at);if(entry)entryForm(entry.kind,entry.customer_id||'',entry)}if(a==='new-sale')entryForm('sale',selected);if(a==='new-payment')entryForm('payment',selected);if(a==='invoice')invoice(customer(selected));if(a==='customer-quote')openQuotation(customer(selected));if(a==='new-quote')openQuotation();if(a==='wa-bill')waBill(customer(selected));if(a==='entry-bill'){const entry=state.entries.find(x=>x.id===id&&!x.voided_at);if(entry&&entry.customer_id)invoice(customer(entry.customer_id),entry)}if(a==='customer-csv')download(csv(ledger(selected)),'Ledger-'+safeName(customer(selected).name)+'.csv');if(a==='delete-entry'&&confirm('Delete this entry? It will be removed from balances and the normal list. You can still see it in deleted history.'))api('entries/'+id+'/void',{method:'POST',body:'{}'}).then(sync).then(()=>notify('Entry deleted')).catch(err=>notify(err.message))});
$('customerSearch').oninput=renderCustomers;['entryFrom','entryTo','entryFilter','showDeleted'].forEach(id=>$(id).onchange=renderEntries);['reportFrom','reportTo'].forEach(id=>$(id).onchange=renderReports);$('reportExport').onclick=()=>download(csv(reportRows()),'VapourLedger-report-'+iso()+'.csv');$('loanReportExport').onclick=()=>{const r=currentLoanReport();if(!r.invalid&&r.rows.length)download(loanReportCSV(r),'VapourLedger-loans-'+(r.to||'all-dates')+'.csv')};$('backup').onclick=()=>download(new Blob([JSON.stringify({version:1,exported_at:new Date().toISOString(),...state},null,2)],{type:'application/json'}),'VapourLedger-backup-'+iso()+'.json');$('refresh').onclick=()=>sync().then(()=>notify('Cloud data refreshed')).catch(err=>notify(err.message));$('reportFrom').value=iso().slice(0,7)+'-01';$('reportTo').value=iso();
async function restore(){
 try{
  $('login').hidden=true;$('sessionCheck').hidden=false;
  let old=storedSession();if(!old){try{const legacy=JSON.parse(sessionStorage.getItem(SESSION_KEY)||'null');if(legacy?.access_token&&legacy?.refresh_token){setSession(legacy);old=legacy}}catch{}}
  if(!old){clearSession();return}
  session=old;await enter();
 }catch(err){clearSession(Boolean(err.authInvalid||!storedSession()));$('loginError').textContent=err.message+' You can reload to retry.'}
}
function sessionSubject(s){try{return JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub||null}catch{return null}}
window.addEventListener('storage',e=>{if(recoveryMode||e.key!==SESSION_KEY&&e.key!==null)return;const next=storedSession();if(!next)clearSession(false);else{const was=session;if(!was||sessionSubject(was)!==sessionSubject(next)){clearSession(false);session=next;void restore()}else session=next}});
window.addEventListener('pageshow',e=>{if(e.persisted&&!recoveryMode){const next=storedSession();clearSession(false);if(next){session=next;void restore()}}});
void (async()=>{if(!await recoveryArrival())await restore()})();
