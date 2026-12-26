const SUPA='https://hcxxcqytnkdvdztnonjw.supabase.co', KEY='sb_publishable_4q2xwGO4aDCN3xZXa9Ru5A_tdsmHLn6';
const ASSETS=__ASSETS__;
const SCHEMA=__SCHEMA__;
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' "+SUPA+"; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
const json=(status,x)=>new Response(JSON.stringify(x),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
let initialized=null;
async function identity(req,env){
 if(!env.OWNER_ID||!ID.test(env.OWNER_ID))throw Error('Owner access not configured');
 const auth=req.headers.get('Authorization');if(!auth||!/^Bearer [A-Za-z0-9._-]{20,8000}$/.test(auth))return null;
 const h={apikey:KEY,Authorization:auth};
 const res=await fetch(SUPA+'/auth/v1/user',{headers:h,redirect:'error'});if(!res.ok)return null;
 const u=await res.json();if(!ID.test(u.id)||!u.email_confirmed_at||typeof u.email!=='string')return null;
 if(u.id===env.OWNER_ID){const check=await fetch(SUPA+'/rest/v1/rpc/is_editor',{method:'POST',headers:{...h,'Content-Type':'application/json'},body:'{}',redirect:'error'});if(!check.ok||await check.json()!==true)return null;return {id:u.id,email:u.email,name:'Sinan',owner:true}}
 return {id:u.id,email:u.email.toLowerCase().trim(),owner:false}
}
async function authorizeUser(u,db){
 if(u.owner)return u;
 // Bind an owner-approved email to the verified, immutable Supabase user ID on first entry.
 await db.prepare('UPDATE finance_members SET user_id=? WHERE email=? COLLATE NOCASE AND user_id IS NULL AND active=1').bind(u.id,u.email).run();
 const m=await db.prepare('SELECT name FROM finance_members WHERE user_id=? AND active=1').bind(u.id).first();
 return m?{...u,name:m.name}:null
}
const migrations=[['matter',"ALTER TABLE entries ADD COLUMN matter TEXT NOT NULL DEFAULT ''"],['replaced_by','ALTER TABLE entries ADD COLUMN replaced_by TEXT'],['work_type',"ALTER TABLE entries ADD COLUMN work_type TEXT NOT NULL DEFAULT ''"],['shoot_date',"ALTER TABLE entries ADD COLUMN shoot_date TEXT NOT NULL DEFAULT ''"]];
async function init(db,owner){if(!initialized)initialized=(async()=>{await db.batch(SCHEMA.map(s=>db.prepare(s)));for(const [name,sql] of migrations){const columns=async()=>(await db.prepare('PRAGMA table_info(entries)').all()).results;if(!(await columns()).some(c=>c.name===name)){try{await db.prepare(sql).run()}catch(e){if(!(await columns()).some(c=>c.name===name))throw e}}}
 for(const table of ['customers','entries','schedules']){
  const columns=async()=>(await db.prepare('PRAGMA table_info('+table+')').all()).results;
  if(!(await columns()).some(c=>c.name==='workspace_id')){try{await db.prepare('ALTER TABLE '+table+" ADD COLUMN workspace_id TEXT NOT NULL DEFAULT ''").run()}catch(e){if(!(await columns()).some(c=>c.name==='workspace_id'))throw e}}
 }
 // Backfill legacy records exclusively to the original owner. New writes always specify an authenticated workspace.
 await db.batch(['customers','entries','schedules'].flatMap(table=>[db.prepare("UPDATE "+table+" SET workspace_id=? WHERE workspace_id=''").bind(owner),db.prepare('CREATE INDEX IF NOT EXISTS '+table+'_workspace ON '+table+'(workspace_id)')]));
 })().catch(e=>{initialized=null;throw e});await initialized}


const text=(v,max,required=false)=>typeof v==='string'&&v.trim().length<=max&&(!required||v.trim().length>0)?v.trim():null;
const dateOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
async function body(req){if(!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))throw Error('JSON required');const s=await req.text();if(s.length>16000)throw Error('Request too large');return JSON.parse(s)}
async function handle(req,env){
 const url=new URL(req.url),p=url.pathname;
 if(!p.startsWith('/api/')){const file=ASSETS[p==='/'?'/index.html':p];if(!file||!['GET','HEAD'].includes(req.method))return new Response('Not found',{status:404,headers});return new Response(req.method==='HEAD'?null:file[2]==='base64'?Uint8Array.from(atob(file[1]),c=>c.charCodeAt(0)):file[1],{headers:{...headers,'Content-Type':file[0]}})}
 // The metadata endpoint exposes only availability and no user/customer information.
 if(p==='/api/health'&&req.method==='GET')return json(200,{app:'VapourLedger',version:18,configured:Boolean(env.DB&&env.OWNER_ID&&ID.test(env.OWNER_ID))});
 if(!env.DB||!env.OWNER_ID)return json(503,{error:'Finance storage is not configured'});
 if(req.headers.get('Origin')&&req.headers.get('Origin')!==url.origin)return json(403,{error:'Origin not allowed'});
 const identityUser=await identity(req,env);if(!identityUser)return json(401,{error:'Private finance access required'});
 await init(env.DB,env.OWNER_ID);const db=env.DB,u=await authorizeUser(identityUser,db);if(!u)return json(403,{error:'This account has not been approved for VapourLedger.'});const w=u.id;
 if(p==='/api/account-access'&&req.method==='GET')return json(200,{ok:true});
 if(p==='/api/snapshot'&&req.method==='GET'){
  const [c,e,s,l,le,other]=await db.batch([db.prepare('SELECT * FROM customers WHERE workspace_id=? ORDER BY name,id LIMIT 2001').bind(w),db.prepare('SELECT * FROM entries WHERE workspace_id=? ORDER BY date DESC,created_at DESC,id DESC LIMIT 10001').bind(w),db.prepare('SELECT * FROM schedules WHERE workspace_id=? ORDER BY date,time,id LIMIT 10001').bind(w),db.prepare('SELECT * FROM loan_accounts WHERE workspace_id=? ORDER BY name LIMIT 2001').bind(w),db.prepare('SELECT * FROM loan_entries WHERE workspace_id=? ORDER BY date DESC,created_at DESC LIMIT 10001').bind(w),db.prepare('SELECT *,NULL AS customer_id FROM independent_schedules WHERE workspace_id=? ORDER BY date,time,id LIMIT 10001').bind(w)]);
  if(c.results.length>2000||e.results.length>10000||s.results.length+other.results.length>10000||l.results.length>2000||le.results.length>10000)return json(507,{error:'Ledger size exceeds current export limit; contact support'});
  return json(200,{profile:{name:u.name,email:u.email,owner:u.owner},customers:c.results,entries:e.results,schedules:[...s.results,...other.results],loanAccounts:l.results,loanEntries:le.results});

 }
 if(p==='/api/customers'&&req.method==='POST'){
  let d;try{d=await body(req)}catch{return json(400,{error:'Invalid request'})}
  const {id}=d||{},n=text(d?.name,150,true),phone=text(d?.phone,40),email=text(d?.email,150),notes=text(d?.notes,1000);
  if(!ID.test(id)||[n,phone,email,notes].includes(null)||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json(400,{error:'Invalid customer details'});
  const result=await db.prepare("INSERT INTO customers(id,name,phone,email,notes,workspace_id) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,phone=excluded.phone,email=excluded.email,notes=excluded.notes,updated_at=datetime('now') WHERE customers.workspace_id=excluded.workspace_id").bind(id,n,phone,email,notes,w).run();return result.meta.changes?json(200,{ok:true}):json(404,{error:"Customer not found"});
 }
 if(p==='/api/schedules'&&req.method==='POST'){
  let d;try{d=await body(req)}catch{return json(400,{error:'Invalid request'})}
  const id=d?.id,c=d?.customer_id,title=text(d?.title,150,true),time=text(d?.time,5),location=text(d?.location,200),note=text(d?.note,1000),contact=text(d?.contact_name??'',150),status=d?.status;
  if(!ID.test(id)||(c!==null&&!ID.test(c))||!dateOk(d?.date)||[title,time,location,note,contact].includes(null)||time&&!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)||!['planned','completed','cancelled'].includes(status))return json(400,{error:'Invalid schedule details'});
  const existing=await db.prepare('SELECT workspace_id FROM schedules WHERE id=? UNION ALL SELECT workspace_id FROM independent_schedules WHERE id=?').bind(id,id).all();
  if(existing.results.some(r=>r.workspace_id!==w))return json(404,{error:'Schedule not found'});
  const stmts=[];
  if(d.new_customer!==undefined){
   const v=d.new_customer,n=text(v?.name,150,true),p=text(v?.phone,40),e=text(v?.email,150),notes=text(v?.notes,1000);
   if(!c||v?.id!==c||[n,p,e,notes].includes(null)||e&&!/^\S+@\S+\.\S+$/.test(e))return json(400,{error:'Invalid new customer'});
   if(await db.prepare('SELECT id FROM customers WHERE id=?').bind(c).first())return json(409,{error:'Customer already exists'});
   stmts.push(db.prepare('INSERT INTO customers(id,name,phone,email,notes,workspace_id) VALUES(?,?,?,?,?,?)').bind(c,n,p,e,notes,w))
  }else if(c&&!await db.prepare('SELECT id FROM customers WHERE id=? AND workspace_id=?').bind(c,w).first())return json(400,{error:'Customer does not exist'});
  if(c){
   stmts.push(db.prepare("INSERT INTO schedules(id,customer_id,title,date,time,location,note,status,workspace_id) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET customer_id=excluded.customer_id,title=excluded.title,date=excluded.date,time=excluded.time,location=excluded.location,note=excluded.note,status=excluded.status,updated_at=datetime('now') WHERE schedules.workspace_id=excluded.workspace_id").bind(id,c,title,d.date,time,location,note,status,w));
   stmts.push(db.prepare('DELETE FROM independent_schedules WHERE id=? AND workspace_id=? AND EXISTS(SELECT 1 FROM schedules WHERE id=? AND workspace_id=?)').bind(id,w,id,w))
  }else{
   stmts.push(db.prepare("INSERT INTO independent_schedules(id,workspace_id,contact_name,title,date,time,location,note,status) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET contact_name=excluded.contact_name,title=excluded.title,date=excluded.date,time=excluded.time,location=excluded.location,note=excluded.note,status=excluded.status,updated_at=datetime('now') WHERE independent_schedules.workspace_id=excluded.workspace_id").bind(id,w,contact,title,d.date,time,location,note,status));
   stmts.push(db.prepare('DELETE FROM schedules WHERE id=? AND workspace_id=? AND EXISTS(SELECT 1 FROM independent_schedules WHERE id=? AND workspace_id=?)').bind(id,w,id,w))
  }
  await db.batch(stmts);
  return json(200,{ok:true});
 }
 const scheduleDelete=/^\/api\/schedules\/([0-9a-f-]+)\/delete$/i.exec(p);
 if(scheduleDelete&&req.method==='POST'&&ID.test(scheduleDelete[1])){
  const id=scheduleDelete[1],exists=await db.prepare('SELECT id FROM schedules WHERE id=? AND workspace_id=? UNION ALL SELECT id FROM independent_schedules WHERE id=? AND workspace_id=?').bind(id,w,id,w).first();
  if(!exists)return json(404,{error:'Schedule not found'});
  await db.batch([db.prepare('DELETE FROM schedules WHERE id=? AND workspace_id=?').bind(id,w),db.prepare('DELETE FROM independent_schedules WHERE id=? AND workspace_id=?').bind(id,w)]);
  return json(200,{ok:true});
 }
 if(p==='/api/members'){
  if(!u.owner)return json(403,{error:'Owner only'});
  if(req.method==='GET'){const r=await db.prepare('SELECT email,name,active,user_id IS NOT NULL AS registered FROM finance_members ORDER BY name').all();return json(200,{members:r.results})}
  if(req.method==='POST'){let d;try{d=await body(req)}catch{return json(400,{error:'Invalid request'})}
   const email=text(d?.email,150,true)?.toLowerCase(),name=text(d?.name,100,true);
   if(!email||!name||!/^\S+@\S+\.\S+$/.test(email)||email===u.email.toLowerCase()||![0,1].includes(d.active))return json(400,{error:'Invalid account details'});
   await db.prepare('INSERT INTO finance_members(email,name,active) VALUES(?,?,?) ON CONFLICT(email) DO UPDATE SET name=excluded.name,active=excluded.active').bind(email,name,d.active).run();return json(200,{ok:true})
  }
 }
 if(p==='/api/loan-accounts'&&req.method==='POST'){
  let d;try{d=await body(req)}catch{return json(400,{error:'Invalid request'})}
  const id=d?.id,name=text(d?.name,150,true),phone=text(d?.phone,40),note=text(d?.note,1000);
  if(!ID.test(id)||[name,phone,note].includes(null))return json(400,{error:'Invalid loan account'});
  const r=await db.prepare('INSERT INTO loan_accounts(id,workspace_id,name,phone,note) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,phone=excluded.phone,note=excluded.note WHERE loan_accounts.workspace_id=excluded.workspace_id').bind(id,w,name,phone,note).run();
  return r.meta.changes?json(200,{ok:true}):json(404,{error:'Account not found'})
 }
 if(p==='/api/loan-entries'&&req.method==='POST'){
  let d;try{d=await body(req)}catch{return json(400,{error:'Invalid request'})}
  const id=d?.id,account=d?.account_id,note=text(d?.note,1000);
  if(!ID.test(id)||!ID.test(account)||!['lent','collected','borrowed','repaid'].includes(d.kind)||!dateOk(d.date)||!Number.isSafeInteger(d.amount)||d.amount<1||d.amount>100000000000||note===null)return json(400,{error:'Invalid loan transaction'});
  if(!await db.prepare('SELECT id FROM loan_accounts WHERE id=? AND workspace_id=?').bind(account,w).first())return json(404,{error:'Loan account not found'});
  const r=await db.prepare('INSERT INTO loan_entries(id,workspace_id,account_id,kind,date,amount,note) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,date=excluded.date,amount=excluded.amount,note=excluded.note WHERE loan_entries.workspace_id=excluded.workspace_id AND loan_entries.account_id=excluded.account_id AND loan_entries.voided_at IS NULL').bind(id,w,account,d.kind,d.date,d.amount,note).run();
  return r.meta.changes?json(200,{ok:true}):json(404,{error:'Transaction not found'})
 }
 const ld=/^\/api\/loan-entries\/([0-9a-f-]+)\/void$/i.exec(p);
 if(ld&&req.method==='POST'&&ID.test(ld[1])){const r=await db.prepare("UPDATE loan_entries SET voided_at=datetime('now') WHERE id=? AND workspace_id=? AND voided_at IS NULL").bind(ld[1],w).run();return r.meta.changes?json(200,{ok:true}):json(404,{error:'Transaction not found'})}
 const edit=/^\/api\/entries\/([0-9a-f-]+)\/edit$/i.exec(p),oldId=edit?.[1];
 if((p==='/api/entries'||edit)&&req.method==='POST'){
  let d;try{d=await body(req)}catch{return json(400,{error:'Invalid request'})}
  if(!d||!ID.test(d.id)||oldId&&(!ID.test(oldId)||d.id===oldId)||!['sale','payment','expense','opening'].includes(d.kind)||!dateOk(d.date))return json(400,{error:'Invalid entry'});
  const kind=d.kind,sale=kind==='sale',expense=kind==='expense',description=text(d.title??'',200),matter=text(d.matter??'',150),workType=text(d.work_type??'',20),shootDate=text(d.shoot_date??'',10),note=text(d.note??'',1000),method=text(d.method??'',40),qty=d.qty,unit=d.unit;
  if([description,matter,workType,shootDate,note,method].includes(null)||!['','shoot_edit','edit_only','shoot_only'].includes(workType)||((workType||shootDate)&&(!sale||d.service!=='video'))||shootDate&&!dateOk(shootDate)||!Number.isInteger(qty)||qty<1||qty>10000||!Number.isSafeInteger(unit)||unit<1||unit>1000000000||qty*unit>100000000000||(!sale&&(qty!==1||d.service!==''))||(sale&&!['video','design','other'].includes(d.service))||(expense?d.customer_id!==null:!ID.test(d.customer_id)))return json(400,{error:'Invalid quantity, amount or account'});
  const title=description||({sale:d.service==='video'?'Video delivery':d.service==='design'?'Design delivery':'Delivery',payment:'Payment received',expense:'Expense',opening:'Opening due'}[kind]);
  if(await db.prepare('SELECT id FROM entries WHERE id=?').bind(d.id).first())return json(409,{error:'This entry was already saved'});
  if(oldId&&!await db.prepare('SELECT id FROM entries WHERE id=? AND workspace_id=? AND voided_at IS NULL').bind(oldId,w).first())return json(409,{error:'This entry was changed or deleted. Refresh and try again.'});
  const guard=oldId?' WHERE EXISTS (SELECT 1 FROM entries WHERE id=? AND workspace_id=? AND voided_at IS NULL)':'',params=[d.id,d.customer_id,kind,d.service,d.date,title,qty,unit,method,note,matter,workType,shootDate,w],stmts=[];
  if(d.new_customer!==undefined){
   const c=d.new_customer,n=text(c?.name,150,true),phone=text(c?.phone,40),email=text(c?.email,150),notes=text(c?.notes,1000);
   if(expense||!c||c.id!==d.customer_id||[n,phone,email,notes].includes(null)||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json(400,{error:'Invalid new customer details'});
   if(await db.prepare('SELECT id FROM customers WHERE id=?').bind(c.id).first())return json(409,{error:'Customer already exists; select that customer'});
   stmts.push(db.prepare('INSERT INTO customers(id,name,phone,email,notes,workspace_id) '+(oldId?'SELECT ?,?,?,?,?,?'+guard:'VALUES(?,?,?,?,?,?)')).bind(c.id,n,phone,email,notes,w,...(oldId?[oldId,w]:[])));
  }else if(!expense&&!await db.prepare('SELECT id FROM customers WHERE id=? AND workspace_id=?').bind(d.customer_id,w).first())return json(400,{error:'Customer does not exist'});
  stmts.push(db.prepare('INSERT INTO entries(id,customer_id,kind,service,date,title,qty,unit,method,note,matter,work_type,shoot_date,workspace_id) '+(oldId?'SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?'+guard:'VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')).bind(...params,...(oldId?[oldId,w]:[])));
  if(oldId)stmts.push(db.prepare("UPDATE entries SET voided_at=datetime('now'),replaced_by=? WHERE id=? AND workspace_id=? AND voided_at IS NULL AND EXISTS(SELECT 1 FROM entries WHERE id=? AND workspace_id=?)").bind(d.id,oldId,w,d.id,w));
  await db.batch(stmts);
  if(!await db.prepare('SELECT id FROM entries WHERE id=? AND workspace_id=?').bind(d.id,w).first())return json(409,{error:'This entry was changed. Refresh and try again.'});
  return json(201,{ok:true});
 }
 const m=/^\/api\/entries\/([0-9a-f-]+)\/void$/i.exec(p);
 if(m&&req.method==='POST'&&ID.test(m[1])){const r=await db.prepare("UPDATE entries SET voided_at=datetime('now') WHERE id=? AND workspace_id=? AND voided_at IS NULL").bind(m[1],w).run();return r.meta.changes?json(200,{ok:true}):json(404,{error:'Entry not found or already voided'})}
 return json(404,{error:'Unknown endpoint'});
}
export default {async fetch(req,env){
 const url=new URL(req.url),api=url.pathname.startsWith('/api/');
 if(api&&req.method==='OPTIONS')return json(403,{error:'Origin not allowed'});
 try{return await handle(req,env)}catch{return json(503,{error:'Cloud service unavailable. Please retry.'})}
}};

