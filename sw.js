// おこづかい帳：オフラインでも開けるようにする
const SHELL='okozukai-shell-v4';
const FILES=['./','./index.html','./lines.js','./receipt.js','./report.js','./sync.js','./firebase-config.js','./fb-backend.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
const CDN=['www.gstatic.com','cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('okozukai-shell-')&&k!==SHELL).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  // アプリ本体：つながる時は最新、つながらない時は保存した物
  if(u.origin===location.origin){
    e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(SHELL).then(c=>c.put(u.pathname.endsWith('/')?'./':r,cp))}return res})
      .catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('./'))));
    return;
  }
  // グラフ・Excel・読み取りの部品、文字の形：一度取ったら保存した物を使う（大きな読み取りの部品はページ側で保存）
  if(CDN.includes(u.hostname)&&!/\.(onnx|ort|wasm)$/.test(u.pathname)){
    e.respondWith(caches.open(SHELL).then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}))));
  }
});
