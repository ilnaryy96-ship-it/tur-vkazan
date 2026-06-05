<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

session_name('tvk_admin');
session_start();

function fail(int $status, string $msg) {
  http_response_code($status);
  echo json_encode(['ok' => false, 'error' => $msg], JSON_UNESCAPED_UNICODE);
  exit;
}

function read_json_file(string $path, $default) {
  if (!file_exists($path)) return $default;
  $raw = file_get_contents($path);
  if ($raw === false) return $default;
  $data = json_decode($raw, true);
  return $data === null ? $default : $data;
}

function write_json_file(string $path, $data): bool {
  $dir = dirname($path);
  if (!is_dir($dir)) @mkdir($dir, 0775, true);
  $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
  if ($json === false) return false;
  return file_put_contents($path, $json, LOCK_EX) !== false;
}

function read_json_body(): ?array {
  $raw = file_get_contents('php://input');
  if ($raw === false) return null;
  $data = json_decode($raw, true);
  return is_array($data) ? $data : null;
}

function iso_date(string $s): ?string {
  return preg_match('/^\d{4}-\d{2}-\d{2}$/', $s) ? $s : null;
}

function read_env_value(string $filePath, string $key): string {
  if (!file_exists($filePath)) return '';
  $lines = @file($filePath, FILE_IGNORE_NEW_LINES);
  if (!is_array($lines)) return '';
  foreach ($lines as $line) {
    $line = trim((string)$line);
    if ($line === '' || strpos($line, '#') === 0) continue;
    if (strpos($line, $key . '=') === 0) {
      return trim(substr($line, strlen($key) + 1));
    }
  }
  return '';
}

function admin_password(string $root): string {
  $val = getenv('ADMIN_PASSWORD');
  if (is_string($val) && $val !== '') return $val;
  return read_env_value($root . '/.env', 'ADMIN_PASSWORD');
}

function require_admin(string $root) {
  $pwd = admin_password($root);
  if ($pwd === '') fail(503, 'ADMIN_PASSWORD не задан');
  if (!isset($_SESSION['admin']) || $_SESSION['admin'] !== true) fail(401, 'Unauthorized');
}

function get_blocked_set(string $blockedFile): array {
  $blocked = read_json_file($blockedFile, []);
  $set = [];
  if (is_array($blocked)) {
    foreach ($blocked as $d) {
      if (is_string($d) && iso_date($d)) $set[$d] = true;
    }
  }
  return $set;
}

// ===== Slot model (mirrors server.py: long tours fill the day, max 2 short,
// max 1 evening). Keep in sync with server.py validate_booking_slot(). =====
const LONG_TOUR_HOURS = 4.0;
const MAX_SHORT_TOURS_PER_DAY = 2;
const EVENING_SLUGS = ['vechernyaya-kazan'];

function parse_duration_hours(string $text): float {
  $raw = str_replace(',', '.', mb_strtolower(trim($text), 'UTF-8'));
  if (!preg_match('/(\d+(?:\.\d+)?)/', $raw, $m)) return 3.0;
  $value = (float)$m[1];
  $hasMin = mb_strpos($raw, 'мин', 0, 'UTF-8') !== false;
  $hasHour = mb_strpos($raw, 'час', 0, 'UTF-8') !== false || mb_strpos($raw, ' ч', 0, 'UTF-8') !== false;
  if ($hasMin && !$hasHour) return $value / 60.0;
  return $value;
}

function build_tours_index(string $toursFile): array {
  $tours = read_json_file($toursFile, []);
  $idx = [];
  if (is_array($tours)) {
    foreach ($tours as $t) {
      if (!is_array($t)) continue;
      $name = mb_strtolower(trim((string)($t['tourName'] ?? '')), 'UTF-8');
      if ($name === '') continue;
      $slug = (string)($t['slug'] ?? '');
      $fit = mb_strtolower((string)($t['fit'] ?? ''), 'UTF-8');
      $hours = parse_duration_hours((string)($t['duration'] ?? ''));
      $isEvening = in_array($slug, EVENING_SLUGS, true)
        || mb_strpos($name, 'вечерн', 0, 'UTF-8') !== false
        || mb_strpos($fit, 'вечерн', 0, 'UTF-8') !== false;
      $idx[$name] = ['hours' => $hours, 'is_evening' => $isEvening, 'slug' => $slug];
    }
  }
  return $idx;
}

