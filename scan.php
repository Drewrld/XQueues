<?php
require_once 'config.php';

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

if ($action === 'verify' && $method === 'POST') {
    $user = requireAuth($pdo);
    $input = getJsonInput();
    $qr_token = trim($input['qr_token'] ?? '');
    $notes = trim($input['notes'] ?? 'QR Verification Scan');

    if (!$qr_token) {
        sendResponse(false, "QR token is required.", null, 400);
    }

    $stmt = $pdo->prepare("
        SELECT e.*, u.student_id, u.full_name, u.course_section, u.email,
               r.full_name AS reviewer_name
        FROM excuses e
        JOIN users u ON e.user_id = u.id
        LEFT JOIN users r ON e.reviewed_by = r.id
        WHERE e.qr_token = ?
        LIMIT 1
    ");
    $stmt->execute([$qr_token]);
    $excuse = $stmt->fetch();

    if (!$excuse) {
        $logStmt = $pdo->prepare("INSERT INTO scan_logs (excuse_id, qr_token, scanned_by, scan_result, notes) VALUES (NULL, ?, ?, 'invalid', ?)");
        $logStmt->execute([$qr_token, $user['id'], $notes]);

        sendResponse(false, "Invalid QR Code. No matching excuse letter found.", [
            "scan_result" => "invalid",
            "qr_token" => $qr_token
        ], 404);
    }

    $scan_result = ($excuse['status'] === 'approved') ? 'valid' : $excuse['status'];

    $logStmt = $pdo->prepare("INSERT INTO scan_logs (excuse_id, qr_token, scanned_by, scan_result, notes) VALUES (?, ?, ?, ?, ?)");
    $logStmt->execute([$excuse['id'], $qr_token, $user['id'], $scan_result, $notes]);

    sendResponse(true, "QR Code scanned: " . strtoupper($scan_result), [
        "scan_result" => $scan_result,
        "excuse" => $excuse
    ]);
}

if ($action === 'logs' && $method === 'GET') {
    $admin = requireAuth($pdo, 'admin');
    $stmt = $pdo->query("
        SELECT s.*,
               u.full_name AS scanner_name,
               st.full_name AS student_name, st.student_id, st.course_section,
               e.reason_category, e.date_from, e.date_to
        FROM scan_logs s
        LEFT JOIN users u ON s.scanned_by = u.id
        LEFT JOIN excuses e ON s.excuse_id = e.id
        LEFT JOIN users st ON e.user_id = st.id
        ORDER BY s.scanned_at DESC
    ");
    sendResponse(true, "Scan logs retrieved.", $stmt->fetchAll());
}

sendResponse(false, "Invalid scan endpoint.", null, 404);