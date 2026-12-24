'use strict';
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.VW_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'..'), fixtures=fs.readFileSync(path.join(__dirname,'admin-studio.browser.cjs'),'utf8');
const sample={id:'00000000-0000-4000-8000-000000000009',name:'Studio Test <img>',phone:'+919987654321',package_name:'Demo Package',price_rupees:899,offer_event:'Christmas Special',offer_until:'2027-01-02T10:00:00Z',advance_paise:8990,shoot_at:'2027-01-01T08:30:00Z',status:'new',notes:'Synthetic venue <img>',created_at:'2026-12-23T08:00:00Z'};
const mock=fixtures.split('const mock=String.raw\x60')[1].split('\x60;\n(async()=>')[0].replace('rpc:async(fn,args)=>{',
 'rpc:async(fn,args)=>{if(fn==="list_booking_requests"&&window.__bookingLeadRows)return ok(window.__bookingLeadRows);if(fn==="list_booking_requests"&&window.__bookingError)return {error:{message:"Synthetic failure"}};if(fn==="list_booking_requests"&&(window.__bookingEmpty||window.__bookingDeleted))return ok([]);if(fn==="list_booking_requests")return ok(window.__request?[window.__request]:[window.__request='+JSON.stringify(sample)+']);if(fn==="delete_booking_request"){window.__deleteCalls=(window.__deleteCalls||0)+1;if(window.__deleteError)return {error:{message:"Synthetic delete error"}};if(window.__deleteStale||args.p_id!==window.__request.id||args.p_expected!==window.__request.status)return ok(false);window.__bookingDeleted=true;return ok(true);}if(fn==="set_booking_request_status"){if(args.p_id!==window.__request.id||args.p_expected!==window.__request.status)return ok(false);window.__request.status=args.p_next;return ok(true);}');