function tour_meta(string $tourName, array $idx): array {
  $name = mb_strtolower(trim($tourName), 'UTF-8');
  if (isset($idx[$name])) return $idx[$name];
  $isEvening = mb_strpos($name, 'вечерн', 0, 'UTF-8') !== false;
  return ['hours' => 3.0, 'is_evening' => $isEvening, 'slug' => ''];
}

/** Active (non-cancelled) bookings for a given date. */
function active_bookings_on(array $bookings, string $date): array {
  $out = [];
  foreach ($bookings as $b) {
    if (!is_array($b)) continue;
    if (($b['status'] ?? 'new') === 'cancelled') continue;
    if (($b['date'] ?? '') === $date) $out[] = $b;
  }
  return $out;
}

/** Whether a date is at capacity given the slot model. */
function day_is_full(array $active, array $idx): bool {
  foreach ($active as $b) {
    if (tour_meta((string)($b['tour'] ?? ''), $idx)['hours'] >= LONG_TOUR_HOURS) return true;
  }
  $shorts = 0;
  foreach ($active as $b) {
    if (tour_meta((string)($b['tour'] ?? ''), $idx)['hours'] < LONG_TOUR_HOURS) $shorts++;
  }
  return $shorts >= MAX_SHORT_TOURS_PER_DAY;
}

/** Returns error string if the tour cannot be booked on the date, else ''. */
function validate_slot(string $date, string $tour, array $bookings, array $blockedSet, array $idx): string {
  if (isset($blockedSet[$date])) return 'Эта дата закрыта (выходной).';
  $active = active_bookings_on($bookings, $date);
  foreach ($active as $b) {
    if (tour_meta((string)($b['tour'] ?? ''), $idx)['hours'] >= LONG_TOUR_HOURS) {
      return 'На этот день уже есть длинная экскурсия (от 4 ч).';
    }
  }
  $meta = tour_meta($tour, $idx);
  if ($meta['hours'] >= LONG_TOUR_HOURS) {
    return $active ? 'Длинная экскурсия (от 4 ч) занимает весь день. Выберите другую дату.' : '';
  }
  $shorts = [];
  foreach ($active as $b) {
    if (tour_meta((string)($b['tour'] ?? ''), $idx)['hours'] < LONG_TOUR_HOURS) $shorts[] = $b;
  }
  if (count($shorts) >= MAX_SHORT_TOURS_PER_DAY) {
    return 'На этот день уже две экскурсии. Выберите другую дату.';
  }
  if ($meta['is_evening']) {
    foreach ($shorts as $b) {
      if (tour_meta((string)($b['tour'] ?? ''), $idx)['is_evening']) {
        return 'Вечерняя экскурсия на этот день уже запланирована.';
      }
    }
  }
  return '';
}

$action = isset($_GET['action']) ? (string)$_GET['action'] : '';
if ($action === '') fail(400, 'Missing action');

$root = __DIR__;
$bookingsFile = $root . '/bookings.json';
$blockedFile = $root . '/data/blocked-dates.json';
$toursFile = $root . '/data/tours.json';

// ===== admin session/login/logout =====
if ($action === 'admin-session') {
  $pwd = admin_password($root);
  echo json_encode([
    'ok' => true,
    'loggedIn' => (isset($_SESSION['admin']) && $_SESSION['admin'] === true),
    'adminEnabled' => $pwd !== '',
  ], JSON_UNESCAPED_UNICODE);
  exit;
}

if ($action === 'admin-login') {
  $pwd = admin_password($root);
  if ($pwd === '') fail(503, 'ADMIN_PASSWORD не задан');
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'Method Not Allowed');
  $data = read_json_body();
  if ($data === null) fail(400, 'Invalid JSON');
  $password = (string)($data['password'] ?? '');
  if (!hash_equals($pwd, $password)) fail(401, 'Неверный пароль');
  $_SESSION['admin'] = true;
  echo json_encode(['ok' => true], JSON_UNESCAPED_UNICODE);
  exit;
}

if ($action === 'admin-logout') {
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'Method Not Allowed');
  $_SESSION = [];
  if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], (bool)$params['secure'], (bool)$params['httponly']);
  }
  session_destroy();
  echo json_encode(['ok' => true], JSON_UNESCAPED_UNICODE);
  exit;
}

