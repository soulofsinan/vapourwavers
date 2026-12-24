const labels={home:'Home',gallery:'Gallery',reels:'Reels',packages:'Packages',places:'Places',contact:'Contact'};
const count=n=>new Intl.NumberFormat('en-IN').format(n);
export function mountAnalyticsDashboard(view,api){
 const studio=view.closest('#studio'), report=view.querySelector('#analyticsReport'), status=view.querySelector('#analyticsStatus'), refresh=view.querySelector('#refreshAnalytics'),period=view.querySelector('#analyticsPeriod');
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 let request=0,visible=false;
 const canOpen=()=>!view.hidden&&studio&&!studio.hidden;
 const group=(name,rows,description)=>{
  const box=el('section',undefined,'analytics-group'),list=el('ul');
  box.append(el('h2',name));
  for(const row of rows){const item=el('li');item.append(el('span',description(row)),el('strong',count(row.total)));list.append(item);}
  if(rows.length)box.append(list);else box.append(el('p','No data yet.'));return box;
 };
 function draw(data){
  const totals=el('div',undefined,'analytics-metrics');
  for(const [label,value] of [['Approximate visits',data.visits],['Page views',data.pageViews],['Reel watches',data.reelViews]]){
   const metric=el('div');metric.append(el('span',label),el('strong',count(value)));totals.append(metric);
  }
  const breakdown=el('div',undefined,'analytics-breakdown');
  breakdown.append(group('Pages',data.pages,row=>labels[row.page]||row.page),group('Popular reels',data.reels,row=>row.name),group('Device categories · page views',data.devices,row=>row.device));
  const note=el('p',data.since?'Aggregate analytics started '+data.since+' (IST). Monthly and yearly totals refer to the current calendar period.':'No aggregate counts recorded yet.','analytics-since');
  report.replaceChildren(totals,breakdown,note);
 }
 async function load(){
  if(!canOpen())return;
  const id=++request;refresh.disabled=true;status.textContent='Loading aggregate totals…';
  try{
   const {data,error}=await api.rpc('analytics_aggregate',{period_code:period.value});if(error)throw error;
   if(id!==request||!canOpen())return;
   draw(data);status.textContent='';
  }catch{
   if(id===request&&canOpen()){report.replaceChildren();status.textContent='Analytics unavailable. Check your connection and editor access.';}
  }finally{if(id===request)refresh.disabled=false;}
 }
 function sync(){
  const open=canOpen();
  if(open===visible)return;visible=open;
  if(open)void load();else{request++;refresh.disabled=false;status.textContent='';report.replaceChildren();}
 }
 refresh.onclick=()=>void load();period.onchange=()=>void load();
 const observer=new MutationObserver(sync);observer.observe(view,{attributes:true,attributeFilter:['hidden']});observer.observe(studio,{attributes:true,attributeFilter:['hidden']});sync();
 return ()=>{observer.disconnect();refresh.onclick=period.onchange=null;request++;report.replaceChildren();};
}
