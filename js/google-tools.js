// BREEZE Google Marketing & SEO Hub (breezefootwear.com)
// Paste your real IDs below — leaves zero external network overhead until configured.
window.BREEZE_GOOGLE_CONFIG = {
  ga4Id: 'G-0NSNKDGJQ0',  // Google Analytics 4 Measurement ID
  gtmId: 'GTM-WDKN5BFT',  // Google Tag Manager Container ID
  adsId: '',              // Google Ads Conversion ID, e.g. 'AW-XXXXXXXXX'
};

(function () {
  var cfg = window.BREEZE_GOOGLE_CONFIG || {};
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  function loadScript(src) {
    var s = document.createElement('script');
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }

  // Google Tag Manager (GTM) — avoid double-loading if already embedded in <head>
  if (cfg.gtmId && /^GTM-[A-Z0-9]+$/i.test(cfg.gtmId) && !document.querySelector('script[src*="gtm.js?id=' + cfg.gtmId + '"]')) {
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    loadScript('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(cfg.gtmId));
  }

  // Google Analytics 4 (GA4) & Google Ads (gtag.js) — avoid double-loading if already embedded in <head>
  var primaryGtag = (cfg.ga4Id && /^G-[A-Z0-9]+$/i.test(cfg.ga4Id)) ? cfg.ga4Id
    : (cfg.adsId && /^AW-[0-9]+$/i.test(cfg.adsId)) ? cfg.adsId : '';
  if (primaryGtag) {
    var hasGtagScript = !!document.querySelector('script[src*="gtag/js?id=' + primaryGtag + '"]');
    if (!hasGtagScript) {
      gtag('js', new Date());
      loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(primaryGtag));
      if (cfg.ga4Id && /^G-[A-Z0-9]+$/i.test(cfg.ga4Id)) gtag('config', cfg.ga4Id);
      if (cfg.adsId && /^AW-[0-9]+$/i.test(cfg.adsId)) gtag('config', cfg.adsId);
    } else if (cfg.adsId && /^AW-[0-9]+$/i.test(cfg.adsId) && primaryGtag !== cfg.adsId) {
      gtag('config', cfg.adsId);
    }
  }

  // Safe local conversion tracking (ready for GA4 / GTM / Google Ads)
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-wa], a[href^="tel:"], a[href^="mailto:"], a[href*="instagram.com"]');
    if (!el) return;
    var eventName = el.hasAttribute('data-wa') ? 'whatsapp_enquiry'
      : el.getAttribute('href').indexOf('tel:') === 0 ? 'phone_call'
      : el.getAttribute('href').indexOf('mailto:') === 0 ? 'email_click'
      : 'instagram_click';
    var payload = {
      event: eventName,
      event_category: 'engagement',
      event_label: (el.getAttribute('data-wa') || el.getAttribute('href') || '').slice(0, 120),
      page_path: location.pathname
    };
    window.dataLayer.push(payload);
    if (primaryGtag) gtag('event', eventName, payload);
  }, { passive: true });
})();
