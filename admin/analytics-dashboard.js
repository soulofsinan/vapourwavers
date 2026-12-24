const labels={home:'Home',gallery:'Gallery',reels:'Reels',packages:'Packages',places:'Places',contact:'Contact'};
const ist={timeZone:'Asia/Kolkata'};
const when=value=>new Intl.DateTimeFormat('en-IN',{...ist,dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
const count=n=>new Intl.NumberFormat('en-IN').format(n);
export function mountAnalyticsDashboard(view,api){
 const studio=view.closest('#studio'), report=view.querySelector('#analyticsReport'), status=view.querySelector('#analyticsStatus'), refresh=view.querySelector('#refreshAnalytics');
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 let request=0,visible=false,offset=0,snapshot=null;
 const canOpen=()=>!view.hidden&&studio&&!studio.hidden;
 const group=(name,rows,description)=>{
  const box=el('section',undefined,'analytics-group'),list=el('ul');
  box.append(el('h2',name));
  for(const row of rows){const item=el('li');item.append(el('span',description(row)),el('strong',count(row.total)));list.append(item);}
  if(rows.length)box.append(list);else box.append(el('p','No data yet.'));return box;
 };
 function draw(data){
  const totals=el('div',undefined,'analytics-metrics');
  for(const [label,value] of [['Opted-in sessions',data.sessions],['Unique page views',data.pageViews],['Unique reel watches',data.reelViews]]){
   const metric=el('div');metric.append(el('span',label),el('strong',count(value)));totals.append(metric);
  }
  const breakdown=el('div',undefined,'analytics-breakdown');
  breakdown.append(group('Pages',data.pages,row=>labels[row.page]||row.page),group('Popular reels',data.reels,row=>row.name),group('Referral sources',data.sources,row=>row.referral),group('Device & browser',data.devices,row=>[row.device,row.os,row.browser].join(' · ')));
  const log=el('section',undefined,'analytics-group analytics-log');log.append(el('h2','Visitor log'),el('p','Anonymous sessions active today. Each page or reel is counted once per session.'));
  if(!data.log.length)log.append(el('p','No opted-in visits yet.'));
  for(const [index,row] of data.log.entries()){
   const item=el('details'),summary=el('summary'),visit=el('div');
   visit.append(el('strong','Visit '+row.visit_code+' · '+when(row.arrived_at)+' IST'),el('small',[row.os,row.device,row.browser,row.referral].join(' · ')));
   summary.append(visit);item.append(summary);
   const events=el('ol');
   for(const event of row.events||[]){
    const line=el('li');
    line.append(el('strong',event.reel?'Watched · '+event.reel:'Page · '+(labels[event.page]||event.page)),el('small',when(event.at)+' IST'));
    events.append(line);
   }
   item.setAttribute('aria-label','Anonymous visit '+(index+1));item.append(events);log.append(item);
  }
  const page=el('div',undefined,'analytics-pagination'),prev=el('button','Previous'),next=el('button','Next');
  prev.type=next.type='button';prev.disabled=offset===0;next.disabled=offset+25>=data.sessions;
  prev.onclick=()=>void load(Math.max(0,offset-25),snapshot);next.onclick=()=>void load(offset+25,snapshot);
  page.append(prev,el('span',data.sessions===0?'0 visits':(offset+1)+'–'+Math.min(offset+25,data.sessions)+' of '+count(data.sessions)+' visits'),next);
  log.append(page);report.replaceChildren(totals,breakdown,log);
 }
 async function load(wanted=0,asOf=null){
  if(!canOpen())return;
  const id=++request;refresh.disabled=true;status.textContent='Loading today’s visits…';
  report.querySelectorAll('.analytics-pagination button').forEach(b=>b.disabled=true);
  try{
   const {data,error}=await api.rpc('analytics_today',{p_offset:wanted,p_snapshot:asOf});if(error)throw error;
   if(id!==request||!canOpen())return;
   offset=data.offset??wanted;snapshot=data.snapshot??null;draw(data);status.textContent='';
  }catch{
   if(id===request&&canOpen()){report.replaceChildren();status.textContent='Analytics unavailable. Refresh to start a new visit snapshot, or check your connection and editor access.';}
  }finally{if(id===request)refresh.disabled=false;}
 }
 function sync(){
  const open=canOpen();
  if(open===visible)return;visible=open;
  if(open)void load();else{request++;refresh.disabled=false;status.textContent='';report.replaceChildren();}
 }
 refresh.onclick=()=>void load();
 const observer=new MutationObserver(sync);observer.observe(view,{attributes:true,attributeFilter:['hidden']});observer.observe(studio,{attributes:true,attributeFilter:['hidden']});sync();
 return ()=>{observer.disconnect();refresh.onclick=null;request++;report.replaceChildren();};
}
