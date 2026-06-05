<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function read_json_body(): ?array {
  $raw = file_get_contents('php://input');
  if ($raw === false) return null;
  $data = json_decode($raw, true);
  return is_array($data) ? $data : null;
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

function iso_date(string $s): ?string {
  if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $s)) return null;
  return $s;
}

function fail(int $status, string $msg) {
  http_response_code($status);
  echo json_encode(['ok' => false, 'error' => $msg], JSON_UNESCAPED_UNICODE);
  exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  fail(405, 'Method Not Allowed');
}

$data = read_json_body();
if ($data === null) {
  fail(400, 'Invalid JSON');
}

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

$root = dirname(__DIR__, 2);
$bookingsFile = $root . '/bookings.json';
$blockedFile = $root . '/data/blocked-dates.json';

$today = new DateTimeImmutable('today');
$d = DateTimeImmutable::createFromFormat('Y-m-d', $date);
if ($d === false) fail(400, 'Выберите дату');
if ($d < $today) fail(409, 'Дата уже прошла');

$blocked = read_json_file($blockedFile, []);
$blockedSet = [];
if (is_array($blocked)) {
  foreach ($blocked as $bd) {
    if (is_string($bd) && iso_date($bd)) $blockedSet[$bd] = true;
  }
}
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
if ($activeCount >= $maxPerDay) {
  fail(409, 'На выбранную дату мест больше нет');
}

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
if (!write_json_file($bookingsFile, $rawBookings)) {
  fail(500, 'Не удалось сохранить заявку');
}

echo json_encode([
  'ok' => true,
  'message' => 'Заявка отправлена! Мы свяжемся с вами в ближайшее время.',
], JSON_UNESCAPED_UNICODE);

