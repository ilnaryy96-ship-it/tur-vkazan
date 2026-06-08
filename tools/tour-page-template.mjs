// Single source of truth for cache-busting across generated pages.
// Keep in sync with tools/bump-version.mjs (run it after editing CSS/JS).
const ASSET_VERSION = '2026060511';
const JS_VERSION = ASSET_VERSION;
const KREML_MAP = 'https://yandex.ru/maps/-/CPTFRDZ4';
const TRIPSTER_URL = 'https://experience.tripster.ru/guide/1487446/';

const CITY_SLUGS = new Set([
  'obzornaya-kazan',
  'vechernyaya-kazan',
  'big-tour-kazan',
  'kazan-hram-vseh-religiy',
  'kazan-hram-golubye-ozera',
  'kazan-golubye-ozera',
]);

const EXPECT_ICONS = ['fa-van-shuttle', 'fa-user-tie', 'fa-gauge-simple', 'fa-location-dot'];

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function approxDuration(page) {
  const duration = String(page.duration || '').replace('≈', '').trim();
  return duration ? `≈ ${duration}` : '';
}

export function maxGuests(page) {
  const match = String(page.audience || '').match(/(\d+)/);
  return match ? match[1] : '5';
}

export function breadcrumbLabel(page) {
  return page.tourName || page.h1 || page.slug;
}

export function isCityTour(page) {
  return CITY_SLUGS.has(page.slug);
}

function transportLabel(page) {
  if (page.routeType === 'walking') return 'пешком';
  if (page.tourName === 'Большой тур по Казани') return 'пешком + минивэн';
  return 'минивэн';
}

export function heroMetaLine(page) {
  const parts = [
    approxDuration(page),
    page.audience || 'до 5 гостей',
    transportLabel(page) + ' с гидом',
    page.price || '',
  ].filter(Boolean);
  return parts.join(' · ');
}

function meetingPointHtml() {
  return `Точка встречи: <a href="${KREML_MAP}" target="_blank" rel="noopener noreferrer">У кремля</a>`;
}

function bookingMeetingTrust() {
  return `<li><i class="fa-solid fa-location-dot" aria-hidden="true"></i> Встреча: <a href="${KREML_MAP}" target="_blank" rel="noopener noreferrer">У кремля</a></li>`;
}

function bookingMeetingTrustGeneric() {
  return '<li><i class="fa-solid fa-location-dot" aria-hidden="true"></i> Место встречи согласуем после заявки</li>';
}

export function head(page, { siteUrl, buildTouristTripSchema, buildFaqSchema, buildBreadcrumbSchema }) {
  const canonical = `${siteUrl}${page.canonical}`;
  return `<!DOCTYPE html>
<html lang="ru">
<head>
 <meta charset="UTF-8" />
 <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover" />
 <title>${esc(page.title)}</title>
 <meta name="description" content="${esc(page.description)}" />
 <link rel="canonical" href="${canonical}" />
 <meta property="og:type" content="website" />
 <meta property="og:locale" content="ru_RU" />
 <meta property="og:site_name" content="Тур в Казань" />
 <meta property="og:title" content="${esc(page.title)}" />
 <meta property="og:description" content="${esc(page.description)}" />
 <meta property="og:url" content="${canonical}" />
 <meta property="og:image" content="${siteUrl}/${esc(page.heroImage).replace(/^\//, '')}" />
 <meta property="og:image:alt" content="${esc(page.h1)}" />
 <meta name="twitter:card" content="summary_large_image" />
 <meta name="twitter:title" content="${esc(page.title)}" />
 <meta name="twitter:description" content="${esc(page.description)}" />
 <meta name="twitter:image" content="${siteUrl}/${esc(page.heroImage).replace(/^\//, '')}" />
 <meta name="theme-color" content="#071826" />
 <link rel="icon" href="/favicon.ico" sizes="48x48" />
 <link rel="icon" type="image/png" sizes="48x48" href="../favicon_io/favicon-48x48.png" />
 <link rel="icon" type="image/png" sizes="32x32" href="../favicon_io/favicon-32x32.png" />
 <link rel="icon" type="image/png" sizes="16x16" href="../favicon_io/favicon-16x16.png" />
 <link rel="icon" type="image/png" sizes="192x192" href="../favicon_io/android-chrome-192x192.png" />
 <link rel="apple-touch-icon" sizes="180x180" href="../favicon_io/apple-touch-icon.png" />
 <link rel="manifest" href="../favicon_io/site.webmanifest" />
 <link rel="preload" as="image" href="../${esc(page.heroImage)}" fetchpriority="high" />
 <link rel="preload" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css" as="style" onload="this.onload=null;this.rel='stylesheet'">
 <noscript><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css"></noscript>
 <link rel="preconnect" href="https://fonts.googleapis.com">
 <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
 <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
 <link rel="stylesheet" href="../styles.css?v=${ASSET_VERSION}">
 <link rel="stylesheet" href="../styles-additions.css?v=${ASSET_VERSION}">
 <script type="application/ld+json">
${JSON.stringify(buildTouristTripSchema(page), null, 2)}
 </script>
 <script type="application/ld+json">
${JSON.stringify(buildBreadcrumbSchema(page), null, 2)}
 </script>
 <script type="application/ld+json">
${JSON.stringify(buildFaqSchema(page), null, 2)}
 </script>
</head>`;
}

