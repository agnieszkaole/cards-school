/*
 * Service worker: cała aplikacja działa offline po pierwszej wizycie.
 * Przy instalacji pobiera strony i odnajduje w nich wszystkie pliki z /_next/static,
 * więc nie trzeba utrzymywać ręcznej listy.
 */
const VERSION = new URL(location.href).searchParams.get("v") ?? "dev";
const CACHE = `holdem-${VERSION}`;
const START_PAGES = ["/", "/zakresy", "/trener", "/equity", "/postflop", "/lekcje", "/zrodla"];
const EXTRA = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

async function crawl() {
  const cache = await caches.open(CACHE);
  const seen = new Set();
  let queue = [...START_PAGES, ...EXTRA];
  while (queue.length) {
    const batch = queue.filter((path) => !seen.has(path));
    batch.forEach((path) => seen.add(path));
    const found = await Promise.all(
      batch.map(async (path) => {
        const response = await fetch(path, { cache: "no-cache" });
        // Brak strony startowej przerywa instalację, brak pojedynczego pliku nie.
        if (!response.ok) {
          if (START_PAGES.includes(path)) throw new Error(`Nie pobrano ${path}`);
          return [];
        }
        const type = response.headers.get("content-type") ?? "";
        await cache.put(path, response.clone());
        if (!/html|javascript|css/.test(type)) return [];
        const text = await response.text();
        const links = type.includes("html")
          ? [...text.matchAll(/href="(\/lekcje\/[\w-]+)"/g)].map((match) => match[1])
          : [];
        const assets = [...text.matchAll(/static\/(?:chunks|media|css)\/[\w./~-]+\.(?:js|css|woff2)/g)]
          .map((match) => `/_next/${match[0]}`);
        return [...links, ...assets];
      }),
    );
    queue = [...new Set(found.flat())];
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(crawl().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith("holdem-") && key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request, path) {
  try {
    return await fetch(request);
  } catch (error) {
    const cached = await caches.match(path);
    if (cached) return cached;
    if (request.mode === "navigate") {
      const home = await caches.match("/");
      if (home) return home;
    }
    throw error;
  }
}

async function cacheFirst(request, path) {
  const cached = await caches.match(path);
  if (cached && request.destination === "worker") {
    // Skrypt Web Workera czyta swoją konfigurację z adresu (parametry i #). Odpowiedź
    // z pamięci ma adres bez nich, więc tworzymy nową, która przejmie adres żądania.
    return new Response(cached.body, { headers: cached.headers });
  }
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(CACHE)).put(path, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request, url.pathname));
  } else if (request.mode === "navigate" || url.pathname === "/manifest.webmanifest") {
    event.respondWith(networkFirst(request, url.pathname));
  }
  // Pozostałe żądania (dane nawigacji Next.js) idą do sieci. Bez sieci Next.js
  // przechodzi na zwykłe wczytanie strony, które obsługuje gałąź „navigate”.
});
