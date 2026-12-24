/* Shared manifest: all public-facing site copy that Studio can edit.
   Home hero headline, introduction and CTA are in the existing homepage panel.
   Package and video titles/descriptions are in their own editor. */
window.vwCopyDefaults = {
 season_christmas_greeting:{group:'Seasons',label:'Christmas greeting',value:'Merry Christmas',max:70},
 season_new_year_greeting:{group:'Seasons',label:'New Year greeting',value:'Happy New Year',max:70},
 season_new_year_year:{group:'Seasons',label:'New Year background year (4 digits)',value:'2027',max:4},
 nav_toggle:{group:'Navigation & footer',label:'Menu toggle',value:'Toggle menu',max:35},
 modal_close:{group:'Navigation & footer',label:'Close dialog',value:'Close',max:25},
 brand:{group:'Navigation & footer',label:'Brand name',value:'Vapourwavers',max:40},
 nav_home:{group:'Navigation & footer',label:'Home menu',value:'Home',max:30},
 nav_gallery:{group:'Navigation & footer',label:'Gallery menu',value:'Gallery',max:30},
 nav_reels:{group:'Navigation & footer',label:'Reels menu',value:'Reels',max:30},
 nav_packages:{group:'Navigation & footer',label:'Packages menu',value:'Packages',max:30},
 nav_places:{group:'Navigation & footer',label:'Places menu',value:'Places',max:30},
 nav_contact:{group:'Navigation & footer',label:'Contact menu',value:'Contact',max:30},
 book_button:{group:'Navigation & footer',label:'Booking button',value:'Book a date',max:35},
 footer_tagline:{group:'Navigation & footer',label:'Footer tagline',value:'Every moment deserves a reel.',max:120},
 whatsapp_label:{group:'Navigation & footer',label:'WhatsApp link',value:'WhatsApp',max:35},
 enquire_label:{group:'Navigation & footer',label:'Enquire button',value:'Enquire',max:35},
 page_title_suffix:{group:'Navigation & footer',label:'Page title suffix',value:'Wedding & Event Reels',max:70},
 home_about_button:{group:'Home',label:'About studio button',value:'What is Vapourwavers?',max:45},
 home_about_description:{group:'Home',label:'About studio description',value:'Vapourwavers is a creative studio capturing weddings, celebrations and memorable moments through iPhone videography and cinematic editing.',max:350,multiline:true},
 see_packages_button:{group:'Home',label:'Packages button',value:'See packages',max:35},
 home_previous:{group:'Home',label:'Previous film',value:'Previous package',max:35},
 home_next:{group:'Home',label:'Next film',value:'Next package',max:35},
 home_pause:{group:'Home',label:'Pause motion',value:'Pause motion',max:35},
 home_resume:{group:'Home',label:'Resume motion',value:'Resume motion',max:35},
 home_loading:{group:'Home',label:'Films loading',value:'Loading films…',max:100},
 home_price_warning:{group:'Home',label:'Package price warning',value:'Package prices temporarily unavailable.',max:160},
 home_films_ready:{group:'Home',label:'Film showcase hint',value:'Tap a film to watch.',max:100},
 home_films_empty:{group:'Home',label:'Film showcase empty message',value:'New films coming soon.',max:120},
 gallery_heading:{group:'Gallery',label:'Gallery title',value:'Gallery',max:45},
 gallery_tab:{group:'Gallery',label:'Gallery tab',value:'Gallery',max:25},
 reels_tab:{group:'Gallery',label:'Reels tab',value:'Reels',max:25},
 gallery_sort_label:{group:'Gallery',label:'Sort control',value:'Sort gallery',max:35},
 gallery_package_filter:{group:'Gallery',label:'Package filter control',value:'Filter by package',max:40},
 gallery_all_packages:{group:'Gallery',label:'All packages option',value:'All packages',max:35},
 gallery_package_filter_label:{group:'Gallery',label:'Selected package heading',value:'Selected package',max:40},
 gallery_package_unavailable:{group:'Gallery',label:'Package no longer available',value:'This package is no longer available.',max:160},
 gallery_package_check_failed:{group:'Gallery',label:'Package verification unavailable',value:'Could not verify this package. Refresh to try again.',max:160},
 gallery_package_empty:{group:'Gallery',label:'No published films for package',value:'No films have been published for this package yet.',max:160},
 gallery_back_packages:{group:'Gallery',label:'Back to Packages link',value:'Back to packages',max:40},
 gallery_clear_package:{group:'Gallery',label:'Clear package filter',value:'Clear package filter',max:40},
 gallery_place_filter:{group:'Gallery',label:'Place filter',value:'Filter by place',max:40},
 gallery_all_places:{group:'Gallery',label:'All places option',value:'All places',max:35},
 gallery_reset:{group:'Gallery',label:'Reset gallery filters',value:'Reset filters',max:35},
 gallery_filters_button:{group:'Gallery',label:'Expand filters button',value:'Filters',max:25},
 gallery_filter_label:{group:'Gallery',label:'Filter control',value:'Filter by section',max:35},
 gallery_watch_label:{group:'Gallery',label:'Watch action',value:'Watch',max:25},
 gallery_search:{group:'Gallery',label:'Search placeholder',value:'Search videos',max:55},
 gallery_studio_order:{group:'Gallery',label:'Sort by Studio order',value:'Studio order',max:30},
 gallery_sort_latest:{group:'Gallery',label:'Sort newest',value:'Newest first',max:30},
 gallery_sort_oldest:{group:'Gallery',label:'Sort oldest',value:'Oldest first',max:30},
 gallery_sort_title:{group:'Gallery',label:'Sort by title',value:'Title A–Z',max:30},
 gallery_all:{group:'Gallery',label:'All films filter',value:'All videos',max:35},
 gallery_empty:{group:'Gallery',label:'Empty gallery message',value:'Our first films will appear here soon.',max:160},
 gallery_no_results:{group:'Gallery',label:'No matching videos',value:'No videos match your search.',max:160},
 places_heading:{group:'Places',label:'Places page title',value:'Places to Shoot',max:60},
 places_intro:{group:'Places',label:'Places introduction',value:'Explore our film locations and find the reels shot at each place.',max:240},
 places_loading:{group:'Places',label:'Places loading',value:'Loading places…',max:100},
 places_empty:{group:'Places',label:'Empty place directory',value:'Places will appear here as our studio adds them.',max:180},
 places_unavailable:{group:'Places',label:'Places unavailable',value:'Places could not be loaded. Please refresh to try again.',max:160},
 places_partial:{group:'Places',label:'Partial directory status',value:'Some place details are temporarily unavailable.',max:160},
 places_no_films:{group:'Places',label:'No films at place',value:'No published films yet.',max:100},
 places_film_singular:{group:'Places',label:'Single film label',value:'film',max:20},
 places_film_plural:{group:'Places',label:'Multiple film label',value:'films',max:20},
 places_view_films:{group:'Places',label:'View place films action',value:'View films',max:40},
 places_count_unavailable:{group:'Places',label:'Film count unavailable',value:'Film count unavailable',max:60},
 packages_heading:{group:'Packages',label:'Packages page title',value:'Packages',max:45},
 packages_gallery_button:{group:'Packages',label:'Package Gallery button',value:'Gallery',max:30},
 packages_gallery_aria:{group:'Packages',label:'Package Gallery accessibility label',value:'View gallery for',max:45},
 packages_intro:{group:'Packages',label:'Packages description',value:'Choose a package to request a booking.',max:300,multiline:true},
 packages_details:{group:'Packages',label:'Expandable package details',value:'Package details',max:45},
 packages_chat:{group:'Packages',label:'Chat button',value:'Chat on WhatsApp',max:35},
 packages_share_button:{group:"Packages & sharing",label:"Share packages button",value:"Share packages",max:180},
 packages_share_title:{group:"Packages & sharing",label:"Share dialog heading",value:"Share packages",max:180},
 packages_share_intro:{group:"Packages & sharing",label:"Share dialog description",value:"A fresh, branded PNG of our current packages.",max:180},
 packages_share_preparing:{group:"Packages & sharing",label:"Poster loading",value:"Preparing your package poster…",max:180},
 packages_share_preview:{group:"Packages & sharing",label:"Poster image description",value:"Current package price list poster",max:180},
 packages_share_image:{group:"Packages & sharing",label:"Native image share action",value:"Share image",max:180},
 packages_share_download:{group:"Packages & sharing",label:"Poster download action",value:"Download PNG",max:180},
 packages_share_retry:{group:"Packages & sharing",label:"Refresh current prices",value:"Refresh packages",max:180},
 packages_share_whatsapp:{group:"Packages & sharing",label:"Share website link on WhatsApp",value:"Share page link on WhatsApp",max:180},
 packages_share_copy:{group:"Packages & sharing",label:"Copy website link",value:"Copy page link",max:180},
 packages_share_hint:{group:"Packages & sharing",label:"Share fallback explanation",value:"WhatsApp link sharing sends the page address only. Download the PNG and attach it, or tap Share image if available.",max:180},
 packages_share_error:{group:"Packages & sharing",label:"Poster error",value:"Could not prepare the current package poster. Refresh to try again.",max:180},
 packages_share_empty:{group:"Packages & sharing",label:"No packages to share",value:"There are no active packages to share right now.",max:180},
 packages_share_refreshing:{group:"Packages & sharing",label:"Refreshing poster",value:"Prices may have changed. Refreshing the poster…",max:180},
 packages_share_updated:{group:"Packages & sharing",label:"Poster updated",value:"Poster updated. Tap Share image or Download PNG again.",max:180},
 packages_share_failed:{group:"Packages & sharing",label:"Native share failed",value:"Image sharing is unavailable here. Download the PNG to attach it instead.",max:180},
 packages_share_downloaded:{group:"Packages & sharing",label:"Poster requested",value:"PNG download started.",max:180},
 packages_share_copied:{group:"Packages & sharing",label:"Page link copied",value:"Page link copied.",max:180},
 packages_share_copy_failed:{group:"Packages & sharing",label:"Copy failed",value:"Copy the Packages page address from your browser.",max:180},
 packages_poster_regular:{group:"Packages & sharing",label:"Poster regular packages section",value:"Packages",max:180},
 packages_poster_special:{group:"Packages & sharing",label:"Poster specials section",value:"Limited-time specials",max:180},
 packages_poster_asof:{group:"Packages & sharing",label:"Poster timestamp label",value:"Price list as of",max:180},
 packages_poster_ends:{group:"Packages & sharing",label:"Poster offer deadline label",value:"Ends",max:180},
 packages_poster_footer:{group:"Packages & sharing",label:"Poster booking reminder",value:"Check current prices and availability before booking.",max:180},
 packages_poster_whatsapp:{group:"Packages & sharing",label:"Poster contact label",value:"Book on WhatsApp",max:180},
 packages_empty:{group:'Packages',label:'Empty packages message',value:'No packages are available yet. Contact us for a quote.',max:180},
 contact_heading:{group:'Contact',label:'Contact page title',value:'Let’s talk',max:45},
 contact_intro:{group:'Contact',label:'Contact introduction',value:'Chat with us directly on WhatsApp, or add your event details for a personalised enquiry.',max:350,multiline:true},
 contact_form_title:{group:'Contact',label:'Form heading',value:'Book a date',max:45},
 contact_package_label:{group:'Contact',label:'Package field label',value:'Package',max:35},
 contact_general_label:{group:'Contact',label:'General enquiry choice',value:'General enquiry',max:40},
 contact_date_label:{group:'Contact',label:'Event date field',value:'Event date',max:35},
 contact_time_label:{group:'Contact',label:'Event time field',value:'Event time',max:35},
 contact_location_label:{group:'Contact',label:'Location field',value:'Location',max:35},
 contact_location_placeholder:{group:'Contact',label:'Location placeholder',value:'Town or venue',max:60},
 contact_phone:{group:'Contact',label:'Call and WhatsApp number (include country code)',value:'+91 97469 68953',max:24,phone:true},
 contact_no_packages:{group:'Contact',label:'No packages available',value:'No packages are listed right now. Use the separate contact links for general enquiries.',max:180},
 reels_description:{group:'Reels viewer',label:'Description control',value:'Description',max:35},
 reels_intro:{group:'Reels viewer',label:'Reels introduction',value:'Watch every published film.',max:180},
 reels_loading:{group:'Reels viewer',label:'Reels loading',value:'Loading reels…',max:100},
 reels_error:{group:'Reels viewer',label:'Reels unavailable',value:'Unable to load reels. Please try again.',max:160},
 reels_retry:{group:'Reels viewer',label:'Retry action',value:'Try again',max:35},
 reels_playback_error:{group:'Reels viewer',label:'Video playback error',value:'This video could not be played. Try the next reel.',max:160},
 reels_seek:{group:'Reels viewer',label:'Seek video control',value:'Seek video',max:35},
 reels_heading:{group:'Reels viewer',label:'Reels title',value:'Reels',max:45},
 reels_empty:{group:'Reels viewer',label:'Empty Reels message',value:'Our first films will appear here soon.',max:160},
 reels_hint:{group:'Reels viewer',label:'Reels viewer hint',value:'Swipe or use the arrows to watch.',max:120},
 reels_previous:{group:'Reels viewer',label:'Previous reel button',value:'Previous reel',max:35},
 reels_next:{group:'Reels viewer',label:'Next reel button',value:'Next reel',max:35},
 reels_play:{group:'Reels viewer',label:'Play button',value:'Play',max:25},
 reels_pause:{group:'Reels viewer',label:'Pause button',value:'Pause',max:25},
 reels_mute:{group:'Reels viewer',label:'Mute button',value:'Mute',max:25},
 reels_unmute:{group:'Reels viewer',label:'Unmute button',value:'Unmute',max:25},
 reels_share:{group:'Reels viewer',label:'Share button',value:'Share reel',max:35},
 reels_copied:{group:'Reels viewer',label:'Share confirmation',value:'Link copied',max:35},
 special_price_label:{group:'Special packages',label:'Special price label',value:'Special price',max:35},
 special_advance_label:{group:'Special packages',label:'Advance label',value:'10% advance',max:40},
 special_validity:{group:'Special packages',label:'Pre-booking terms',value:'Pay the 10% advance before the offer ends. Your confirmed offer price is valid for 1 year from booking.',max:180},
 special_original_price:{group:'Special packages',label:'Original price label',value:'Original price',max:35},
 special_badge:{group:'Special packages',label:'Special badge',value:'Special',max:25},
 special_heading:{group:'Special packages',label:'Home active offers heading',value:'Limited-time specials',max:45},
 special_terms_heading:{group:'Special packages',label:'Home offer terms disclosure',value:'Offer terms',max:45},
 special_day:{group:'Special packages',label:'One day remaining',value:'day',max:15},
 special_days:{group:'Special packages',label:'Days remaining',value:'days',max:15},
 special_hours:{group:'Special packages',label:'Hours remaining abbreviation',value:'h',max:15},
 special_minutes:{group:'Special packages',label:'Minutes remaining abbreviation',value:'min',max:15},
 special_less_minute:{group:'Special packages',label:'Under one minute',value:'Less than 1 min',max:35},
 special_remaining:{group:'Special packages',label:'Time remaining suffix',value:'left',max:15},
 engagement_like:{group:'Reel engagement',label:"Like action",value:"Like reel",max:180},
 engagement_unlike:{group:'Reel engagement',label:"Unlike action",value:"Unlike reel",max:180},
 engagement_open_comments:{group:'Reel engagement',label:"Open comments",value:"Open comments",max:180},
 engagement_comments:{group:'Reel engagement',label:"Comments heading",value:"Comments",max:180},
 engagement_close_comments:{group:'Reel engagement',label:"Close comments",value:"Close comments",max:180},
 engagement_name:{group:'Reel engagement',label:"Optional comment name",value:"Name (optional)",max:180},
 engagement_add_comment:{group:'Reel engagement',label:"Comment field",value:"Add a public comment…",max:180},
 engagement_post:{group:'Reel engagement',label:"Post comment",value:"Post",max:180},
 engagement_public_notice:{group:'Reel engagement',label:"Public comment warning",value:"Comments are public. Please don’t share private information.",max:180},
 engagement_refresh:{group:'Reel engagement',label:"Refresh comments",value:"Refresh comments",max:180},
 engagement_loading:{group:'Reel engagement',label:"Comments loading",value:"Loading comments…",max:180},
 engagement_load_error:{group:"Reel engagement",label:"Engagement unavailable",value:"Likes and comments could not be loaded. Open comments and refresh to try again.",max:180},
 engagement_unavailable:{group:'Reel engagement',label:"Comments unavailable",value:"Comments could not be loaded. Tap Refresh to try again.",max:180},
 engagement_no_comments:{group:'Reel engagement',label:"No comments",value:"Be the first to comment.",max:180},
 engagement_recent_comments:{group:'Reel engagement',label:"Comment list limit",value:"Showing the most recent comments.",max:180},
 engagement_storage:{group:'Reel engagement',label:"Storage disabled",value:"Enable browser storage to like or post comments.",max:180},
 engagement_rate:{group:'Reel engagement',label:"Rate limit",value:"Too many interactions. Please wait and try again later.",max:180},
 engagement_like_error:{group:'Reel engagement',label:"Like failed",value:"Could not confirm your like. Refresh before trying again.",max:180},
 engagement_comment_error:{group:'Reel engagement',label:"Comment failed",value:"Could not confirm your comment. Refresh to check before trying again.",max:180},
 engagement_posting:{group:'Reel engagement',label:"Posting status",value:"Posting…",max:180},
 engagement_posted:{group:'Reel engagement',label:"Comment published",value:"Comment posted.",max:180},
 engagement_posted_refresh:{group:'Reel engagement',label:"Published, refresh needed",value:"Comment posted. Refresh to see the updated list.",max:180},
 engagement_likes:{group:'Reel engagement',label:"Gallery like count",value:"Likes",max:180},
 loading_packages:{group:'System messages',label:'Packages loading',value:'Loading packages…',max:100},
 loading_videos:{group:'System messages',label:'Videos loading',value:'Loading videos…',max:100},
 packages_unavailable:{group:'System messages',label:'Packages unavailable',value:'Packages unavailable. Please refresh or contact us for a quote.',max:180},
 films_unavailable:{group:'System messages',label:'Films unavailable',value:'Films are temporarily unavailable.',max:160},
 prices_unavailable:{group:'System messages',label:'Prices unavailable',value:'Prices unavailable. Contact us for a quote.',max:180},
 gallery_unavailable:{group:'System messages',label:'Gallery unavailable',value:'Unable to load videos. Refresh to try again.',max:180},
 booking_unavailable:{group:'System messages',label:'Booking packages unavailable',value:'Packages unavailable. Use the separate contact links for general enquiries.',max:180},
 playback_unavailable:{group:'System messages',label:'Playback unavailable',value:'Playback unavailable. Try another browser.',max:160},
 preview_unavailable:{group:'System messages',label:'Thumbnail unavailable',value:'Preview unavailable',max:80}
};