// Let admin.js fallback mode kick in.
if ($action === 'admin-dashboard') {
  fail(404, 'Not Found');
}

// ===== available-dates =====
if ($action === 'available-dates') {
  $year = isset($_GET['year']) ? (int)$_GET['year'] : 0;
  $month = isset($_GET['month']) ? (int)$_GET['month'] : 0;
  $tour = isset($_GET['tour']) ? trim((string)$_GET['tour']) : '';

  $blockedSet = get_blocked_set($blockedFile);
  $idx = build_tours_index($toursFile);

  $rawBookings = read_json_file($bookingsFile, []);
  if (!is_array($rawBookings)) $rawBookings = [];

  // Group active bookings by date (slot-aware: long tours fill the day).
  $byDate = [];
  foreach ($rawBookings as $b) {
    if (!is_array($b)) continue;
    $date = isset($b['date']) && is_string($b['date']) ? $b['date'] : '';
    if (!iso_date($date)) continue;
    if (($b['status'] ?? 'new') === 'cancelled') continue;
    $byDate[$date][] = $b;
  }

  $schedule = [];
  foreach ($byDate as $date => $active) {
    $schedule[$date] = [
      'blocked' => false,
      'full' => day_is_full($active, $idx),
      'bookings' => array_map(function($b) use ($idx) {
        $m = tour_meta((string)($b['tour'] ?? ''), $idx);
        $kind = $m['hours'] >= LONG_TOUR_HOURS ? 'long' : ($m['is_evening'] ? 'evening' : 'day');
        return ['kind' => $kind];
      }, $active),
    ];
  }
  foreach ($blockedSet as $date => $_) {
    $row = $schedule[$date] ?? ['bookings' => []];
    $row['blocked'] = true;
    $row['full'] = true;
    $schedule[$date] = $row;
  }

  $availability = [];
  if ($year >= 2020 && $year <= 2100 && $month >= 1 && $month <= 12) {
    $today = new DateTimeImmutable('today');
    $cursor = DateTimeImmutable::createFromFormat('Y-n-j', $year . '-' . $month . '-1');
    if ($cursor !== false) {
      $monthEnd = $cursor->modify('first day of next month')->modify('-1 day');
      while ($cursor <= $monthEnd) {
        $key = $cursor->format('Y-m-d');
        $isPast = $cursor < $today;
        $isBlocked = isset($blockedSet[$key]);
        $isFull = isset($byDate[$key]) ? day_is_full($byDate[$key], $idx) : false;
        $available = !$isPast && !$isBlocked && !$isFull;
        $availability[$key] = [
          'available' => $available,
          'blocked' => $isBlocked,
          'reason' => $isPast ? 'past' : ($isBlocked ? 'blocked' : ($available ? null : 'busy')),
          'error' => $available ? '' : ($isFull ? 'На выбранную дату мест больше нет' : ''),
        ];
        $cursor = $cursor->modify('+1 day');
      }
    }
  }

  echo json_encode([
    'ok' => true,
    'booked' => $schedule,
    'schedule' => $schedule,
    'availability' => $availability,
    'tour' => $tour,
    'rules' => [
      'maxShortPerDay' => MAX_SHORT_TOURS_PER_DAY,
      'longTourHours' => LONG_TOUR_HOURS,
      'maxEveningPerDay' => 1,
    ],
  ], JSON_UNESCAPED_UNICODE);
  exit;
}

