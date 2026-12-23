const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const siteRoot='https://soulofsinan.github.io/vapourwavers/';
const publicPages=['index.html','gallery.html','reels.html','packages.html','places.html','contact.html'];
function local(url){return path.join(root,new URL(url).pathname.slice('/vapourwavers/'.length))}
function verify(dir,pages,appName,background){
 const base=new URL(dir,siteRoot),manifestURL=new URL('manifest.webmanifest',base);
 const m=JSON.parse(fs.readFileSync(local(manifestURL),'utf8'));
 assert.equal(new URL(m.id,base.origin).href,base.href);
 assert.equal(new URL(m.start_url,manifestURL).href,base.href);
 assert.equal(new URL(m.scope,manifestURL).href,base.href);
 assert.equal(m.display,'standalone');
 for(const file of pages){
  const html=fs.readFileSync(path.join(root,dir,file),'utf8');
  assert.match(html,/rel="manifest" href="manifest.webmanifest"/);
  const touch=html.match(/rel="apple-touch-icon" sizes="180x180" href="([^"]+)"/)[1];
  const touchFile=fs.readFileSync(local(new URL(touch,base)));assert.equal(touchFile.readUInt32BE(16),180);assert.equal(touchFile.readUInt32BE(20),180);
  assert.match(touch,new RegExp(appName+'-app-180'));
 }
 for(const icon of m.icons){const png=fs.readFileSync(local(new URL(icon.src,manifestURL)));const size=Number(icon.sizes.split('x')[0]);assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);assert(icon.purpose.includes('maskable'))}
 assert.match(fs.readFileSync(path.join(root,'assets',appName+'-app.svg'),'utf8'),new RegExp(background));
 return m;
}
const publicManifest=verify('./',publicPages,'website','#512579');
const adminManifest=verify('admin/',['index.html'],'admin','#b32740');
assert.notEqual(publicManifest.id,adminManifest.id);
assert.notEqual(publicManifest.short_name,adminManifest.short_name);
console.log('PASS distinct website and admin app identities, relative launch URLs, Apple touch icons, manifest PNG sizes and colors.');
