// All chart and judgement times are milliseconds on a single AudioContext clock.
let context,stream,gain,cache;
const samples={}, voices=new Set();
export function unlock(){
 if(!window.AudioContext&&!window.webkitAudioContext)return;
 if(!context)context=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
 if(context.state!=='running')context.resume().catch(()=>{});
 return context;
}
export function loadHits(){
 if(samples.started)return;
 samples.started=true;
 for(const key of ['0_perfect','0_great','0_good','0_tap','0_tail','fc'])
  fetch('media/'+key+'.wav').then(r=>r.arrayBuffer()).then(raw=>context.decodeAudioData(raw)).then(b=>samples[key]=b).catch(()=>{});
}
export function sound(key,amount){
 if(!context||!samples[key]||!amount)return;
 const s=context.createBufferSource(),g=context.createGain();
 s.buffer=samples[key];s.connect(g).connect(context.destination);
 voices.add(g);s.onended=()=>voices.delete(g);
 for(const v of voices)v.gain.value=Math.min(v.gain.value,amount/100/voices.size);
 s.start()
}

// Selection uses one reusable streaming element. Formal rounds schedule a
// decoded buffer on the same context, with a separate, sample-accurate clock.
let player,meter,fader,active,blobURL,serial=0,target=0,requested=false;
let warmTimer,warmFetch,fadeTimer,neighbor,state='idle';
const url=s=>'media/'+s.file+'.mp3';
function update(next){
 state=next;
 document.body.classList.toggle('playing',next==='playing');
 document.dispatchEvent(new Event('playerstate'))
}
function ramp(value,duration){
 const param=fader.gain,t=context.currentTime;
 param.cancelScheduledValues(t);param.setValueAtTime(param.value,t);
 param.linearRampToValueAtTime(value,t+duration)
}
function init(){
 unlock();
 if(player)return;
 player=new Audio();player.loop=true;player.preload='none';
 player.setAttribute('playsinline','');player.setAttribute('webkit-playsinline','');
 meter=context.createAnalyser();meter.fftSize=256;meter.smoothingTimeConstant=.4;
 fader=context.createGain();fader.gain.value=0;
 context.createMediaElementSource(player).connect(meter).connect(fader).connect(context.destination);
 context.addEventListener('statechange',()=>{
  if(context.state==='running'&&state==='blocked'&&requested&&!document.hidden)
   startSelection(++serial,active,neighbor)
 });
 player.onwaiting=()=>{if(requested&&!fadeTimer)update('loading')};
 player.onplaying=()=>{
  if(!requested||fadeTimer||player.paused)return;
  if(context.state!=='running')return;
  ramp(target,.14);update('playing')
 };
 player.onerror=()=>{if(requested&&player.hasAttribute('src')&&!fadeTimer)update('error')};
}
function clearWarm(){
 clearTimeout(warmTimer);warmFetch?.abort();warmFetch=null
}
function warm(next){
 clearWarm();
 const net=navigator.connection;
 if(!next||next.local||next.id===active?.id||net?.saveData||net?.type==='cellular'||
    (net?.type!=='wifi'&&!(net?.effectiveType==='4g'&&net.downlink>=5)))return;
 warmTimer=setTimeout(async()=>{
  if(state!=='playing'||document.hidden||!navigator.serviceWorker?.controller)return;
  warmFetch=new AbortController();
  try{
   const res=await fetch(url(next),{priority:'low',signal:warmFetch.signal});
   if(res.ok)await res.blob()
  }catch{/* Optional warmup must never interrupt playback. */}
 },9000)
}
function release(){
 if(!player)return;
 player.pause();player.removeAttribute('src');player.load();
 if(blobURL){URL.revokeObjectURL(blobURL);blobURL=null}
}
async function startSelection(seq,song,next){
 if(seq!==serial||!requested)return;
 try{
  if(!player.hasAttribute('src')){
   if(song.local){
    const file=await localFile(song.id);
    if(seq!==serial)return;
    player.src=blobURL=URL.createObjectURL(file)
   }else player.src=url(song)
  }
  update('loading');
  await player.play();
  if(seq!==serial)return;
  if(context.state!=='running'){
   await Promise.race([context.resume().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1200))]);
   if(seq!==serial)return;
   if(context.state!=='running'){player.pause();update('blocked');return}
  }
  if(seq===serial&&requested&&context.state==='running'&&!player.paused){
   if(state!=='playing'){ramp(target,.14);update('playing')}
   warm(next)
  }
 }catch(e){
  if(seq===serial)update(e.name==='NotAllowedError'?'blocked':'error')
 }
}
export function preview(song,n,next,force=false){
 if(!song||document.hidden)return;
 if(!window.AudioContext&&!window.webkitAudioContext){update('error');return}
 const same=active?.id===song.id;
 if(same&&!force&&['playing','loading','paused'].includes(state))return;
 init();clearWarm();
 const seq=++serial;
 const changing=!same||state==='error';
 active=song;neighbor=next;requested=true;target=n/100;
 clearTimeout(fadeTimer);fadeTimer=null;
 const run=()=>{
  fadeTimer=null;
  if(seq!==serial)return;
  if(changing&&player.hasAttribute('src'))release();
  if(context.state==='suspended'&&navigator.userActivation&&!navigator.userActivation.hasBeenActive){update('blocked');return}
  fader.gain.cancelScheduledValues(context.currentTime);fader.gain.value=0;
  startSelection(seq,song,next)
 };
 if(changing&&!player.paused){
  ramp(0,.055);update('loading');fadeTimer=setTimeout(run,60)
 }else run()
}
export function pausePreview(){
 if(!active)return;
 ++serial;requested=false;clearWarm();
 if(fadeTimer){clearTimeout(fadeTimer);fadeTimer=null;release()}
 player.pause();ramp(0,.015);update('paused')
}
export const previewing=()=>active?.id;
export const status=()=>state;
export function stop(){
 ++serial;requested=false;active=null;clearWarm();clearTimeout(fadeTimer);fadeTimer=null;
 if(player?.hasAttribute('src'))release();
 if(stream){
  const t=context.currentTime;
  gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,.016);
  try{stream.stop(t+.075)}catch{}
  stream=null
 }
 update('idle')
}
export async function audio(song){
 unlock();loadHits();
 if(cache?.id===song.id)return cache.promise;
 cache?.controller.abort();
 const controller=new AbortController();
 const promise=(async()=>{
  const raw=song.local?await (await localFile(song.id)).arrayBuffer():await (await fetch(url(song),{signal:controller.signal})).arrayBuffer();
  return context.decodeAudioData(raw)
 })();
 cache={id:song.id,promise,controller};
 try{return await promise}catch(e){if(cache?.promise===promise)cache=null;throw e}
}
export function play(buffer,volume,delay=0,offset=0){
 stream=context.createBufferSource();gain=context.createGain();stream.buffer=buffer;
 stream.connect(gain).connect(context.destination);
 const start=context.currentTime+delay;
 gain.gain.setValueAtTime(0,start);
 gain.gain.linearRampToValueAtTime(volume/100,start+(delay?.01:.16));
 stream.start(start,offset);return start-offset
}
export const clock=()=>context.currentTime;
export function volume(n){target=n/100;if(state==='playing')ramp(target,.025)}
export function previewTime(song,bins){
 if(state!=='playing'||song?.id!==active?.id)return null;
 meter.getByteFrequencyData(bins);
 return player.currentTime*1000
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
export async function charts(s,level){
 if(s.local)return (await transact('get',s.id)).chart;
 const r=await fetch('media/'+s.file+'-'+level+'.json');
 if(!r.ok)throw Error('谱面加载失败');
 const {notes,energy}=await r.json();
 return {charts:{[level]:notes},energy}
}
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