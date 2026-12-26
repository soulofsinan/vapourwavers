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



 const dir='/tmp/vapourledger-v15-bills';fs.mkdirSync(dir,{recursive:true});
 await page.locator('nav [data-view=customers]').click();await page.getByRole('button',{name:/Business customer/}).click();
 await page.getByRole('button',{name:'Generate Bill',exact:true}).click();await page.locator('#billDialog').waitFor();
 assert.equal(await page.locator('#billTypeSelect').inputValue(),'pending');
 const values=()=>page.evaluate(()=>billValues());
 const waitBill=async()=>{await page.waitForFunction(()=>!document.querySelector('#billDownload').disabled&&!document.querySelector('#billPreview').hidden)};
 await waitBill();let v=await values();assert.equal(v.subtotal,160000);assert.equal(v.paid,70000);assert.equal(v.due,90000);assert.equal(v.all,true);assert.equal(v.lines.length,5);
 assert.equal(await page.locator('#billRows input[data-amount]').count(),0);assert(await page.locator('#billRows .recorded-amount').count()>0);assert(await page.locator('#billAdd').isHidden());
 assert.match(await page.locator('#billTotals').innerText(),/Balance due ₹900/);
 await page.screenshot({path:dir+'/pending-review.png'});await page.locator('#billPreview').screenshot({path:dir+'/pending-jpeg-preview.png'});
 // Removing a charge clears all payment defaults; explicit payment choice is possible.
 await page.locator('[data-line="delivery-b"] [data-included]').uncheck();await waitBill();v=await values();assert.equal(v.paid,0);assert.equal(v.due,110000);assert.equal(v.all,false);
 assert.match(await page.locator('#billStatus').innerText(),/not the full account/);
 await page.locator('[data-line="recent-payment"] [data-included]').check();v=await values();assert.equal(v.paid,40000);assert.equal(v.due,70000);
 // Invoice shows only deliveries, defaults zero applied payment, allows explicit draft allocation.
 await page.locator('#billTypeSelect').selectOption('invoice');await waitBill();v=await values();assert.deepEqual(v.lines.map(x=>x.kind),['sale','sale']);assert.equal(v.subtotal,150000);assert.equal(v.paid,0);
 assert.equal(await page.locator('#billRows [data-line="opening"]').count(),0);assert.equal(await page.locator('#billRows [data-line="old-payment"]').count(),0);
 assert(await page.locator('#billPaidField').isVisible());await page.locator('#billPaid').fill('200');v=await values();assert.equal(v.due,130000);
 await page.locator('[data-line="delivery-b"] [data-included]').uncheck();assert.equal((await values()).paid,0);
 await waitBill();await page.locator('#billPreview').screenshot({path:dir+'/invoice-jpeg-preview.png'});
 // Receipt is only actual payments, with immutable amounts and original dates/method.
 await page.locator('#billTypeSelect').selectOption('receipt');await waitBill();v=await values();assert.equal(v.paid,70000);assert.equal(v.lines.length,2);assert(v.lines.every(l=>l.kind==='payment'));
 assert(v.lines.some(l=>l.description.includes('1 Jan 2026')&&l.description.includes('Cash')));assert(v.lines.some(l=>l.description.includes('5 Feb 2026')&&l.description.includes('UPI')));
 assert.equal(await page.locator('#billRows input[data-amount]').count(),0);assert(await page.locator('#billRows .recorded-amount').count()>0);assert(await page.locator('#billPaidField').isHidden());assert(await page.locator('#billAdd').isHidden());
 await page.locator('[data-line="old-payment"] [data-included]').uncheck();await waitBill();v=await values();assert.equal(v.paid,40000);assert.equal(v.lines.length,1);
 assert.match(await page.locator('#billTotals').innerText(),/Payment received ₹400/);
 await page.locator('#billPreview').screenshot({path:dir+'/receipt-jpeg-preview.png'});
 let pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download JPEG'}).click();let dl=await pending;assert.match(dl.suggestedFilename(),/Receipt.*\.jpg$/);const jpg=fs.readFileSync(await dl.path());assert.equal(jpg[0],0xff);assert.equal(jpg[1],0xd8);
 await page.locator('#billNone').click();await page.waitForFunction(()=>document.querySelector('#billDownload').disabled);
 await page.locator('#billAll').click();await waitBill();
 for(const w of [320,390,820,1280,1680]){await page.setViewportSize({width:w,height:844});assert(await page.locator('#billDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'JPEG overflow '+w);if([390,1280].includes(w))await page.screenshot({path:dir+'/receipt-'+w+'.png'});}
 await page.getByRole('button',{name:'Close bill editor'}).click();await page.locator('#billDialog').waitFor({state:'hidden'});
 // WA default pending account balance, explicit mode and selected WhatsApp draft.
 await page.getByRole('button',{name:'Send WhatsApp Bill',exact:true}).click();await page.locator('#waDialog').waitFor();
 const wa=()=>page.locator('#waPreview').innerText();
 assert.equal(await page.locator('#waType').inputValue(),'pending');assert.match(await wa(),/PENDING BILL/);assert.match(await wa(),/Balance due: ₹900/);assert.match(await wa(),/Opening due/);assert.doesNotMatch(await wa(),/Voided payment|Cost/);
 await page.locator('[data-wa-entry="delivery-b"]').uncheck();assert.match(await wa(),/Selected balance: ₹1,100/);assert.doesNotMatch(await wa(),/Old payment|Recent payment/);
 await page.locator('[data-wa-entry="recent-payment"]').check();assert.match(await wa(),/Selected balance: ₹700/);
 await page.locator('#waType').selectOption('invoice');assert.match(await wa(),/INVOICE/);assert.match(await wa(),/Invoice total: ₹1,500/);assert.doesNotMatch(await wa(),/Opening due|Old payment|Recent payment/);
 await page.locator('[data-wa-entry="delivery-b"]').uncheck();assert.match(await wa(),/Invoice total: ₹1,000/);
 await page.locator('#waType').selectOption('receipt');assert.match(await wa(),/PAYMENT RECEIVED/);assert.match(await wa(),/Total received: ₹700/);assert.match(await wa(),/1 Jan 2026.*Old payment.*Cash/);assert.match(await wa(),/5 Feb 2026.*Recent payment.*UPI/);assert.doesNotMatch(await wa(),/Delivery A|Opening due/);
 await page.locator('[data-wa-entry="old-payment"]').uncheck();assert.match(await wa(),/Total received: ₹400/);assert.doesNotMatch(await wa(),/Old payment/);
 // No external send: intercept window.open and inspect encoded draft.
 await page.evaluate(()=>{window.open=url=>{window.__draftLink=url;return null}});
 await page.locator('#waSend').click();const link=new URL(await page.evaluate(()=>window.__draftLink));assert.equal(link.origin,'https://wa.me');assert.equal(link.pathname,'/919876543210');assert.match(link.searchParams.get('text'),/\*Total received: ₹400\*/);assert.doesNotMatch(link.searchParams.get('text'),/Old payment/);
 await page.locator('#waNone').click();assert(await page.locator('#waSend').isDisabled());
 await page.locator('#waAll').click();assert.match(await wa(),/Total received: ₹700/);
 for(const w of [320,390,820,1280,1680]){await page.setViewportSize({width:w,height:844});assert(await page.locator('#waDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'WA overflow '+w);if([390,1280].includes(w))await page.screenshot({path:dir+'/wa-receipt-'+w+'.png'});}
 await page.getByRole('button',{name:'Close WhatsApp bill'}).click();await page.locator('#waDialog').waitFor({state:'hidden'});
 // Individual bill buttons automatically select type and cannot pick unrelated records.
 const individual=async(title,mode,total)=>{await page.getByRole('button',{name:'Generate bill '+title,exact:true}).click();await page.locator('#billDialog').waitFor();await waitBill();assert(await page.locator('#billTypeSelectField').isHidden());const v=await values();assert.equal(v.mode,mode);assert.equal(v.lines.length,1);assert.equal(v.subtotal,total);await page.getByRole('button',{name:'Close bill editor'}).click();await page.locator('#billDialog').waitFor({state:'hidden'})};
 await individual('Delivery A','invoice',100000);await individual('Recent payment','receipt',40000);await individual('Opening balance','pending',10000);
 await page.getByRole('button',{name:'Open Settings'}).click();await page.getByRole('button',{name:/Sign out/}).click();await page.locator('#login').waitFor();assert.equal(await page.locator('#billRows').textContent(),'');assert.equal(await page.locator('#waEntries').textContent(),'');
 assert.deepEqual(errors,[]);console.log('PASS all bill types: combined JPEG and WA, exact pending balance/opening/payment selection, invoice zero historical payments, immutable dated receipt, individual automatic type, user-controlled encoded WA draft and JPEG, five widths and sign-out cleanup. Screens '+dir);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
