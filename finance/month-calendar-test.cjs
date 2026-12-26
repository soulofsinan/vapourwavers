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



 const folder='/tmp/vapourledger-v14-calendar';fs.mkdirSync(folder,{recursive:true});
 await page.locator('nav [data-view=schedule]').click();
 const grid=page.locator('#scheduleCalendarDays'),button=date=>grid.locator('[data-calendar-day="'+date+'"]');
 const monthDate=day(0).slice(0,7),monthLabel=(date)=>new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'-01T12:00:00Z'));
 assert.equal(await page.locator('#calendarMonthLabel').innerText(),monthLabel(monthDate));
 assert.equal(await button(day(0)).getAttribute('aria-current'),'date');
 assert.match(await button(day(0)).getAttribute('aria-label'),/3 planned, 1 completed/);
 assert.match(await button(day(1)).getAttribute('aria-label'),/1 planned, 0 completed/);
 assert(await button(day(0)).locator('.planned-marker').isVisible());assert(await button(day(0)).locator('.completed-marker').isVisible());
 assert.equal(await grid.locator('[tabindex="0"]').count(),1);
 // A day click ignores previous restrictive filters initially, then supports normal filters.
 await page.locator('#scheduleFilter').selectOption('upcoming');
 await page.locator('#scheduleCustomer').selectOption('biz');
 await button(day(0)).click();assert.equal(await button(day(0)).getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#scheduleFilter').inputValue(),'all');
 assert.equal(await page.locator('#scheduleCustomer').inputValue(),'');
 assert.match(await page.locator('#calendarSelectedCount').textContent(),/4 schedules/);
 assert.deepEqual(await page.locator('#scheduleList .row b').allTextContents(),['Today early','Completed shoot','Today late','Today no time']);
 await page.locator('#scheduleFilter').selectOption('completed');
 assert.deepEqual(await page.locator('#scheduleList .row b').allTextContents(),['Completed shoot']);
 await page.locator('#calendarClear').click();assert(await page.locator('#calendarSelection').isHidden());
 assert.equal(await page.locator('#scheduleFilter').inputValue(),'upcoming');assert.equal(await page.locator('#scheduleCustomer').inputValue(),'biz');
 // Month arrows work across year boundaries, Today's shortcut selects today's date.
 await page.locator('#calendarNext').click();const next=new Date(monthDate+'-01T12:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);
 assert.equal(await page.locator('#calendarMonthLabel').innerText(),monthLabel(next.toISOString().slice(0,7)));
 await page.locator('#calendarPrevious').click();assert.equal(await page.locator('#calendarMonthLabel').innerText(),monthLabel(monthDate));
 await page.locator('#calendarToday').click();assert.equal(await button(day(0)).getAttribute('aria-pressed'),'true');
 // Keyboard navigation follows the selected day; Enter applies the next date.
 await button(day(0)).focus();await page.keyboard.press('ArrowRight');
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.calendarDay),day(1));
 await page.keyboard.press('Enter');assert.equal(await button(day(1)).getAttribute('aria-pressed'),'true');
 assert.match(await page.locator('#scheduleList').innerText(),/Tomorrow shoot/);
 assert.doesNotMatch(await page.locator('#scheduleList').innerText(),/Today early/);
 // An empty day shows an explicit empty state. Add Schedule prefills tapped date.
 const emptyDay=monthDate+'-10';await button(emptyDay).click();assert.match(await page.locator('#scheduleList').innerText(),/No work matches this date/);
 await page.locator('#view-schedule [data-action=new-schedule]').click();await page.locator('#modal').waitFor();
 assert.equal(await page.locator('#modal [name=date]').inputValue(),emptyDay);
 await page.locator('#modal [name=title]').fill('Added from month calendar');await page.locator('#modal [name=time]').fill('10:30');
 await page.getByRole('button',{name:'Save schedule'}).click();await page.locator('#scheduleList').getByText('Added from month calendar',{exact:true}).waitFor();
 assert.match(await button(emptyDay).getAttribute('aria-label'),/1 planned, 0 completed/);
 assert.equal(await button(emptyDay).getAttribute('aria-pressed'),'true');
 assert.match(await page.locator('#calendarSelectedCount').textContent(),/1 schedule/);
 // Calendar export is still attached to each planned schedule, not cancelled/completed entries.
 await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false}));
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Calendar: Added from month calendar',exact:true}).click();const dl=await pending;
 const file=fs.readFileSync(await dl.path(),'utf8');assert.match(file,/BEGIN:VCALENDAR\r\n/);assert.match(file,/SUMMARY:Added from month calendar/);assert(file.includes('DTSTART:'+emptyDay.replace(/-/g,'')+'T050000Z'));
 // Inspect layout at five viewport sizes from the last navigation tab.
 for(const [w,h] of [[320,568],[390,844],[820,1180],[1280,800],[1680,1050]]){
  await page.setViewportSize({width:w,height:h});await page.locator('nav [data-view=schedule]').click();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+w);
  assert(await button(emptyDay).evaluate(e=>e.getBoundingClientRect().width>=24&&e.getBoundingClientRect().height>=40));
  if([390,1280].includes(w)){await page.waitForTimeout(4500);await page.screenshot({path:folder+'/selected-'+w+'.png',fullPage:true});}
 }
 // Overview's View schedule should show all upcoming work, not a stale selected day.
 await page.locator('nav [data-view=home]').click();await page.locator('#overviewTabSchedule').click();await page.locator('#overviewViewSchedule').click();
 assert(await page.locator('#calendarSelection').isHidden());assert.equal(await page.locator('#scheduleFilter').inputValue(),'upcoming');
 await page.getByRole('button',{name:'Open Settings'}).click();await page.getByRole('button',{name:/Sign out/}).click();await page.locator('#login').waitFor();
 assert.equal(await grid.textContent(),'');assert.equal(await page.locator('#scheduleList').textContent(),'');
 assert.deepEqual(errors,[]);console.log('PASS month calendar: last Schedule tab, date markers/counts, selected day and normal filters, previous/next/Today, keyboard, day prefill and saved marker, ICS intact, five widths, Overview reset and logout clearing. Screens '+folder);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
