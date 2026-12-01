/* Қуръон ва Табиат — offline support for iPhone / web */
const CACHE = "qt-v5-3";
const SHELL = ["./","index.html","style.css","fonts.css","app.js","data.js","manifest.json","icon.png","icon-192.png","apple-touch-icon.png","fonts/amiri-arabic-400-normal.woff2","fonts/amiri-arabic-700-normal.woff2","fonts/amiri-latin-400-normal.woff2","fonts/amiri-latin-700-normal.woff2","fonts/lora-cyrillic-400-italic.woff2","fonts/lora-cyrillic-400-normal.woff2","fonts/lora-cyrillic-600-normal.woff2","fonts/lora-cyrillic-700-normal.woff2","fonts/lora-cyrillic-ext-400-italic.woff2","fonts/lora-cyrillic-ext-400-normal.woff2","fonts/lora-cyrillic-ext-600-normal.woff2","fonts/lora-cyrillic-ext-700-normal.woff2","fonts/lora-latin-400-italic.woff2","fonts/lora-latin-400-normal.woff2","fonts/lora-latin-600-normal.woff2","fonts/lora-latin-700-normal.woff2","fonts/nunito-cyrillic-400-normal.woff2","fonts/nunito-cyrillic-600-normal.woff2","fonts/nunito-cyrillic-700-normal.woff2","fonts/nunito-cyrillic-800-normal.woff2","fonts/nunito-cyrillic-ext-400-normal.woff2","fonts/nunito-cyrillic-ext-600-normal.woff2","fonts/nunito-cyrillic-ext-700-normal.woff2","fonts/nunito-cyrillic-ext-800-normal.woff2","fonts/nunito-latin-400-normal.woff2","fonts/nunito-latin-600-normal.woff2","fonts/nunito-latin-700-normal.woff2","fonts/nunito-latin-800-normal.woff2","videos/bg1.mp4","videos/bg2.mp4","videos/bg3.mp4"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // recitations and sounds come straight from their sites
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.type === "basic") { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => (req.mode === "navigate" ? caches.match("index.html") : Response.error())))
  );
});
