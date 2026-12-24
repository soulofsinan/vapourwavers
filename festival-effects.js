/* Preset-only decorative CSS effects. No audio, timers, remote assets or
   frame loops. Only a bounded layer is recreated on effect changes. */
(()=> {
 const styles=new Set(['none','snow','fireworks','rose-petals','marigold','diyas','rangoli','confetti','sparkles','crescent-stars']);
 const counts={'rose-petals':20,marigold:16,diyas:8,rangoli:5,confetti:24,sparkles:18,'crescent-stars':15};
 const set=(el,key,value)=>el.style.setProperty('--'+key,String(value));
 function render(container,effect,preview=false){
  if(!container)return;
  const prior=[...container.children].find(el=>el.classList.contains('season-motion'));
  if(!styles.has(effect)||effect==='none'){prior?.remove();return}
  if(prior?.dataset.theme===effect)return;
  prior?.remove();
  const layer=document.createElement('div');layer.className='season-motion'+(preview?' festival-preview-motion':'');
  layer.dataset.theme=effect;layer.setAttribute('aria-hidden','true');layer.inert=true;
  if(effect==='snow'){
   for(let i=0;i<(preview?14:30);i++){
    const flake=document.createElement('span');flake.className='season-flake'+(i%4===0?' season-flake-star':'');
    const duration=11+(i*7%13);
    set(flake,'x',((i*37+3)%97)+'%');set(flake,'size',(i%4===0?13+i%5:2+i%5)+'px');
    set(flake,'duration',duration+'s');set(flake,'delay',-(i*3.17%duration)+'s');set(flake,'drift',((i*17%65)-32)+'px');
    layer.append(flake);
   }
  }else if(effect==='fireworks'){
   for(let i=0;i<(preview?2:4);i++){
    const firework=document.createElement('span');firework.className='season-firework';
    const spark=document.createElement('i');spark.className='season-launch';
    const burst=document.createElement('b');burst.className='season-burst';
    firework.append(spark,burst);layer.append(firework);
   }
  }else{
   const count=preview?Math.ceil(counts[effect]*.6):counts[effect];
   for(let i=0;i<count;i++){
    const motif=document.createElement('span');motif.className='festival-motif festival-'+effect;
    const duration=8+(i*7%13),size=13+(i*11%20);
    set(motif,'x',((i*37+3)%94+3)+'%');set(motif,'y',((i*29+11)%86+5)+'%');
    set(motif,'size',size+'px');set(motif,'duration',duration+'s');set(motif,'delay',-(i*3.17%duration)+'s');
    set(motif,'drift',((i*17%85)-42)+'px');set(motif,'spin',((i%2===0?1:-1)*(100+i*13))+'deg');
    if(effect==='diyas')set(motif,'size',(35+(i*11%27))+'px');
    if(effect==='rangoli')set(motif,'size',(85+(i*31%75))+'px');
    if(effect==='crescent-stars'&&i%5===0){motif.classList.add('festival-moon');set(motif,'size',(30+i%3*10)+'px')}
    layer.append(motif);
   }
  }
  container.prepend(layer);
 }
 window.vwFestivalEffects={render};
})();
