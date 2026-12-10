const CACHE = "dd27-v4";
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch("./index.html", {cache:"reload"});
    if (!page.ok) throw Error("Game shell unavailable");
    const html = await page.clone().text();
    const assets = [...html.matchAll(/(?:src|href)=["']([^"']*assets\/[^"']+)["']/g)]
      .map(match => new URL(match[1], self.registration.scope));
    await cache.addAll(["./", "./brand.css", "./brand.js", "./icon.ico", "./icon-192.png", "./icon-512.png", "./manifest.webmanifest", ...assets]);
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
