<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

function waitlist_response(int $status, array $payload): never {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    waitlist_response(405, ['success' => false, 'message' => 'Method not allowed.']);
}

$contentType = strtolower(trim(explode(';', (string)($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
if ($contentType !== 'application/json') {
    waitlist_response(415, ['success' => false, 'message' => 'Unsupported request format.']);
}

$raw = file_get_contents('php://input');
if ($raw === false || strlen($raw) > 10000) {
    waitlist_response(413, ['success' => false, 'message' => 'Request is too large.']);
}
$input = json_decode($raw, true);
if (!is_array($input)) {
    waitlist_response(400, ['success' => false, 'message' => 'Invalid request.']);
}
$email = strtolower(trim((string)($input['email'] ?? '')));
if ($email === '' || strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    waitlist_response(422, ['success' => false, 'message' => 'Enter a valid email address.']);
}

$documentRoot = realpath((string)($_SERVER['DOCUMENT_ROOT'] ?? dirname(__DIR__, 2)));
if ($documentRoot === false) {
    error_log('NOID waitlist: document root unavailable.');
    waitlist_response(500, ['success' => false, 'message' => 'Waitlist service is temporarily unavailable.']);
}
$secretsFile = dirname($documentRoot) . DIRECTORY_SEPARATOR . 'secure' . DIRECTORY_SEPARATOR . 'noid-secrets.php';
if (!is_file($secretsFile) || !is_readable($secretsFile)) {
    error_log('NOID waitlist: secure database configuration not found.');
    waitlist_response(500, ['success' => false, 'message' => 'Waitlist service is temporarily unavailable.']);
}

try {
    $secrets = require $secretsFile;
    $db = is_array($secrets) && is_array($secrets['db'] ?? null) ? $secrets['db'] : [];
    $host = (string)($db['host'] ?? 'localhost');
    $name = (string)($db['name'] ?? '');
    $user = (string)($db['user'] ?? '');
    $pass = (string)($db['pass'] ?? '');
    $charset = (string)($db['charset'] ?? 'utf8mb4');
    if ($name === '' || $user === '') {
        throw new RuntimeException('Database configuration is incomplete.');
    }

    $pdo = new PDO(
        'mysql:host=' . $host . ';dbname=' . $name . ';charset=' . $charset,
        $user,
        $pass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );

    $sql = "INSERT INTO noid_prelaunch_interested_customers
        (email, status, source, consent_method, consent_version, consented_at, last_submitted_at)
        VALUES (:email, 'interested', 'prelaunch_landing_page', 'notify_me_submit', 'prelaunch-notify-v1', NOW(), NOW())
        ON DUPLICATE KEY UPDATE
            status = 'interested',
            source = 'prelaunch_landing_page',
            consent_method = 'notify_me_submit',
            consent_version = 'prelaunch-notify-v1',
            consented_at = NOW(),
            last_submitted_at = NOW(),
            unsubscribed_at = NULL";
    $stmt = $pdo->prepare($sql);
    $stmt->execute([':email' => $email]);

    waitlist_response(200, ['success' => true, 'message' => "You're on the list. Waitlist gets in first."]);
} catch (Throwable $e) {
    error_log('NOID waitlist database error: ' . $e->getMessage());
    waitlist_response(500, ['success' => false, 'message' => 'Unable to save your email right now. Please try again.']);
}