export function topbar(page) {
  return `<div class="container topbar">
  <div class="top-actions">
    <button class="menu-toggle" type="button" aria-label="Меню" aria-expanded="false" aria-controls="mobileMenu" id="menuToggle">
      <span></span><span></span><span></span>
    </button>
    <a class="site-brand" href="../index.html" aria-label="Тур в Казань">
      <img src="../images/logo.png" width="400" height="600" alt="Тур в Казань">
      <span>Тур в Казань</span>
    </a>
    <nav class="mobile-menu" id="mobileMenu" aria-label="Основная навигация">
      <a href="../index.html#vanTours"><i class="fa-solid fa-van-shuttle" aria-hidden="true"></i>Экскурсии на минивэне</a>
      <a href="#expect"><i class="fa-solid fa-heart" aria-hidden="true"></i>Что вас ждёт</a>
      <a href="#route"><i class="fa-solid fa-route" aria-hidden="true"></i>Маршрут</a>
      <a href="#includes"><i class="fa-solid fa-circle-check" aria-hidden="true"></i>Стоимость</a>
      <a href="#guide"><i class="fa-solid fa-user-tie" aria-hidden="true"></i>Гид</a>
      <a href="#reviews"><i class="fa-solid fa-comments" aria-hidden="true"></i>Отзывы</a>
      <a href="#tourGallery"><i class="fa-solid fa-images" aria-hidden="true"></i>Галерея</a>
      <a href="#faq"><i class="fa-solid fa-circle-question" aria-hidden="true"></i>Вопросы</a>
      <a href="#bookingSection" data-open-booking><i class="fa-solid fa-paper-plane" aria-hidden="true"></i>Заявка</a>
    </nav>
  </div>
  <a class="top-phone lilia-phone" href="tel:+79655885887" aria-label="Позвонить Лилии">
    <strong>+7 965 588-58-87</strong>
  </a>
</div>`;
}

export function hero(page) {
  const duration = approxDuration(page);
  const guests = page.audience || 'до 5 гостей';
  const transport = transportLabel(page);
  const price = page.price || '';
  return `<section class="hero seo-hero tour-hero-lite" id="top">
  <div class="hero-slideshow" aria-hidden="true">
    <div class="hero-slide is-active">
      <img src="../${esc(page.heroImage)}" width="1122" height="1402" alt="${esc(page.h1)}" fetchpriority="high" decoding="async">
    </div>
  </div>
  ${topbar(page)}
  <div class="container hero-inner">
    <div class="hero-content tour-hero-content">
      <h1>${esc(page.h1)}</h1>
      <p class="hero-text">${esc(page.lead)}</p>
      <ul class="hero-meta-list" aria-label="Параметры экскурсии">
        ${duration ? `<li>${esc(duration)}</li>` : ''}
        <li>${esc(guests)}</li>
        <li class="hero-meta-chip hero-meta-chip--van">${esc(transport)} с гидом</li>
        ${price ? `<li class="hero-meta-chip hero-meta-chip--price">${esc(price)}<span class="hero-meta-note"> / группа</span></li>` : ''}
      </ul>
      <div class="hero-buttons hero-actions">
        <button class="hero-book-btn" type="button" data-open-booking>
          <i class="fa-regular fa-calendar" aria-hidden="true"></i>
          Выбрать дату
        </button>
      </div>
    </div>
  </div>
</section>`;
}

