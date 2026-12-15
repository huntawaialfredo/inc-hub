// Service worker sederhana: syarat agar bisa diinstal + halaman tetap terbuka saat offline.
// Data Firebase TIDAK disimpan di sini (Firebase punya cache offline sendiri).
const V="inc-hub-v1",FILES=["/","/index.html","/firebase-config.js","/firebase-api.js","/manifest.json","/icons/icon-192.png","/icons/icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin)return;
  // network-first: selalu ambil versi terbaru, pakai salinan lama jika offline
  e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r).then(m=>m||caches.match("/index.html"))));
});