// The custom preset is stored as public JSON, not executable style content.
// Each independently saved preset and active snapshot stays below 1000 characters.
window.vwCustomTheme=(()=>{
 const initial={name:'My theme',background:'#251738',background2:'#110d24',accent:'#efc4ff',button:'#663780',greeting:'',effect:'none',backgroundImage:'',backgroundOverlay:78,videoBackdrop:false,videoOpacity:20,videoDarkness:37,videoBlur:22};
 const hex=/^#[0-9a-f]{6}$/i;
 const builtinIDs=['default','christmas','new-year'];
 const isID=id=>typeof id==='string'&&/^(default|christmas|new-year|custom|custom_[a-f0-9]{32})$/.test(id);
 const marker=id=>builtinIDs.includes(id)?id:'custom';
 const presetKey=id=>isID(id)?'season_preset_'+id.replace('-','_'):null;
 const idFromKey=key=>typeof key==='string'&&key.startsWith('season_preset_')?(key.slice(14)==='new_year'?'new-year':key.slice(14)):null;
 const builtins={default:{...initial,name:'Default',background:'#351940',background2:'#180d22',accent:'#eea7e5',button:'#663780'},christmas:{...initial,name:'Christmas',background:'#2e1839',background2:'#140b20',accent:'#ffe0a3',button:'#8e3b50',greeting:'Merry Christmas',effect:'snow'},'new-year':{...initial,name:'New Year',background:'#321a42',background2:'#150b23',accent:'#ffe5ae',button:'#674578',greeting:'Happy New Year',effect:'fireworks'}};
 const builtin=id=>builtins[id]?{...builtins[id]}:null;
 const imagePath=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.jpg$/;
 function lum(c){const n=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return n[0]*.2126+n[1]*.7152+n[2]*.0722}
 function ratio(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
 // Numeric, bounded percentages only. Missing/invalid legacy values retain
 // the previously shipped .20 opacity, .63 brightness, and 22px blur exactly.
 const percent=(value,min,max,fallback)=>{
  if(typeof value!=='number'||!Number.isFinite(value))return fallback;
  return Math.min(max,Math.max(min,Math.round(value)));
 };
 function videoSettings(v){
  const videoOpacity=percent(v?.videoOpacity,0,40,20),videoDarkness=percent(v?.videoDarkness,20,90,37),videoBlur=percent(v?.videoBlur,0,40,22);
  return {videoOpacity,videoDarkness,videoBlur};
 }
 function validate(raw){
  try{
   const v=typeof raw==='string'?JSON.parse(raw):raw;
   if(!v||typeof v!=='object')return null;
   const o={name:typeof v.name==='string'?v.name.trim():'',background:v.background,background2:v.background2,accent:v.accent,button:v.button,greeting:typeof v.greeting==='string'?v.greeting.trim():'',effect:v.effect,backgroundImage:v.backgroundImage??'',backgroundOverlay:v.backgroundOverlay===undefined?78:Number(v.backgroundOverlay),videoBackdrop:v.videoBackdrop===undefined?false:v.videoBackdrop,...videoSettings(v)};
   if(typeof o.videoBackdrop!=='boolean')return null;
   if(typeof o.backgroundImage!=='string'||(o.backgroundImage&&!imagePath.test(o.backgroundImage))||!Number.isInteger(o.backgroundOverlay)||o.backgroundOverlay<65||o.backgroundOverlay>95)return null;
   if(!o.name||o.name.length>40||o.greeting.length>100||!['none','snow','fireworks','rose-petals','marigold','diyas','rangoli','confetti','sparkles','crescent-stars'].includes(o.effect)||!['background','background2','accent','button'].every(k=>typeof o[k]==='string'&&hex.test(o[k])))return null;
   return o;
  }catch{return null}
 }
 // Keep the selected hue and transparently tone contrast for the site's light
 // text. A bright picker value is never a reason to disable Apply.
 function tone(color,target,ok){
  if(ok(color))return color;
  for(let i=1;i<=100;i++){
   const t=i/100,parts=[1,3,5].map(j=>Math.round(parseInt(color.slice(j,j+2),16)*(1-t)+parseInt(target.slice(j,j+2),16)*t).toString(16).padStart(2,'0'));
   const candidate='#'+parts.join('');if(ok(candidate))return candidate;
  }return target;
 }
 function readable(raw){
  const v=validate(raw);if(!v)return initial;
  const background=tone(v.background,'#000000',c=>ratio(c,'#fff4fc')>=5);
  const background2=tone(v.background2,'#000000',c=>ratio(c,'#fff4fc')>=5);
  const accent=tone(v.accent,'#ffffff',c=>[background,background2,'#281334'].every(bg=>ratio(c,bg)>=4.5));
  const button=tone(v.button,'#000000',c=>ratio(c,'#ffffff')>=4.5);
  return {...v,background,background2,accent,button};
 }
 function active(raw,selection){
  try{
   const v=typeof raw==='string'?JSON.parse(raw):raw;
   if(!v||!isID(v.id)||marker(v.id)!==selection)return null;
   const config=validate(v.config);
   return config?{id:v.id,config}:null;
  }catch{return null}
 }
 function equal(a,b){const x=validate(a),y=validate(b);return !!x&&!!y&&JSON.stringify(x)===JSON.stringify(y)}
 function stock(id,config){return builtinIDs.includes(id)&&equal(config,builtin(id))}
 return {initial,validate,readable,imagePath,builtinIDs,isID,marker,presetKey,idFromKey,builtin,active,equal,stock,videoSettings};
})();

// Separate responsive carousel preferences, independent of themes and copy text.
window.vwHomeDeckSize=Object.freeze({
 key:"home_deck_size",mobileKey:"home_deck_size_mobile",min:70,max:300,default:100,
  // Existing deployments use one legacy value; inherit it until mobile is explicitly saved.
  preferences(desktop,mobile){const value=this.normalize(desktop);return {desktop:value,mobile:mobile==null?value:this.normalize(mobile)};},
 normalize(raw){if(!/^\d{2,3}$/.test(String(raw??"")))return 100;return Math.min(300,Math.max(70,Math.round(Number(raw)/5)*5));},
 layout(raw){
  const value=this.normalize(raw),expanded=value>110,progress=expanded?(value-110)/190:0;
  // At high zoom, expand the stage instead of multiplying screen pixels
  // blindly. Keep the requested value, and fit actual card dimensions.
  const scale=expanded?1.10+.30*progress:value/100;
  return {value,expanded,scale,spread:expanded?.78-.32*progress:Math.max(.78,1-Math.max(0,scale-1)*1.5),width:.76+.40*progress,height:.90+.40*progress,fill:.79+.13*progress,maxWidth:.56+.14*progress,outerExtra:Math.max(0,(progress-.7)/.3)*.045};
 },
 cardHeight(layout,width,height){return Math.min(height*layout.fill,width*layout.maxWidth/(2.18/3.36));}
});
