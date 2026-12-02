<?php
require_once 'config.php';

$admin = requireAuth($pdo, 'admin');
$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

if ($action === 'dashboard' && $method === 'GET') {
    $excuseStats = $pdo->query("
        SELECT
            COUNT(*) AS total_excuses,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
            SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
            SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
        FROM excuses
    ")->fetch();

    $userStats = $pdo->query("
        SELECT
            COUNT(*) AS total_users,
            SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) AS total_students
        FROM users
    ")->fetch();

    $scanCount = $pdo->query("SELECT COUNT(*) AS total_scans FROM scan_logs")->fetch();

    $recentExcuses = $pdo->query("
        SELECT e.*, u.full_name, u.student_id, u.course_section
        FROM excuses e
        JOIN users u ON e.user_id = u.id
        ORDER BY e.created_at DESC
        LIMIT 5
    ")->fetchAll();

    sendResponse(true, "Admin dashboard loaded.", [
        "stats" => array_merge($excuseStats, $userStats, $scanCount),
        "recent_excuses" => $recentExcuses
    ]);
}

if ($action === 'excuses' && $method === 'GET') {
    $status = $_GET['status'] ?? 'all';
    $sql = "
        SELECT e.*, u.student_id, u.full_name, u.course_section, u.email,
               r.full_name AS reviewer_name
        FROM excuses e
        JOIN users u ON e.user_id = u.id
        LEFT JOIN users r ON e.reviewed_by = r.id
    ";
    if ($status !== 'all' && in_array($status, ['pending', 'approved', 'rejected'])) {
        $stmt = $pdo->prepare($sql . " WHERE e.status = ? ORDER BY e.created_at DESC");
        $stmt->execute([$status]);
    } else {
        $stmt = $pdo->query($sql . " ORDER BY e.created_at DESC");
    }
    sendResponse(true, "Excuses fetched.", $stmt->fetchAll());
}

if ($action === 'review_excuse' && $method === 'POST') {
    $input = getJsonInput();
    $excuse_id = intval($input['excuse_id'] ?? 0);
    $status = $input['status'] ?? '';
    $admin_remarks = trim($input['admin_remarks'] ?? '');

    if (!$excuse_id || !in_array($status, ['approved', 'rejected'])) {
        sendResponse(false, "Valid excuse ID and status ('approved' or 'rejected') are required.", null, 400);
    }

    $check = $pdo->prepare("SELECT id FROM excuses WHERE id = ?");
    $check->execute([$excuse_id]);
    if (!$check->fetch()) {
        sendResponse(false, "Excuse letter not found.", null, 404);
    }

    $stmt = $pdo->prepare("
        UPDATE excuses
        SET status = ?, admin_remarks = ?, reviewed_by = ?, reviewed_at = NOW()
        WHERE id = ?
    ");
    $stmt->execute([$status, $admin_remarks, $admin['id'], $excuse_id]);

    sendResponse(true, "Excuse letter has been {$status}.");
}

if ($action === 'users' && $method === 'GET') {
    $stmt = $pdo->query("SELECT id, student_id, full_name, email, course_section, role, status, created_at FROM users ORDER BY created_at DESC");
    sendResponse(true, "Users retrieved.", $stmt->fetchAll());
}

if ($action === 'update_user' && $method === 'PUT') {
    $input = getJsonInput();
    $user_id = intval($input['user_id'] ?? 0);
    $status = $input['status'] ?? null;
    $role = $input['role'] ?? null;

    if (!$user_id) {
        sendResponse(false, "User ID is required.", null, 400);
    }
    if ($user_id === intval($admin['id'])) {
        sendResponse(false, "You cannot modify your own active admin status.", null, 400);
    }

    if ($status && in_array($status, ['active', 'inactive'])) {
        $stmt = $pdo->prepare("UPDATE users SET status = ? WHERE id = ?");
        $stmt->execute([$status, $user_id]);
    }
    if ($role && in_array($role, ['student', 'admin'])) {
        $stmt = $pdo->prepare("UPDATE users SET role = ? WHERE id = ?");
        $stmt->execute([$role, $user_id]);
    }

    sendResponse(true, "User account updated.");
}

if ($action === 'delete_user' && $method === 'DELETE') {
    $user_id = intval($_GET['id'] ?? 0);
    if (!$user_id || $user_id === intval($admin['id'])) {
        sendResponse(false, "Cannot delete this user.", null, 400);
    }
    $stmt = $pdo->prepare("DELETE FROM users WHERE id = ?");
    $stmt->execute([$user_id]);
    sendResponse(true, "User deleted successfully.");
}

sendResponse(false, "Invalid admin endpoint.", null, 404);