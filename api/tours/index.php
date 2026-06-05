<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$root = dirname(__DIR__, 2);
$toursPath = $root . '/data/tours.json';

if (!file_exists($toursPath)) {
  http_response_code(404);
  echo json_encode(['ok' => false, 'error' => 'tours.json not found'], JSON_UNESCAPED_UNICODE);
  exit;
}

$raw = file_get_contents($toursPath);
if ($raw === false) {
  http_response_code(500);
  echo json_encode(['ok' => false, 'error' => 'read error'], JSON_UNESCAPED_UNICODE);
  exit;
}

$data = json_decode($raw, true);
if (!is_array($data)) {
  http_response_code(500);
  echo json_encode(['ok' => false, 'error' => 'invalid json'], JSON_UNESCAPED_UNICODE);
  exit;
}

echo json_encode(['ok' => true, 'tours' => $data], JSON_UNESCAPED_UNICODE);

