<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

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
  return file_put_contents($path, $json) !== false;
}

function iso_date(string $s): ?string {
  if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $s)) return null;
  return $s;
}

$root = dirname(__DIR__, 2);
$bookingsFile = $root . '/bookings.json';
$blockedFile = $root . '/data/blocked-dates.json';

$year = isset($_GET['year']) ? (int)$_GET['year'] : 0;
$month = isset($_GET['month']) ? (int)$_GET['month'] : 0;

$blocked = read_json_file($blockedFile, []);
$blockedSet = [];
if (is_array($blocked)) {
  foreach ($blocked as $d) {
    if (is_string($d) && iso_date($d)) $blockedSet[$d] = true;
  }
}

$rawBookings = read_json_file($bookingsFile, []);
if (!is_array($rawBookings)) $rawBookings = [];

$activeByDate = [];
foreach ($rawBookings as $b) {
  if (!is_array($b)) continue;
  $date = isset($b['date']) && is_string($b['date']) ? $b['date'] : '';
  if (!iso_date($date)) continue;
  $status = isset($b['status']) && is_string($b['status']) ? $b['status'] : 'new';
  if ($status === 'cancelled') continue;
  $activeByDate[$date] = ($activeByDate[$date] ?? 0) + 1;
}

// Matches current server rules: 2 short tours per day.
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
  'tour' => isset($_GET['tour']) ? (string)$_GET['tour'] : '',
  'rules' => [
    'maxShortPerDay' => $maxPerDay,
    'longTourHours' => 4.0,
    'maxEveningPerDay' => 1,
  ],
], JSON_UNESCAPED_UNICODE);

