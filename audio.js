// All chart and judgement times are milliseconds on a single AudioContext clock.
let context,stream,gain,analyser,previewOrigin,serial=0,cache,previewId,previewTimer;
const samples={}, voices=new Set();
export function unlock(){
 if(!context)context=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
 if(context.state!=='running')context.resume().catch(()=>{});
 if(!samples.started){
  samples.started=true;
  for(const key of ['0_perfect','0_great','0_good','0_tap','0_tail','button','fc'])
   fetch('media/'+key+'.wav').then(r=>r.arrayBuffer()).then(raw=>context.decodeAudioData(raw)).then(b=>samples[key]=b).catch(()=>{});
 }
 return context;
}
export function sound(key,amount){
 if(!context||!samples[key]||!amount)return;
 const s=context.createBufferSource(),g=context.createGain();
 s.buffer=samples[key];s.connect(g).connect(context.destination);
 voices.add(g);s.onended=()=>voices.delete(g);
 for(const v of voices)v.gain.value=Math.min(v.gain.value,amount/100/voices.size);
 s.start()
}
export function stop(){
 serial++;clearTimeout(previewTimer);previewId=null;
 if(stream){
  const t=context.currentTime;
  gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,.016);
  stream.onended=null;try{stream.stop(t+.075)}catch{}
  stream=null
 }
 document.body.classList.remove('playing')
}
export async function audio(song){
 unlock();
 if(cache?.id===song.id)return cache.promise;
 const promise=(async()=>{
  const raw=song.local?await (await localFile(song.id)).arrayBuffer():await (await fetch('media/'+song.file+'.mp3')).arrayBuffer();
  return context.decodeAudioData(raw)
 })();
 cache={id:song.id,promise};
 try{return await promise}catch(e){if(cache?.promise===promise)cache=null;throw e}
}
export function play(buffer,volume,delay=0,offset=0){
 stream=context.createBufferSource();gain=context.createGain();stream.buffer=buffer;
 stream.connect(gain);
 if(previewId){
  analyser=context.createAnalyser();analyser.fftSize=256;
  gain.connect(analyser).connect(context.destination)
 }else gain.connect(context.destination);
 const start=context.currentTime+delay;
 gain.gain.setValueAtTime(0,start);
 gain.gain.linearRampToValueAtTime(volume/100,start+(delay?.01:.16));
 stream.start(start,offset);return start-offset
}
export const clock=()=>context.currentTime;
export function volume(n){if(stream)gain.gain.setTargetAtTime(n/100,context.currentTime,.025)}
export function previewTime(song,bins){
 if(!stream||song?.id!==previewId||!analyser)return null;
 analyser.getByteFrequencyData(bins);
 return (context.currentTime-previewOrigin)*1000
}
export function previewing(){return previewId}
export async function preview(song,n,fail){
 stop();if(!song)return;
 const id=serial;previewId=song.id;
 try{
  const b=await audio(song);if(serial!==id)return;
  previewOrigin=play(b,n,0,Math.max(0,Math.min(song.preview_ms/1000,b.duration-2)));
  document.body.classList.add('playing');
  stream.onended=()=>{if(id===serial)stop()};
  previewTimer=setTimeout(()=>{if(id===serial)stop()},18000)
 }catch{if(id===serial){stop();fail('无法试听，请检查网络或文件')}}
}
let database;
function db(){
 return database??=new Promise((ok,no)=>{
  const r=indexedDB.open('naiwa-local',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('songs',{keyPath:'id'});
  r.onerror=()=>no(r.error);r.onsuccess=()=>ok(r.result)
 })
}
async function transact(action,arg){
 const store=(await db()).transaction('songs',action==='put'?'readwrite':'readonly').objectStore('songs');
 return new Promise((ok,no)=>{
  const r=store[action](arg);store.transaction.oncomplete=()=>ok(r.result);store.transaction.onabort=()=>no(store.transaction.error)
 })
}
async function localFile(id){return (await transact('get',id)).blob}
export async function localSongs(){return (await transact('getAll')).map(s=>s.track)}
export async function charts(s){return s.local?(await transact('get',s.id)).chart:await (await fetch('media/'+s.file+'.json')).json()}
export async function addFile(file,genre,progress){
 const ctx=unlock(),raw=await file.arrayBuffer();
 const id='local-'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),n=>n.toString(16).padStart(2,'0')).join('');
 if(await transact('get',id))throw Error('已经导入过这首音乐');
 progress('本地解码');const b=await ctx.decodeAudioData(raw);
 if(b.duration<4||b.duration>1200)throw Error('支持 4 秒至 20 分钟的音乐');
 const data=b.getChannelData(0).slice();
 progress('正在准备舞台');
 const chart=await new Promise((resolve,reject)=>{
  const w=new Worker('analysis.js');
  w.onmessage=e=>{w.terminate();e.data.error?reject(Error(e.data.error)):resolve(e.data)};
  w.onerror=()=>{w.terminate();reject(Error('音乐处理失败'))};w.postMessage({data,rate:b.sampleRate},[data.buffer])
 });
 const track={id,local:true,artist:'',title:file.name.replace(/\.[^.]+$/,'').slice(0,60),genres:[genre],file:'',color:'#98e9fe',added_at:Date.now()/1000,beat:chart.beat,phase:chart.charts[0][0][0],length:b.duration*1000,preview_ms:0};
 await transact('put',{id,blob:file,track,chart});return track
}