import { initKartaRoute, queueRouteFromUrl, tryPendingRoute } from './karta-route.mjs';

function bootRoute() {
  initKartaRoute(window.KartaAPI).then(() => {
    const rk = new URLSearchParams(location.search).get('route');
    if (rk) queueRouteFromUrl(rk);
    tryPendingRoute();
  });
}

if (window.KartaAPI?.ready) bootRoute();
else window.addEventListener('karta:ready', bootRoute, { once: true });