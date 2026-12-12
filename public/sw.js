const CACHE = "dd27-v6";
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch("./index.html", {cache:"reload"});
    if (!page.ok) throw Error("Game shell unavailable");
    const html = await page.clone().text();
    const assets = [...html.matchAll(/(?:src|href)=["']([^"']*assets\/[^"']+)["']/g)]
      .map(match => new URL(match[1], self.registration.scope));
    const images = new Set();
    // Ana betikteki tembel yüklenen parçalar (futbol veritabanı, editör) çevrimdışı kullanım için önbelleğe alınır.
    await Promise.all(assets.filter(url=>url.pathname.endsWith(".js")).map(async url=>{
      const script=await fetch(url);
      if(!script.ok)throw Error("Game script unavailable");
      const code=await script.text();
      for(const match of code.matchAll(/["'`](\.\/[\w.-]+-[\w-]{8,}\.(?:js|css))["'`]/g)){
        const chunk=new URL(match[1],url);
        if(chunk.origin===self.location.origin)assets.push(chunk);
      }
    }));
    await Promise.all(assets.filter(url=>url.pathname.endsWith(".css")).map(async url=>{
      const style=await fetch(url);
      if(!style.ok)throw Error("Game style unavailable");
      const css=await style.text();
      for(const match of css.matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/g)){
        const image=new URL(match[1],url);
        if(image.origin===self.location.origin)images.add(image.href);
      }
    }));
    const shell = ["./", "./brand.css", "./brand.js", "./icon.ico", "./icon-192.png", "./icon-512.png", "./manifest.webmanifest"]
      .map(path => new URL(path, self.registration.scope).href);
    await cache.addAll([...new Set([...shell, ...assets.map(url => url.href), ...images])]);
    await cache.put("./index.html", page);
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith("dd27-")&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(event.request);
      if (response.ok) await cache.put(event.request,response.clone());
      return response;
    } catch {
      return await cache.match(event.request) ||
        (event.request.mode==="navigate" ? await cache.match("./index.html") : null) ||
        Response.error();
    }
  })());
});
