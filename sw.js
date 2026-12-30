/* расшифровывает файлы на устройстве зрителя; без ключа отправляет на страницу с паролем */
const BASE=new URL('./',self.location).pathname,LIFE=12*3600e3;let st=null;const mem=new Map();
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data==='reset'){st=null;mem.clear();e.ports[0]&&e.ports[0].postMessage(1)}});
const load=()=>new Promise((ok,no)=>{const r=indexedDB.open('itogi',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onerror=()=>no(r.error);
  r.onsuccess=()=>{const g=r.result.transaction('k').objectStore('k').get('k');g.onsuccess=()=>{r.result.close();ok(g.result)};g.onerror=()=>no(g.error)}});
const dec=async(k,b,a)=>crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12),additionalData:new TextEncoder().encode(a)},k,b.slice(12));
const get=async n=>{const r=await fetch(BASE+'d/'+n+'.bin',{cache:n==='list'?'no-cache':'default'});if(!r.ok)throw Error(r.status);return r.arrayBuffer()};
const state=async()=>{if(st&&Date.now()-st.t<LIFE)return st;const s=await load();if(!s||Date.now()-s.t>LIFE)return null;return st={key:s.key,t:s.t,m:JSON.parse(new TextDecoder().decode(await dec(s.key,await get('list'),'list')))}};
const file=(s,[id,,z])=>{if(!mem.has(id)){const p=(async()=>{let b=await dec(s.key,await get(id),id);if(z)b=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return b})();p.catch(()=>mem.delete(id));mem.set(id,p)}return mem.get(id)};
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==location.origin||!u.pathname.startsWith(BASE+'p/'))return;e.respondWith((async()=>{
  let s=null;try{s=await state()}catch(x){}
  if(!s)return Response.redirect(BASE,302);
  const n=decodeURIComponent(u.pathname.slice(BASE.length+2))||'index.html',f=s.m[n];if(!f)return new Response('',{status:404});
  let b;try{b=await file(s,f)}catch(x){return new Response('Не загрузилось, обновите страницу.',{status:502,headers:{'Content-Type':'text/plain; charset=utf-8'}})}
  const h={'Content-Type':f[1],'Cache-Control':'no-store','Accept-Ranges':'bytes'},r=/^bytes=(\d*)-(\d*)$/.exec(e.request.headers.get('range')||'');
  if(r&&(r[1]||r[2])){const L=b.byteLength,a=r[1]?+r[1]:Math.max(0,L-r[2]),z=r[1]&&r[2]?Math.min(+r[2],L-1):L-1;if(a>z)return new Response('',{status:416,headers:{'Content-Range':'bytes */'+L}});
    return new Response(b.slice(a,z+1),{status:206,headers:{...h,'Content-Range':`bytes ${a}-${z}/${L}`,'Content-Length':String(z-a+1)}})}
  return new Response(b,{headers:h})})())});