export function expectSection(page) {
  const items = (page.advantages || [])
    .slice(0, 4)
    .map(([title, text], i) => {
      const icon = EXPECT_ICONS[i] || 'fa-circle-check';
      return `<li><i class="fa-solid ${icon}" aria-hidden="true"></i><strong>${esc(title)}</strong> — ${esc(text)}</li>`;
    })
    .join('\n        ');
  const meeting = isCityTour(page)
    ? `<li><i class="fa-solid fa-location-dot" aria-hidden="true"></i>Встреча — <a href="${KREML_MAP}" target="_blank" rel="noopener noreferrer">У кремля</a></li>`
    : '';
  const audience = [page.audience, page.fit].filter(Boolean).join(' · ');
  return `<section id="expect" class="tour-expect">
  <div class="container">
    <nav class="breadcrumbs breadcrumbs--tour" aria-label="Хлебные крошки">
      <ol class="breadcrumbs-list" itemscope itemtype="https://schema.org/BreadcrumbList">
        <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem">
          <a href="https://tur-vkazan.ru/" itemprop="item"><span itemprop="name">Главная</span></a>
          <meta itemprop="position" content="1" />
        </li>
        <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem">
          <span itemprop="name">${esc(breadcrumbLabel(page))}</span>
          <meta itemprop="position" content="2" />
        </li>
      </ol>
    </nav>
    <div class="section-head tour-expect-head">
      <h2>Что вас ждёт</h2>
    </div>
    <div class="tour-expect-inner">
      <p class="tour-expect-lead">${esc(page.lead)}</p>
      <ul class="tour-expect-list">
        ${items}
        ${meeting}
      </ul>
      <p class="tour-expect-audience">Подходит для пар, семей и небольших групп${audience ? ` · ${esc(audience)}` : ''} · оплата после экскурсии</p>
    </div>
  </div>
</section>`;
}

export function routeSection(page) {
  const items = page.route.map((item) => `<li>${esc(item)}</li>`).join('\n          ');
  const mapSrc = esc(page.mapSrc || '');
  return `<section id="route" class="tour-route-section">
  <div class="container">
    <div class="section-head">
      <div class="section-title-group">
        <h2><i class="fa-solid fa-route" aria-hidden="true"></i>Маршрут экскурсии</h2>
        <p class="section-subtitle">${esc(approxDuration(page) || page.duration)} · ориентировочно</p>
      </div>
    </div>
    <div class="seo-route-copy tour-route-copy">
      <p class="seo-text">${esc(page.seoText)}</p>
      <ol class="seo-route-list">
          ${items}
      </ol>
    </div>
    <div class="tour-route-map-trigger">
      <button type="button" class="tour-route-map-btn" data-open-route-map data-map-src="${mapSrc}" aria-haspopup="dialog" aria-controls="routeMapModal">
        <i class="fa-solid fa-map-location-dot" aria-hidden="true"></i>
        Что вы увидите · карта
      </button>
    </div>
  </div>
</section>`;
}

export function includesSection(page) {
  const price = esc(page.price);
  const audience = esc(page.audience || 'до 5 гостей');
  const transferItem = page.routeType === 'walking'
    ? ''
    : '\n          <li><i class="fa-solid fa-plane-arrival" aria-hidden="true"></i>Трансфер из/в аэропорт</li>';
  const meeting = isCityTour(page)
    ? `<p class="tour-meeting-point">
      <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
      ${meetingPointHtml()}
    </p>`
    : '';
  return `<section id="includes" class="seo-includes-section tour-includes">
  <div class="container">
    <div class="section-head">
      <h2><i class="fa-solid fa-circle-check" aria-hidden="true"></i>Что входит в стоимость</h2>
      <p class="section-subtitle">${price} — за маршрут для вашей компании ${audience}</p>
    </div>
    <div class="tour-includes-grid">
      <div class="tour-includes-col">
        <h3 class="tour-includes-col-title">Включено</h3>
        <ul class="seo-includes-list">
          <li><i class="fa-solid fa-van-shuttle" aria-hidden="true"></i>Минивэн только для вашей компании</li>
          <li><i class="fa-solid fa-user-tie" aria-hidden="true"></i>Гид-историк и живой рассказ по маршруту</li>
          <li><i class="fa-solid fa-camera" aria-hidden="true"></i>Остановки для фото в удобных точках</li>
          <li><i class="fa-solid fa-gauge-simple" aria-hidden="true"></i>Темп под вашу компанию — без спешки</li>
        </ul>
      </div>
      <div class="tour-includes-col tour-includes-col--muted">
        <h3 class="tour-includes-col-title">Отдельно</h3>
        <ul class="seo-includes-list seo-includes-list--muted">
          <li><i class="fa-solid fa-ticket" aria-hidden="true"></i>Входные билеты в музеи и на объекты</li>
          <li><i class="fa-solid fa-mug-hot" aria-hidden="true"></i>Питание и напитки по пути</li>
          ${transferItem}
        </ul>
      </div>
    </div>
    ${meeting}
    <p class="seo-includes-note">Оплата после экскурсии — наличными или переводом. Предоплата не требуется.</p>
  </div>
</section>`;
}

