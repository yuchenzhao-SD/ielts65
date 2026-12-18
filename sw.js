/* IELTS 6.5 Sprint Tracker Service Worker
 * Strategy:
 * - Strictly BYPASS all GitHub API requests (api.github.com / githubusercontent.com) & non-GET requests
 * - Network-First with Cache Fallback for same-origin static assets
 */
'use strict';

var CACHE_NAME = 'ielts65-pwa-v2';
var PRECACHE_URLS = [
  './',
  './index.html',
  './research.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(PRECACHE_URLS).catch(function() {
        // Ignore individual precache failures (e.g. partial local setup)
        return Promise.resolve();
      });
    }).then(function() {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE_NAME; }).map(function(k) {
          return caches.delete(k);
        })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (!req || req.method !== 'GET') return;

  var url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  // Strictly NEVER cache GitHub API or cross-origin requests
  if (
    url.hostname === 'api.github.com' ||
    url.hostname.endsWith('.github.com') ||
    url.hostname.endsWith('.githubusercontent.com') ||
    url.origin !== self.location.origin
  ) {
    return;
  }

  // Network-First + Cache Fallback for same-origin static files
  event.respondWith(
    fetch(req).then(function(networkRes) {
      if (networkRes && networkRes.ok && networkRes.type === 'basic') {
        var clone = networkRes.clone();
        caches.open(CACHE_NAME).then(function(cache) {
          cache.put(req, clone);
        }).catch(function() {});
      }
      return networkRes;
    }).catch(function() {
      return caches.match(req).then(function(cached) {
        if (cached) return cached;
        if (req.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      });
    })
  );
});
