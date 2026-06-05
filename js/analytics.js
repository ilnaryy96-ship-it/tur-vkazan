(function () {
  function getCounterId() {
    const fromBody = document.body?.dataset?.ymCounter;
    if (fromBody && /^\d+$/.test(fromBody)) return fromBody;
    const fromConfig = window.SITE_CONFIG?.ymCounterId;
    if (fromConfig && /^\d+$/.test(String(fromConfig))) return String(fromConfig);
    return '';
  }

  const counterId = getCounterId();
  if (!counterId) return;

  window.reachSiteGoal = function reachSiteGoal(goal, params) {
    if (!goal || typeof window.ym !== 'function') return;
    try {
      window.ym(counterId, 'reachGoal', goal, params || {});
    } catch (e) {}
  };

  (function loadMetrika() {
    window.ym =
      window.ym ||
      function () {
        (window.ym.a = window.ym.a || []).push(arguments);
      };
    window.ym.l = Date.now();
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js';
    const first = document.getElementsByTagName('script')[0];
    first.parentNode.insertBefore(script, first);
    window.ym(counterId, 'init', {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: false,
    });
  })();

  document.addEventListener('click', function (e) {
    const goalEl = e.target.closest('[data-ym-goal]');
    if (goalEl?.dataset?.ymGoal) {
      window.reachSiteGoal(goalEl.dataset.ymGoal);
    }
    const phone = e.target.closest('a[href^="tel:"]');
    if (phone) window.reachSiteGoal('click_phone');
    const maxLink = e.target.closest('a[href*="max.ru/"]');
    if (maxLink && !maxLink.closest('.booking-success-actions')) {
      window.reachSiteGoal('click_max');
    }
    const tgLink = e.target.closest('a[href*="t.me/"]');
    if (tgLink) window.reachSiteGoal('click_telegram');
    const openBooking = e.target.closest('[data-open-booking], [data-home-booking-toggle], [data-action="book"], .tour-btn--book, .hero-primary-cta');
    if (openBooking) window.reachSiteGoal('open_booking');
  });
})();
