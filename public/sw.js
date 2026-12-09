const CACHE = "tys-v113-fast";
const APP_HOME = "/track-your-sales/home/";
const IMMUTABLE = /\/_next\/static\//;
// ملفات الشكل الأساسي (لوجو، أيقونات، خط، الصفحة الرئيسية) بتتخزن أول ما الـ service worker يتثبّت،
// عشان أول فتحة بعد التثبيت وفتحة من غير نت يلاقوها جاهزة. أسماء اللوجو والأيقونات فيها رقم نسخة (v3)
// فمستحيل نسخة قديمة منها تظهر مكان الجديدة.
const PRECACHE = [
  "/track-your-sales/home/",
  "/track-your-sales/logo-full-v3.png",
  "/track-your-sales/logo-mark-v3.png",
  "/track-your-sales/logo-mark-96-v3.webp",
  "/track-your-sales/fonts/1-cairo-arabic-variable.woff2",
  "/track-your-sales/manifest.webmanifest",
  "/track-your-sales/app-icon-emp-192-v3.png",
];
// تطبيقات الأدوار الأخرى تحت نفس الدومين (تيم ليدر/مدير فرع/مدير منطقة) ليها SW خاص بكل منها
// بسكوب أضيق؛ الـ SW ده لا يلمس مساراتها إطلاقًا عشان كل تطبيق يدير كاشه بنفسه.
const EXCLUDED_PREFIXES = ["/track-your-sales/tl/", "/track-your-sales/branch/", "/track-your-sales/area/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.all(PRECACHE.map((url) => cache.add(new Request(url, { cache: "reload" })).catch(() => {}))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("tys-v") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function putInCache(request, response) {
  if (!response.ok || response.type !== "basic") return;
  const contentType = response.headers.get("content-type") || "";
  // لا نخزن APIs أو ردود JSON/بيانات شخصية في كاش التطبيق.
  if (contentType.includes("application/json")) return;
  const copy = response.clone();
  caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
}

// ملفات Next المبنية بالهاش لا تتغير أبدًا: من الكاش فورًا، ولو مش موجودة نجيبها ونخزنها.
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  putInCache(request, response);
  return response;
}

// الصفحات والصور والخطوط: النسخة المخزنة تظهر فورًا وتتحدث في الخلفية.
// لو مفيش نسخة مخزنة نستنى النت، ولو النت واقف نرجع null.
// المتصفح بيحتفظ برد GitHub Pages 10 دقايق، فالتحديث في الخلفية بيسأل السيرفر فعلاً (no-cache: طلب شرطي صغير).
// الصفحات بتتطابق مع الكاش من غير ?month= عشان فتحة /home/?month=... ماتبقاش "مش موجودة" وتستنى النت.
async function staleWhileRevalidate(request) {
  const isPage = request.mode === "navigate";
  const cached = await caches.match(request, isPage ? { ignoreSearch: true } : undefined);
  const network = fetch(request, isPage || request.destination === "document" ? { cache: "no-cache" } : undefined)
    .then((response) => {
      putInCache(request, response);
      return response;
    })
    .catch(() => null);
  if (cached) return cached;
  return network;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (EXCLUDED_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;

  if (IMMUTABLE.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(
    staleWhileRevalidate(request).then(async (response) => {
      if (response) return response;
      if (request.mode === "navigate") {
        const home = await caches.match(APP_HOME);
        if (home) return home;
      }
      return Response.error();
    }),
  );
});
