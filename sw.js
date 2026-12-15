const CACHE_NAME = 'zzllk-ipad-v1.0.10';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/title.css',
  './css/game.css',
  './js/config.js',
  './js/sfx.js',
  './js/bg.js',
  './js/bgm-tracks.js',
  './js/bgm-engine.js',
  './js/board.js',
  './js/render.js',
  './js/title.js',
  './js/game.js',
  './js/input.js',
  './js/debug.js',
  './js/main.js',
  './assets/pokemon.png',
  './assets/jp.png',
  './assets/pokemon_hd.png',
  './assets/fruit.png',
  './assets/sounds/select.wav',
  './assets/sounds/start.wav',
  './assets/sounds/match.wav',
  './assets/sounds/same_bad.wav',
  './assets/sounds/bad.wav',
  './assets/sounds/hint.wav',
  './assets/sounds/shuffle.wav',
  './assets/sounds/undo.wav',
  './assets/sounds/win1.wav',
  './assets/sounds/win2.wav',
  './assets/sounds/win3.wav',
  './assets/sounds/lose.wav',
  './assets/sounds/exit.wav',
  './assets/sounds/pause.wav',
  './assets/sounds/rank.wav',
  './assets/sounds/magic.wav',
  './assets/sounds/bomb.wav'
];

const ICON_ASSETS = [
  './assets/icons/icon-180.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        CORE_ASSETS.map(async (url) => {
          const res = await fetch(new Request(url, { cache: 'reload' }));
          if (!res.ok) throw new Error('fetch failed: ' + url);
          return cache.put(url, res);
        })
      );
      await Promise.all(
        ICON_ASSETS.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((res) => (res.ok ? cache.put(url, res) : null))
            .catch(() => null)
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res && res.ok && new URL(event.request.url).origin === self.location.origin) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      }).catch(() => {
        if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (res && res.ok && ct.includes('text/html')) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', clone));
        }
        return res;
      }).catch(() =>
        caches.match(event.request, { ignoreSearch: true }).then((c) => c || caches.match('./index.html'))
      )
    );
    return;
  }
      });
    })
  );
});