// ===== admin calendar =====
if ($action === 'admin-calendar') {
  require_admin($root);
  $blocked = read_json_file($blockedFile, []);
  if (!is_array($blocked)) $blocked = [];
  $bookings = read_json_file($bookingsFile, []);
  if (!is_array($bookings)) $bookings = [];

  $blockedSet = [];
  foreach ($blocked as $d) {
    if (is_string($d) && iso_date($d)) $blockedSet[$d] = true;
  }

  $idx = build_tours_index($toursFile);
  $byDate = [];
  foreach ($bookings as $b) {
    if (!is_array($b)) continue;
    $date = isset($b['date']) && is_string($b['date']) ? $b['date'] : '';
    if (!iso_date($date)) continue;
    if (($b['status'] ?? 'new') === 'cancelled') continue;
    $byDate[$date][] = $b;
  }
  $schedule = [];
  foreach ($byDate as $date => $active) {
    $schedule[$date] = [
      'blocked' => isset($blockedSet[$date]),
      'full' => day_is_full($active, $idx) || isset($blockedSet[$date]),
      'bookings' => array_map(function($b) use ($idx) {
        $m = tour_meta((string)($b['tour'] ?? ''), $idx);
        $kind = $m['hours'] >= LONG_TOUR_HOURS ? 'long' : ($m['is_evening'] ? 'evening' : 'day');
        return ['kind' => $kind];
      }, $active),
    ];
  }
  foreach ($blockedSet as $date => $_) {
    if (!isset($schedule[$date])) {
      $schedule[$date] = ['blocked' => true, 'full' => true, 'bookings' => []];
    } else {
      $schedule[$date]['blocked'] = true;
      $schedule[$date]['full'] = true;
    }
  }

  // booked list (dates that are full)
  $booked = [];
  foreach ($schedule as $date => $state) {
    if (!empty($state['full'])) $booked[] = $date;
  }
  sort($booked);
  $blockedList = array_keys($blockedSet);
  sort($blockedList);

  echo json_encode([
    'ok' => true,
    'booked' => $booked,
    'blocked' => $blockedList,
    'bookings' => $bookings,
    'schedule' => $schedule,
    'generatedAt' => (new DateTimeImmutable())->format('d.m.Y H:i'),
  ], JSON_UNESCAPED_UNICODE);
  exit;
}

// ===== admin blocked dates toggle =====
if ($action === 'admin-blocked-toggle') {
  require_admin($root);
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'Method Not Allowed');
  $data = read_json_body();
  if ($data === null) fail(400, 'Invalid JSON');
  $date = trim((string)($data['date'] ?? ''));
  if (!iso_date($date)) fail(400, 'Некорректная дата');
  $blocked = read_json_file($blockedFile, []);
  if (!is_array($blocked)) $blocked = [];
  $set = [];
  foreach ($blocked as $d) if (is_string($d) && iso_date($d)) $set[$d] = true;
  if (isset($set[$date])) unset($set[$date]); else $set[$date] = true;
  $out = array_keys($set);
  sort($out);
  if (!write_json_file($blockedFile, $out)) fail(500, 'Не удалось сохранить');
  echo json_encode(['ok' => true, 'blocked' => $out], JSON_UNESCAPED_UNICODE);
  exit;
}