export function guideSection() {
  return `<section id="guide" class="tour-guide-section" aria-label="Ваш гид">
  <div class="container">
    <div class="guide-editorial tour-guide-card">
      <div class="guide-editorial-photo">
        <img src="../images/ava.webp" width="1144" height="1375" alt="Лилия, гид-историк" loading="lazy" decoding="async">
      </div>
      <div class="guide-editorial-copy">
        <p class="guide-editorial-kicker">Ваш гид</p>
        <h2>Лилия</h2>
        <p class="guide-editorial-role">Аккредитованный гид-историк · 200+ экскурсий по Казани</p>
        <p class="guide-editorial-text">Комфортный темп, живые истории и остановки для фото — без спешки и больших групп. Помогает собрать цельную картину города и Татарстана за один маршрут.</p>
        <p class="guide-editorial-tripster"><a href="${TRIPSTER_URL}" target="_blank" rel="noopener noreferrer">4,89 · 9 отзывов на Tripster <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a></p>
      </div>
    </div>
  </div>
</section>`;
}

export function reviewsSection() {
  return `<section id="reviews" class="tour-reviews">
  <div class="container">
    <div class="section-head tour-reviews-head">
      <h2><i class="fa-solid fa-star" aria-hidden="true"></i>Отзывы на Tripster</h2>
      <p class="section-subtitle">Реальные отзывы путешественников после экскурсий с Лилией</p>
    </div>
    <div class="tripster-rating-banner">
      <div class="tripster-rating-banner-main">
        <p class="tripster-rating-value" aria-label="Средний рейтинг 4,89 из 5">4,89</p>
        <div class="tripster-rating-copy">
          <p class="tripster-rating-count">9 отзывов путешественников</p>
          <p class="tripster-rating-note">Tripster публикует отзывы только после посещения</p>
        </div>
      </div>
      <a class="tripster-rating-cta" href="${TRIPSTER_URL}" target="_blank" rel="noopener noreferrer">Все отзывы на Tripster</a>
    </div>
    <div class="scroll-hint">Листайте</div>
    <div class="reviews-grid tour-reviews-tripster">
      <article class="review-card review-card--tripster">
        <p class="review-source">Tripster · март 2025</p>
        <p class="review-tour">Казань — город вдохновения и богатой истории</p>
        <blockquote class="review-text">Спасибо большое Лилии за интересную и подробную экскурсию — удалось узнать многое как о Казани в целом, так и о конкретных местах в частности!</blockquote>
        <p class="review-author">Татьяна</p>
      </article>
      <article class="review-card review-card--tripster">
        <p class="review-source">Tripster · май 2026</p>
        <p class="review-tour">Из Казани — в заповедную Раифскую обитель</p>
        <blockquote class="review-text">Очень душевная и тёплая экскурсия! Гид — прекрасный человек с богатым багажом знаний. За один день успели и Раифу, и Свияжск, и Храм всех религий — и без гонки, всё в радость. Всем сердцем рекомендуем.</blockquote>
        <p class="review-author">Григорий</p>
      </article>
      <article class="review-card review-card--tripster">
        <p class="review-source">Tripster · июль 2025</p>
        <p class="review-tour">Казань на стыке двух цивилизаций</p>
        <blockquote class="review-text">Экскурсия прошла очень круто. Лилия хорошо образована, на любой вопрос отвечает развёрнуто и интересно!</blockquote>
        <p class="review-author">Дмитрий</p>
      </article>
      <article class="review-card review-card--tripster">
        <p class="review-source">Tripster · май 2025</p>
        <p class="review-tour">Казань на стыке двух цивилизаций</p>
        <blockquote class="review-text">Лилия замечательный экскурсовод. Все интересно и доступно рассказала, погуляли по Кремлю. Все очень понравилось.</blockquote>
        <p class="review-author">Александра</p>
      </article>
    </div>
    <p class="tour-reviews-note">Цитаты — с <a href="${TRIPSTER_URL}" target="_blank" rel="noopener noreferrer">профиля гида на Tripster</a>. Рейтинг <strong>4,89</strong> и <strong>9 отзывов</strong> проверены <time datetime="2026-05-31">31 мая 2026</time>.</p>
  </div>
</section>`;
}

