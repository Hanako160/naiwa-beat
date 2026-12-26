// Only cache public game assets. Never handle private APIs or imported files.
const VERSION='naiwa-1.5.0', MUSIC='naiwa-audio-v1';
const shell=['./','style.css','game.json','app.js','audio.js','game.js','analysis.js','media/icon.webp'];
const base=new URL(self.registration.scope);
const maxSong=6*1024*1024;
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(VERSION);
 // Revalidate when upgrading so a fresh cache cannot preserve the previous build.
 const upgrading=!!self.registration.active;
 await c.addAll(shell.map(path=>new Request(new URL(path,base),{cache:upgrading?'no-cache':'default'})));
 await self.skipWaiting()
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(/^naiwa-1\./.test(k)&&k!==VERSION)await caches.delete(k);
 await self.clients.claim()
})()));

async function range(hit,header){
 const match=/^bytes=(\d+)-(\d*)$/.exec(header);
 if(!match)return null;
 const blob=await hit.blob(),start=+match[1],end=match[2]?Math.min(+match[2],blob.size-1):blob.size-1;
 if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+blob.size}});
 return new Response(blob.slice(start,end+1),{status:206,headers:{
  'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':String(end-start+1),
  'Content-Range':'bytes '+start+'-'+end+'/'+blob.size
 }})
}
let writes=Promise.resolve();
async function remember(c,url,resp,length){
 const body=await resp.blob();
 if(body.size!==length)return;
 writes=writes.catch(()=>{}).then(async()=>{
  await c.put(url,new Response(body,{headers:{'Content-Type':'audio/mpeg','Content-Length':String(length),'Accept-Ranges':'bytes'}}));
  const keys=await c.keys();
  for(const key of keys.slice(0,-8))await c.delete(key)
 });
 await writes
}
async function audio(e){
 const r=e.request,c=await caches.open(MUSIC),hit=await c.match(r.url);
 if(hit){
  if(!r.headers.has('Range'))return hit;
  const part=await range(hit,r.headers.get('Range'));
  if(part)return part
 }
 const resp=await fetch(r);
 const length=Number(resp.headers.get('content-length'));
 const whole=resp.status===200||resp.status===206&&resp.headers.get('content-range')==='bytes 0-'+(length-1)+'/'+length;
 if(whole&&length>0&&length<=maxSong)e.waitUntil(remember(c,r.url,resp.clone(),length).catch(()=>{}));
 return resp
}
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return;
 const path=u.pathname.slice(base.pathname.length);
 if(/^media\/[a-f0-9]{18}\.mp3$/.test(path)){e.respondWith(audio(e));return}
 const entry=path===''||path==='index.html';
 if(!entry&&!shell.includes(path)&&!/^media\/[\w-]+\.(webp|wav|json)$/.test(path))return;
 e.respondWith((async()=>{
  const c=await caches.open(VERSION),key=entry?base.href:u.origin+u.pathname;
  const cached=await c.match(key);
  if(cached&&!entry)return cached;
  try{
   const response=await fetch(r,entry?{cache:'no-cache'}:{});
   if(response.status===200)e.waitUntil(c.put(key,response.clone()).catch(()=>{}));
   return response
  }catch(err){if(cached)return cached;throw err}
 })())
})
