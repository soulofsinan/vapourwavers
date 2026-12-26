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
  const site='http://localhost:8839';let mutations=0;
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin===site){if(u.pathname.startsWith('/api/')&&route.request().method()!=='GET')mutations++;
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




 const dir='/tmp/vapourledger-v16-quotation';fs.mkdirSync(dir,{recursive:true});
 const stateBefore=await page.evaluate(()=>JSON.stringify({customers:state.customers,entries:state.entries,schedules:state.schedules}));
 await page.locator('nav [data-view=customers]').click();
 await page.getByRole('button',{name:'+ Quotation',exact:true}).click();await page.locator('#quoteDialog').waitFor();
 assert.equal(await page.locator('#quoteName').inputValue(),'');assert.equal(await page.locator('#quotePhone').inputValue(),'');
 assert(await page.locator('#quoteDownload').isDisabled());
 await page.locator('#quoteName').fill('Prospect <Test>');await page.locator('#quoteDate').fill('2026-12-26');await page.locator('#quoteUntil').fill('2027-01-09');
 let row=page.locator('#quoteLines .quote-line').first();await row.locator('[data-field=service]').selectOption('edit_only');await row.locator('[data-field=qty]').fill('2');await row.locator('[data-field=rate]').fill('499.99');
 await page.locator('#quoteAdd').click();row=page.locator('#quoteLines .quote-line').nth(1);await row.locator('[data-field=service]').selectOption('design');await row.locator('[data-field=qty]').fill('3');await row.locator('[data-field=rate]').fill('125.05');
 await page.locator('#quoteAdd').click();row=page.locator('#quoteLines .quote-line').nth(2);await row.locator('[data-field=service]').selectOption('custom');await row.locator('[data-field=custom]').fill('Title layout');await row.locator('[data-field=qty]').fill('1');await row.locator('[data-field=rate]').fill('.10');
 await page.locator('#quoteNote').fill('Includes *one* revision. <test>');
 await page.waitForFunction(()=>!document.querySelector('#quoteDownload').disabled);
 const values=()=>page.evaluate(()=>quoteValues());
 let v=await values();assert.deepEqual(v.lines.map(x=>[x.qty,x.rate,x.amount]),[[2,49999,99998],[3,12505,37515],[1,10,10]]);assert.equal(v.total,137523);assert.match(await page.locator('#quoteTotal').innerText(),/₹1,375\.23/);
 assert(await page.locator('#quoteSend').isDisabled());assert(!(await page.locator('#quoteCopy').isDisabled()));
 // Decimal and date validation fails closed, then restoration retains all rows.
 await row.locator('[data-field=rate]').fill('1.005');await page.waitForFunction(()=>document.querySelector('#quoteDownload').disabled);
 await row.locator('[data-field=rate]').fill('.10');await row.locator('[data-field=qty]').fill('1.5');await page.waitForFunction(()=>document.querySelector('#quoteDownload').disabled);
 await row.locator('[data-field=qty]').fill('1');await page.locator('#quoteUntil').fill('2026-12-25');await page.waitForFunction(()=>document.querySelector('#quoteDownload').disabled);
 await page.locator('#quoteUntil').fill('2027-01-09');await page.waitForFunction(()=>!document.querySelector('#quoteDownload').disabled);
 // Actual JPEG bytes, no invoice/due/paid claim, and all relevant draft details.
 await page.locator('#quotePreview').screenshot({path:dir+'/quotation-jpeg-preview.png'});
 let pending=page.waitForEvent('download');await page.locator('#quoteDownload').click();let dl=await pending;assert.match(dl.suggestedFilename(),/Quotation.*\.jpg$/);const jpg=fs.readFileSync(await dl.path());assert.equal(jpg[0],0xff);assert.equal(jpg[1],0xd8);assert(jpg.length>10000);
 await page.locator('#quoteShowWA').click();await page.locator('#quoteWaWrapper').waitFor();
 const preview=await page.locator('#quoteWaPreview').innerText();assert.match(preview,/QUOTATION/);assert.match(preview,/Prospect <Test>/);assert.match(preview,/Valid until: 9 Jan 2027/);assert.match(preview,/2 videos × ₹499\.99 = ₹999\.98/);assert.match(preview,/3 posters × ₹125\.05 = ₹375\.15/);assert.match(preview,/Quotation total: ₹1,375\.23/);assert.doesNotMatch(preview,/INVOICE|Balance due|PAYMENT RECEIVED/);
 assert.match(preview,/Includes ＊one＊ revision\. <test>/);
 // Phone is an optional destination, not customer record or content of quotation.
 await page.locator('#quotePhone').fill('9876543210');await page.waitForFunction(()=>!document.querySelector('#quoteSend').disabled);
 await page.evaluate(()=>{window.open=url=>{window.__quoteDraftLink=url;return null}});
 await page.locator('#quoteSend').click();const uri=new URL(await page.evaluate(()=>window.__quoteDraftLink));assert.equal(uri.origin,'https://wa.me');assert.equal(uri.pathname,'/919876543210');assert.match(uri.searchParams.get('text'),/\*Quotation total: ₹1,375\.23\*/);assert.doesNotMatch(uri.searchParams.get('text'),/9876543210/);
 for(const w of [320,390,820,1280,1680]){await page.setViewportSize({width:w,height:844});assert(await page.locator('#quoteDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'overflow '+w);if([390,1280].includes(w))await page.screenshot({path:dir+'/wa-'+w+'.png'});await page.locator('#quoteShowJPEG').click();assert(await page.locator('#quoteDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'JPEG overflow '+w);if([390,1280].includes(w))await page.screenshot({path:dir+'/jpeg-'+w+'.png'});await page.locator('#quoteShowWA').click()}
 // Remove line updates totals, closing draft clears fields, no API writes.
 await row.locator('[data-remove-quote]').click();assert.equal((await values()).total,137513);
 await page.locator('#quoteClose').click();await page.locator('#quoteDialog').waitFor({state:'hidden'});
 assert.equal(await page.locator('#quoteLines').textContent(),'');assert.equal(await page.locator('#quoteName').inputValue(),'');
 assert.equal(await page.evaluate(()=>JSON.stringify({customers:state.customers,entries:state.entries,schedules:state.schedules})),stateBefore);
 assert.equal(mutations,0);
 // Customer profile entry point pre-fills name/phone but still a new empty draft.
 await page.getByRole('button',{name:/Business customer/}).click();await page.getByRole('button',{name:'Quotation',exact:true}).click();await page.locator('#quoteDialog').waitFor();
 assert.equal(await page.locator('#quoteName').inputValue(),'Business customer');assert.equal(await page.locator('#quotePhone').inputValue(),'9876543210');assert.equal(await page.locator('#quoteLines .quote-line').count(),1);assert.equal(await page.locator('[data-field=rate]').inputValue(),'');
 await page.locator('[data-field=rate]').fill('100');await page.waitForFunction(()=>!document.querySelector('#quoteDownload').disabled);assert.equal((await values()).total,10000);
 await page.locator('#quoteClose').click();await page.locator('#quoteDialog').waitFor({state:'hidden'});assert.equal(mutations,0);
 await page.getByRole('button',{name:'Open Settings'}).click();await page.getByRole('button',{name:/Sign out/}).click();await page.locator('#login').waitFor();assert.equal(await page.locator('#quoteLines').textContent(),'');assert.equal(await page.locator('#quoteRaw').inputValue(),'');
 assert.deepEqual(errors,[]);console.log('PASS quotation: prospect and customer entry points, exact decimal/multi-line, validation, real JPEG, WA reviewed draft, five widths, remove/reset/sign-out and zero ledger mutations. Screens '+dir);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