export function gallerySection(page) {
  const figures = page.gallery
    .map(
      (src, index) => `<figure class="gallery-item${index === 0 ? ' gallery-item--wide' : ''}">
        <img src="../${esc(src)}" width="1122" height="1402" alt="${esc(page.h1)} — фото ${index + 1}" loading="lazy" decoding="async">
      </figure>`,
    )
    .join('\n      ');
  return `<section id="tourGallery" class="tour-gallery-section">
  <div class="container">
    <div class="section-head">
      <h2><i class="fa-solid fa-images" aria-hidden="true"></i>Галерея</h2>
    </div>
    <div class="scroll-hint">Листайте</div>
    <div class="gallery-grid tour-gallery-editorial">
      ${figures}
    </div>
  </div>
</section>`;
}

export function faqSection(page) {
  const items = page.faq
    .map(
      ([question, answer]) => `<details class="faq-item">
        <summary>${esc(question)} <span>+</span></summary>
        <p class="faq-answer">${esc(answer)}</p>
      </details>`,
    )
    .join('\n      ');
  return `<section id="faq" class="seo-faq-section tour-faq-compact">
  <div class="container">
    <div class="section-head">
      <h2><i class="fa-solid fa-circle-question" aria-hidden="true"></i>Частые вопросы</h2>
    </div>
    <div class="faq-list">
      ${items}
    </div>
  </div>
</section>`;
}

export function otherToursSection(page, allPages) {
  const order = [
    'vechernyaya-kazan',
    'golubye-ozera',
    'sviyazhsk',
    'raifa',
    'big-tour-kazan',
    'kazan-hram-vseh-religiy',
    'big-tour-tatarstan',
    'hram-vseh-religiy',
    'kazan-golubye-ozera',
  ];
  const pool = allPages.filter((p) => p.slug !== page.slug);
  const picked = [];
  for (const slug of order) {
    const found = pool.find((p) => p.slug === slug);
    if (found && picked.length < 4) picked.push(found);
  }
  for (const p of pool) {
    if (picked.length >= 4) break;
    if (!picked.includes(p)) picked.push(p);
  }
  const cards = picked
    .map((t) => {
      const badge = t.badge
        ? `<span class="badge${t.slug === 'big-tour-kazan' || t.slug === 'big-tour-tatarstan' ? ' bonus-badge' : ''}">${esc(t.badge)}</span>`
        : '';
      const meta = [approxDuration(t), transportLabel(t), t.audience || 'до 5 гостей'].filter(Boolean).join(' · ');
      return `<article class="tour-card is-listing-card" data-page-url="../${esc(t.slug)}/">
        <div class="tour-img">
          <img src="../${esc(t.cardImage || t.heroImage)}" width="1122" height="1402" alt="${esc(t.tourName)}" loading="lazy" decoding="async">
          ${badge}
        </div>
        <div class="tour-body">
          <h3>${esc(t.tourName)}</h3>
          <div class="tour-card-fit">${esc(t.fit)}</div>
          <div class="tour-card-meta-line">${esc(meta)}</div>
          <div class="tour-card-price">${esc(t.price)}</div>
        </div>
      </article>`;
    })
    .join('\n      ');
  return `<section class="other-tours-section tour-continue">
  <div class="container">
    <div class="other-tours-head">
      <h2><i class="fa-solid fa-compass" aria-hidden="true"></i>Продолжите путешествие</h2>
      <a class="other-tours-see-all" href="../index.html#vanTours">Каталог</a>
    </div>
    <div class="scroll-hint">Листайте</div>
    <div class="other-tours-grid">
      ${cards}
    </div>
  </div>
</section>`;
}

export function finalCta(page) {
  return `<section class="tour-final-cta">
  <div class="container">
    <div class="tour-final-cta-inner">
      <h2>Готовы забронировать?</h2>
      <p>Выберите дату — подтвердим заявку в течение нескольких часов.</p>
      <button class="hero-book-btn" type="button" data-open-booking>
        <i class="fa-regular fa-calendar" aria-hidden="true"></i>
        Забронировать экскурсию
      </button>
    </div>
  </div>
</section>`;
}

