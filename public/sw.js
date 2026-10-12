// Service Worker básico para permitir instalação PWA
// v3-logo-menu
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  // Apenas repassa as requisições (necessário para ser instalável)
  event.respondWith(fetch(event.request));
});
