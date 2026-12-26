'use strict';
// Synthetic browser snapshot only. No requests reach the real app, auth or database.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const loanAccounts=[{id:'a',name:'Alice',phone:''},{id:'b',name:'Bob',phone:''},{id:'c',name:'=Formula test',phone:''}];
  const l=(id,account_id,kind,date,amount,voided_at=null)=>({id,account_id,kind,date,amount,voided_at});
  const loanEntries=[
   l('a1','a','lent','2026-01-01',100000),l('a2','a','collected','2026-02-05',40000),l('a3','a','collected','2026-03-01',20000),
   l('a4','a','borrowed','2026-02-01',30000),l('a5','a','repaid','2026-02-15',10000),
   l('b1','b','borrowed','2026-01-20',80000),l('b2','b','repaid','2026-02-20',30000),l('b3','b','lent','2026-02-02',50000),l('b4','b','lent','2026-02-02',999999,'2026-02-03'),
   l('c1','c','lent','2026-01-02',1000),l('c2','c','collected','2026-02-02',2000)
  ];
  const customer={id:'biz',name:'Business customer',phone:'9876543210',email:'private@example.invalid',notes:''};
  const base={customer_id:'biz',created_at:'2026-02-02T00:00:00Z',qty:1,unit:100000,title:'Synthetic business',service:'video',method:'',note:'',voided_at:null};
  const entries=[
   {...base,id:'old-payment',date:'2026-01-01',kind:'payment',title:'Old payment',method:'Cash',amount:30000},
   {...base,id:'opening',date:'2026-01-02',kind:'opening',title:'Opening balance',amount:10000},
   {...base,id:'delivery-a',date:'2026-02-03',kind:'sale',title:'Delivery A',qty:2,unit:50000,amount:100000,work_type:'edit_only'},
   {...base,id:'delivery-b',date:'2026-02-04',kind:'sale',title:'Delivery B',qty:1,unit:50000,amount:50000,work_type:'shoot_edit'},
   {...base,id:'recent-payment',date:'2026-02-05',kind:'payment',title:'Recent payment',method:'UPI',amount:40000},
   {...base,id:'void-payment',date:'2026-02-05',kind:'payment',title:'Voided payment',amount:999999,voided_at:'2026-02-06'},
   {...base,id:'expense',date:'2026-02-05',kind:'expense',title:'Cost',amount:5000}
  ];
  const day=offset=>{const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());let d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
  const event=(id,title,date,time,status='planned',customer_id=null,contact_name='')=>({id,title,date,time,status,customer_id,contact_name,location:'Studio',note:''});
  const schedules=[event('tomorrow','Tomorrow shoot',day(1),'09:30','planned','biz'),event('late','Today late',day(0),'18:00'),event('untimed','Today no time',day(0),''),event('early','Today early',day(0),'08:00','planned',null,'External contact'),event('past','Yesterday',day(-1),'08:00'),event('done','Completed shoot',day(0),'09:00','completed'),event('cancel','Cancelled shoot',day(1),'10:00','cancelled'),event('future','Future shoot',day(3),'10:00')];
  const snapshot={customers:[customer],entries,schedules,loanAccounts,loanEntries,profile:{owner:true,name:'Mock Owner',email:'owner@example.invalid'}};
  const site='http://localhost:8839';
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin===site){
    if(u.pathname==='/api/snapshot')return route.fulfill({json:snapshot});if(u.pathname==='/api/schedules'&&route.request().method()==='POST'){const body=route.request().postDataJSON();schedules.push({...body});return route.fulfill({json:{ok:true}})}if(u.pathname==='/api/members')return route.fulfill({json:{members:[]}});
    const name=u.pathname==='/'?'index.html':u.pathname.slice(1);
    if(!['index.html','app.js','style.css','icon.svg','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'].includes(name))return route.fulfill({status:404,body:''});
    const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
    return route.fulfill({contentType:mime[path.extname(name)],body:fs.readFileSync(path.join(__dirname,name))});
   }
   if(u.hostname==='hcxxcqytnkdvdztnonjw.supabase.co'&&u.pathname==='/auth/v1/token')return route.fulfill({json:{access_token:'a'.repeat(32),refresh_token:'synthetic',expires_in:3600},headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});
   if(u.hostname==='hcxxcqytnkdvdztnonjw.supabase.co'&&u.pathname==='/auth/v1/logout')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});
   return route.abort();
  });
  await page.goto(site);await page.locator('#email').fill('owner@example.invalid');await page.locator('#password').fill('synthetic');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('#workspace').waitFor();




 const dir='/tmp/vapourledger-v17-logo';fs.mkdirSync(dir,{recursive:true});
 const sourcePaths=[...fs.readFileSync(path.join(__dirname,'mark.svg'),'utf8').matchAll(/<path d="([^"]+)"/g)].map(x=>x[1]);
 assert.deepEqual(await page.evaluate(()=>companyMarkPaths),sourcePaths);
 const crypto=require('node:crypto');
 let reference=null;
 const markCheck=async selector=>{
  const result=await page.locator(selector).evaluate(canvas=>{const p=canvas.getContext('2d').getImageData(90,52,77,80).data;let dark=0;for(let i=0;i<p.length;i+=4)if(p[i]<100&&p[i+1]<110&&p[i+2]<130&&p[i+3]===255)dark++;return {dark,pixels:Array.from(p)}});
  assert(result.dark>200,'Missing actual dark logo');
  const hash=crypto.createHash('sha256').update(Buffer.from(result.pixels)).digest('hex');if(reference===null)reference=hash;else assert.equal(hash,reference,'Logo geometry changed between document types');
 };
 const verifyJPEG=async(button,filename)=>{
  const pending=page.waitForEvent('download');await page.locator(button).click();const dl=await pending;const jpg=fs.readFileSync(await dl.path());assert.equal(jpg[0],255);assert.equal(jpg[1],216);
  const dark=await page.evaluate(async b64=>{const img=new Image();img.src='data:image/jpeg;base64,'+b64;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const p=ctx.getImageData(90,52,77,80).data;let n=0;for(let i=0;i<p.length;i+=4)if(p[i]<100&&p[i+1]<110&&p[i+2]<130)n++;return n},jpg.toString('base64'));
  assert(dark>150,'Logo missing in downloaded JPEG');fs.writeFileSync(dir+'/'+filename+'.jpg',jpg);
 };
 await page.locator('nav [data-view=customers]').click();await page.getByRole('button',{name:/Business customer/}).click();
 for(const width of [390,1280]){
  await page.setViewportSize({width,height:844});await page.getByRole('button',{name:'Generate Bill',exact:true}).click();await page.locator('#billDialog').waitFor();
  for(const mode of ['pending','invoice','receipt']){
   await page.locator('#billTypeSelect').selectOption(mode);await page.waitForFunction(()=>!document.querySelector('#billDownload').disabled&&!document.querySelector('#billPreview').hidden);
   await markCheck('#billPreview');assert(await page.locator('#billDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   await page.locator('#billPreview').screenshot({path:dir+'/'+mode+'-'+width+'.png'});if(width===390)await verifyJPEG('#billDownload',mode);
  }
  await page.getByRole('button',{name:'Close bill editor'}).click();await page.locator('#billDialog').waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Quotation',exact:true}).click();await page.locator('#quoteDialog').waitFor();await page.locator('[data-field=qty]').fill('2');await page.locator('[data-field=rate]').fill('499.95');await page.waitForFunction(()=>!document.querySelector('#quoteDownload').disabled);await markCheck('#quotePreview');assert(await page.locator('#quoteDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await page.locator('#quotePreview').screenshot({path:dir+'/quotation-'+width+'.png'});if(width===390)await verifyJPEG('#quoteDownload','quotation');
  await page.locator('#quoteClose').click();await page.locator('#quoteDialog').waitFor({state:'hidden'});
 }
 for(const title of ['Delivery A','Recent payment','Opening balance']){await page.getByRole('button',{name:'Generate bill '+title,exact:true}).click();await page.waitForFunction(()=>!document.querySelector('#billDownload').disabled&&!document.querySelector('#billPreview').hidden);await markCheck('#billPreview');await page.getByRole('button',{name:'Close bill editor'}).click();await page.locator('#billDialog').waitFor({state:'hidden'})}
 // WhatsApp remains text-only with original company name, no image or external send.
 await page.getByRole('button',{name:'Send WhatsApp Bill',exact:true}).click();await page.locator('#waType').selectOption('receipt');assert.match(await page.locator('#waPreview').innerText(),/VAPOURWAVERS/);assert.equal(await page.locator('#waPreview img').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS exact source logo vectors, identical dark mark pixels on all 4 document types at mobile/desktop, actual JPEG downloads retain mark, individual bills, WA text unchanged. Screens '+dir);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
