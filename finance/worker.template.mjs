const SUPA='https://hcxxcqytnkdvdztnonjw.supabase.co', KEY='sb_publishable_4q2xwGO4aDCN3xZXa9Ru5A_tdsmHLn6';
const ASSETS=__ASSETS__;
const SCHEMA=__SCHEMA__;
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' "+SUPA+"; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
const json=(status,x)=>new Response(JSON.stringify(x),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
let initialized=null;
async function authorize(req,env){
 if(!env.OWNER_ID||!ID.test(env.OWNER_ID))throw Error('Owner access not configured');
 const auth=req.headers.get('Authorization');if(!auth||!/^Bearer [A-Za-z0-9._-]{20,8000}$/.test(auth))return false;
 const h={apikey:KEY,Authorization:auth};
 const res=await fetch(SUPA+'/auth/v1/user',{headers:h,redirect:'error'});if(!res.ok)return false;
 const u=await res.json();if(u.id!==env.OWNER_ID||!u.email_confirmed_at)return false;
 const check=await fetch(SUPA+'/rest/v1/rpc/is_editor',{method:'POST',headers:{...h,'Content-Type':'application/json'},body:'{}',redirect:'error'});return check.ok&&await check.json()===true;
}
const migrations=[['matter',"ALTER TABLE entries ADD COLUMN matter TEXT NOT NULL DEFAULT ''"],['replaced_by','ALTER TABLE entries ADD COLUMN replaced_by TEXT'],['work_type',"ALTER TABLE entries ADD COLUMN work_type TEXT NOT NULL DEFAULT ''"],['shoot_date',"ALTER TABLE entries ADD COLUMN shoot_date TEXT NOT NULL DEFAULT ''"]];
async function init(db){if(!initialized)initialized=(async()=>{await db.batch(SCHEMA.map(s=>db.prepare(s)));for(const [name,sql] of migrations){const columns=async()=>(await db.prepare('PRAGMA table_info(entries)').all()).results;if(!(await columns()).some(c=>c.name===name)){try{await db.prepare(sql).run()}catch(e){if(!(await columns()).some(c=>c.name===name))throw e}}}})().catch(e=>{initialized=null;throw e});await initialized}

const text=(v,max,required=false)=>typeof v==='string'&&v.trim().length<=max&&(!required||v.trim().length>0)?v.trim():null;
const dateOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
async function body(req){if(!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))throw Error('JSON required');const s=await req.text();if(s.length>16000)throw Error('Request too large');return JSON.parse(s)}
async function handle(req,env){
 const url=new URL(req.url),p=url.pathname;
 if(!p.startsWith('/api/')){const file=ASSETS[p==='/'?'/index.html':p];if(!file||!['GET','HEAD'].includes(req.method))return new Response('Not found',{status:404,headers});return new Response(req.method==='HEAD'?null:file[2]==='base64'?Uint8Array.from(atob(file[1]),c=>c.charCodeAt(0)):file[1],{headers:{...headers,'Content-Type':file[0]}})}
 // The metadata endpoint exposes only availability and no user/customer information.
 if(p==='/api/health'&&req.method==='GET')return json(200,{app:'VapourLedger',version:6,configured:Boolean(env.DB&&env.OWNER_ID&&ID.test(env.OWNER_ID))});
 if(!env.DB||!env.OWNER_ID)return json(503,{error:'Finance storage is not configured'});
 if(req.headers.get('Origin')&&req.headers.get('Origin')!==url.origin)return json(403,{error:'Origin not allowed'});
 if(!await authorize(req,env))return json(401,{error:'Private finance access required'});
 await init(env.DB);const db=env.DB;
 if(p==='/api/snapshot'&&req.method==='GET'){
  const [c,e,s]=await db.batch([db.prepare('SELECT * FROM customers ORDER BY name,id LIMIT 2001'),db.prepare('SELECT * FROM entries ORDER BY date DESC,created_at DESC,id DESC LIMIT 10001'),db.prepare('SELECT * FROM schedules ORDER BY date,time,id LIMIT 10001')]);
  if(c.results.length>2000||e.results.length>10000||s.results.length>10000)return json(507,{error:'Ledger size exceeds current export limit; contact support'});
  return json(200,{customers:c.results,entries:e.results,schedules:s.results});
 }
 if(p==='/api/customers'&&req.method==='POST'){
  let d;try{d=await body(req)}catch{return json(400,{error:'Invalid request'})}
  const {id}=d||{},n=text(d?.name,150,true),phone=text(d?.phone,40),email=text(d?.email,150),notes=text(d?.notes,1000);
  if(!ID.test(id)||[n,phone,email,notes].includes(null)||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json(400,{error:'Invalid customer details'});
  await db.prepare("INSERT INTO customers(id,name,phone,email,notes) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,phone=excluded.phone,email=excluded.email,notes=excluded.notes,updated_at=datetime('now')").bind(id,n,phone,email,notes).run();return json(200,{ok:true});
 }
 if(p==='/api/schedules'&&req.method==='POST'){
  let d;try{d=await body(req)}catch{return json(400,{error:'Invalid request'})}
  const id=d?.id,c=d?.customer_id,title=text(d?.title,150,true),time=text(d?.time,5),location=text(d?.location,200),note=text(d?.note,1000),status=d?.status;
  if(!ID.test(id)||!ID.test(c)||!dateOk(d?.date)||[title,time,location,note].includes(null)||time&&!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)||!['planned','completed','cancelled'].includes(status))return json(400,{error:'Invalid schedule details'});
  if(!await db.prepare('SELECT id FROM customers WHERE id=?').bind(c).first())return json(400,{error:'Customer does not exist'});
  await db.prepare("INSERT INTO schedules(id,customer_id,title,date,time,location,note,status) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET customer_id=excluded.customer_id,title=excluded.title,date=excluded.date,time=excluded.time,location=excluded.location,note=excluded.note,status=excluded.status,updated_at=datetime('now')").bind(id,c,title,d.date,time,location,note,status).run();
  return json(200,{ok:true});
 }
 const scheduleDelete=/^\/api\/schedules\/([0-9a-f-]+)\/delete$/i.exec(p);
 if(scheduleDelete&&req.method==='POST'&&ID.test(scheduleDelete[1])){
  const r=await db.prepare('DELETE FROM schedules WHERE id=?').bind(scheduleDelete[1]).run();return r.meta.changes?json(200,{ok:true}):json(404,{error:'Schedule not found'});
 }
 const edit=/^\/api\/entries\/([0-9a-f-]+)\/edit$/i.exec(p),oldId=edit?.[1];
 if((p==='/api/entries'||edit)&&req.method==='POST'){
  let d;try{d=await body(req)}catch{return json(400,{error:'Invalid request'})}
  if(!d||!ID.test(d.id)||oldId&&(!ID.test(oldId)||d.id===oldId)||!['sale','payment','expense','opening'].includes(d.kind)||!dateOk(d.date))return json(400,{error:'Invalid entry'});
  const kind=d.kind,sale=kind==='sale',expense=kind==='expense',description=text(d.title??'',200),matter=text(d.matter??'',150),workType=text(d.work_type??'',20),shootDate=text(d.shoot_date??'',10),note=text(d.note??'',1000),method=text(d.method??'',40),qty=d.qty,unit=d.unit;
  if([description,matter,workType,shootDate,note,method].includes(null)||!['','shoot_edit','edit_only','shoot_only'].includes(workType)||((workType||shootDate)&&(!sale||d.service!=='video'))||shootDate&&!dateOk(shootDate)||!Number.isInteger(qty)||qty<1||qty>10000||!Number.isSafeInteger(unit)||unit<1||unit>1000000000||qty*unit>100000000000||(!sale&&(qty!==1||d.service!==''))||(sale&&!['video','design','other'].includes(d.service))||(expense?d.customer_id!==null:!ID.test(d.customer_id)))return json(400,{error:'Invalid quantity, amount or account'});
  const title=description||({sale:d.service==='video'?'Video delivery':d.service==='design'?'Design delivery':'Delivery',payment:'Payment received',expense:'Expense',opening:'Opening due'}[kind]);
  if(await db.prepare('SELECT id FROM entries WHERE id=?').bind(d.id).first())return json(409,{error:'This entry was already saved'});
  if(oldId&&!await db.prepare('SELECT id FROM entries WHERE id=? AND voided_at IS NULL').bind(oldId).first())return json(409,{error:'This entry was changed or deleted. Refresh and try again.'});
  const guard=oldId?' WHERE EXISTS (SELECT 1 FROM entries WHERE id=? AND voided_at IS NULL)':'',params=[d.id,d.customer_id,kind,d.service,d.date,title,qty,unit,method,note,matter,workType,shootDate],stmts=[];
  if(d.new_customer!==undefined){
   const c=d.new_customer,n=text(c?.name,150,true),phone=text(c?.phone,40),email=text(c?.email,150),notes=text(c?.notes,1000);
   if(expense||!c||c.id!==d.customer_id||[n,phone,email,notes].includes(null)||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json(400,{error:'Invalid new customer details'});
   if(await db.prepare('SELECT id FROM customers WHERE id=?').bind(c.id).first())return json(409,{error:'Customer already exists; select that customer'});
   stmts.push(db.prepare('INSERT INTO customers(id,name,phone,email,notes) '+(oldId?'SELECT ?,?,?,?,?'+guard:'VALUES(?,?,?,?,?)')).bind(c.id,n,phone,email,notes,...(oldId?[oldId]:[])));
  }else if(!expense&&!await db.prepare('SELECT id FROM customers WHERE id=?').bind(d.customer_id).first())return json(400,{error:'Customer does not exist'});
  stmts.push(db.prepare('INSERT INTO entries(id,customer_id,kind,service,date,title,qty,unit,method,note,matter,work_type,shoot_date) '+(oldId?'SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?'+guard:'VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')).bind(...params,...(oldId?[oldId]:[])));
  if(oldId)stmts.push(db.prepare("UPDATE entries SET voided_at=datetime('now'),replaced_by=? WHERE id=? AND voided_at IS NULL AND EXISTS(SELECT 1 FROM entries WHERE id=?)").bind(d.id,oldId,d.id));
  await db.batch(stmts);
  if(!await db.prepare('SELECT id FROM entries WHERE id=?').bind(d.id).first())return json(409,{error:'This entry was changed. Refresh and try again.'});
  return json(201,{ok:true});
 }
 const m=/^\/api\/entries\/([0-9a-f-]+)\/void$/i.exec(p);
 if(m&&req.method==='POST'&&ID.test(m[1])){const r=await db.prepare("UPDATE entries SET voided_at=datetime('now') WHERE id=? AND voided_at IS NULL").bind(m[1]).run();return r.meta.changes?json(200,{ok:true}):json(404,{error:'Entry not found or already voided'})}
 return json(404,{error:'Unknown endpoint'});
}
export default {async fetch(req,env){
 const url=new URL(req.url),api=url.pathname.startsWith('/api/');
 if(api&&req.method==='OPTIONS')return json(403,{error:'Origin not allowed'});
 try{return await handle(req,env)}catch{return json(503,{error:'Cloud service unavailable. Please retry.'})}
}};
