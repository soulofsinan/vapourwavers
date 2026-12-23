// Browser-only conversion. Mediabunny v1.66.8 (MPL 2.0), unmodified sources:
// https://www.npmjs.com/package/mediabunny/v/1.66.8
import {Input,BlobSource,ALL_FORMATS,Output,BufferTarget,Mp4OutputFormat,Conversion,canEncodeAudio} from 'mediabunny';

const incompatible='This browser cannot convert this file. Try a recent Mac version of Chrome or Safari, or use a YouTube link.';
const tooLong='This film needs more space. Choose a larger target, trim the film, or use a YouTube link.';
const even=n=>Math.max(2,Math.floor(n/2)*2);

window.compressReel=async function compressReel(file,{targetBytes=10000000,signal,onProgress=()=>{}}={}){
 if(!file.size)throw Error('Select a non-empty video.');
 if(!(targetBytes>0&&targetBytes<=50000000))throw Error('Choose a target of 50 MB or less.');
 if(!window.VideoEncoder||!window.VideoDecoder)throw Error(incompatible);
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
 let job;
 const cancel=()=>{if(job?.state==='executing')job.cancel().catch(()=>{})};
 signal?.addEventListener('abort',cancel);
 try{
  signal?.throwIfAborted();
  const [duration,video,audio]=await Promise.all([input.computeDuration(),input.getPrimaryVideoTrack(),input.getPrimaryAudioTrack()]);
  if(!video||!Number.isFinite(duration)||duration<=0)throw Error('Video duration could not be read. Check the selected file.');
  const [w,h]=await Promise.all([video.getDisplayWidth(),video.getDisplayHeight()]);
  const totalRate=targetBytes*8/duration;
  const audioRate=audio?(totalRate<550000?64000:96000):0;
  const transcodeAudio=audio&&await canEncodeAudio('aac',{bitrate:audioRate,numberOfChannels:2,sampleRate:48000});
  if(audio&&!transcodeAudio&&await audio.getCodec()!=='aac')throw Error(incompatible);
  // Allow space for container overhead and rate-control variation.
  const reserved=audio&&!transcodeAudio?192000:audioRate;
  let videoRate=Math.min(9500000,Math.floor(.946*totalRate-reserved));
  for(let pass=1;pass<=3;pass++){
   signal?.throwIfAborted();
   if(videoRate<105000)throw Error(tooLong);
   const side=videoRate>=3800000?1080:videoRate>=1350000?720:videoRate>=650000?540:videoRate>=320000?432:288;
   const scale=Math.min(1,side/Math.min(w,h),1920/Math.max(w,h));
   const target=new BufferTarget();
   const output=new Output({target,format:new Mp4OutputFormat({fastStart:'in-memory'})});
   job=await Conversion.init({
    input,output,tracks:'primary',tags:{},
    video:{codec:'avc',bitrate:videoRate,forceTranscode:true,width:even(w*scale),height:even(h*scale),fit:'fill',
     frameRate:videoRate<320000?20:30,keyFrameInterval:2,allowTransformationMetadata:false},
    audio:transcodeAudio?{codec:'aac',bitrate:audioRate,forceTranscode:true,numberOfChannels:2,sampleRate:48000}:{codec:'aac'}
   });
   if(!job.isValid||!job.utilizedTracks.includes(video)||(audio&&!job.utilizedTracks.includes(audio)))throw Error(incompatible);
   job.onProgress=fraction=>onProgress(Math.max(0,Math.min(1,fraction)),pass);
   signal?.throwIfAborted();
   await job.execute();
   signal?.throwIfAborted();
   const size=target.buffer.byteLength;
   if(size>0&&size<=targetBytes){
    return new File([target.buffer],file.name.replace(/\.[^.]+$/,'')+'-web.mp4',{type:'video/mp4'});
   }
   videoRate=Math.floor(videoRate*(targetBytes/size)*.84);
  }
  throw Error(tooLong);
 }catch(e){
  signal?.throwIfAborted();
  if(e.message===tooLong||e.message.startsWith('Video duration'))throw e;
  console.warn('Compression failed',e);
  throw Error(incompatible);
 }finally{
  signal?.removeEventListener('abort',cancel);
  input.dispose();
 }
};
