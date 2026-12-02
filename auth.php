<?php
require_once 'config.php';

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

if ($action === 'register' && $method === 'POST') {
    $input = getJsonInput();
    $student_id = trim($input['student_id'] ?? '');
    $full_name = trim($input['full_name'] ?? '');
    $email = trim($input['email'] ?? '');
    $password = $input['password'] ?? '';
    $course_section = trim($input['course_section'] ?? '');

    if (!$full_name || !$email || !$password || !$student_id) {
        sendResponse(false, "Student ID, Full Name, Email, and Password are required.", null, 400);
    }

    $check = $pdo->prepare("SELECT id FROM users WHERE email = ? OR student_id = ?");
    $check->execute([$email, $student_id]);
    if ($check->fetch()) {
        sendResponse(false, "Email or Student ID already exists.", null, 409);
    }

    $hashed = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO users (student_id, full_name, email, password, course_section, role) VALUES (?, ?, ?, ?, ?, 'student')");
    $stmt->execute([$student_id, $full_name, $email, $hashed, $course_section]);

    sendResponse(true, "Registration successful. You may now log in.", null, 201);
}

if ($action === 'login' && $method === 'POST') {
    $input = getJsonInput();
    $email = trim($input['email'] ?? '');
    $password = $input['password'] ?? '';

    if (!$email || !$password) {
        sendResponse(false, "Email and password are required.", null, 400);
    }

    $stmt = $pdo->prepare("SELECT * FROM users WHERE email = ? LIMIT 1");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password'])) {
        sendResponse(false, "Invalid email or password.", null, 401);
    }
    if ($user['status'] !== 'active') {
        sendResponse(false, "Your account is inactive. Please contact admin.", null, 403);
    }

    $token = bin2hex(random_bytes(32));
    $update = $pdo->prepare("UPDATE users SET api_token = ? WHERE id = ?");
    $update->execute([$token, $user['id']]);

    unset($user['password'], $user['api_token']);
    sendResponse(true, "Login successful.", [
        "token" => $token,
        "user" => $user
    ]);
}

if ($action === 'logout' && $method === 'POST') {
    $user = requireAuth($pdo);
    $stmt = $pdo->prepare("UPDATE users SET api_token = NULL WHERE id = ?");
    $stmt->execute([$user['id']]);
    sendResponse(true, "Logged out successfully.");
}

if ($action === 'profile' && $method === 'GET') {
    $user = requireAuth($pdo);
    sendResponse(true, "Profile fetched.", $user);
}

if ($action === 'profile' && $method === 'PUT') {
    $user = requireAuth($pdo);
    $input = getJsonInput();
    $full_name = trim($input['full_name'] ?? $user['full_name']);
    $course_section = trim($input['course_section'] ?? $user['course_section']);
    $new_password = $input['password'] ?? '';

    if (!empty($new_password)) {
        $hashed = password_hash($new_password, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare("UPDATE users SET full_name = ?, course_section = ?, password = ? WHERE id = ?");
        $stmt->execute([$full_name, $course_section, $hashed, $user['id']]);
    } else {
        $stmt = $pdo->prepare("UPDATE users SET full_name = ?, course_section = ? WHERE id = ?");
        $stmt->execute([$full_name, $course_section, $user['id']]);
    }

    sendResponse(true, "Profile updated successfully.");
}

sendResponse(false, "Invalid auth endpoint or method.", null, 404);