export function bookingSection(page, { messengerMax, messengerTelegram }) {
  const duration = approxDuration(page);
  const price = esc(page.price);
  const guests = maxGuests(page);
  const tourName = esc(page.tourName);
  const image = esc(page.heroImage);
  const meetingTrust = isCityTour(page) ? bookingMeetingTrust() : bookingMeetingTrustGeneric();
  return `<div class="booking-root" id="bookingSection">
  <div class="booking-widget booking-widget--config"
       data-price="${price}"
       data-price-note="за группу"
       data-max-guests="${guests}"
       data-duration="${esc(duration)}"
       data-tour-name="${tourName}"
       data-tour-image="../${image}">
    <div class="booking-sheet" id="bookingSheet" aria-hidden="true">
      <div class="booking-sheet-backdrop" data-booking-close tabindex="-1" aria-hidden="true"></div>
      <div class="booking-sheet-panel" role="dialog" aria-modal="true" aria-labelledby="bookingSheetTitle">
        <header class="booking-sheet-header">
          <h2 id="bookingSheetTitle">Бронирование</h2>
          <button type="button" class="booking-sheet-close" data-booking-close aria-label="Закрыть">×</button>
        </header>
        <form class="booking-form booking-form--sheet" id="bookingForm">
          <input type="hidden" id="tourSelect" value="${tourName}">
          <input type="hidden" id="selectedDate" value="">
          <input type="hidden" id="guestCount" value="2">
          <ol class="booking-sheet-progress" aria-label="Шаги бронирования">
            <li class="is-active" data-step-indicator="1"><span>1</span> Дата</li>
            <li data-step-indicator="2"><span>2</span> Гости</li>
            <li data-step-indicator="3"><span>3</span> Контакты</li>
            <li data-step-indicator="4"><span>4</span> Итого</li>
          </ol>
          <div class="booking-sheet-body">
            <section class="booking-step is-active" data-step="1">
              <h3 class="booking-step-title">Выберите дату</h3>
              <p class="booking-step-lead">Время начала согласуем после заявки. Обычно отвечаем в <strong>MAX</strong> в течение <strong>15–60 минут</strong> (в рабочее время).</p>
              <div class="booking-legend" aria-hidden="true">
                <span class="booking-legend-item"><span class="booking-legend-dot is-free"></span> Свободно</span>
                <span class="booking-legend-item"><span class="booking-legend-dot is-busy"></span> Нет мест</span>
                <span class="booking-legend-item"><span class="booking-legend-dot is-selected"></span> Выбрано</span>
              </div>
              <div class="booking-calendar-wrap">
                <div class="booking-calendar-header">
                  <button class="booking-cal-nav" type="button" id="calPrev" aria-label="Предыдущий месяц">‹</button>
                  <span class="booking-cal-month" id="calMonth"></span>
                  <button class="booking-cal-nav" type="button" id="calNext" aria-label="Следующий месяц">›</button>
                </div>
                <div class="booking-cal-grid" id="calGrid"></div>
              </div>
            </section>
            <section class="booking-step" data-step="2" hidden>
              <h3 class="booking-step-title">Количество гостей</h3>
              <div class="booking-widget-guests booking-widget-guests--step">
                <div class="booking-widget-stepper" aria-label="Количество гостей">
                  <button type="button" class="booking-widget-stepper-btn" id="guestsMinus" aria-label="Меньше гостей">−</button>
                  <span class="booking-widget-stepper-value" id="guestsDisplay">2 гостя</span>
                  <button type="button" class="booking-widget-stepper-btn" id="guestsPlus" aria-label="Больше гостей">+</button>
                </div>
              </div>
            </section>
            <section class="booking-step" data-step="3" hidden>
              <h3 class="booking-step-title">Контакты</h3>
              <div class="booking-widget-contact">
                <div class="field field--airy">
                  <label for="nameInput">Ваше имя</label>
                  <input type="text" id="nameInput" placeholder="Как к вам обращаться" required autocomplete="name">
                </div>
                <div class="field field--airy">
                  <label for="phoneInput">Телефон</label>
                  <input type="tel" id="phoneInput" placeholder="+7 (___) ___-__-__" autocomplete="tel" required>
                </div>
                <div class="field field--airy">
                  <label for="telegramInput">Telegram / MAX <span class="field-optional">необязательно</span></label>
                  <input type="text" id="telegramInput" placeholder="@username" autocomplete="off">
                </div>
              </div>
            </section>
            <section class="booking-step" data-step="4" hidden>
              <h3 class="booking-step-title">Подтверждение</h3>
              <article class="booking-summary-card">
                <img class="booking-summary-img" src="../${image}" width="112" height="140" alt="" decoding="async">
                <div class="booking-summary-body">
                  <h4 id="summaryTourName">${tourName}</h4>
                  <ul class="booking-summary-list">
                    <li><span>Дата</span><strong id="summaryDate">—</strong></li>
                    <li><span>Гости</span><strong id="summaryGuests">2</strong></li>
                    <li><span>Стоимость</span><strong id="summaryPrice">${price}</strong></li>
                  </ul>
                </div>
              </article>
              <ul class="booking-trust-list">
                ${meetingTrust}
                <li><i class="fa-solid fa-calendar-check" aria-hidden="true"></i> Подтверждение в течение нескольких часов</li>
                <li><i class="fa-solid fa-wallet" aria-hidden="true"></i> Оплата после экскурсии</li>
              </ul>
              <label class="booking-consent booking-consent--widget" id="bookingConsentLabel">
                <input type="checkbox" id="bookingConsent">
                <span class="consent-check" aria-hidden="true"></span>
                <span>Согласен(на) на обработку данных и ознакомлен(а) с <a href="../personal-data-policy.html" target="_blank" rel="noopener">политикой</a></span>
              </label>
            </section>
          </div>
          <div class="booking-sheet-actions">
            <p class="booking-note" id="bookingNote" aria-live="polite"></p>
            <footer class="booking-sheet-footer">
              <button type="button" class="booking-sheet-back" id="bookingStepBack" hidden>Назад</button>
              <button type="button" class="booking-sheet-next" id="bookingStepNext">Далее</button>
              <button class="booking-submit-btn booking-submit-btn--widget" type="submit" id="bookingSubmit" hidden data-default-label="Забронировать тур">Забронировать тур</button>
            </footer>
          </div>
        </form>
      </div>
    </div>
  </div>
</div>`;
}

