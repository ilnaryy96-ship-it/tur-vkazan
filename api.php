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

  $rawBookings = read_json_file($bookingsFile, []);
  if (!is_array($rawBookings)) $rawBookings = [];

  $activeByDate = [];
  foreach ($rawBookings as $b) {
    if (!is_array($b)) continue;
    $date = isset($b['date']) && is_string($b['date']) ? $b['date'] : '';
    if (!iso_date($date)) continue;
    $status = isset($b['status']) && is_string($b['status']) ? $b['status'] : 'new';
    if ($status === 'cancelled') continue;
    // NOTE: On PHP fallback we count day-level capacity only.
    $activeByDate[$date] = ($activeByDate[$date] ?? 0) + 1;
  }

  $maxPerDay = 2;
  $schedule = [];
  foreach ($activeByDate as $date => $count) {
    $schedule[$date] = [
      'blocked' => false,
      'full' => $count >= $maxPerDay,
      'bookings' => array_fill(0, $count, ['kind' => 'day']),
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
        $count = $activeByDate[$key] ?? 0;
        $isFull = $count >= $maxPerDay;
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
      'maxShortPerDay' => $maxPerDay,
      'longTourHours' => 4.0,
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

  $activeByDate = [];
  foreach ($bookings as $b) {
    if (!is_array($b)) continue;
    $date = isset($b['date']) && is_string($b['date']) ? $b['date'] : '';
    if (!iso_date($date)) continue;
    $status = isset($b['status']) && is_string($b['status']) ? $b['status'] : 'new';
    if ($status === 'cancelled') continue;
    $activeByDate[$date] = ($activeByDate[$date] ?? 0) + 1;
  }
  $maxPerDay = 2;
  $schedule = [];
  foreach ($activeByDate as $date => $count) {
    $schedule[$date] = [
      'blocked' => isset($blockedSet[$date]),
      'full' => $count >= $maxPerDay || isset($blockedSet[$date]),
      'bookings' => array_fill(0, $count, ['kind' => 'day']),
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
  $maxPerDay = 2;
  $activeCount = 0;
  foreach ($rawBookings as $b) {
    if (!is_array($b)) continue;
    if (($b['status'] ?? 'new') === 'cancelled') continue;
    if (($b['date'] ?? '') === $booking_date) $activeCount++;
  }
  $ok = $activeCount < $maxPerDay;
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

  $maxPerDay = 2;
  $activeCount = 0;
  foreach ($rawBookings as $b) {
    if (!is_array($b)) continue;
    if (($b['status'] ?? 'new') === 'cancelled') continue;
    if (($b['date'] ?? '') === $date) $activeCount++;
  }
  if ($activeCount >= $maxPerDay) fail(409, 'На выбранную дату мест больше нет');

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

