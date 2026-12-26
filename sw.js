const VERSION='naiwa-1.2.1';
self.addEventListener('install',event=>event.waitUntil(caches.open(VERSION).then(c=>c.addAll(['./','style.css','game.json','app.js','audio.js','game.js','analysis.js','media/icon.webp','media/avatars.webp','media/frog.webp','media/logo.webp'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 const base=new URL(self.registration.scope).pathname;if(!u.pathname.startsWith(base))return;
 u.pathname='/'+u.pathname.slice(base.length);
 if(r.method!=='GET'||u.origin!==location.origin||!(u.pathname==='/'||u.pathname.startsWith('/media/')||/^\/(game.json|style.css|app.js|audio.js|analysis.js|game.js)$/.test(u.pathname)))return;
 event.respondWith((async()=>{
  const c=await caches.open(VERSION),old=await c.match(r);
  if(old&&u.pathname.startsWith('/media/'))return old;
  try{const resp=await fetch(r);if(resp.ok&&resp.status===200)c.put(r,resp.clone()).catch(()=>{});return resp}
  catch(e){if(old)return old;throw e}
 })())
});