const posts=[];
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://local');
 if(url.pathname.startsWith('/rest/v1/')){
  res.setHeader('Content-Type','application/json');
  if(['submit_booking_request','submit_contact_request'].some(x=>url.pathname==='/rest/v1/rpc/'+x)){
   assert.equal(req.method,'POST');assert.equal(url.search,'');let body='';req.on('data',p=>body+=p);
   req.on('end',()=>{posts.push(JSON.parse(body));res.end(JSON.stringify(posts.length===1?'quote_changed':'accepted'));});return;
  }
  if(url.pathname==='/rest/v1/packages')return res.end(JSON.stringify([{id:1,name:'Demo Package',active:true,price:949,position:0,special_price:posts.length?899:919,special_until:new Date(Date.now()+86400000).toISOString().slice(0,16)+':00Z'}]));
  return res.end('[]');
 }
 const file=path.resolve(root,'.'+url.pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
 res.setHeader('Content-Type',type[path.extname(file)]||'application/octet-stream');
 fs.createReadStream(file).pipe(res);
});
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium'});
  const page=await browser.newPage({viewport:{width:390,height:850},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin)return route.abort();
   if(u.pathname==='/data.js')return route.fulfill({body:fs.readFileSync(root+'/data.js','utf8').replace(/https:\/\/[^']+\.supabase\.co/,origin),contentType:'text/javascript'});
   if(u.pathname==='/admin/auth.js')return route.fulfill({body:mock,contentType:'text/javascript'});
   return route.continue();
  });
  await page.goto(origin+'/contact.html?package=1');
  assert.equal(new URL(await page.locator('.numbers a.chat').getAttribute('href')).searchParams.get('text'),'*WEBSITE ENQUIRY*');
  assert.equal(await page.locator('header a.cta').getAttribute('href'),'contact.html#booking');
  await page.locator(".booking-offer-price").filter({hasText:"919"}).waitFor();
  assert.equal(await page.locator('select').inputValue(),'1');
  const indiaTomorrow=new Date(Date.now()+106200000).toISOString().slice(0,10);
  await page.getByLabel('Your name',{exact:true}).fill('Site test');
  await page.getByLabel('Phone number',{exact:true}).fill('9987654321');
  await page.getByLabel('Shoot date',{exact:true}).fill(indiaTomorrow);
  await page.getByLabel('Shoot time (IST)',{exact:true}).fill('15:30');
  await page.getByLabel('Notes (optional)',{exact:true}).fill('Dummy client note');
  const submit=page.getByRole('button',{name:'Send booking request'});
  await submit.click();assert.equal(posts.length,0);
  const consent=page.getByRole('checkbox',{name:/Use these details/});
  for(const width of [320,390]){
   await page.setViewportSize({width,height:850});
   await consent.scrollIntoViewIfNeeded();
   const hit=await consent.evaluate(el=>{const r=el.getBoundingClientRect();const style=getComputedStyle(el);return {appearance:style.appearance,padding:style.padding,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el}});
   assert.notEqual(hit.appearance,'none','Native checkbox appearance must not be reset');
   assert.equal(hit.hit,true);
   await consent.tap();assert.equal(await consent.isChecked(),true);
   await page.locator('.booking-consent span').tap();assert.equal(await consent.isChecked(),false);
  }
  await consent.tap();await submit.click();
  await page.getByText(/package or offer changed/i).waitFor();
  await page.locator('.booking-offer-price').filter({hasText:'899'}).waitFor();
  assert.equal(await consent.isChecked(),false);
  await page.locator('.booking-consent span').tap();assert.equal(await consent.isChecked(),true);await submit.click();
  await page.getByText(/Your booking is not confirmed yet/).waitFor();
  assert.equal(posts.length,2);assert.equal(posts[1].p_quote,899);assert.equal(posts[1].p_phone,'9987654321');
  assert.match(page.url(),/contact\.html\?package=1$/);assert.doesNotMatch(page.url(),/9987654321|Dummy/i);
  for(const kind of ['talk','callback']){
   await page.goto(origin+'/contact.html');
   await page.locator('[data-request-kind='+kind+']').tap();
   await page.getByLabel('Your name',{exact:true}).fill('Synthetic Lead');
   await page.getByLabel('Phone number',{exact:true}).fill('9987654322');
   assert.equal(await page.locator('#bookingPackageFields').isVisible(),false);
   await page.locator('.booking-consent span').tap();
   await page.locator('#booking button[type=submit]').tap();
   await page.getByText(/We will contact you soon.*Reference:/).waitFor();
   assert.equal(posts.at(-1).p_kind,kind);
   assert.equal('p_quote' in posts.at(-1),false);
   assert.equal(await page.locator('#bookingWhatsApp').isVisible(),kind==='talk');
   if(kind==='talk'){
    const url=new URL(await page.locator('#bookingWhatsApp').getAttribute('href'));
    assert.equal(url.hostname,'wa.me');assert.match(url.searchParams.get('text'),/^\*WEBSITE ENQUIRY\*\nReference: [A-F0-9]{8}$/);assert.doesNotMatch(url.search,/9987654322|Synthetic/);
   }
  }
  await page.goto(origin+'/admin/index.html');
  await page.locator('#access [name=email]').fill('editor@example.invalid');
  await page.locator('#access [name=password]').fill('synthetic-password');
  await page.locator('#access button.cta').click();
  await page.locator('#studio').waitFor();
  const nav=page.locator('#studio>nav');
  assert.deepEqual((await nav.locator('button').allTextContents()).map(s=>s.trim()),['New Reel','Gallery','Packages','Booking Requests']);
  await nav.getByRole('button',{name:'Booking Requests'}).click();
  await page.locator('#bookings h2').filter({hasText:'Studio Test <img>'}).waitFor();
  assert.equal(await page.locator('#bookings img').count(),0);
  assert.equal(await page.getByRole('link',{name:/Call /}).getAttribute('href'),'tel:+919987654321');
  const reply=new URL(await page.getByRole('link',{name:'WhatsApp client'}).getAttribute('href'));
  assert.equal(reply.pathname,'/919987654321');
  assert.match(reply.searchParams.get('text'),/^\*VAPOURWAVERS BOOKING\*\nPackage: Demo Package\nDate & time: .+ IST\nOffer: Christmas Special\nQuoted Offer Price: \*₹899\* \/ video$/);
  assert.doesNotMatch(reply.searchParams.get('text'),/Synthetic venue|Studio Test/);
  await page.getByRole('button',{name:'Mark contacted'}).click();
  await page.getByText(/Marked contacted/).waitFor();
  await page.getByRole('button',{name:'Mark confirmed'}).click();
  await page.getByText(/Marked confirmed/).waitFor();
  await page.getByRole('button',{name:'Mark closed'}).click();
  await page.getByText(/Marked closed/).waitFor();
  await page.locator('#accountToggle').click();
  for(const id of ['seasons','analytics','places']){
   await page.locator('[data-settings-view='+id+']').click();
   await page.locator('#'+id).waitFor();
   await page.locator('#'+id+' [data-settings-back]').click();
   await page.locator('#settings').waitFor();
  }
  await page.locator('#settingsBack').click();await page.locator('#bookings').waitFor();
  for(const width of [320,390,820,1100]){
   await page.setViewportSize({width,height:850});
   assert.ok(await nav.evaluate(el=>el.scrollWidth<=el.clientWidth));
   assert.ok(await page.locator('#bookings').evaluate(el=>el.scrollWidth<=el.clientWidth));
  }
  await page.setViewportSize({width:320,height:850});
  const remove=page.getByRole('button',{name:/Delete request for Studio Test/});
  await remove.waitFor();
  page.once('dialog',dialog=>{assert.match(dialog.message(),/Permanently delete this Closed request/);assert.doesNotMatch(dialog.message(),/Studio Test|9987654321/);return dialog.dismiss();});
  await remove.tap();
  assert.equal(await page.evaluate(()=>window.__deleteCalls||0),0);
  assert.equal(await page.locator('.booking-request-card').count(),1);
  await page.evaluate(()=>window.__deleteStale=true);
  page.once('dialog',dialog=>dialog.accept());await remove.tap();
  await page.getByText('Request changed or was already removed.',{exact:false}).waitFor();
  assert.equal(await page.locator('.booking-request-card').count(),1);
  await page.evaluate(()=>{window.__deleteStale=false;window.__deleteError=true;});
  page.once('dialog',dialog=>dialog.accept());await remove.tap();
  await page.getByText('Could not delete this request.',{exact:false}).waitFor();
  assert.equal(await page.locator('.booking-request-card').count(),1);
  await page.evaluate(()=>window.__deleteError=false);
  page.once('dialog',dialog=>dialog.accept());await remove.tap();
  await page.getByText('Request deleted.',{exact:false}).waitFor();
  assert.equal(await page.locator('.booking-request-card').count(),0);
  assert.equal(await page.evaluate(()=>window.__deleteCalls),3);
  await page.evaluate(()=>window.__bookingError=true);
  await page.locator('[data-booking-refresh]').click();
  await page.getByText('Could not load requests.',{exact:false}).waitFor();
  await page.evaluate(()=>{window.__bookingError=false;window.__bookingEmpty=true;});
  await page.locator('[data-booking-refresh]').click();
  await page.getByText('No booking requests yet.',{exact:true}).waitFor();
  await page.evaluate(()=>{window.__bookingLeadRows=[
    {id:'lead1',request_kind:'talk',name:'Talk Test',phone:'+919987654322',package_name:null,price_rupees:null,shoot_at:null,notes:'Private note',created_at:'2026-12-23T08:00:00Z',status:'new'},
    {id:'lead2',request_kind:'callback',name:'Callback Test',phone:'+919987654323',package_name:null,price_rupees:null,shoot_at:null,notes:'',created_at:'2026-12-23T08:00:00Z',status:'contacted'}];});
  await page.locator('[data-booking-refresh]').click();
  await page.getByRole('heading',{name:'Talk Test'}).waitFor();
  assert.equal(await page.locator('.booking-request-card').count(),2);
  assert.equal(await page.locator('.booking-facts').count(),0);
  const talk=page.locator('.booking-request-card').filter({hasText:'Talk Test'});
  assert.match(await talk.innerText(),/Talk to us/i);
  assert.doesNotMatch(new URL(await talk.getByRole('link',{name:'WhatsApp client'}).getAttribute('href')).searchParams.get('text'),/Private note|Talk Test/);
  assert.match(await page.locator('.booking-request-card').filter({hasText:'Callback Test'}).innerText(),/Callback/i);
  console.log('Booking browser: known-package form, consent, stale offer, private POST, request confirmation, Studio statuses, separate WhatsApp, Settings subnav and sizes.');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
