'use strict';
// Only fixed practice assets in this exact scope. No runtime caching of arbitrary URLs.
const base = self.registration.scope;
const key = 'sunday-practice:' + base + ':v09-1';
const assets = ['index.html','app.webmanifest','app.js','hear.js','style.css','glass.svg',
  'apple-touch-icon.png','icon-192.png','icon-512.png','maskable-512.png'].map(name => new URL(name, base).href);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(key);
    await cache.addAll(assets.map(url => new Request(url, {cache:'reload', credentials:'omit'})));
  })());
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('message', event => {
  if (event.data !== 'check' || !event.ports.length) return;
  event.waitUntil((async () => {
    const cache = await caches.open(key);
    const complete = (await Promise.all(assets.map(url => cache.match(url)))).every(Boolean);
    event.ports[0].postMessage(complete ? 'saved-v09' : 'missing');
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const target = request.url === base ? assets[0] : request.url;
  if (!assets.includes(target)) return;
  event.respondWith((async () => {
    const cache = await caches.open(key);
    return (await cache.match(target)) || fetch(request);
  })());
});
