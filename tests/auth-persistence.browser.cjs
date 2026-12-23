'use strict';
// Exercise the committed Supabase browser bundle against a synthetic local Auth
// endpoint. No real project, credentials, data or storage are accessed.
const assert=require('node:assert/strict'), http=require('node:http'), fs=require('node:fs');
const path=require('node:path'),{chromium}=require('playwright');
const auth=fs.readFileSync(path.resolve(__dirname,'../admin/auth.js'));
const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'test@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z',created_at:'2026-01-01T00:00:00Z',app_metadata:{},user_metadata:{}};
const jwt=(obj)=>Buffer.from(JSON.stringify(obj)).toString('base64url');
const token=jwt({alg:'HS256',typ:'JWT'})+'.'+jwt({sub:user.id,aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})+'.synthetic';
let loggedIn=0,loggedOut=0,refreshed=0;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/auth.js'){res.setHeader('Content-Type','text/javascript');return res.end(auth)}
 if(u.pathname==='/auth/v1/token'&&req.method==='POST'){if(u.searchParams.get('grant_type')==='refresh_token')refreshed++;else loggedIn++;res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({access_token:token,refresh_token:'synthetic-refresh',expires_in:3600,token_type:'bearer',user}))}
 if(u.pathname==='/auth/v1/logout'&&req.method==='POST'){loggedOut++;res.statusCode=204;return res.end()}
 if(u.pathname==='/auth/v1/user'&&req.method==='GET'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(user))}
 if(u.pathname==='/'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><script src="/auth.js"></script><script>window.api=studioClient(location.origin,"synthetic-public-key");</script>')}
 res.statusCode=404;res.end();
});
(async()=>{
 let browser;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox']});
  const context=await browser.newContext();
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const page=await context.newPage();
  await page.goto(origin);
  assert.equal(await page.evaluate(async()=> (await api.auth.getSession()).data.session),null);
  const signIn=await page.evaluate(async()=>{const {data,error}=await api.auth.signInWithPassword({email:'test@example.invalid',password:'synthetic-password'});return {id:data.user?.id,error:error?.message}});
  assert.equal(signIn.error,undefined);assert.equal(signIn.id,user.id);assert.equal(loggedIn,1);
  assert(await page.evaluate(()=>!!localStorage.getItem('vapourwavers-studio-v1')));
  await page.reload();assert.equal(await page.evaluate(async()=> (await api.auth.getSession()).data.session?.user.id),user.id);
  const next=await context.newPage();await next.goto(origin);assert.equal(await next.evaluate(async()=> (await api.auth.getSession()).data.session?.user.id),user.id);
  assert.equal(loggedIn,1);
  // Restore a synthetically expired token through refresh, not a new password login.
  await next.close();
  await page.evaluate(()=>{const key='vapourwavers-studio-v1',session=JSON.parse(localStorage.getItem(key));session.expires_at=Math.floor(Date.now()/1000)-60;localStorage.setItem(key,JSON.stringify(session))});
  await page.reload();assert.equal(await page.evaluate(async()=> (await api.auth.getSession()).data.session?.user.id),user.id);
  assert(refreshed>=1);assert.equal(loggedIn,1);
  const signedOut=await page.evaluate(async()=>{const {error}=await api.auth.signOut({scope:'local'});return error?.message});
  assert.equal(signedOut,undefined);assert.equal(loggedOut,1);
  await page.reload();assert.equal(await page.evaluate(async()=> (await api.auth.getSession()).data.session),null);
  assert.equal(await page.evaluate(()=>localStorage.getItem('vapourwavers-studio-v1')),null);
  console.log('PASS real browser Auth bundle preserves sessions across reload and tab reopen, and sign-out clears the device.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