export function footer({ messengerMax, messengerTelegram }) {
  const homeHref = '../index.html';
  const policyHref = '../personal-data-policy.html';
  return `<footer>
  <div class="container footer-layout">
    <div class="footer-primary">
      <div class="footer-brand-block">
        <div class="footer-brand-row">
          <img class="footer-logo" src="../images/logo.png" width="400" height="600" alt="Тур в Казань">
          <div class="footer-brand-copy">
            <div class="footer-brand">Тур в Казань</div>
            <p class="footer-tagline">Авторские маршруты по Казани и Татарстану</p>
          </div>
        </div>
        <p class="footer-trust">Индивидуальные экскурсии без предоплаты. Обычно отвечаем в <strong>MAX</strong> в течение 15–60 минут.</p>
      </div>
      <div class="footer-messengers" aria-label="Мессенджеры">
        <a href="${messengerMax}" target="_blank" rel="noopener" class="messenger-chip"><span class="max-icon">M</span>Написать в MAX</a>
        <a href="${messengerTelegram}" target="_blank" rel="noopener" class="messenger-chip"><i class="fa-brands fa-telegram-plane"></i>Telegram</a>
      </div>
    </div>
    <nav class="footer-nav" aria-label="Навигация по сайту">
      <p class="footer-nav-title">Быстрые ссылки</p>
      <div class="footer-nav-links">
        <a href="${homeHref}#vanTours">Маршруты</a>
        <a href="${homeHref}#bookingSection">Бронь</a>
        <a href="${homeHref}#reviews">Отзывы</a>
        <a href="${homeHref}#faq">FAQ</a>
      </div>
    </nav>
    <div class="footer-partnership" aria-label="Сотрудничество">
      <p class="footer-partnership-title">Для отелей и агентств</p>
      <p class="footer-partnership-text">Поможем с заездами, группами и гостями отелей.</p>
      <p class="footer-partnership-phone">Телефон: <a href="tel:+79655885887">+7 (965) 588-58-87</a></p>
      <a class="footer-partnership-link" href="${messengerMax}" target="_blank" rel="noopener">Обсудить</a>
    </div>
    <div class="footer-meta">
      <div class="footer-meta-links">
        <a href="${homeHref}#top">На главную</a>
        <a href="${policyHref}" target="_blank" rel="noopener">Политика данных</a>
      </div>
      <p class="footer-ai-note">Некоторые изображения обработаны с помощью ИИ.</p>
    </div>
  </div>
</footer>`;
}

