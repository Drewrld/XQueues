<?php
require_once 'config.php';

$user = requireAuth($pdo);
$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

if ($action === 'dashboard' && $method === 'GET') {
    $stmt = $pdo->prepare("
        SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
            SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
            SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
        FROM excuses WHERE user_id = ?
    ");
    $stmt->execute([$user['id']]);
    $stats = $stmt->fetch();

    $recentStmt = $pdo->prepare("SELECT * FROM excuses WHERE user_id = ? ORDER BY created_at DESC LIMIT 5");
    $recentStmt->execute([$user['id']]);
    $recent = $recentStmt->fetchAll();

    sendResponse(true, "Student dashboard loaded.", [
        "stats" => $stats,
        "recent_excuses" => $recent
    ]);
}

if ($action === 'submit_excuse' && $method === 'POST') {
    $data = !empty($_POST) ? $_POST : getJsonInput();

    $reason_category = trim($data['reason_category'] ?? '');
    $reason_details = trim($data['reason_details'] ?? '');
    $date_from = trim($data['date_from'] ?? '');
    $date_to = trim($data['date_to'] ?? '');
    $subjects_affected = trim($data['subjects_affected'] ?? '');

    if (!$reason_category || !$reason_details || !$date_from || !$date_to) {
        sendResponse(false, "Please fill in all required absence details.", null, 400);
    }

    $attachment_path = null;
    if (isset($_FILES['attachment']) && $_FILES['attachment']['error'] === UPLOAD_ERR_OK) {
        $uploadDir = __DIR__ . '/uploads/';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0777, true);
        }
        $ext = strtolower(pathinfo($_FILES['attachment']['name'], PATHINFO_EXTENSION));
        $allowed = ['jpg', 'jpeg', 'png', 'pdf'];
        if (!in_array($ext, $allowed)) {
            sendResponse(false, "Invalid file type. Only JPG, PNG, and PDF are allowed.", null, 400);
        }
        $filename = 'proof_' . $user['id'] . '_' . time() . '.' . $ext;
        if (move_uploaded_file($_FILES['attachment']['tmp_name'], $uploadDir . $filename)) {
            $attachment_path = 'uploads/' . $filename;
        }
    }

    $qr_token = 'EXC-' . strtoupper(bin2hex(random_bytes(6)));

    $stmt = $pdo->prepare("
        INSERT INTO excuses (user_id, qr_token, reason_category, reason_details, date_from, date_to, subjects_affected, attachment_path)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->execute([
        $user['id'], $qr_token, $reason_category, $reason_details,
        $date_from, $date_to, $subjects_affected, $attachment_path
    ]);

    sendResponse(true, "Excuse letter submitted successfully.", [
        "id" => $pdo->lastInsertId(),
        "qr_token" => $qr_token
    ], 201);
}

if ($action === 'my_excuses' && $method === 'GET') {
    $status = $_GET['status'] ?? 'all';
    if ($status !== 'all' && in_array($status, ['pending', 'approved', 'rejected'])) {
        $stmt = $pdo->prepare("SELECT * FROM excuses WHERE user_id = ? AND status = ? ORDER BY created_at DESC");
        $stmt->execute([$user['id'], $status]);
    } else {
        $stmt = $pdo->prepare("SELECT * FROM excuses WHERE user_id = ? ORDER BY created_at DESC");
        $stmt->execute([$user['id']]);
    }
    sendResponse(true, "Excuses retrieved.", $stmt->fetchAll());
}

if ($action === 'excuse_details' && $method === 'GET') {
    $id = intval($_GET['id'] ?? 0);
    $stmt = $pdo->prepare("
        SELECT e.*, u.student_id, u.full_name, u.course_section, u.email,
               r.full_name AS reviewer_name
        FROM excuses e
        JOIN users u ON e.user_id = u.id
        LEFT JOIN users r ON e.reviewed_by = r.id
        WHERE e.id = ? AND (e.user_id = ? OR ? = 'admin')
        LIMIT 1
    ");
    $stmt->execute([$id, $user['id'], $user['role']]);
    $excuse = $stmt->fetch();

    if (!$excuse) {
        sendResponse(false, "Excuse letter not found.", null, 404);
    }
    sendResponse(true, "Excuse details retrieved.", $excuse);
}

if ($action === 'activity_log' && $method === 'GET') {
    $stmt = $pdo->prepare("
        SELECT s.id, s.qr_token, s.scan_result, s.notes, s.scanned_at,
               e.reason_category, e.date_from, e.date_to,
               u.full_name AS scanner_name
        FROM scan_logs s
        JOIN excuses e ON s.excuse_id = e.id
        LEFT JOIN users u ON s.scanned_by = u.id
        WHERE e.user_id = ?
        ORDER BY s.scanned_at DESC
    ");
    $stmt->execute([$user['id']]);
    sendResponse(true, "Activity log retrieved.", $stmt->fetchAll());
}

sendResponse(false, "Invalid student endpoint.", null, 404);