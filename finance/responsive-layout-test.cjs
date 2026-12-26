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
  const snapshot={customers:[customer],entries,schedules:[],loanAccounts,loanEntries,profile:{owner:true,name:'Mock Owner',email:'owner@example.invalid'}};
  const site='http://localhost:8839';
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin===site){
    if(u.pathname==='/api/snapshot')return route.fulfill({json:snapshot});if(u.pathname==='/api/members')return route.fulfill({json:{members:[]}});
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

  const sizes=[[320,568],[390,844],[820,1180],[1280,800],[1680,1050]];
  const folder='/tmp/vapourledger-v11-layout';fs.mkdirSync(folder,{recursive:true});
  const check=async(label,w)=>{
   const g=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,nav:document.querySelector('nav').getBoundingClientRect().toJSON(),main:document.querySelector('main').getBoundingClientRect().toJSON(),buttons:[...document.querySelectorAll('nav button')].map(b=>b.getBoundingClientRect().toJSON()),visible:[...document.querySelectorAll('.view:not([hidden])')].map(v=>v.id),overflow:[...document.querySelectorAll('#main *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.chart-scroll')).slice(0,10).map(e=>[e.tagName,e.id,e.className,e.getBoundingClientRect().right])}));
   assert(g.scroll<=g.width,label+' '+w+' '+JSON.stringify(g));
   assert.equal(g.buttons.length,4);assert(g.buttons.every(b=>b.height>=44&&b.width>=44));
   assert.equal(g.visible.length,1);
   if(w>760)assert(g.nav.right<g.main.left+124&&g.nav.width<=82);
   else assert(g.nav.bottom<=await page.evaluate(()=>innerHeight));
   assert(await page.locator('.brand-settings').isVisible());
  };
  for(const [w,h] of sizes){
   await page.setViewportSize({width:w,height:h});
   await page.locator('nav [data-view=home]').click();await check('home',w);
   if([390,1280,1680].includes(w))await page.screenshot({path:folder+'/home-'+w+'.png',fullPage:true});
   await page.getByRole('button',{name:'Reports',exact:true}).click();await page.locator('#reportFrom').fill('2026-02-01');await page.locator('#reportTo').fill('2026-02-28');await check('reports',w);
   if([390,1280,1680].includes(w))await page.screenshot({path:folder+'/reports-'+w+'.png',fullPage:true});
   await page.locator('nav [data-view=customers]').click();await check('customers',w);
   await page.getByRole('button',{name:'Loan Accounts →'}).click();await check('loan-accounts',w);
   await page.locator('#loanList .customer-card').filter({hasText:'Alice'}).click();await check('loan-detail',w);
   await page.locator('nav [data-view=entries]').click();await check('entries',w);
   if([390,1280].includes(w))await page.screenshot({path:folder+'/entries-'+w+'.png',fullPage:true});
   await page.getByRole('button',{name:'+ Entry',exact:true}).click();await page.locator('#modal').waitFor();
   assert(await page.locator('#modal').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'modal overflow '+w);
   const action=page.locator('#modal .dialog-actions .primary').first();if(w<=760)assert(await action.evaluate(e=>e.getBoundingClientRect().height>=44));
   if([390,1280].includes(w))await page.screenshot({path:folder+'/form-'+w+'.png'});
   await page.getByRole('button',{name:'Cancel',exact:true}).click();
   await page.locator('nav [data-view=schedule]').click();await check('schedule',w);
   await page.getByRole('button',{name:'Open Settings'}).click();await check('settings',w);
  }
  assert(await page.locator('#toast').isHidden());assert.deepEqual(errors,[]);console.log('PASS responsive Ledger: five viewports, every nav and subpage, modal, 44px nav targets, no horizontal overflow. Screens: '+folder);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