export function mobileBar(page) {
  return `<div class="booking-mobile-bar" id="bookingMobileBar" hidden>
  <div class="booking-mobile-bar-price">
    <strong>${esc(page.price)}</strong>
    <span>за группу</span>
  </div>
  <button class="booking-mobile-bar-btn" type="button" data-open-booking>Забронировать</button>
</div>`;
}

export function floatMessengers({ messengerMax, messengerTelegram }) {
  return `<div class="float-messengers" aria-label="Быстрая связь">
  <a class="float-messenger telegram-float" href="${messengerTelegram}" target="_blank" rel="noopener" aria-label="Написать в Telegram">
    <i class="fa-brands fa-telegram-plane" aria-hidden="true"></i>
  </a>
  <a class="float-messenger max-float" href="${messengerMax}" target="_blank" rel="noopener" aria-label="Написать в MAX">
    <span class="max-icon">MAX</span>
  </a>
</div>`;
}

export function routeMapModal(page) {
  const stops = page.route.map((item) => `<li>${esc(item)}</li>`).join('\n          ');
  return `<div class="route-map-modal" id="routeMapModal" aria-hidden="true">
  <div class="route-map-modal-backdrop" data-route-map-close tabindex="-1" aria-hidden="true"></div>
  <div class="route-map-modal-panel" role="dialog" aria-modal="true" aria-labelledby="routeMapTitle">
    <header class="route-map-modal-header">
      <h2 id="routeMapTitle">Что вы увидите</h2>
      <button type="button" class="route-map-modal-close" data-route-map-close aria-label="Закрыть">×</button>
    </header>
    <div class="route-map-modal-body">
      <div class="route-map-modal-stops">
        <p class="route-map-modal-stops-label">Маршрут</p>
        <ol class="route-map-modal-stops-list">
          ${stops}
        </ol>
      </div>
      <div class="route-map-modal-map">
        <iframe data-route-map-iframe title="Маршрут «${esc(page.tourName)}» на карте" loading="lazy"></iframe>
      </div>
    </div>
  </div>
</div>`;
}

export function galleryLightbox() {
  return `<div class="gallery-lightbox" id="galleryLightbox" aria-hidden="true">
  <button class="gallery-lightbox-close" type="button" aria-label="Закрыть">×</button>
  <img src="" width="1122" height="1402" alt="">
</div>`;
}

export function tourModal() {
  return `<div class="tour-modal" id="tourModal" aria-hidden="true">
  <div class="tour-modal-backdrop" data-modal-close></div>
  <div class="tour-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="tourModalTitle">
    <button class="tour-modal-close" type="button" aria-label="Закрыть" data-modal-close>×</button>
    <div class="tour-modal-scroll" id="tourModalContent"></div>
  </div>
</div>`;
}

export function buildPageHtml(page, ctx) {
  const { siteUrl, messengerMax, messengerTelegram, buildTouristTripSchema, buildFaqSchema, buildBreadcrumbSchema, allPages } = ctx;
  const schemaCtx = { siteUrl, buildTouristTripSchema, buildFaqSchema, buildBreadcrumbSchema };
  return `${head(page, schemaCtx)}
<body class="seo-page">
${hero(page)}
<main>
<div class="tour-page-with-booking">
<div class="tour-page-main tour-template">
${expectSection(page)}
${routeSection(page)}
${includesSection(page)}
${guideSection()}
${reviewsSection()}
${gallerySection(page)}
${faqSection(page)}
${otherToursSection(page, allPages)}
${finalCta(page)}
</div>
${bookingSection(page, { messengerMax, messengerTelegram })}
</div>
</main>
${footer({ messengerMax, messengerTelegram })}
${mobileBar(page)}
${floatMessengers({ messengerMax, messengerTelegram })}
${routeMapModal(page)}
${galleryLightbox()}
${tourModal()}
<script src="../js/site-config.js" defer></script>
<script src="../js/analytics.js" defer></script>
<script src="../main.js?v=${JS_VERSION}" defer></script>
</body>
</html>
`;
}

export { JS_VERSION };