// ===== admin bookings =====
if ($action === 'admin-bookings') {
  require_admin($root);
  $id = isset($_GET['id']) ? (string)$_GET['id'] : '';
  $bookings = read_json_file($bookingsFile, []);
  if (!is_array($bookings)) $bookings = [];

  if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    usort($bookings, function($a, $b) {
      $da = is_array($a) ? (string)($a['date'] ?? '') : '';
      $db = is_array($b) ? (string)($b['date'] ?? '') : '';
      $sa = is_array($a) ? (string)($a['submitted_at'] ?? '') : '';
      $sb = is_array($b) ? (string)($b['submitted_at'] ?? '') : '';
      return strcmp($db . ' ' . $sb, $da . ' ' . $sa);
    });
    echo json_encode(['ok' => true, 'bookings' => $bookings], JSON_UNESCAPED_UNICODE);
    exit;
  }

  if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = read_json_body();
    if ($data === null) fail(400, 'Invalid JSON');
    $name = trim((string)($data['name'] ?? ''));
    $date = trim((string)($data['date'] ?? ''));
    if ($name === '') fail(400, 'Укажите имя');
    if (!iso_date($date)) fail(400, 'Укажите дату');
    $entry = [
      'id' => bin2hex(random_bytes(16)),
      'submitted_at' => (new DateTimeImmutable())->format('d.m.Y H:i'),
      'name' => $name,
      'phone' => trim((string)($data['phone'] ?? '')),
      'date' => $date,
      'booking_time' => '',
      'telegram' => trim((string)($data['telegram'] ?? '')),
      'tour' => trim((string)($data['tour'] ?? '')),
      'guests' => $data['guests'] ?? '',
      'consent' => true,
      'status' => trim((string)($data['status'] ?? 'confirmed')) ?: 'confirmed',
      'adminNote' => trim((string)($data['adminNote'] ?? '')),
      'source' => 'admin',
    ];
    $bookings[] = $entry;
    if (!write_json_file($bookingsFile, $bookings)) fail(500, 'Не удалось сохранить');
    echo json_encode(['ok' => true, 'booking' => $entry], JSON_UNESCAPED_UNICODE);
    exit;
  }

  if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    if ($id === '') fail(400, 'Missing id');
    $data = read_json_body();
    if ($data === null) fail(400, 'Invalid JSON');
    $updated = null;
    foreach ($bookings as &$b) {
      if (!is_array($b) || (string)($b['id'] ?? '') !== $id) continue;
      foreach (['status','adminNote','name','phone','telegram','tour','date','guests'] as $k) {
        if (array_key_exists($k, $data)) $b[$k] = $data[$k];
      }
      $updated = $b;
      break;
    }
    unset($b);
    if ($updated === null) fail(404, 'Заявка не найдена');
    if (!write_json_file($bookingsFile, $bookings)) fail(500, 'Не удалось сохранить');
    echo json_encode(['ok' => true, 'booking' => $updated], JSON_UNESCAPED_UNICODE);
    exit;
  }

  if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    if ($id === '') fail(400, 'Missing id');
    $new = [];
    $found = false;
    foreach ($bookings as $b) {
      if (is_array($b) && (string)($b['id'] ?? '') === $id) { $found = true; continue; }
      $new[] = $b;
    }
    if (!$found) fail(404, 'Заявка не найдена');
    if (!write_json_file($bookingsFile, $new)) fail(500, 'Не удалось сохранить');
    echo json_encode(['ok' => true], JSON_UNESCAPED_UNICODE);
    exit;
  }

  fail(405, 'Method Not Allowed');
}

// ===== admin tours =====
if ($action === 'admin-tours') {
  require_admin($root);
  $slug = isset($_GET['slug']) ? (string)$_GET['slug'] : '';
  $tours = read_json_file($toursFile, []);
  if (!is_array($tours)) $tours = [];

  if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    echo json_encode(['ok' => true, 'tours' => $tours], JSON_UNESCAPED_UNICODE);
    exit;
  }

  if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = read_json_body();
    if ($data === null) fail(400, 'Invalid JSON');
    if (!is_array($data)) fail(400, 'Invalid payload');
    $newSlug = trim((string)($data['slug'] ?? ''));
    if ($newSlug === '') fail(400, 'Укажите slug');
    foreach ($tours as $t) {
      if (is_array($t) && (string)($t['slug'] ?? '') === $newSlug) fail(409, 'Slug уже существует');
    }
    $tours[] = $data;
    if (!write_json_file($toursFile, $tours)) fail(500, 'Не удалось сохранить');
    echo json_encode(['ok' => true, 'tour' => $data], JSON_UNESCAPED_UNICODE);
    exit;
  }

  if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    if ($slug === '') fail(400, 'Missing slug');
    $data = read_json_body();
    if ($data === null) fail(400, 'Invalid JSON');
    $updated = null;
    foreach ($tours as $i => $t) {
      if (!is_array($t) || (string)($t['slug'] ?? '') !== $slug) continue;
      if (is_array($data)) $tours[$i] = array_merge($t, $data);
      $updated = $tours[$i];
      break;
    }
    if ($updated === null) fail(404, 'Маршрут не найден');
    if (!write_json_file($toursFile, $tours)) fail(500, 'Не удалось сохранить');
    echo json_encode(['ok' => true, 'tour' => $updated], JSON_UNESCAPED_UNICODE);
    exit;
  }

  if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    if ($slug === '') fail(400, 'Missing slug');
    $new = [];
    $found = false;
    foreach ($tours as $t) {
      if (is_array($t) && (string)($t['slug'] ?? '') === $slug) { $found = true; continue; }
      $new[] = $t;
    }
    if (!$found) fail(404, 'Маршрут не найден');
    if (!write_json_file($toursFile, $new)) fail(500, 'Не удалось сохранить');
    echo json_encode(['ok' => true], JSON_UNESCAPED_UNICODE);
    exit;
  }

  fail(405, 'Method Not Allowed');
}

