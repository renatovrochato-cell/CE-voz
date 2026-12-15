/* Service worker da app (FIX634, auditoria FIX631 n.º 7 e 16).
   Renato, 13/12/2026: rede primeiro para as páginas, para não voltar a versão presa; a cache só serve sem rede.
   - páginas (.html e a pasta): rede, sem cache do navegador; a resposta fica guardada. Sem rede, ou a rede a
     demorar mais de 8 s, serve-se a cópia guardada.
   - bibliotecas (.js, .json): a cópia guardada; se não houver, a rede.
   Cada versão tem a sua cache; ao ativar, as caches de versões anteriores desta pasta saem. */
const VERSAO='v2026.12.15-FIX637';
const PREFIXO='app-'+new URL('./',self.location).pathname.replace(/\W+/g,'')+'-';
const CACHE=PREFIXO+VERSAO;
const PAGINAS=['./','index.html','revisao.html','planta-interativa.html','recuperar.html','resgate-fotos.html','limpar-cache.html'];
const LIBS=['jspdf.umd.min.js','jszip.min.js','msal-browser.min.js','pdf.min.js','pdf.worker.min.js'];
self.addEventListener('install',ev=>{
  ev.waitUntil(caches.open(CACHE).then(c=>Promise.all(PAGINAS.concat(LIBS).map(u=>
    fetch(u,{cache:'no-store'}).then(r=>{ if(r.ok) return c.put(new URL(u,self.location).href,r); }).catch(()=>{}))))
    .then(()=>self.skipWaiting()));
});
self.addEventListener('activate',ev=>{
  ev.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.indexOf(PREFIXO)===0&&k!==CACHE).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
const chave=u=>{ const x=new URL(u); x.search=''; x.hash=''; return x.href; };
function ehPagina(req,u){ return req.mode==='navigate'||/\/$|\.html$/.test(u.pathname); }
async function redePrimeiro(req){
  const c=await caches.open(CACHE);
  const rede=fetch(req,{cache:'no-store'}).then(r=>{ if(r&&r.ok) c.put(chave(req.url),r.clone()).catch(()=>{}); return r; });
  const espera=new Promise(res=>setTimeout(()=>res(null),8000));
  try{
    const r=await Promise.race([rede,espera]);
    if(r) return r;
  }catch(e){}
  const g=await c.match(chave(req.url),{ignoreSearch:true})||await caches.match(chave(req.url),{ignoreSearch:true});
  if(g) return g;
  return rede;   // sem cópia guardada: espera-se pela rede
}
async function cacheprimeiro(req){
  const g=await caches.match(chave(req.url),{ignoreSearch:true}); if(g) return g;
  const r=await fetch(req); if(r&&r.ok){ const c=await caches.open(CACHE); c.put(chave(req.url),r.clone()).catch(()=>{}); } return r;
}
self.addEventListener('fetch',ev=>{
  const req=ev.request; if(req.method!=='GET') return;
  const u=new URL(req.url); if(u.origin!==self.location.origin) return;
  const base=new URL('./',self.location).pathname; if(!u.pathname.startsWith(base)) return;
  if(ehPagina(req,u)) ev.respondWith(redePrimeiro(req));
  else if(LIBS.some(l=>u.pathname.endsWith('/'+l))) ev.respondWith(cacheprimeiro(req));
});
