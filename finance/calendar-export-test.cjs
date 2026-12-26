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
  const customer={id:'biz',name:'Business customer',phone:'9999999999',email:'private-contact@example.invalid',notes:'PRIVATE_CUSTOMER_MEMO'};
  const base={customer_id:'biz',date:'2026-02-02',created_at:'2026-02-02T00:00:00Z',qty:1,unit:10000,title:'Synthetic business',service:'video',method:'',note:'',voided_at:null};
  const entries=[{...base,id:'sale',kind:'sale',amount:10000},{...base,id:'paid',kind:'payment',amount:5000},{...base,id:'expense',kind:'expense',amount:1000}];
  const recentDate=new Date().toISOString().slice(0,10);
  entries.push({...base,id:'recent-sale',date:recentDate,created_at:recentDate+'T00:00:00Z',kind:'sale',title:'Current project',qty:3,unit:120000,amount:360000},{...base,id:'recent-paid',date:recentDate,created_at:recentDate+'T00:00:00Z',kind:'payment',title:'Current project payment',amount:140000},{...base,id:'recent-expense',date:recentDate,created_at:recentDate+'T00:00:00Z',kind:'expense',title:'Location travel',amount:50000});
  entries.find(x=>x.id==='sale').work_type='edit_only';entries.find(x=>x.id==='recent-sale').work_type='shoot_edit';entries.push({...base,id:'posters',kind:'sale',service:'design',title:'Poster project',qty:2,amount:20000});
  const day=offset=>{const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());let d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
  const event=(id,title,date,time,status='planned',customer_id=null,contact_name='')=>({id,title,date,time,status,customer_id,contact_name,location:'Studio',note:''});
  const schedules=[event('tomorrow','Tomorrow shoot',day(1),'09:30','planned','biz'),event('late','Today late',day(0),'18:00'),event('untimed','Today no time',day(0),''),event('early','Today early',day(0),'08:00','planned',null,'External contact'),event('past','Yesterday',day(-1),'08:00'),event('done','Completed shoot',day(0),'09:00','completed'),event('cancel','Cancelled shoot',day(1),'10:00','cancelled'),event('future','Future shoot',day(3),'10:00')];
  schedules.find(s=>s.id==='tomorrow').note='SENSITIVE_SCHEDULE_NOTE';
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



 const dir='/tmp/vapourledger-v13-calendar';fs.mkdirSync(dir,{recursive:true});
 await page.locator('#overviewTabSchedule').click();
 const calendar=page.getByRole('button',{name:'Calendar: Tomorrow shoot',exact:true});
 await calendar.waitFor();assert(await calendar.evaluate(e=>e.getBoundingClientRect().height>=44));
 const assertTimed=ics=>{
  assert(ics.endsWith('\r\n'));assert(!/(^|[^\r])\n/.test(ics));
  const lines=ics.split('\r\n');assert(lines.every(line=>Buffer.byteLength(line,'utf8')<=75));
  const unfolded=ics.replace(/\r\n[ \t]/g,'');assert.match(unfolded,/BEGIN:VEVENT\r\nUID:schedule-tomorrow@/);
  const utc=new Date(day(1)+'T09:30:00+05:30'),stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  assert(unfolded.includes('DTSTART:'+stamp(utc)+'\r\n'));assert(unfolded.includes('DTEND:'+stamp(new Date(utc.getTime()+3600000))+'\r\n'));
  assert.match(unfolded,/SUMMARY:Tomorrow shoot\r\n/);assert.match(unfolded,/DESCRIPTION:Business customer\r\nLOCATION:Studio\r\n/);
  assert.doesNotMatch(unfolded,/9999999999|private-contact|PRIVATE_CUSTOMER_MEMO|SENSITIVE_SCHEDULE_NOTE|ATTENDEE:/);
 };
 // Force browser download when Web Share is unsupported.
 await page.evaluate(()=>{Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw Error('must not share')}})});
 let pending=page.waitForEvent('download');await calendar.click();let dl=await pending;assert.match(dl.suggestedFilename(),/\.ics$/);
 const downloaded=fs.readFileSync(await dl.path(),'utf8');assertTimed(downloaded);assert(await page.locator('#modal').isHidden());
 // Verify a true share-capable client receives exactly one generated calendar file.
 await page.evaluate(()=>{Object.defineProperty(navigator,'canShare',{configurable:true,value:p=>p.files.length===1});Object.defineProperty(navigator,'share',{configurable:true,value:async p=>{window.__calendarShare={name:p.files[0].name,type:p.files[0].type,text:await p.files[0].text()}}})});
 await calendar.click();await page.waitForFunction(()=>!!window.__calendarShare);
 const shared=await page.evaluate(()=>window.__calendarShare);assert.match(shared.name,/\.ics$/);assert.match(shared.type,/text\/calendar/);assertTimed(shared.text);
 assert.equal(shared.text.match(/^UID:.*$/m)[0],downloaded.match(/^UID:.*$/m)[0]);
 // AbortError is user's cancellation: no forced download.
 await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{window.__calendarCancelled=true;throw new DOMException('Cancelled','AbortError')}}));
 let forcedDownload=false;const onDownload=()=>{forcedDownload=true};page.on('download',onDownload);
 await calendar.click();await page.waitForFunction(()=>window.__calendarCancelled);await page.waitForTimeout(250);assert(!forcedDownload);page.off('download',onDownload);
 // A non-cancellation share failure falls back to an ordinary file download.
 await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw Error('Share unavailable')}}));
 pending=page.waitForEvent('download');await calendar.click();dl=await pending;assertTimed(fs.readFileSync(await dl.path(),'utf8'));
 // All-day date uses exclusive next calendar date; Unicode and newline escaping
 // preserve information without permitting new ICS properties.
 const unit=await page.evaluate(()=>scheduleICS({id:'test',date:'2027-12-31',time:'',title:'അ'.repeat(60)+',;\\\r\nATTENDEE:injection',location:'Studio\r\nEND:VEVENT',note:'DO NOT EXPORT'},'',new Date('2026-12-26T00:00:00Z')));
 assert(unit.split('\r\n').every(line=>Buffer.byteLength(line,'utf8')<=75));const unf=unit.replace(/\r\n /g,'');
 assert.match(unf,/DTSTART;VALUE=DATE:20271231\r\nDTEND;VALUE=DATE:20280101\r\n/);assert.match(unf,/SUMMARY:അ{60}\\,\\;\\\\\\nATTENDEE:injection\r\n/);assert.match(unf,/LOCATION:Studio\\nEND:VEVENT\r\n/);assert.equal((unf.match(/\r\nEND:VEVENT\r\n/g)||[]).length,1);assert.doesNotMatch(unf,/DO NOT EXPORT/);
 assert.equal(await page.evaluate(()=>{try{scheduleICS({id:'bad',date:'2026-02-31',time:'08:00'});return false}catch{return true}}),true);
 // Both the overview and Schedule routes remain touch friendly and no horizontal overflow.
 for(const [w,h] of [[320,568],[390,844],[820,1180],[1280,800],[1680,1050]]){
  await page.setViewportSize({width:w,height:h});
  await page.locator('nav [data-view=home]').click();await page.locator('#overviewTabSchedule').click();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overview overflow '+w);
  if([390,1280].includes(w))await page.screenshot({path:dir+'/overview-'+w+'.png',fullPage:true});
  await page.locator('#overviewViewSchedule').click();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'schedule overflow '+w);
  await page.locator('#scheduleFilter').selectOption('all');
  assert.equal(await page.getByRole('button',{name:'Calendar: Completed shoot'}).count(),0);assert.equal(await page.getByRole('button',{name:'Calendar: Cancelled shoot'}).count(),0);
  assert(await page.getByRole('button',{name:'Calendar: Tomorrow shoot',exact:true}).isVisible());
  if([390,1280].includes(w))await page.screenshot({path:dir+'/schedule-'+w+'.png',fullPage:true});
 }
 // Direct main Schedule action works too.
 await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false}));pending=page.waitForEvent('download');await page.getByRole('button',{name:'Calendar: Tomorrow shoot',exact:true}).click();dl=await pending;assertTimed(fs.readFileSync(await dl.path(),'utf8'));
 assert.deepEqual(errors,[]);console.log('PASS calendar ICS UTF-8 folding, escapes, private fields, IST/one-hour, all-day/year rollover, stable UID, file download, share, cancel and failure fallback, planned-only controls and five widths. Screens '+dir);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
