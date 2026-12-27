/* Keeps the whole app on the device so it opens without internet.
   tools/build-offline.py writes the FILES line: every file with a fingerprint
   of its contents. Run it after changing anything in docs/. */
const FILES = {"app.css": "82b3fe0a95df", "app.js": "ec8dd534bd45", "credits.html": "76c00bf5ad46", "data/dictionary.txt": "5058f4f5c852", "data/sound.bin": "220f264805b8", "data/sound.json": "e36ed35b2f34", "data/thai.txt": "46eb59ef24bd", "data/words.json": "c291b106928c", "fonts/fonts.css": "ee63feaced1c", "fonts/nunito-400.woff2": "743e682261b8", "fonts/nunito-600.woff2": "1911f2fa3937", "fonts/nunito-700.woff2": "8464035d66df", "fonts/nunito-800.woff2": "c67319f41da5", "fonts/nunito-pinyin-400.woff2": "2e193a552d2b", "fonts/nunito-pinyin-600.woff2": "b7b9a6cfd5d6", "fonts/nunito-pinyin-700.woff2": "aaa9de4f0d80", "fonts/nunito-pinyin-800.woff2": "b713fe50fae9", "fonts/signs-1.woff2": "83bd0a004ad5", "fonts/signs-2.woff2": "9c75b69b534e", "fonts/signs-3.woff2": "c4ddc91c4d9a", "fonts/signs-4.woff2": "078368a13cd1", "fonts/signs-5.woff2": "f83ccfd02c9b", "fonts/signs-6.woff2": "40ced27bca3f", "fonts/signs-7.woff2": "723b1d9114c4", "fonts/thai-400.woff2": "48ca47db6009", "fonts/thai-600.woff2": "c963638c727b", "fonts/thai-700.woff2": "282193131847", "icons/icon-180.png": "44c117d60801", "icons/icon-192.png": "1f7feae16415", "icons/icon-512.png": "8cf82e363130", "icons/icon-mask-512.png": "f7beaf0e73f5", "icons/icon.svg": "7faafdf269d7", "index.html": "4b845c148083", "licences/chinese-open-wordnet.txt": "81a3cb1f97e1", "licences/noto-sans-thai-looped.txt": "dad6e6abc2bf", "licences/nunito.txt": "580df76c95a1", "licences/thai-wordnet.txt": "b3c0ce7a086f", "licences/zcool-kuaile.txt": "538078469839", "manifest.webmanifest": "84cca50b1c3a", "search.js": "023e940778b0", "store.js": "2f71338d8423", "thai-sound.js": "cacdad9dca8a"};
const SIZES = {"app.css": 16324, "app.js": 42454, "credits.html": 2700, "data/dictionary.txt": 7468581, "data/sound.bin": 17404632, "data/sound.json": 61741, "data/thai.txt": 782579, "data/words.json": 211739, "fonts/fonts.css": 2529, "fonts/nunito-400.woff2": 16020, "fonts/nunito-600.woff2": 16332, "fonts/nunito-700.woff2": 16060, "fonts/nunito-800.woff2": 16260, "fonts/nunito-pinyin-400.woff2": 14388, "fonts/nunito-pinyin-600.woff2": 14528, "fonts/nunito-pinyin-700.woff2": 14300, "fonts/nunito-pinyin-800.woff2": 14808, "fonts/signs-1.woff2": 544, "fonts/signs-2.woff2": 988, "fonts/signs-3.woff2": 1348, "fonts/signs-4.woff2": 1112, "fonts/signs-5.woff2": 864, "fonts/signs-6.woff2": 584, "fonts/signs-7.woff2": 676, "fonts/thai-400.woff2": 10652, "fonts/thai-600.woff2": 11520, "fonts/thai-700.woff2": 11540, "icons/icon-180.png": 5817, "icons/icon-192.png": 8222, "icons/icon-512.png": 26508, "icons/icon-mask-512.png": 17700, "icons/icon.svg": 868, "index.html": 1069, "licences/chinese-open-wordnet.txt": 1441, "licences/noto-sans-thai-looped.txt": 4380, "licences/nunito.txt": 4385, "licences/thai-wordnet.txt": 1748, "licences/zcool-kuaile.txt": 4398, "manifest.webmanifest": 599, "search.js": 6287, "store.js": 7964, "thai-sound.js": 6152};
const VERSION = '73655df0ad';
// Fetched after the first page is up, because they are large.
const LATER = ['data/dictionary.txt', 'data/thai.txt', 'data/sound.bin'];
const NAME = 'speak-chinese-';
const HERE = NAME + VERSION;
const full = (path) => new URL(path, self.registration.scope).href;
const mark = (path) => full(path) + '?v=' + FILES[path];

/* Tells open pages how much of a file has arrived, for the saving bar. */
async function tellPages(path, got) {
  for (const page of await self.clients.matchAll({ includeUncontrolled: true })) page.postMessage({ saving: path, got, sizes: SIZES });
}
async function readAll(answer, path) {
  if (!answer.body) return answer.arrayBuffer();
  const reader = answer.body.getReader(), parts = [];
  let got = 0, last = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    if (Date.now() - last > 150) { last = Date.now(); tellPages(path, got); }
  }
  return new Blob(parts).arrayBuffer();
}

async function fingerprint(buffer) {
  const hash = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(hash)].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* Fetches one file and stores it only if it is exactly the one this version
   was built with. A half-updated website therefore never gets saved. */
async function get(path) {
  const answer = await fetch(full(path), { cache: 'no-cache' });
  if (!answer.ok) throw new Error(path + ' ' + answer.status);
  const body = await readAll(answer, path);
  if (await fingerprint(body) !== FILES[path]) throw new Error(path + ' is from another version');
  const type = answer.headers.get('content-type') || 'application/octet-stream';
  const kept = () => new Response(body, { headers: { 'content-type': type } });
  await (await caches.open(HERE)).put(mark(path), kept());
  tellPages(path, SIZES[path]);
  return kept();
}

const running = {};
const once = (path) => (running[path] = running[path] || get(path).finally(() => { delete running[path]; }));

async function install() {
  const cache = await caches.open(HERE);
  const older = (await caches.keys()).filter((n) => n.startsWith(NAME) && n !== HERE);
  await Promise.all(Object.keys(FILES).map(async (path) => {
    if (await cache.match(mark(path))) return; // kept from a download that was cut off
    for (const name of older) {
      const same = await (await caches.open(name)).match(mark(path));
      if (same) return cache.put(mark(path), same);
    }
    if (!older.length && LATER.includes(path)) return;
    await once(path);
  }));
}

self.addEventListener('install', (e) => e.waitUntil(install()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith(NAME) && name !== HERE) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => {
  if (e.data === 'use-now') self.skipWaiting();
  if (e.data === 'what-is-missing') e.waitUntil((async () => {
    const cache = await caches.open(HERE), missing = [];
    for (const path of Object.keys(FILES)) if (!(await cache.match(mark(path)))) missing.push(path);
    e.ports[0].postMessage({ version: VERSION, missing, sizes: SIZES });
  })());
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  let path = decodeURIComponent(url.pathname.slice(scope.pathname.length));
  if (path === '' && e.request.mode === 'navigate') path = 'index.html';
  if (!FILES[path]) return;
  e.respondWith((async () => {
    const kept = await (await caches.open(HERE)).match(mark(path));
    if (kept) return kept;
    try {
      return await once(path);
    } catch (err) {
      return fetch(e.request);
    }
  })());
});
