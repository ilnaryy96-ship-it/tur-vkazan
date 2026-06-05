(function() {
  const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

  const loginView = document.getElementById('loginView');
  const appView = document.getElementById('appView');
  const loginForm = document.getElementById('loginForm');
  const forgotForm = document.getElementById('forgotForm');
  const loginError = document.getElementById('loginError');
  const forgotError = document.getElementById('forgotError');
  const forgotSuccess = document.getElementById('forgotSuccess');
  const showForgotBtn = document.getElementById('showForgotBtn');
  const showLoginBtn = document.getElementById('showLoginBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const logoutBtnMobile = document.getElementById('logoutBtnMobile');
  const navMenuToggle = document.getElementById('navMenuToggle');
  const navBackdrop = document.getElementById('navBackdrop');
  const MOBILE_NAV_MQ = window.matchMedia('(max-width: 768px)');

  const STATUS_LABELS = {
    new: 'Новая',
    contacted: 'Связались',
    confirmed: 'Подтверждена',
    cancelled: 'Отменена',
  };
  const ROUTE_TYPE_LABELS = { van: 'Минивэн', walking: 'Пешком', combo: 'Комбо' };
  const PAGE_META = {
    dashboard: { title: 'Обзор', sub: 'Сводка по заявкам и ближайшим турам', mobileSub: 'Сводка' },
    calendar: { title: 'Календарь', sub: 'Занятые дни, выходные и заявки по датам', mobileSub: 'Заявки по дням' },
    bookings: { title: 'Заявки', sub: 'Все обращения с сайта и вручную', mobileSub: '' },
    tours: { title: 'Каталог', sub: 'Карточки маршрутов на сайте', mobileSub: 'Маршруты' },
  };
  const TOUR_FILTER_LABELS = {
    all: 'Все карточки',
    van: 'На минивэне',
    walking: 'Пешком',
    combo: 'Комбо',
  };
  const HAND_MAINTAINED_SLUGS = ['obzornaya-kazan'];

  let activeTab = 'calendar';
  let tourListFilter = 'all';
  let calDate = new Date();
  calDate.setDate(1);
  let calendarData = { booked: [], blocked: [], bookings: [], schedule: {} };
  let allBookings = [];
  let tours = [];
  let activeTourSlug = '';
  let selectedDay = '';
  let bookingsStatusFilter = '';
  let bookingsSearchQuery = '';

  function formatDayMonth(dateStr) {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const day = parseInt(parts[2], 10);
    const monthIdx = parseInt(parts[1], 10) - 1;
    if (isNaN(day) || monthIdx < 0 || monthIdx > 11) return dateStr;
    return day + ' ' + months[monthIdx].toLowerCase();
  }

  function adminApiPhpPath(path) {
    if (typeof path !== 'string' || !path.startsWith('/admin/api/')) return null;
    const sub = path.replace(/^\/admin\/api\//, '');
    const parts = sub.split('/').filter(Boolean);
    const head = parts[0] || '';
    const tail = parts[1] || '';
    const qs = new URLSearchParams();
    if (head === 'session') qs.set('action', 'admin-session');
    else if (head === 'login') qs.set('action', 'admin-login');
    else if (head === 'forgot-password') qs.set('action', 'admin-forgot-password');
    else if (head === 'logout') qs.set('action', 'admin-logout');
    else if (head === 'calendar') qs.set('action', 'admin-calendar');
    else if (head === 'dashboard') qs.set('action', 'admin-dashboard');
    else if (head === 'regenerate') qs.set('action', 'admin-regenerate');
    else if (head === 'blocked-dates' && tail === 'toggle') qs.set('action', 'admin-blocked-toggle');
    else if (head === 'bookings') {
      qs.set('action', 'admin-bookings');
      if (tail) qs.set('id', decodeURIComponent(tail));
    } else if (head === 'tours') {
      qs.set('action', 'admin-tours');
      if (tail) qs.set('slug', decodeURIComponent(tail));
    } else {
      return null;
    }
    return '/api.php?' + qs.toString();
  }

  async function api(path, options) {
    const urls = [];
    if (typeof path === 'string' && path.startsWith('/admin/api/')) {
      urls.push(path);
      const phpPath = adminApiPhpPath(path);
      if (phpPath) urls.push(phpPath);
    } else {
      urls.push(path);
    }

    let lastError = null;
    for (let i = 0; i < urls.length; i += 1) {
      const requestPath = urls[i];
      try {
        const resp = await fetch(requestPath, {
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          ...options,
        });
        const text = await resp.text();
        if (/^\s*<\?php/i.test(text) || /^\s*<!DOCTYPE/i.test(text) || /^\s*<html/i.test(text)) {
          lastError = new Error('not_json');
          lastError.status = resp.status || 0;
          continue;
        }
        let data;
        try {
          data = JSON.parse(text);
        } catch (parseErr) {
          lastError = new Error('Ошибка ответа сервера');
          lastError.status = resp.status || 0;
          continue;
        }
        if (data.ok !== true) {
          const tryNext = i < urls.length - 1 && (
            resp.status === 404 || resp.status === 405 ||
            /not found/i.test(String(data.error || ''))
          );
          if (tryNext) {
            lastError = new Error(data.error || 'Ошибка запроса');
            lastError.status = resp.status || 0;
            continue;
          }
          const err = new Error(data.error || (resp.ok ? 'Ошибка ответа сервера' : 'Ошибка запроса'));
          err.status = resp.status || 0;
          throw err;
        }
        return data;
      } catch (fetchErr) {
        if (fetchErr.status) throw fetchErr;
        lastError = fetchErr;
      }
    }
    if (lastError) throw lastError;
    throw new Error('Ошибка запроса');
  }

  function parseIsoDateLocal(dateStr) {
    if (!dateStr) return null;
    const parts = String(dateStr).split('-');
    if (parts.length !== 3) return null;
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
    return new Date(y, m, d);
  }

  function parseSubmittedAtLocal(value) {
    if (!value) return null;
    const m = String(value).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
    if (!m) return null;
    const day = parseInt(m[1], 10);
    const month = parseInt(m[2], 10) - 1;
    const year = parseInt(m[3], 10);
    const hour = m[4] != null ? parseInt(m[4], 10) : 0;
    const min = m[5] != null ? parseInt(m[5], 10) : 0;
    return new Date(year, month, day, hour, min);
  }

  function bookingBlocksDate(booking) {
    return bookingStatusKey(booking) !== 'cancelled';
  }

  function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function isoDateKey(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function phoneHref(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    return digits ? 'tel:+' + (digits.startsWith('7') ? digits : '7' + digits.replace(/^8/, '')) : '';
  }

  function telegramHref(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    const handle = raw.replace(/^@/, '');
    return 'https://t.me/' + encodeURIComponent(handle);
  }

  async function updateBooking(id, patch) {
    return api('/admin/api/bookings/' + encodeURIComponent(id), {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  }

  function showLoginForm() {
    loginForm.hidden = false;
    forgotForm.hidden = true;
    forgotError.hidden = true;
    forgotSuccess.hidden = true;
    loginError.hidden = true;
    document.getElementById('loginPassword')?.focus();
  }

  function showForgotForm() {
    loginForm.hidden = true;
    forgotForm.hidden = false;
    forgotError.hidden = true;
    forgotSuccess.hidden = true;
    loginError.hidden = true;
    document.getElementById('forgotEmail')?.focus();
  }

  function showLogin() {
    document.body.classList.add('admin-body--login');
    loginView.hidden = false;
    appView.hidden = true;
    showLoginForm();
  }

  function showApp() {
    document.body.classList.remove('admin-body--login');
    loginView.hidden = true;
    appView.hidden = false;
  }

  function getPageMeta(tab) {
    if (tab === 'tours') {
      const filterLabel = TOUR_FILTER_LABELS[tourListFilter] || TOUR_FILTER_LABELS.all;
      const filtered = getFilteredTours();
      return {
        title: 'Каталог · ' + filterLabel,
        sub: filtered.length + ' ' + pluralCards(filtered.length) + ' в разделе',
      };
    }
    return PAGE_META[tab] || PAGE_META.dashboard;
  }

  function pluralCards(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 14) return 'карточек';
    if (mod10 === 1) return 'карточка';
    if (mod10 >= 2 && mod10 <= 4) return 'карточки';
    return 'карточек';
  }

  function getFilteredTours() {
    if (tourListFilter === 'all') return tours;
    return tours.filter(function(t) { return (t.routeType || 'van') === tourListFilter; });
  }

  function updateNavState() {
    document.querySelectorAll('.admin-nav__btn[data-tab]').forEach(function(btn) {
      const isTab = btn.dataset.tab === activeTab;
      const isFilter = btn.dataset.tab !== 'tours' || (btn.dataset.tourFilter || 'all') === tourListFilter;
      const isLeaf = btn.classList.contains('admin-nav__leaf');
      btn.classList.toggle('is-active', isLeaf ? isTab : (isTab && isFilter));
    });
    document.querySelectorAll('[data-nav-group]').forEach(function(group) {
      const hasActive = Boolean(group.querySelector('.admin-nav__btn.is-active'));
      group.classList.toggle('is-open', hasActive || group.classList.contains('is-open'));
      const head = group.querySelector('.admin-nav-group__head');
      if (head) head.setAttribute('aria-expanded', group.classList.contains('is-open') ? 'true' : 'false');
    });
    updateTourNavCounts();
  }

  function updateTourNavCounts() {
    const counts = { all: tours.length, van: 0, walking: 0, combo: 0 };
    tours.forEach(function(t) {
      const key = t.routeType || 'van';
      if (counts[key] != null) counts[key] += 1;
    });
    document.querySelectorAll('[data-tour-count]').forEach(function(el) {
      const key = el.dataset.tourCount;
      el.textContent = String(counts[key] != null ? counts[key] : 0);
    });
  }

  function navigate(tab, options) {
    if (options && options.tourFilter) tourListFilter = options.tourFilter;
    switchTab(tab, options && options.skipDashboardLoad);
  }

  function isMobileNav() {
    return MOBILE_NAV_MQ.matches;
  }

  function closeMobileNav() {
    appView?.classList.remove('is-nav-open');
    document.body.classList.remove('admin-nav-open');
    navBackdrop?.classList.remove('is-visible');
    navBackdrop?.setAttribute('hidden', '');
    if (navMenuToggle) navMenuToggle.setAttribute('aria-expanded', 'false');
  }

  function openMobileNav() {
    if (!isMobileNav()) return;
    appView?.classList.add('is-nav-open');
    document.body.classList.add('admin-nav-open');
    navBackdrop?.classList.add('is-visible');
    navBackdrop?.removeAttribute('hidden');
    if (navMenuToggle) navMenuToggle.setAttribute('aria-expanded', 'true');
  }

  function toggleMobileNav() {
    if (appView?.classList.contains('is-nav-open')) closeMobileNav();
    else openMobileNav();
  }

  function syncMobileHeader(meta) {
    const mobileTitle = document.getElementById('mobilePageTitle');
    const mobileSub = document.getElementById('mobilePageSub');
    if (mobileTitle) mobileTitle.textContent = meta.title;
    if (mobileSub) {
      const sub = MOBILE_NAV_MQ.matches ? (meta.mobileSub != null ? meta.mobileSub : meta.sub) : meta.sub;
      mobileSub.textContent = sub;
      mobileSub.hidden = !sub;
    }
  }

  function isMobileDashboardCompact() {
    return MOBILE_NAV_MQ.matches;
  }

  function getDefaultTab() {
    return 'calendar';
  }

  function ensureCalendarDaySelected() {
    if (activeTab !== 'calendar') return;
    if (!selectedDay) selectedDay = isoDateKey(new Date());
    renderDayDetail(selectedDay);
    renderCalendar();
  }

  async function refreshActivePanel() {
    if (activeTab === 'calendar') {
      await loadCalendar();
      ensureCalendarDaySelected();
    } else if (activeTab === 'dashboard') {
      await loadDashboard();
    } else if (activeTab === 'bookings') {
      await loadBookings();
    } else if (activeTab === 'tours') {
      await loadTours();
    }
  }

  function switchTab(tab, skipDashboardLoad) {
    activeTab = tab;
    const meta = getPageMeta(tab);
    document.getElementById('pageTitle').textContent = meta.title;
    document.getElementById('pageSubtitle').textContent = meta.sub;
    syncMobileHeader(meta);
    if (isMobileNav()) closeMobileNav();
    const refreshTop = document.getElementById('refreshDashboard');
    if (refreshTop) refreshTop.hidden = tab !== 'dashboard' && tab !== 'calendar';
    document.querySelectorAll('.admin-panel').forEach(function(panel) {
      const active = panel.dataset.panel === tab;
      panel.hidden = !active;
      panel.classList.toggle('is-active', active);
    });
    updateNavState();
    if (tab === 'tours') {
      const title = document.getElementById('toursPanelTitle');
      const hint = document.getElementById('toursPanelHint');
      if (title) title.textContent = TOUR_FILTER_LABELS[tourListFilter] || 'Каталог';
      if (hint) hint.textContent = getFilteredTours().length + ' карточек · редактирование и публикация';
      renderTourList();
    }
    if (tab === 'calendar') ensureCalendarDaySelected();
    if (tab === 'dashboard' && !skipDashboardLoad) loadDashboard();
  }

  function updateNavBadges() {
    const count = allBookings.filter(function(b) { return bookingStatusKey(b) === 'new'; }).length;
    const label = count > 99 ? '99+' : String(count);
    ['navBadgeNew', 'quickBadgeNew'].forEach(function(id) {
      const badge = document.getElementById(id);
      if (!badge) return;
      if (count > 0) {
        badge.hidden = false;
        badge.textContent = label;
      } else {
        badge.hidden = true;
      }
    });
  }

  async function checkSession() {
    try {
      const data = await api('/admin/api/session');
      if (data.loggedIn) {
        showApp();
        await bootstrap();
        return;
      }
      showLogin();
      loginError.hidden = true;
      if (!data.adminEnabled) {
        loginError.hidden = false;
        loginError.textContent = 'Задайте ADMIN_PASSWORD в .env и перезапустите сервер.';
      }
    } catch (err) {
      showLogin();
      loginError.hidden = false;
      loginError.textContent = err.message || 'Сервер недоступен. Запустите ./start-dev.sh';
    }
  }

  loginForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    loginError.hidden = true;
    try {
      await api('/admin/api/login', {
        method: 'POST',
        body: JSON.stringify({ password: document.getElementById('loginPassword').value }),
      });
      showApp();
      await bootstrap();
    } catch (err) {
      loginError.hidden = false;
      loginError.textContent = err.message;
    }
  });

  showForgotBtn?.addEventListener('click', showForgotForm);
  showLoginBtn?.addEventListener('click', showLoginForm);

  forgotForm?.addEventListener('submit', async function(e) {
    e.preventDefault();
    forgotError.hidden = true;
    forgotSuccess.hidden = true;
    try {
      const data = await api('/admin/api/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: document.getElementById('forgotEmail').value.trim() }),
      });
      forgotSuccess.hidden = false;
      forgotSuccess.textContent = data.message || 'Новый пароль отправлен на почту.';
    } catch (err) {
      forgotError.hidden = false;
      forgotError.textContent = err.message;
    }
  });

  async function doLogout() {
    closeMobileNav();
    await api('/admin/api/logout', { method: 'POST', body: '{}' });
    showLogin();
  }
  logoutBtn.addEventListener('click', doLogout);
  logoutBtnMobile?.addEventListener('click', doLogout);

  navMenuToggle?.addEventListener('click', toggleMobileNav);
  navBackdrop?.addEventListener('click', closeMobileNav);
  MOBILE_NAV_MQ.addEventListener('change', function() {
    if (!MOBILE_NAV_MQ.matches) closeMobileNav();
  });

  document.querySelectorAll('.admin-nav__btn[data-tab]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      navigate(btn.dataset.tab, { tourFilter: btn.dataset.tourFilter || tourListFilter });
    });
  });
  document.querySelectorAll('.admin-nav-group__head').forEach(function(head) {
    head.addEventListener('click', function() {
      const group = head.closest('.admin-nav-group');
      if (!group) return;
      group.classList.toggle('is-open');
      head.setAttribute('aria-expanded', group.classList.contains('is-open') ? 'true' : 'false');
    });
  });
  document.querySelectorAll('[data-go-tab]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      navigate(btn.dataset.goTab);
    });
  });
  document.getElementById('refreshDashboard')?.addEventListener('click', refreshActivePanel);
  document.getElementById('refreshDashboardBtn')?.addEventListener('click', refreshActivePanel);
  document.getElementById('refreshCalendar')?.addEventListener('click', refreshActivePanel);
  document.getElementById('createTourBtn')?.addEventListener('click', openNewTourDialog);
  document.getElementById('newTourCancel')?.addEventListener('click', closeNewTourDialog);
  document.getElementById('newTourForm')?.addEventListener('submit', submitNewTour);
  document.getElementById('deleteTourBtn')?.addEventListener('click', deleteActiveTour);
  document.querySelector('#newTourForm select[name="routeType"]')?.addEventListener('change', function(e) {
    const gen = document.querySelector('#newTourForm input[name="generatePage"]');
    if (gen && e.target.value === 'walking') gen.checked = false;
    if (gen && e.target.value !== 'walking' && !gen.dataset.touched) gen.checked = true;
  });

  async function bootstrap() {
    await Promise.all([loadDashboard(), loadCalendar(), loadBookings(), loadTours()]);
    switchTab(getDefaultTab(), true);
    ensureCalendarDaySelected();
    updateNavBadges();
  }

  async function buildDashboardFallback() {
    const [cal, bookingsResp, toursResp] = await Promise.all([
      api('/admin/api/calendar'),
      api('/admin/api/bookings'),
      api('/admin/api/tours'),
    ]);
    const bookings = bookingsResp.bookings || [];
    const blocked = cal.blocked || [];
    const toursList = toursResp.tours || [];
    const blockedSet = new Set(blocked.map(function(item) { return item.date; }));
    const bookedSet = new Set(cal.booked || []);
    const today = startOfDay(new Date());
    const weekEnd = new Date(today);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const byStatus = { new: 0, contacted: 0, confirmed: 0, cancelled: 0 };
    bookings.forEach(function(b) {
      const key = bookingStatusKey(b);
      byStatus[key] = (byStatus[key] || 0) + 1;
    });

    const activeBookings = bookings.filter(bookingBlocksDate);
    let todayTours = 0;
    let weekTours = 0;
    const upcoming = [];
    activeBookings.forEach(function(b) {
      const tourDate = parseIsoDateLocal(b.date);
      if (!tourDate) return;
      const day = startOfDay(tourDate);
      if (+day === +today) todayTours += 1;
      if (day >= today && day <= weekEnd) weekTours += 1;
      if (day >= today) upcoming.push(b);
    });
    upcoming.sort(function(a, b) {
      return (b.date || '').localeCompare(a.date || '') || (b.submitted_at || '').localeCompare(a.submitted_at || '');
    });

    const tourCounts = {};
    bookings.forEach(function(b) {
      const name = (b.tour || '').trim() || 'Подберём маршрут';
      tourCounts[name] = (tourCounts[name] || 0) + 1;
    });
    const popular = Object.keys(tourCounts)
      .map(function(name) { return { name: name, count: tourCounts[name] }; })
      .sort(function(a, b) { return b.count - a.count || a.name.localeCompare(b.name); })
      .slice(0, 6);

    let receivedToday = 0;
    let receivedWeek = 0;
    bookings.forEach(function(b) {
      const submitted = parseSubmittedAtLocal(b.submitted_at);
      if (!submitted) return;
      const day = startOfDay(submitted);
      if (+day === +today) receivedToday += 1;
      if (day >= weekAgo) receivedWeek += 1;
    });

    const recent = bookings.slice().sort(function(a, b) {
      const ta = parseSubmittedAtLocal(a.submitted_at);
      const tb = parseSubmittedAtLocal(b.submitted_at);
      return (tb ? tb.getTime() : 0) - (ta ? ta.getTime() : 0);
    }).slice(0, 8);

    const catalog = { van: 0, walking: 0, combo: 0 };
    let walkingCount = 0;
    let seoPages = 0;
    toursList.forEach(function(tour) {
      const routeType = tour.routeType || 'van';
      if (catalog[routeType] != null) catalog[routeType] += 1;
      if (routeType === 'walking') walkingCount += 1;
      else if (tour.generatePage !== false && tour.slug !== 'obzornaya-kazan') seoPages += 1;
    });

    const bookingsTrend = [];
    for (let offset = 13; offset >= 0; offset -= 1) {
      const day = new Date(today);
      day.setDate(day.getDate() - offset);
      let count = 0;
      bookings.forEach(function(b) {
        const submitted = parseSubmittedAtLocal(b.submitted_at);
        if (submitted && +startOfDay(submitted) === +day) count += 1;
      });
      bookingsTrend.push({
        date: isoDateKey(day),
        label: pad(day.getDate()) + '.' + pad(day.getMonth() + 1),
        weekday: weekdays[day.getDay() === 0 ? 6 : day.getDay() - 1],
        count: count,
      });
    }

    const scheduleTrend = [];
    for (let offset = 0; offset < 14; offset += 1) {
      const day = new Date(today);
      day.setDate(day.getDate() + offset);
      const dateKey = isoDateKey(day);
      const count = activeBookings.filter(function(b) { return b.date === dateKey; }).length;
      scheduleTrend.push({
        date: dateKey,
        label: pad(day.getDate()) + '.' + pad(day.getMonth() + 1),
        weekday: weekdays[day.getDay() === 0 ? 6 : day.getDay() - 1],
        count: count,
        blocked: blockedSet.has(dateKey),
      });
    }

    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const nextMonth = today.getMonth() === 11
      ? new Date(today.getFullYear() + 1, 0, 1)
      : new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const monthEnd = new Date(nextMonth);
    monthEnd.setDate(monthEnd.getDate() - 1);
    const bookingsByDate = {};
    bookings.forEach(function(b) {
      const dateKey = (b.date || '').trim();
      if (!dateKey) return;
      if (!bookingsByDate[dateKey]) bookingsByDate[dateKey] = [];
      bookingsByDate[dateKey].push({
        id: b.id,
        status: bookingStatusKey(b),
        name: (b.name || '').trim() || '—',
        tour: (b.tour || '').trim(),
        time: (b.booking_time || '').trim(),
      });
    });

    const monthDays = [];
    const cursor = new Date(monthStart);
    while (cursor <= monthEnd) {
      const dateKey = isoDateKey(cursor);
      const dayBookings = bookingsByDate[dateKey] || [];
      let status = 'free';
      if (blockedSet.has(dateKey)) status = 'blocked';
      else if (dayBookings.length) status = 'booked';
      else if (+startOfDay(cursor) < +today) status = 'past';
      else if (+startOfDay(cursor) === +today) status = 'today';
      monthDays.push({ date: dateKey, day: cursor.getDate(), status: status, bookings: dayBookings });
      cursor.setDate(cursor.getDate() + 1);
    }

    const now = new Date();
    const generatedAt = pad(now.getDate()) + '.' + pad(now.getMonth() + 1) + '.' + now.getFullYear() +
      ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes());

    return {
      stats: {
        total: bookings.length,
        active: activeBookings.length,
        new: byStatus.new || 0,
        contacted: byStatus.contacted || 0,
        confirmed: byStatus.confirmed || 0,
        cancelled: byStatus.cancelled || 0,
        todayTours: todayTours,
        weekTours: weekTours,
        receivedToday: receivedToday,
        receivedWeek: receivedWeek,
        blockedDays: blockedSet.size,
        bookedDays: bookedSet.size,
        toursCount: toursList.length,
        walkingTours: walkingCount,
        seoPages: seoPages + 1,
      },
      byStatus: byStatus,
      popularTours: popular,
      recentBookings: recent,
      upcomingTours: upcoming.slice(0, 10),
      blocked: blocked,
      bookingsTrend: bookingsTrend,
      scheduleTrend: scheduleTrend,
      monthDays: monthDays,
      monthStartWeekday: (monthStart.getDay() + 6) % 7,
      monthLabel: months[monthStart.getMonth()] + ' ' + monthStart.getFullYear(),
      catalog: catalog,
      generatedAt: generatedAt,
      _fallback: true,
    };
  }

  function showDashboardLoadError(showErr, statsEl, genEl, summaryEl) {
    const msg = showErr.message || 'Ошибка загрузки';
    if (genEl) {
      genEl.textContent = msg;
      genEl.classList.add('admin-dash-kicker--error');
    }
    if (summaryEl) {
      if (showErr.status === 401) {
        summaryEl.textContent = 'Сессия истекла. Войдите снова (тот же адрес: localhost или IP).';
      } else if (showErr.status === 404) {
        summaryEl.textContent = 'Сервер без обзора — запустите ./start-dev.sh в папке проекта.';
      } else {
        summaryEl.textContent = 'Откройте http://localhost:8000/admin/ и перезапустите ./start-dev.sh';
      }
    }
    if (statsEl) {
      statsEl.innerHTML = '<div class="admin-dash-error">' + escapeHtml(msg) +
        '<br><span class="admin-hint">' + escapeHtml(summaryEl?.textContent || '') + '</span></div>';
    }
    document.getElementById('dashboardStats2').innerHTML = '';
  }

  function clearDashboardLoadError(genEl) {
    genEl?.classList.remove('admin-dash-kicker--error');
  }

  async function loadDashboard() {
    const statsEl = document.getElementById('dashboardStats');
    const genEl = document.getElementById('dashboardGenerated');
    const summaryEl = document.getElementById('dashboardSummary');
    if (genEl) {
      clearDashboardLoadError(genEl);
      genEl.textContent = 'Обновляем статистику…';
    }
    if (summaryEl) summaryEl.textContent = '';
    try {
      let data;
      try {
        data = await api('/admin/api/dashboard');
      } catch (primaryErr) {
        const tryFallback = primaryErr.status === 404 || /not found/i.test(String(primaryErr.message || ''));
        if (tryFallback) {
          data = await buildDashboardFallback();
          data._fallback = true;
        } else {
          throw primaryErr;
        }
      }
      try {
        renderDashboard(data);
      } catch (renderErr) {
        renderErr.status = renderErr.status || 0;
        throw renderErr;
      }
      clearDashboardLoadError(genEl);
      if (data._fallback && genEl) {
        genEl.textContent = 'Обновлено: ' + (data.generatedAt || '—') +
          ' · упрощённый режим — перезапустите ./start-dev.sh';
      }
    } catch (showErr) {
      if (showErr.status === 401) {
        showLogin();
        loginError.hidden = false;
        loginError.textContent = 'Сессия истекла. Войдите снова.';
        return;
      }
      showDashboardLoadError(showErr, statsEl, genEl, summaryEl);
    }
    updateNavBadges();
  }

  function renderBarChart(container, items, options) {
    if (!container) return;
    const max = Math.max(1, ...items.map(function(item) { return item.count || 0; }));
    container.innerHTML = items.length
      ? '<div class="admin-chart-bars">' + items.map(function(item) {
          const h = Math.round(((item.count || 0) / max) * 100);
          const cls = item.blocked ? ' is-blocked' : (item.count ? ' is-active' : '');
          return '<div class="admin-chart-col">' +
            '<div class="admin-chart-bar' + cls + '" style="height:' + Math.max(h, item.count ? 8 : 4) + '%" title="' +
            escapeHtml(String(item.count || 0)) + '"></div>' +
            '<span class="admin-chart-label">' + escapeHtml(item.label) + '</span>' +
            '<span class="admin-chart-sub">' + escapeHtml(item.weekday || '') + '</span>' +
            '</div>';
        }).join('') + '</div>'
      : '<p class="admin-list-empty">Нет данных</p>';
    if (options && options.clickDate) {
      container.querySelectorAll('.admin-chart-col').forEach(function(col, index) {
        const item = items[index];
        if (!item || !item.date) return;
        col.style.cursor = 'pointer';
        col.addEventListener('click', function() { openCalendarDay(item.date); });
      });
    }
  }

  function miniCalBookingTitle(b) {
    const parts = [b.name || '—'];
    if (b.tour) parts.push(b.tour);
    parts.push(STATUS_LABELS[bookingStatusKey(b)] || '');
    return parts.join(' · ');
  }

  function miniCalBookingChip(b) {
    const key = bookingStatusKey(b);
    const label = (b.name || '—').trim();
    const short = label.length > 9 ? label.slice(0, 8) + '…' : label;
    return '<span class="admin-mini-cal-chip admin-mini-cal-chip--' + escapeHtml(key) + '" title="' +
      escapeHtml(miniCalBookingTitle(b)) + '">' + escapeHtml(short) + '</span>';
  }

  function renderMonthCal(data) {
    const el = document.getElementById('dashboardMonthCal');
    const title = document.getElementById('dashboardMonthTitle');
    if (title && data.monthLabel) title.textContent = data.monthLabel;
    if (!el) return;
    const days = data.monthDays || [];
    const start = data.monthStartWeekday || 0;
    const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    let html = weekdays.map(function(w) { return '<span class="admin-mini-cal-w">' + w + '</span>'; }).join('');
    for (let i = 0; i < start; i++) html += '<span class="admin-mini-cal-d is-empty"></span>';
    html += days.map(function(d) {
      const dayBookings = d.bookings || [];
      const chipsHtml = dayBookings.length
        ? '<span class="admin-mini-cal-chips">' +
          dayBookings.slice(0, 2).map(miniCalBookingChip).join('') +
          (dayBookings.length > 2
            ? '<span class="admin-mini-cal-more">+' + (dayBookings.length - 2) + '</span>'
            : '') +
          '</span>'
        : '';
      const tip = dayBookings.length
        ? dayBookings.map(miniCalBookingTitle).join('\n')
        : d.date;
      const hasBookings = dayBookings.length ? ' has-bookings' : '';
      return '<button type="button" class="admin-mini-cal-d is-' + escapeHtml(d.status) + hasBookings + '" data-date="' +
        escapeHtml(d.date) + '" title="' + escapeHtml(tip) + '">' +
        '<span class="admin-mini-cal-num">' + d.day + '</span>' + chipsHtml + '</button>';
    }).join('');
    el.innerHTML = html;
    el.querySelectorAll('.admin-mini-cal-d[data-date]').forEach(function(btn) {
      btn.addEventListener('click', function() { openCalendarDay(btn.dataset.date); });
    });
  }

  function renderDashboard(data) {
    const s = data.stats || {};
    const catalog = data.catalog || {};
    const compact = isMobileDashboardCompact();

    const genEl = document.getElementById('dashboardGenerated');
    const summaryEl = document.getElementById('dashboardSummary');
    if (genEl) {
      genEl.textContent = compact
        ? (data.generatedAt || '—')
        : 'Обновлено: ' + (data.generatedAt || '—');
    }
    const summaryParts = [];
    if (s.new) summaryParts.push(s.new + ' ждут ответа');
    if (s.weekTours) summaryParts.push(s.weekTours + ' туров за 7 дней');
    if (!compact && s.receivedToday) summaryParts.unshift('Сегодня +' + s.receivedToday);
    if (summaryEl) summaryEl.textContent = summaryParts.join(' · ') || 'Нет срочных задач';

    const statsPrimary = document.getElementById('dashboardStats');
    const statsSecondary = document.getElementById('dashboardStats2');
    if (!statsPrimary || !statsSecondary) {
      throw new Error('Разметка обзора устарела — обновите страницу (Ctrl+Shift+R)');
    }
    if (compact) {
      statsPrimary.innerHTML =
        statCard('Новые', s.new, 'ответить', 'accent') +
        statCard('Сегодня', s.todayTours, 'туров', 'warn') +
        statCard('7 дней', s.weekTours, 'впереди', 'warn') +
        statCard('Подтв.', s.confirmed, 'броней', 'ok');
      statsSecondary.innerHTML = '';
    } else {
      statsPrimary.innerHTML =
        statCard('Новые', s.new, 'ждут обработки', 'accent') +
        statCard('Сегодня', s.receivedToday, 'заявок поступило', 'accent') +
        statCard('Туры сегодня', s.todayTours, 'в календаре', 'warn') +
        statCard('7 дней', s.weekTours, 'предстоящих туров', 'warn');
      statsSecondary.innerHTML =
        statCard('Подтверждено', s.confirmed, 'активных броней', 'ok') +
        statCard('Занято дней', s.bookedDays, 'в календаре', '') +
        statCard('Выходные', s.blockedDays, 'закрытых дат', '') +
        statCard('Каталог', s.toursCount, s.walkingTours + ' пеших · ' + s.seoPages + ' SEO', '');
    }

    if (!compact) {
      renderBarChart(document.getElementById('dashboardBookingsChart'), data.bookingsTrend || [], {});
      renderBarChart(document.getElementById('dashboardScheduleChart'), data.scheduleTrend || [], { clickDate: true });
      renderMonthCal(data);
    }

    const catalogEl = document.getElementById('dashboardCatalog');
    if (catalogEl && !compact) {
      catalogEl.innerHTML =
        '<div class="admin-catalog-row"><span>На минивэне</span><strong>' + (catalog.van || 0) + '</strong></div>' +
        '<div class="admin-catalog-row"><span>Пешком</span><strong>' + (catalog.walking || 0) + '</strong></div>' +
        '<div class="admin-catalog-row"><span>Комбо</span><strong>' + (catalog.combo || 0) + '</strong></div>';
    }

    const upcomingEl = document.getElementById('dashboardUpcoming');
    const upcoming = data.upcomingTours || [];
    if (upcomingEl && !compact) upcomingEl.innerHTML = upcoming.length
      ? upcoming.map(function(b) {
          return '<button type="button" class="admin-list-item" data-open-day="' + escapeHtml(b.date) + '">' +
            '<div><strong>' + escapeHtml(b.name || '—') + '</strong><br>' +
            '<span>' + escapeHtml(formatDayMonth(b.date)) + ' · ' + escapeHtml(b.tour || 'маршрут не указан') + '</span></div>' +
            '<span class="admin-status admin-status--' + escapeHtml(bookingStatusKey(b)) + '">' + escapeHtml(bookingStatusLabel(b)) + '</span>' +
            '</button>';
        }).join('')
      : '<p class="admin-list-empty">Ближайших туров нет</p>';
    upcomingEl?.querySelectorAll('[data-open-day]').forEach(function(btn) {
      btn.addEventListener('click', function() { openCalendarDay(btn.dataset.openDay); });
    });

    const recentEl = document.getElementById('dashboardRecent');
    const recent = (data.recentBookings || []).filter(function(b) { return bookingStatusKey(b) === 'new'; });
    const recentList = recent.length ? recent : (data.recentBookings || []).slice(0, 5);
    if (recentEl && !compact) recentEl.innerHTML = recentList.length
      ? recentList.map(function(b) {
          const tel = phoneHref(b.phone);
          return '<div class="admin-list-item">' +
            '<div><strong>' + escapeHtml(b.name || '—') + '</strong><br>' +
            '<span>' + escapeHtml(b.submitted_at || '—') + ' · ' + escapeHtml(b.tour || '—') + '</span>' +
            (tel ? '<br><a href="' + tel + '">' + escapeHtml(b.phone) + '</a>' : '') +
            '</div>' +
            '<span class="admin-status admin-status--' + escapeHtml(bookingStatusKey(b)) + '">' + escapeHtml(bookingStatusLabel(b)) + '</span>' +
            '</div>';
        }).join('')
      : '<p class="admin-list-empty">Заявок пока нет</p>';

    const popularEl = document.getElementById('dashboardPopular');
    const popular = data.popularTours || [];
    const maxCount = popular.length ? popular[0].count : 1;
    if (popularEl && !compact) popularEl.innerHTML = popular.length
      ? popular.map(function(item) {
          const pct = Math.round((item.count / maxCount) * 100);
          return '<div class="admin-bar-row">' +
            '<span>' + escapeHtml(item.name) + '</span>' +
            '<strong>' + item.count + '</strong>' +
            '<div class="admin-bar-track"><div class="admin-bar-fill" style="width:' + pct + '%"></div></div>' +
            '</div>';
        }).join('')
      : '<p class="admin-list-empty">Нет данных по маршрутам</p>';

    const statusEl = document.getElementById('dashboardStatuses');
    const byStatus = data.byStatus || {};
    if (statusEl && !compact) statusEl.innerHTML = Object.keys(STATUS_LABELS).map(function(key) {
      const count = byStatus[key] || 0;
      const total = s.total || 1;
      const pct = total ? Math.round((count / total) * 100) : 0;
      return '<div class="admin-status-tile admin-status-tile--' + key + '">' +
        '<strong>' + count + '</strong>' +
        '<span>' + STATUS_LABELS[key] + '</span>' +
        '<em>' + pct + '%</em></div>';
    }).join('');
  }

  function statCard(label, value, note, tone) {
    return '<article class="admin-stat' + (tone ? ' admin-stat--' + tone : '') + '">' +
      '<p class="admin-stat-label">' + escapeHtml(label) + '</p>' +
      '<p class="admin-stat-value">' + escapeHtml(String(value ?? 0)) + '</p>' +
      (note ? '<p class="admin-stat-note">' + escapeHtml(note) + '</p>' : '') +
      '</article>';
  }

  function openCalendarDay(ds) {
    if (!ds) return;
    navigate('calendar');
    selectedDay = ds;
    const parts = ds.split('-');
    calDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, 1);
    renderCalendar();
    renderDayDetail(ds);
    document.getElementById('dayDetail')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dateStr(year, month, day) { return year + '-' + pad(month + 1) + '-' + pad(day); }

  function blockedSet() {
    return new Set(calendarData.blocked.map(function(item) { return item.date; }));
  }

  function bookedSet() {
    return new Set(calendarData.booked);
  }

  function getDaySchedule(ds) {
    return calendarData.schedule?.[ds] || null;
  }

  function bookingsOnDate(ds, includeCancelled) {
    return calendarData.bookings.filter(function(b) {
      if (b.date !== ds) return false;
      if (includeCancelled) return true;
      return bookingStatusKey(b) !== 'cancelled';
    });
  }

  async function loadCalendar() {
    calendarData = await api('/admin/api/calendar');
    calendarData.schedule = calendarData.schedule || {};
    renderCalendar();
    if (activeTab === 'calendar' && selectedDay) renderDayDetail(selectedDay);
  }

  function renderCalendar() {
    const label = document.getElementById('calMonthLabel');
    const grid = document.getElementById('adminCalGrid');
    label.textContent = months[calDate.getMonth()] + ' ' + calDate.getFullYear();

    const blocked = blockedSet();
    let html = weekdays.map(function(w) { return '<div class="admin-cal-weekday">' + w + '</div>'; }).join('');

    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let start = firstDay.getDay() - 1;
    if (start < 0) start = 6;

    for (let i = 0; i < start; i++) html += '<div class="admin-cal-day is-empty"></div>';

    for (let day = 1; day <= daysInMonth; day++) {
      const ds = dateStr(year, month, day);
      const state = getDaySchedule(ds);
      let cls = 'admin-cal-day';
      const isBlocked = blocked.has(ds);
      const activeOnDay = bookingsOnDate(ds, false);
      const hasBookings = activeOnDay.length > 0 || Boolean(state && state.full);
      if (isBlocked && hasBookings) cls += ' is-both';
      else if (isBlocked) cls += ' is-blocked';
      else if (hasBookings) cls += ' is-booked';
      if (ds === selectedDay) cls += ' is-selected';
      html += '<button type="button" class="' + cls + '" data-date="' + ds + '">' + day + '</button>';
    }

    grid.innerHTML = html;
    grid.querySelectorAll('.admin-cal-day:not(.is-empty)').forEach(function(btn) {
      btn.addEventListener('click', function() {
        selectedDay = btn.dataset.date;
        renderCalendar();
        renderDayDetail(selectedDay);
      });
    });
  }

  function renderDayDetail(ds) {
    const body = document.getElementById('dayDetailBody');
    if (!body || !ds) return;

    const dayBookings = bookingsOnDate(ds, true);
    const blockedItem = calendarData.blocked.find(function(item) { return item.date === ds; });
    let html = '';

    if (blockedItem) {
      const note = (blockedItem.note || '').trim();
      if (note && note !== 'Закрыто') {
        html += '<p class="admin-day-blocked-note"><strong>Выходной:</strong> ' + escapeHtml(note) + '</p>';
      }
    }

    html += '<h4 class="admin-day-detail-sub">Заявки на этот день</h4>';
    if (dayBookings.length) {
      html += '<div class="admin-day-bookings">' +
        dayBookings.map(function(b) { return renderBookingCard(b); }).join('') +
        '</div>';
    } else {
      html += '<p class="admin-hint">Заявок на этот день нет.</p>';
    }

    html += '<div class="admin-day-detail-actions">' +
      '<button type="button" class="admin-btn admin-btn--ghost" data-toggle-blocked="' + ds + '">' +
      (blockedItem ? 'Убрать выходной' : 'Сделать выходным') +
      '</button></div>';

    html += renderManualBookingForm(ds);

    body.innerHTML = html;
    body.querySelector('[data-toggle-blocked]')?.addEventListener('click', function() {
      toggleBlocked(ds);
    });
    wireBookingCards(body, ds);
    wireManualBookingForm(body, ds);
  }

  function bookingStatusKey(b) {
    const key = String(b?.status || '').trim();
    return STATUS_LABELS[key] ? key : 'new';
  }

  function bookingStatusLabel(b) {
    return STATUS_LABELS[bookingStatusKey(b)];
  }

  function normalizeStatusKey(statusKey) {
    const key = String(statusKey || '').trim();
    return STATUS_LABELS[key] ? key : 'new';
  }

  function applyBookingStatusSelect(select, statusKey) {
    if (!select) return;
    const key = normalizeStatusKey(statusKey || select.value);
    select.dataset.status = key;
    select.classList.add('admin-status-select');
    ['new', 'contacted', 'confirmed', 'cancelled'].forEach(function(s) {
      select.classList.remove('admin-status-select--' + s);
    });
    select.classList.add('admin-status-select--' + key);
  }

  function applyBookingRowStatus(row, statusKey) {
    if (!row) return;
    const key = normalizeStatusKey(statusKey);
    row.dataset.status = key;
    ['new', 'contacted', 'confirmed', 'cancelled'].forEach(function(s) {
      row.classList.remove('admin-booking-row--' + s);
    });
    row.classList.add('admin-booking-row--' + key);
  }

  function setBookingStatus(bookingId, statusKey) {
    const key = normalizeStatusKey(statusKey);
    [allBookings, calendarData.bookings].forEach(function(list) {
      if (!Array.isArray(list)) return;
      const booking = list.find(function(b) { return b.id === bookingId; });
      if (booking) booking.status = key;
    });
  }

  function applyBookingCardStatus(row, statusKey) {
    if (!row) return;
    const key = normalizeStatusKey(statusKey);
    applyBookingRowStatus(row, key);
    row.querySelectorAll('.admin-status').forEach(function(badge) {
      badge.textContent = STATUS_LABELS[key] || key;
      ['new', 'contacted', 'confirmed', 'cancelled'].forEach(function(s) {
        badge.classList.remove('admin-status--' + s);
      });
      badge.classList.add('admin-status--' + key);
    });
  }

  function bookingStatusSelectHtml(bookingId, statusKey) {
    const key = normalizeStatusKey(statusKey);
    return '<select class="admin-status-select admin-status-select--' + escapeHtml(key) + '" data-booking-status="' +
      escapeHtml(bookingId) + '" data-status="' + escapeHtml(key) + '">' +
      Object.keys(STATUS_LABELS).map(function(k) {
        return '<option value="' + k + '"' + (key === k ? ' selected' : '') + '>' + STATUS_LABELS[k] + '</option>';
      }).join('') + '</select>';
  }

  function wireBookingStatusSelect(select, onUpdated) {
    applyBookingStatusSelect(select, select.value);
    select.addEventListener('change', async function() {
      const bookingId = select.dataset.bookingStatus;
      const prev = select.dataset.status || select.value;
      const next = select.value;
      const row = select.closest('.admin-day-card, [data-booking-row], tr');
      applyBookingStatusSelect(select, next);
      applyBookingCardStatus(row, next);
      setBookingStatus(bookingId, next);
      try {
        await updateBooking(bookingId, { status: next });
        if (onUpdated) await onUpdated();
        else {
          updateNavBadges();
        }
        if (activeTab === 'calendar') {
          loadCalendar().then(function() { renderCalendar(); }).catch(function() {});
        }
      } catch (err) {
        applyBookingStatusSelect(select, prev);
        applyBookingCardStatus(row, prev);
        setBookingStatus(bookingId, prev);
        select.value = prev;
        alert(err.message);
      }
    });
  }

  function renderBookingCard(b) {
    const statusKey = bookingStatusKey(b);
    const tel = phoneHref(b.phone);
    const tg = telegramHref(b.telegram);
    return '<div class="admin-day-card admin-booking-row admin-booking-row--' + escapeHtml(statusKey) + '" data-booking-id="' +
      escapeHtml(b.id) + '" data-status="' + escapeHtml(statusKey) + '">' +
      '<div class="admin-day-card-head">' +
      '<strong>' + escapeHtml(b.name || '—') + '</strong>' +
      '<span class="admin-status admin-status--' + escapeHtml(statusKey) + '">' + escapeHtml(bookingStatusLabel(b)) + '</span>' +
      '</div>' +
      '<p class="admin-day-card-meta">' + escapeHtml(b.tour || 'Маршрут не указан') +
      (b.guests ? ' · ' + escapeHtml(String(b.guests)) + ' гост.' : '') + '</p>' +
      '<p class="admin-day-card-contacts">' +
      (tel ? '<a href="' + tel + '">' + escapeHtml(b.phone) + '</a>' : escapeHtml(b.phone || '—')) +
      (tg ? ' · <a href="' + tg + '" target="_blank" rel="noopener">' + escapeHtml(b.telegram) + '</a>' : '') +
      '</p>' +
      (b.submitted_at ? '<p class="admin-hint">Получена: ' + escapeHtml(b.submitted_at) + (b.source === 'admin' ? ' · вручную' : '') + '</p>' : '') +
      '<label class="admin-field admin-field--status"><span>Статус</span>' +
      bookingStatusSelectHtml(b.id, statusKey) + '</label>' +
      '<label class="admin-field"><span>Заметка</span><textarea rows="2" data-booking-note="' + escapeHtml(b.id) + '">' + escapeHtml(b.adminNote || '') + '</textarea></label>' +
      '<button type="button" class="admin-btn admin-btn--danger admin-btn--compact" data-delete-booking="' + escapeHtml(b.id) + '">Удалить</button>' +
      '</div>';
  }

  function renderManualBookingForm(ds) {
    const tourOptions = tours.map(function(t) {
      return '<option value="' + escapeHtml(t.tourName || '') + '">' + escapeHtml(t.tourName || t.slug) + '</option>';
    }).join('');
    return '<div class="admin-manual-booking-wrap">' +
      '<button type="button" class="admin-btn admin-btn--ghost admin-manual-booking-toggle" data-manual-booking-toggle ' +
      'aria-expanded="false" aria-controls="manualBookingPanel">Добавить заявку вручную</button>' +
      '<form class="admin-manual-booking" id="manualBookingPanel" data-manual-booking hidden>' +
      '<div class="admin-form-grid admin-form-grid--compact">' +
      '<label class="admin-field"><span>Имя</span><input name="name" required></label>' +
      '<label class="admin-field"><span>Телефон</span><input name="phone"></label>' +
      '<label class="admin-field"><span>Telegram</span><input name="telegram" placeholder="@username"></label>' +
      '<label class="admin-field"><span>Маршрут</span><select name="tour"><option value="">—</option>' + tourOptions + '</select></label>' +
      '<label class="admin-field"><span>Гостей</span><input name="guests" type="number" min="1" max="7" value="2"></label>' +
      '<label class="admin-field"><span>Статус</span><select name="status"><option value="confirmed">Подтверждена</option><option value="new">Новая</option><option value="contacted">Связались</option></select></label>' +
      '<input type="hidden" name="date" value="' + escapeHtml(ds) + '">' +
      '</div>' +
      '<label class="admin-field admin-field--check"><input type="checkbox" name="force"><span>Занять дату принудительно (если уже занята)</span></label>' +
      '<button type="submit" class="admin-btn admin-btn--primary">Сохранить заявку</button>' +
      '</form></div>';
  }

  function wireBookingCards(container, ds) {
    container.querySelectorAll('[data-delete-booking]').forEach(function(btn) {
      btn.addEventListener('click', async function() {
        if (!confirm('Удалить заявку?')) return;
        try {
          await api('/admin/api/bookings/' + encodeURIComponent(btn.dataset.deleteBooking), { method: 'DELETE' });
          await refreshBookingsData();
          renderDayDetail(ds);
        } catch (err) {
          alert(err.message);
        }
      });
    });
    container.querySelectorAll('[data-booking-status]').forEach(function(select) {
      wireBookingStatusSelect(select, function() {
        updateNavBadges();
        if (activeTab === 'bookings') renderBookingsTable();
      });
    });
    container.querySelectorAll('[data-booking-note]').forEach(function(textarea) {
      textarea.addEventListener('blur', async function() {
        const booking = allBookings.find(function(b) { return b.id === textarea.dataset.bookingNote; });
        if (!booking || (booking.adminNote || '') === textarea.value.trim()) return;
        try {
          await updateBooking(textarea.dataset.bookingNote, { adminNote: textarea.value.trim() });
          await refreshBookingsData();
        } catch (err) {
          alert(err.message);
        }
      });
    });
  }

  function setManualBookingFormOpen(container, open) {
    const form = container.querySelector('[data-manual-booking]');
    const toggle = container.querySelector('[data-manual-booking-toggle]');
    if (!form || !toggle) return;
    form.hidden = !open;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.textContent = open ? 'Скрыть форму' : 'Добавить заявку вручную';
    if (open) {
      const first = form.querySelector('input[name="name"]');
      if (first) setTimeout(function() { first.focus(); }, 0);
    }
  }

  function wireManualBookingForm(container, ds) {
    const form = container.querySelector('[data-manual-booking]');
    const toggle = container.querySelector('[data-manual-booking-toggle]');
    if (!form) return;
    toggle?.addEventListener('click', function() {
      setManualBookingFormOpen(container, form.hidden);
    });
    form.addEventListener('submit', async function(e) {
      e.preventDefault();
      const fd = new FormData(form);
      try {
        await api('/admin/api/bookings', {
          method: 'POST',
          body: JSON.stringify({
            name: fd.get('name'),
            phone: fd.get('phone'),
            telegram: fd.get('telegram'),
            tour: fd.get('tour'),
            guests: fd.get('guests'),
            booking_time: '',
            date: fd.get('date'),
            status: fd.get('status'),
            force: fd.get('force') === 'on',
          }),
        });
        form.reset();
        form.querySelector('[name="date"]').value = ds;
        setManualBookingFormOpen(container, false);
        await refreshBookingsData();
        renderDayDetail(ds);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  async function refreshBookingsData() {
    await Promise.all([loadDashboard(), loadCalendar(), loadBookings()]);
  }

  async function toggleBlocked(ds) {
    try {
      await api('/admin/api/blocked-dates/toggle', {
        method: 'POST',
        body: JSON.stringify({ date: ds }),
      });
      await loadCalendar();
      renderDayDetail(ds);
    } catch (err) {
      alert(err.message);
    }
  }

  document.getElementById('calPrev').addEventListener('click', function() {
    calDate.setMonth(calDate.getMonth() - 1);
    renderCalendar();
  });
  document.getElementById('calNext').addEventListener('click', function() {
    calDate.setMonth(calDate.getMonth() + 1);
    renderCalendar();
  });

  function filteredBookings() {
    const q = bookingsSearchQuery.trim().toLowerCase();
    return allBookings.filter(function(b) {
      if (bookingsStatusFilter && b.status !== bookingsStatusFilter) return false;
      if (!q) return true;
      const hay = [b.name, b.phone, b.telegram, b.tour, b.adminNote, b.submitted_at].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  async function loadBookings() {
    const data = await api('/admin/api/bookings');
    allBookings = data.bookings || [];
    renderBookingsTable();
    updateNavBadges();
  }

  function renderBookingMobileCard(b) {
    const statusKey = bookingStatusKey(b);
    const tel = phoneHref(b.phone);
    return '<article class="admin-booking-mobile admin-booking-row admin-booking-row--' + escapeHtml(statusKey) + '" data-booking-row="' + escapeHtml(b.id) + '">' +
      '<div class="admin-booking-mobile__head">' +
      '<strong>' + escapeHtml(b.name || '—') + '</strong>' +
      '<span class="admin-status admin-status--' + escapeHtml(statusKey) + '">' + escapeHtml(bookingStatusLabel(b)) + '</span>' +
      '</div>' +
      '<p class="admin-booking-mobile__meta">' + escapeHtml(formatDayMonth(b.date)) +
      ' · ' + escapeHtml(b.tour || 'маршрут не указан') + '</p>' +
      '<p class="admin-booking-mobile__contact">' +
      (tel ? '<a href="' + tel + '">' + escapeHtml(b.phone) + '</a>' : escapeHtml(b.phone || '')) +
      '</p>' +
      '<label class="admin-field admin-field--compact"><span>Статус</span>' + bookingStatusSelectHtml(b.id, statusKey) + '</label>' +
      '<div class="admin-booking-mobile__actions">' +
      '<button type="button" class="admin-btn admin-btn--ghost admin-btn--compact" data-open-day="' + escapeHtml(b.date) + '">День</button>' +
      '<button type="button" class="admin-btn admin-btn--danger admin-btn--compact" data-delete-booking="' + escapeHtml(b.id) + '">×</button>' +
      '</div></article>';
  }

  function wireBookingsList(root) {
    if (!root) return;
    root.querySelectorAll('[data-delete-booking]').forEach(function(btn) {
      btn.addEventListener('click', async function() {
        if (!confirm('Удалить заявку?')) return;
        await api('/admin/api/bookings/' + encodeURIComponent(btn.dataset.deleteBooking), { method: 'DELETE' });
        await refreshBookingsData();
      });
    });
    root.querySelectorAll('[data-booking-status]').forEach(function(select) {
      wireBookingStatusSelect(select, function() {
        renderBookingsTable();
        updateNavBadges();
      });
    });
    root.querySelectorAll('[data-booking-note]').forEach(function(input) {
      input.addEventListener('change', async function() {
        await updateBooking(input.dataset.bookingNote, { adminNote: input.value.trim() });
        await refreshBookingsData();
      });
    });
    root.querySelectorAll('[data-open-day]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        const ds = btn.dataset.openDay;
        if (!ds) return;
        selectedDay = ds;
        const parts = ds.split('-');
        calDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, 1);
        openCalendarDay(ds);
      });
    });
  }

  function renderBookingsTable() {
    const tbody = document.getElementById('bookingsBody');
    const mobileList = document.getElementById('bookingsMobileList');
    const rows = filteredBookings();
    if (tbody) tbody.innerHTML = rows.map(function(b) {
      const statusKey = bookingStatusKey(b);
      const tel = phoneHref(b.phone);
      const tg = telegramHref(b.telegram);
      const contacts = (tel ? '<a href="' + tel + '">' + escapeHtml(b.phone) + '</a>' : escapeHtml(b.phone || '—')) +
        (tg ? '<br><a href="' + tg + '" target="_blank" rel="noopener">' + escapeHtml(b.telegram) + '</a>' : '');
      return '<tr class="admin-booking-row admin-booking-row--' + escapeHtml(statusKey) + '" data-booking-row="' + escapeHtml(b.id) + '" data-status="' + escapeHtml(statusKey) + '">' +
        '<td>' + escapeHtml(b.submitted_at || '—') + (b.source === 'admin' ? '<br><span class="admin-tag">вручную</span>' : '') + '</td>' +
        '<td>' + escapeHtml(formatDayMonth(b.date)) + '</td>' +
        '<td>' + escapeHtml(b.name || '—') + '</td>' +
        '<td class="admin-contacts-cell">' + contacts + '</td>' +
        '<td>' + escapeHtml(b.tour || '—') + '</td>' +
        '<td>' + escapeHtml(String(b.guests || '—')) + '</td>' +
        '<td class="admin-status-cell">' + bookingStatusSelectHtml(b.id, statusKey) + '</td>' +
        '<td><input class="admin-note-input" data-booking-note="' + escapeHtml(b.id) + '" value="' + escapeHtml(b.adminNote || '') + '" placeholder="Заметка…"></td>' +
        '<td class="admin-actions-cell">' +
        '<button type="button" class="admin-btn admin-btn--ghost admin-btn--compact" data-open-day="' + escapeHtml(b.date) + '">День</button> ' +
        '<button type="button" class="admin-btn admin-btn--danger admin-btn--compact" data-delete-booking="' + escapeHtml(b.id) + '">×</button>' +
        '</td></tr>';
    }).join('') || '<tr><td colspan="9">Заявок пока нет</td></tr>';

    if (mobileList) {
      mobileList.innerHTML = rows.length
        ? rows.map(renderBookingMobileCard).join('')
        : '<p class="admin-list-empty">Заявок нет</p>';
    }

    wireBookingsList(tbody);
    wireBookingsList(mobileList);
  }

  MOBILE_NAV_MQ.addEventListener('change', function() {
    if (activeTab === 'dashboard' && allBookings.length >= 0) {
      loadDashboard().catch(function() {});
    }
    if (activeTab === 'bookings') renderBookingsTable();
    syncMobileHeader(getPageMeta(activeTab));
  });

  document.getElementById('refreshBookings').addEventListener('click', loadBookings);
  document.getElementById('bookingsStatusFilter').addEventListener('change', function(e) {
    bookingsStatusFilter = e.target.value;
    renderBookingsTable();
  });
  document.getElementById('bookingsSearch').addEventListener('input', function(e) {
    bookingsSearchQuery = e.target.value;
    renderBookingsTable();
  });

  async function loadTours() {
    const data = await api('/admin/api/tours');
    tours = data.tours || [];
    updateTourNavCounts();
    if (activeTab === 'tours') renderTourList();
  }

  function renderTourList() {
    const list = document.getElementById('tourList');
    const filtered = getFilteredTours();
    if (!filtered.length) {
      list.innerHTML = '<p class="admin-list-empty">В разделе «' + escapeHtml(TOUR_FILTER_LABELS[tourListFilter] || 'Все') + '» пока нет карточек.<br><button type="button" class="admin-link-btn" id="createTourInline">Создать карточку</button></p>';
      document.getElementById('createTourInline')?.addEventListener('click', openNewTourDialog);
      activeTourSlug = '';
      fillTourForm(null);
      return;
    }
    if (activeTourSlug && !filtered.some(function(t) { return t.slug === activeTourSlug; })) {
      activeTourSlug = filtered[0].slug;
    }
    list.innerHTML = filtered.map(function(tour) {
      const type = ROUTE_TYPE_LABELS[tour.routeType] || 'Маршрут';
      const pageTag = tour.generatePage === false ? ' · без SEO' : '';
      return '<button type="button" class="admin-tour-item' + (tour.slug === activeTourSlug ? ' is-active' : '') + '" data-slug="' + escapeHtml(tour.slug) + '">' +
        '<strong>' + escapeHtml(tour.tourName || tour.h1 || tour.slug) + '</strong>' +
        '<span>' + escapeHtml(type) + ' · ' + escapeHtml(tour.price || '') + pageTag + '</span>' +
        '</button>';
    }).join('');

    list.querySelectorAll('.admin-tour-item').forEach(function(btn) {
      btn.addEventListener('click', function() {
        activeTourSlug = btn.dataset.slug;
        renderTourList();
        fillTourForm(tours.find(function(t) { return t.slug === activeTourSlug; }));
      });
    });
    if (activeTourSlug) {
      fillTourForm(tours.find(function(t) { return t.slug === activeTourSlug; }));
    }
  }

  function openNewTourDialog() {
    const dialog = document.getElementById('newTourDialog');
    const form = document.getElementById('newTourForm');
    if (!dialog || !form) return;
    form.reset();
    const gen = form.querySelector('input[name="generatePage"]');
    const type = form.querySelector('select[name="routeType"]');
    if (gen) gen.checked = type?.value !== 'walking';
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    form.tourName.focus();
  }

  function closeNewTourDialog() {
    const dialog = document.getElementById('newTourDialog');
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  async function submitNewTour(e) {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      const routeType = form.routeType.value || 'van';
      const data = await api('/admin/api/tours', {
        method: 'POST',
        body: JSON.stringify({
          tourName: form.tourName.value.trim(),
          slug: form.slug.value.trim(),
          routeType: routeType,
          generatePage: form.generatePage.checked,
        }),
      });
      closeNewTourDialog();
      await loadTours();
      activeTourSlug = data.tour.slug;
      tourListFilter = data.tour.routeType || 'van';
      navigate('tours', { tourFilter: tourListFilter });
      fillTourForm(data.tour);
      document.getElementById('tourSaveNote').textContent = 'Карточка создана';
    } catch (err) {
      alert(err.message);
    }
  }

  async function deleteActiveTour() {
    const tour = tours.find(function(t) { return t.slug === activeTourSlug; });
    if (!tour) return;
    if (HAND_MAINTAINED_SLUGS.includes(tour.slug)) {
      alert('Эту карточку нельзя удалить — страница редактируется вручную.');
      return;
    }
    if (!confirm('Удалить карточку «' + (tour.tourName || tour.slug) + '»?\nПапка SEO-страницы на диске тоже будет удалена (если есть).')) return;
    try {
      await api('/admin/api/tours/' + encodeURIComponent(tour.slug), { method: 'DELETE' });
      activeTourSlug = '';
      await loadTours();
      renderTourList();
      fillTourForm(null);
      document.getElementById('tourSaveNote').textContent = '';
    } catch (err) {
      alert(err.message);
    }
  }

  function fillTourForm(tour) {
    const empty = document.getElementById('tourEmpty');
    const fields = document.getElementById('tourFields');
    const form = document.getElementById('tourForm');
    const deleteBtn = document.getElementById('deleteTourBtn');
    if (!tour) {
      empty.hidden = false;
      fields.hidden = true;
      if (deleteBtn) deleteBtn.hidden = true;
      return;
    }
    empty.hidden = true;
    fields.hidden = false;
    form.tourName.value = tour.tourName || '';
    form.slug.value = tour.slug || '';
    form.routeType.value = tour.routeType || 'van';
    form.generatePage.checked = tour.generatePage !== false && tour.routeType !== 'walking';
    form.price.value = tour.price || '';
    form.duration.value = tour.duration || '';
    form.audience.value = tour.audience || '';
    form.badge.value = tour.badge || '';
    form.title.value = tour.title || '';
    form.description.value = tour.description || '';
    form.h1.value = tour.h1 || '';
    form.heroImage.value = tour.heroImage || '';
    form.cardImage.value = tour.cardImage || tour.heroImage || '';
    form.lead.value = tour.lead || '';
    form.seoText.value = tour.seoText || '';
    form.route.value = Array.isArray(tour.route) ? tour.route.join('\n') : '';
    form.gallery.value = Array.isArray(tour.gallery) ? tour.gallery.join('\n') : '';
    form.advantages.value = Array.isArray(tour.advantages) ? tour.advantages.map(function(item) { return item[0] + '|' + item[1]; }).join('\n') : '';
    form.faq.value = Array.isArray(tour.faq) ? tour.faq.map(function(item) { return item[0] + '|' + item[1]; }).join('\n') : '';
    form.mapSrc.value = tour.mapSrc || '';
    const linkEl = document.getElementById('tourPageLink');
    if (tour.generatePage === false || tour.routeType === 'walking') {
      linkEl.innerHTML = '<span class="admin-hint">SEO-страница не генерируется. Контент хранится для справки и будущих страниц.</span>';
    } else if (tour.slug === 'obzornaya-kazan') {
      linkEl.innerHTML = '<a href="/obzornaya-kazan/" target="_blank" rel="noopener">Открыть obzornaya-kazan</a> (редактируется вручную)';
    } else {
      linkEl.innerHTML = '<a href="/' + escapeHtml(tour.slug) + '/" target="_blank" rel="noopener">Открыть /' + escapeHtml(tour.slug) + '/</a>';
    }
    document.getElementById('tourSaveNote').textContent = '';
    if (deleteBtn) {
      const isProtected = HAND_MAINTAINED_SLUGS.includes(tour.slug);
      deleteBtn.hidden = isProtected;
      deleteBtn.title = isProtected ? 'Страница obzornaya-kazan ведётся вручную' : 'Удалить карточку из каталога';
    }
  }

  document.getElementById('tourForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const tour = tours.find(function(t) { return t.slug === activeTourSlug; });
    if (!tour) return;

    const routeType = form.routeType.value || 'van';
    const generatePage = form.generatePage.checked;
    const updated = Object.assign({}, tour, {
      tourName: form.tourName.value.trim(),
      routeType: routeType,
      generatePage: generatePage,
      price: form.price.value.trim(),
      duration: form.duration.value.trim(),
      audience: form.audience.value.trim(),
      badge: form.badge.value.trim(),
      title: form.title.value.trim(),
      description: form.description.value.trim(),
      h1: form.h1.value.trim(),
      heroImage: form.heroImage.value.trim(),
      cardImage: form.cardImage.value.trim() || form.heroImage.value.trim(),
      lead: form.lead.value.trim(),
      seoText: form.seoText.value.trim(),
      route: form.route.value.split('\n').map(function(line) { return line.trim(); }).filter(Boolean),
      gallery: form.gallery.value.split('\n').map(function(line) { return line.trim(); }).filter(Boolean),
      advantages: form.advantages.value.split('\n').map(function(line) {
        const parts = line.split('|');
        return [parts[0]?.trim() || '', parts.slice(1).join('|').trim() || ''];
      }).filter(function(item) { return item[0]; }),
      faq: form.faq.value.split('\n').map(function(line) {
        const parts = line.split('|');
        return [parts[0]?.trim() || '', parts.slice(1).join('|').trim() || ''];
      }).filter(function(item) { return item[0]; }),
      mapSrc: form.mapSrc.value.trim(),
    });

    await api('/admin/api/tours/' + encodeURIComponent(updated.slug), {
      method: 'PUT',
      body: JSON.stringify(updated),
    });

    const idx = tours.findIndex(function(t) { return t.slug === updated.slug; });
    tours[idx] = updated;
    if ((updated.routeType || 'van') !== tourListFilter && tourListFilter !== 'all') {
      tourListFilter = updated.routeType || 'van';
    }
    navigate('tours', { skipDashboardLoad: true });
    document.getElementById('tourSaveNote').textContent = 'Сохранено';
  });

  document.getElementById('regenerateBtn').addEventListener('click', async function() {
    const btn = document.getElementById('regenerateBtn');
    btn.disabled = true;
    btn.textContent = 'Обновляем…';
    try {
      const data = await api('/admin/api/regenerate', { method: 'POST', body: '{}' });
      alert(data.message || 'Страницы обновлены');
    } catch (err) {
      alert(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Обновить страницы сайта';
    }
  });

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  checkSession();
})();
