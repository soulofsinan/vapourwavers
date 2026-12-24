(() => {
 const viewer=document.querySelector('.reel-viewer');
 if(!viewer)return;
 const body=document.body,description=viewer.querySelector('.reel-description');
 const summary=description?.querySelector('summary');
 const panels={
  comments:{dialog:document.querySelector('#reel-comments-panel'),trigger:viewer.querySelector('.reel-comments')},
  description:{dialog:document.querySelector('#reel-description-panel'),trigger:summary},
 };
 if(!panels.comments.dialog||!panels.description.dialog||!summary)return;
 let active=null, selected=null;
 const side=()=>body.classList.contains('rail-layout');
 const emit=()=>window.dispatchEvent(new Event('vw-reel-panel-change'));
 const show=(item,mode)=>{
  item.mode=mode;body.dataset.reelPanel=item.name;body.dataset.reelPanelMode=mode;
  item.dialog.setAttribute('aria-modal',String(mode==='modal'));
  item.trigger.setAttribute('aria-expanded','true');
  if(mode==='side')item.dialog.show();else item.dialog.showModal();
  item.dialog.querySelector('.engagement-close')?.focus({preventScroll:true});
 };
 function close(name,restoreFocus=true){
  if(!active||(name&&active.name!==name))return false;
  const item=active;active=null;
  delete body.dataset.reelPanel;delete body.dataset.reelPanelMode;
  item.trigger.setAttribute('aria-expanded','false');
  if(item.name==='description'&&!side()){
   item.trigger.removeAttribute('aria-expanded');item.trigger.removeAttribute('aria-controls');item.trigger.removeAttribute('aria-haspopup');
  }
  if(item.dialog.open)item.dialog.close();
  if(restoreFocus&&item.trigger.isConnected&&!item.trigger.closest('[hidden]'))item.trigger.focus({preventScroll:true});
  emit();return true;
 }
 function open(name){
  if(!selected||!panels[name])return false;
  if(active?.name===name){close(name);return false}
  close(null,false);
  if(name==='description')refreshDescription();
  const item=active={name,...panels[name]};
  try{show(item,side()?'side':'modal');emit();return true}
  catch{close(name,false);return false}
 }
 function refreshDescription(){
  const dialog=panels.description.dialog,text=description.querySelector('p'),terms=description.querySelector('.reel-offer-terms');
  dialog.querySelector('.reel-description-content h3').textContent=viewer.querySelector('.reel-title')?.textContent||'';
  const copy=dialog.querySelector('.reel-description-text'),offer=dialog.querySelector('.reel-description-terms');
  copy.textContent=text?.textContent||'';copy.hidden=!!text?.hidden||!copy.textContent.trim();
  offer.textContent=terms?.textContent||'';offer.hidden=!!terms?.hidden||!offer.textContent.trim();
 }
 function updateLayout(){
  if(side()){
   summary.setAttribute('aria-haspopup','dialog');summary.setAttribute('aria-controls',panels.description.dialog.id);
   summary.setAttribute('aria-expanded',String(active?.name==='description'));
   description.open=false;
  }else if(active?.name!=='description'){
   summary.removeAttribute('aria-haspopup');summary.removeAttribute('aria-controls');summary.removeAttribute('aria-expanded');
  }
  if(!active)return;
  const mode=side()?'side':'modal';
  if(mode===active.mode)return;
  // Keep the existing DOM and draft; changing the native dialog mode is
  // necessary when rotating a phone/tablet or resizing across the breakpoint.
  const item=active;
  try{item.dialog.close();show(item,mode);emit()}catch{close(item.name,false)}
 }
 function viewport(){
  const vv=window.visualViewport,height=vv?.height||window.innerHeight;
  for(const {dialog} of Object.values(panels)){
   dialog.style.setProperty('--engagement-viewport-height',height+'px');
   dialog.style.setProperty('--engagement-keyboard-offset',Math.max(0,window.innerHeight-height-(vv?.offsetTop||0))+'px');
  }
 }
 panels.comments.trigger.setAttribute('aria-controls',panels.comments.dialog.id);
 panels.comments.trigger.setAttribute('aria-expanded','false');
 for(const [name,{dialog}] of Object.entries(panels)){
  dialog.querySelector('.engagement-close').addEventListener('click',()=>close(name));
  dialog.addEventListener('cancel',event=>{event.preventDefault();close(name)});
  dialog.addEventListener('close',()=>{if(active?.name===name&&!dialog.open)close(name)});
  dialog.addEventListener('click',event=>{
   if(active?.name!==name||active.mode!=='modal'||event.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close(name);
  });
 }
 summary.addEventListener('click',event=>{
  if(side()){event.preventDefault();open('description')}
 });
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&active){event.preventDefault();close()}
 },true);
 const resized=()=>{updateLayout();viewport()};
 railLayout.addEventListener('change',resized);
 window.addEventListener('resize',resized);window.visualViewport?.addEventListener('resize',viewport);window.visualViewport?.addEventListener('scroll',viewport);
 updateLayout();viewport();
 window.reelPanels={open,close,refreshDescription,isOpen:()=>!!active,select(id){if(id!==selected){close(null,false);selected=id;description.open=false}}};
})();
