/* analytics.js — loads gtag after the load event so it never blocks first paint. */

export function initAnalytics(id) {
  const start = () => {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id);
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(s);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
