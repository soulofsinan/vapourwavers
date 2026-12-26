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
  const recentDate=new Date().toISOString().slice(0,10);
  entries.push({...base,id:'recent-sale',date:recentDate,created_at:recentDate+'T00:00:00Z',kind:'sale',title:'Current project',qty:3,unit:120000,amount:360000},{...base,id:'recent-paid',date:recentDate,created_at:recentDate+'T00:00:00Z',kind:'payment',title:'Current project payment',amount:140000},{...base,id:'recent-expense',date:recentDate,created_at:recentDate+'T00:00:00Z',kind:'expense',title:'Location travel',amount:50000});
  entries.find(x=>x.id==='sale').work_type='edit_only';entries.find(x=>x.id==='recent-sale').work_type='shoot_edit';entries.push({...base,id:'posters',kind:'sale',service:'design',title:'Poster project',qty:2,amount:20000});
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


 const folder='/tmp/vapourledger-v12-overview';fs.mkdirSync(folder,{recursive:true});
 const visiblePane=async(name)=>{assert(await page.locator('#overview'+name).isVisible());for(const other of ['Finance','Schedule','Videos'].filter(x=>x!==name))assert(await page.locator('#overview'+other).isHidden());assert.equal(await page.locator('#overviewTab'+name).getAttribute('aria-selected'),'true')};
 const select=async(name)=>{await page.locator('#overviewTab'+name).click();await visiblePane(name)};
 const sizes=[[320,568],[390,844],[820,1180],[1280,800],[1680,1050]];
 await visiblePane('Finance');assert.equal(await page.locator('#metrics .metric').count(),3);
 assert(!(await page.locator('#overviewFinance').innerText()).includes('Videos delivered'));
 for(const [w,h] of sizes){
  await page.setViewportSize({width:w,height:h});await page.locator('nav [data-view=home]').click();
  for(const name of ['Finance','Schedule','Videos']){
   await select(name);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+w+' '+name);
   assert(await page.locator('#overviewTab'+name).evaluate(el=>el.getBoundingClientRect().height>=44));
   if([390,1280].includes(w))await page.screenshot({path:folder+'/'+name+'-'+w+'.png',fullPage:true});
  }
 }
 await select('Schedule');
 assert.deepEqual(await page.locator('#upcomingScheduleList .upcoming-event strong').allTextContents(),['Today early','Today late','Today no time','Tomorrow shoot','Future shoot']);
 assert.match(await page.locator('#upcomingScheduleSummary').textContent(),/3 today · 5 upcoming/);
 assert.match(await page.locator('#upcomingScheduleList').textContent(),/External contact/);assert.match(await page.locator('#upcomingScheduleList').textContent(),/Business customer/);
 assert.doesNotMatch(await page.locator('#upcomingScheduleList').textContent(),/Yesterday|Completed shoot|Cancelled shoot/);
 await page.locator('[data-action=edit-schedule]').filter({hasText:'Today early'}).click();await page.locator('#modal').waitFor();assert.equal(await page.locator('[name=title]').inputValue(),'Today early');await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await page.locator('#overviewViewSchedule').click();await page.locator('#view-schedule').waitFor();assert.equal(await page.locator('#scheduleFilter').inputValue(),'upcoming');
 await page.locator('nav [data-view=home]').click();await visiblePane('Schedule');
 await page.locator('#overviewAddSchedule').click();await page.locator('#modal').waitFor();await page.locator('[name=title]').fill('Added from Overview');await page.locator('[name=date]').fill(day(2));await page.locator('[name=time]').fill('11:00');await page.getByRole('button',{name:'Save schedule'}).click();await page.locator('#scheduleList').getByText('Added from Overview',{exact:true}).waitFor();
 await page.locator('nav [data-view=home]').click();await visiblePane('Schedule');assert.match(await page.locator('#upcomingScheduleSummary').textContent(),/6 upcoming/);assert(await page.locator('#upcomingScheduleList').getByText('Added from Overview',{exact:true}).isVisible());
 await page.locator('#overviewTabSchedule').focus();await page.keyboard.press('ArrowRight');await visiblePane('Videos');
 assert.deepEqual(await page.locator('#overviewVideoMetrics strong').allTextContents(),['4','2']);
 assert.match(await page.locator('#overviewVideoTypes').innerText(),/Shoot \+ Edit\s+3/);assert.match(await page.locator('#overviewVideoTypes').innerText(),/Edit Only\s+1/);
 assert.doesNotMatch(await page.locator('#overviewVideos').innerText(),/₹|Cash flow|Poster project/);
 await page.keyboard.press('Home');await visiblePane('Finance');await page.getByRole('button',{name:'Reports',exact:true}).click();await page.locator('#view-reports').waitFor();await page.getByRole('button',{name:'← Overview',exact:true}).click();await visiblePane('Finance');
 await page.getByRole('button',{name:'Open Settings'}).click();await page.getByRole('button',{name:/Sign out/}).click();await page.locator('#login').waitFor();assert.equal(await page.locator('#upcomingScheduleList').textContent(),'');assert.equal(await page.locator('#overviewVideoRecent').textContent(),'');
 assert.deepEqual(errors,[]);console.log('PASS Overview tabs: Finance default only, Schedule sorted/filter and edit/add/view, Videos quantity-only, keyboard, route retention, five viewports, sign-out data clearing. Screens '+folder);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