if ($action === 'admin-regenerate') {
  require_admin($root);
  fail(404, 'Not implemented on hosting');
}

// ===== can-book =====
if ($action === 'can-book') {
  $tour = isset($_GET['tour']) ? trim((string)$_GET['tour']) : '';
  $booking_date = isset($_GET['date']) ? trim((string)$_GET['date']) : '';
  if (!iso_date($booking_date)) fail(400, 'Некорректная дата');

  $blockedSet = get_blocked_set($blockedFile);
  if (isset($blockedSet[$booking_date])) {
    echo json_encode(['ok' => true, 'available' => false, 'error' => 'Дата недоступна', 'date' => $booking_date, 'tour' => $tour], JSON_UNESCAPED_UNICODE);
    exit;
  }

  $today = new DateTimeImmutable('today');
  $d = DateTimeImmutable::createFromFormat('Y-m-d', $booking_date);
  if ($d === false || $d < $today) {
    echo json_encode(['ok' => true, 'available' => false, 'error' => 'Дата уже прошла', 'date' => $booking_date, 'tour' => $tour], JSON_UNESCAPED_UNICODE);
    exit;
  }

  $rawBookings = read_json_file($bookingsFile, []);
  if (!is_array($rawBookings)) $rawBookings = [];
  $idx = build_tours_index($toursFile);
  $error = validate_slot($booking_date, $tour, $rawBookings, $blockedSet, $idx);
  $ok = $error === '';
  echo json_encode(['ok' => true, 'available' => $ok, 'error' => $ok ? '' : 'На выбранную дату мест больше нет', 'date' => $booking_date, 'tour' => $tour], JSON_UNESCAPED_UNICODE);
  exit;
}

// ===== booking =====
if ($action === 'booking') {
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'Method Not Allowed');

  $data = read_json_body();
  if ($data === null) fail(400, 'Invalid JSON');

  $name = trim((string)($data['name'] ?? ''));
  $phone = trim((string)($data['phone'] ?? ''));
  $telegram = trim((string)($data['telegram'] ?? ''));
  $date = trim((string)($data['date'] ?? ''));
  $tour = trim((string)($data['tour'] ?? ''));
  $guests = $data['guests'] ?? '';
  $consent = (bool)($data['consent'] ?? false);

  if ($name === '') fail(400, 'Укажите имя');
  if (!iso_date($date)) fail(400, 'Выберите дату');
  if (!$consent) fail(400, 'Необходимо согласие на обработку данных');

  $today = new DateTimeImmutable('today');
  $d = DateTimeImmutable::createFromFormat('Y-m-d', $date);
  if ($d === false || $d < $today) fail(409, 'Дата уже прошла');

  $blockedSet = get_blocked_set($blockedFile);
  if (isset($blockedSet[$date])) fail(409, 'Дата недоступна');

  $rawBookings = read_json_file($bookingsFile, []);
  if (!is_array($rawBookings)) $rawBookings = [];

  $idx = build_tours_index($toursFile);
  $slotError = validate_slot($date, $tour, $rawBookings, $blockedSet, $idx);
  if ($slotError !== '') fail(409, $slotError);

  $entry = [
    'id' => bin2hex(random_bytes(16)),
    'submitted_at' => (new DateTimeImmutable())->format('d.m.Y H:i'),
    'name' => $name,
    'phone' => $phone,
    'date' => $date,
    'booking_time' => '',
    'telegram' => $telegram,
    'tour' => $tour,
    'guests' => $guests,
    'consent' => $consent,
    'status' => 'new',
    'adminNote' => '',
    'source' => 'site',
  ];

  $rawBookings[] = $entry;
  if (!write_json_file($bookingsFile, $rawBookings)) fail(500, 'Не удалось сохранить заявку');

  echo json_encode(['ok' => true, 'message' => 'Заявка отправлена! Мы свяжемся с вами в ближайшее время.'], JSON_UNESCAPED_UNICODE);
  exit;
}

// ===== tours =====
if ($action === 'tours') {
  $raw = read_json_file($toursFile, null);
  if (!is_array($raw)) fail(500, 'tours.json read error');
  echo json_encode(['ok' => true, 'tours' => $raw], JSON_UNESCAPED_UNICODE);
  exit;
}

fail(404, 'Not Found');

