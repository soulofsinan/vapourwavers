/* One source file only. Selection is local; the existing wizard prepares and publishes it. */
(function(){
 function validate(files){
  if(files.length!==1)return 'Choose one MP4 or MOV video at a time.';
  const file=files[0],type=String(file.type||'').toLowerCase();
  if(!/\.(mp4|mov)$/i.test(file.name)||!['','application/octet-stream','video/mp4','video/quicktime','video/x-quicktime'].includes(type))return 'Choose an MP4 or MOV video.';
  if(!file.size)return 'The selected video is empty.';
  return '';
 }
 function mount(input,{zone,status,onChange}){
  const doc=input.ownerDocument;
  const enabled=()=>!input.disabled&&!zone.closest('[hidden]');
  const setStatus=(text,error=false)=>{status.textContent=text;status.classList.toggle('error',error);};
  const paint=active=>zone.classList.toggle('is-dragging',active);
  const assign=files=>{try{const transfer=new DataTransfer();for(const file of files)transfer.items.add(file);input.files=transfer.files;return input.files.length===files.length&&(!files.length||input.files[0].name===files[0].name);}catch{return false;}};
  let last=null;
  const reset=()=>{last=input.files[0]||null;setStatus('');paint(false);};
  function selected(){
   if(!input.files.length){reset();onChange();return;}
   const problem=validate([...input.files]);
   if(problem){
    // Restore a previously selected valid file where supported. Otherwise
    // clear the invalid replacement and tell the wizard to discard its draft.
    if(!last||!assign([last])){input.value='';last=null;}else last=input.files[0];
    onChange();
    setStatus(problem,true);return;
   }
   last=input.files[0];setStatus('Selected: '+last.name+'. Not uploaded yet.');onChange();
  }
  input.addEventListener('change',selected);
  const hasFiles=e=>Array.from(e.dataTransfer?.types||[]).includes('Files')||!!e.dataTransfer?.files?.length;
  const over=e=>{if(!hasFiles(e))return;e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect=enabled()?'copy':'none';paint(enabled());};
  zone.addEventListener('dragenter',over);zone.addEventListener('dragover',over);
  zone.addEventListener('dragleave',e=>{if(!zone.contains(e.relatedTarget))paint(false);});
  zone.addEventListener('drop',e=>{
   if(!hasFiles(e))return;e.preventDefault();e.stopPropagation();paint(false);
   if(!enabled())return;
   const files=Array.from(e.dataTransfer.files),problem=validate(files);
   if(problem){setStatus(problem,true);return;}
   if(!assign(files)){setStatus('Drag and drop is unavailable here. Tap Browse to select the video.',true);return;}
   selected();
  });
  // A file dropped outside a file picker should never navigate away from Studio.
  const protect=e=>{if(hasFiles(e)&&!e.target?.closest?.('input[type=file]:not(:disabled)'))e.preventDefault();};
  doc.addEventListener('dragover',protect);doc.addEventListener('drop',protect);
  const clearDrag=()=>paint(false);doc.addEventListener('dragend',clearDrag);
  return {reset};
 }
 window.vwVideoDrop={mount,validate};
})();
