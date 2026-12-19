const CACHE_NAME = "smartfix-pd-v5-2";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js",
  "https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js"
];

// Inline SVG icon (no PNG required)
const APP_ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'%3E%3Cdefs%3E%3ClinearGradient id='g1' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%23fbbf24'/%3E%3Cstop offset='100%25' stop-color='%23d97706'/%3E%3C/linearGradient%3E%3ClinearGradient id='g2' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%238b5cf6'/%3E%3Cstop offset='100%25' stop-color='%2338bdf8'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='192' height='192' rx='44' fill='%230a0e1f'/%3E%3Cpolygon points='96,16 168,54 168,138 96,176 24,138 24,54' fill='%23131834' stroke='url(%23g2)' stroke-width='6'/%3E%3Cg transform='translate(42, 54)'%3E%3Cpath d='M10,25 C10,12 30,12 30,12 L50,12 L50,22 L26,22 C21,22 18,25 18,30 C18,35 22,38 27,38 L42,38 C54,38 54,58 42,58 L10,58 L10,48 L38,48 C43,48 45,45 45,41 C45,37 42,34 37,34 L22,34 C10,34 10,25 10,25 Z' fill='url(%23g1)'/%3E%3Cpath d='M62,12 L100,12 L100,22 L72,22 L72,34 L92,34 L92,44 L72,44 L72,58 L62,58 Z' fill='url(%23g1)'/%3E%3Ccircle cx='86' cy='17' r='3.5' fill='%2338bdf8'/%3E%3Ccircle cx='82' cy='39' r='3.5' fill='%2338bdf8'/%3E%3C/g%3E%3C/svg%3E";

// ---------- Firebase Messaging (background push) ----------
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyCOVtafPnyeSsWV2lE1GVeBmcL1gQhekH0",
  authDomain: "smartfix-pd.firebaseapp.com",
  projectId: "smartfix-pd",
  storageBucket: "smartfix-pd.firebasestorage.app",
  messagingSenderId: "514899077312",
  appId: "1:514899077312:web:b9cbe99f38b6b09123a525"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(payload => {
  console.log("[SW] background message:", payload);
  // If notification payload exists, FCM/browser displays it automatically.
  // Avoid duplicate notification by returning early.
  if (payload.notification) return;

  const title = payload.data?.title || "SmartFix";
  const body = payload.data?.body || "";

  self.registration.showNotification(title, {
    body,
    icon: APP_ICON,
    badge: APP_ICON,
    tag: payload.data?.tag || "smartfix",
    data: payload.data || {},
    requireInteraction: true,
    vibrate: [200, 100, 200]
  });
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if ("focus" in c) return c.focus();
      }
      if (clients.openWindow) return clients.openWindow("./");
    })
  );
});

// ---------- Caching ----------
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.allSettled(STATIC_ASSETS.map(url => cache.add(url))))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.hostname.endsWith("googleapis.com")) return;

  if (req.mode === "navigate" || url.pathname.endsWith(".html")) {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
    })
  );
});
