'use strict';
// Isolated controller checks; all authentication responses are synthetic.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../admin/studio.js'),'utf8');
const code=source.slice(source.indexOf('// The fixed Studio recovery URL'),source.indexOf('function showLogin(message,canRetry=false)'));
function fixture(url='https://example.test/admin/index.html',state={}){
 const nodes=new Map(),records=[],stored=new Map();let pending=Promise.resolve();
 const E=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,disabled:false,textContent:'',classList:{toggle(){}},reset(){for(const f of Object.values(this.elements||{}))f.value=''}});return nodes.get(id)};
 const email={value:'test@example.invalid',reportValidity:()=>true},user={id:'test',email:email.value,email_confirmed_at:'2026-01-01'};
 const recoveryForm=E('#recoveryForm'),changeForm=E('#changePasswordForm');
 for(const form of [recoveryForm,changeForm])form.elements={password:{value:''},confirm:{value:''},current:{value:''}};
 const res=data=>Promise.resolve({data,error:null}),fail=message=>Promise.resolve({error:Error(message)});
 const sessionStorage={getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
 const context={URL,URLSearchParams,location:new URL(url),history:{replaceState:(...args)=>records.push(['scrub',args[2]])},sessionStorage,$:E,access:{elements:{email}},run:job=>{pending=job();return pending},notify:m=>records.push(['notify',m]),showLogin:m=>records.push(['login',m]),checked:async p=>{const {data,error}=await p;if(error)throw error;return data},api:{rpc:n=>res(state.editor!==false),auth:{getUser:()=>res({user:state.session?user:null}),resetPasswordForEmail:(e,o)=>{records.push(['email',e,o.redirectTo]);return res({})},setSession:({access_token})=>{if(access_token!=='valid')return fail('invalid');state.session=true;return res({user})},updateUser:({password})=>{state.password=password;records.push(['update']);return res({})},signOut:({scope})=>{state.session=false;records.push(['logout',scope]);return res({})},signInWithPassword:({password})=>password===state.password?res({user}):fail('Invalid login')}}};
 vm.createContext(context);vm.runInContext(code,context);
 return {E,records,state,execute:name=>vm.runInContext(name+'()',context),submit:async form=>{form.onsubmit({preventDefault(){},currentTarget:form});await pending},settle:()=>pending,recoveryForm,changeForm};
}
(async()=>{
 const norm=fixture();norm.E('#forgotPassword').onclick();await norm.settle();assert.deepEqual(norm.records[0],['email','test@example.invalid','https://example.test/admin/?recovery=1']);
 const invalid=fixture('https://example.test/admin/?recovery=1#type=recovery&access_token=bad&refresh_token=refresh');assert(await invalid.execute('restoreRecovery'));assert(invalid.records.some(v=>v[0]==='login'));assert(invalid.E('#recoverPassword').hidden);
 const revoked=fixture('https://example.test/admin/?recovery=1#type=recovery&access_token=valid&refresh_token=refresh',{editor:false});assert(await revoked.execute('restoreRecovery'));assert(!revoked.state.session);assert(revoked.E('#recoverPassword').hidden);
 const valid=fixture('https://example.test/admin/?recovery=1#type=recovery&access_token=valid&refresh_token=refresh');assert(await valid.execute('restoreRecovery'));assert(!valid.E('#recoverPassword').hidden);assert(valid.E('#studio').hidden);assert.deepEqual(valid.records[0],['scrub','/admin/']);
 const form=valid.recoveryForm;form.elements.password.value='new-password';form.elements.confirm.value='bad-password';await valid.submit(form);assert.equal(valid.state.password,undefined);assert.match(valid.E('#recoveryStatus').textContent,/do not match/);
 form.elements.confirm.value='new-password';await valid.submit(form);assert.equal(valid.state.password,'new-password');assert(!valid.state.session);assert(valid.records.some(v=>v[0]==='logout'&&v[1]==='global'));
 const changed=fixture(undefined,{session:true,password:'old-password'}),cf=changed.changeForm;cf.elements.current.value='wrong-password';cf.elements.password.value=cf.elements.confirm.value='replacement-password';await changed.submit(cf);assert.equal(changed.state.password,'old-password');assert.match(changed.E('#changePasswordStatus').textContent,/Invalid login/);cf.elements.current.value='old-password';await changed.submit(cf);assert.equal(changed.state.password,'replacement-password');assert.match(changed.E('#changePasswordStatus').textContent,/successfully/);
 console.log('PASS Studio password controllers: fixed callback, URL scrubbing, role guard, mismatch rejection, verified recovery update, sign-out, current password verification.');
})().catch(e=>{console.error(e);process.exitCode=1});
