// 앱 오프라인 지원.
// 우리 사이트 파일(책 내용 포함)은 "네트워크 우선": 온라인이면 항상 최신 파일을 받아 오고, 오프라인이면 마지막으로 받은 것을 씀.
// 그래서 books/ 파일이나 books.js 를 서버에서 고치면 앱을 다시 설치하지 않아도 다음 실행 때 바로 반영됨.
// 이 파일(sw.js) 자체를 고쳤을 때만 CACHE 이름을 바꾸면 됨.
const CACHE = "notes-v6";
const SHELL = [
  "./", "index.html", "style.css", "app.js", "picker.js", "swipe.js", "smooth-scroll.js", "settings.js", "copy.js", "books.js",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const sameOrigin = new URL(req.url).origin === self.location.origin;
  e.respondWith(sameOrigin ? networkFirst(req) : staleWhileRevalidate(req));
});

// 우리 파일: 서버에 바뀌었는지 매번 확인(no-cache), 실패하면 캐시
async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req, { cache: "no-cache" });
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

// 글꼴·marked 같은 외부 파일: 캐시를 먼저 쓰고 뒤에서 갱신
async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  const update = fetch(req).then((res) => {
    if (res.ok || res.type === "opaque") cache.put(req, res.clone());
    return res;
  }).catch(() => hit);
  return hit || update;
}
