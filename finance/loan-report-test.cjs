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
  const customer={id:'biz',name:'Business customer',phone:'',email:'',notes:''};
  const base={customer_id:'biz',date:'2026-02-02',created_at:'2026-02-02T00:00:00Z',qty:1,unit:10000,title:'Synthetic business',service:'video',method:'',note:'',voided_at:null};
  const entries=[{...base,id:'sale',kind:'sale',amount:10000},{...base,id:'paid',kind:'payment',amount:5000},{...base,id:'expense',kind:'expense',amount:1000}];
  const snapshot={customers:[customer],entries,schedules:[],loanAccounts,loanEntries,profile:{owner:true,name:'Mock Owner',email:'owner@example.invalid'}};
  const site='http://localhost:8839';
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin===site){
    if(u.pathname==='/api/snapshot')return route.fulfill({json:snapshot});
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
  await page.getByRole('button',{name:'Reports',exact:true}).click();
  const dates=async(from,to)=>{await page.locator('#reportFrom').fill(from);await page.locator('#reportTo').fill(to)};
  await dates('2026-02-01','2026-02-28');
  const values=async(selector)=>page.locator(selector).allTextContents();
  assert.deepEqual(await values('#loanReportBalances strong'),['₹1,100.00','₹700.00']);
  assert.deepEqual(await values('#loanReportActivity b'),['₹500.00','₹300.00','₹420.00','₹400.00']);
  const alice=page.locator('.loan-report-row').filter({hasText:'Alice'}),bob=page.locator('.loan-report-row').filter({hasText:'Bob'});
  assert.deepEqual(await alice.locator('.loan-report-values b').allTextContents(),['₹600.00','₹200.00']);
  assert.deepEqual(await bob.locator('.loan-report-values b').allTextContents(),['₹500.00','₹500.00']);
  assert.match(await page.locator('.loan-report-warning').textContent(),/₹10\.00 received/);
  assert.deepEqual((await values('#reportMetrics strong')).slice(0,4),['₹100.00','₹50.00','₹10.00','₹40.00']);
  assert.match(await page.locator('#loanReportAsOf').textContent(),/2026-02-28.*earlier/);
  // Later date includes later repayment; changing From affects movements, not the outstanding as-of.
  await dates('2026-03-01','2026-03-31');assert.deepEqual(await values('#loanReportBalances strong'),['₹900.00','₹700.00']);assert.deepEqual(await values('#loanReportActivity b'),['₹0.00','₹0.00','₹200.00','₹0.00']);
  await dates('2026-02-01','2026-02-28');
  const downloading=page.waitForEvent('download');await page.locator('#loanReportExport').click();const dl=await downloading;
  const csv=fs.readFileSync(await dl.path(),'utf8');assert.match(csv,/"Alice","2026-02-01","2026-02-28","0.00","300.00","400.00","100.00","600.00","200.00"/);assert.match(csv,/"'=Formula test"/);assert.match(csv,/"TOTAL"/);
  for(const width of [320,390,820,1280]){await page.setViewportSize({width,height:844});const geo=await page.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,18).map(e=>[e.tagName,e.id,String(e.className),e.getBoundingClientRect().right])}));assert(geo.scroll<=geo.w,JSON.stringify(geo));}
  await dates('','');assert.match(await page.locator('#loanReportAsOf').textContent(),/all recorded dates/);assert.deepEqual(await values('#loanReportBalances strong'),['₹900.00','₹700.00']);
  await dates('2026-03-31','2026-03-01');assert(await page.locator('#loanReportExport').isDisabled());assert.match(await page.locator('#loanReportAsOf').textContent(),/Choose an end date/);
  await dates('2026-02-01','2026-02-28');await alice.locator('button').click();await page.locator('#loanDetail').getByRole('heading',{name:'Alice'}).waitFor();
  await page.getByRole('button',{name:'Open Settings'}).click();await page.getByRole('button',{name:/Sign out/}).click();await page.locator('#login').waitFor();assert.equal(await page.locator('#loanReportAccounts').textContent(),'');
  assert.deepEqual(errors,[]);console.log('PASS Loan reports: period/as-of, two directions, partial and future repayments, void exclusion, excess isolation, business totals, CSV, four widths and sign-out.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
