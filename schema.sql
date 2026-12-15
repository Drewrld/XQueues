PRAGMA foreign_keys = ON;

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'guidance', 'admin', 'teacher')),
    course_grade TEXT NULL,
    contact_number TEXT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    registration_status TEXT NOT NULL DEFAULT 'approved'
        CHECK (registration_status IN ('approved', 'pending', 'rejected')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. EXCUSES TABLE
CREATE TABLE IF NOT EXISTS excuses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    student_name TEXT NOT NULL,
    student_number TEXT NOT NULL,
    course_section TEXT NOT NULL,
    subject TEXT NULL,
    absence_start_date TEXT NOT NULL,
    absence_end_date TEXT NOT NULL,
    reason_category TEXT NOT NULL,
    reason_details TEXT NOT NULL,
    letter_content TEXT NULL,
    attachment_path TEXT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'guidance_approved', 'approved', 'rejected')),
    reviewed_by INTEGER NULL,
    remarks TEXT NULL,
    assigned_teacher_id INTEGER NULL,
    parent_qr_token TEXT NULL UNIQUE,
    parent_verified_at DATETIME NULL,
    teacher_qr_token TEXT NULL UNIQUE,
    teacher_received_at DATETIME NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (assigned_teacher_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS api_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS parent_verification_evidence (
    excuse_id INTEGER PRIMARY KEY,
    id_image_filename TEXT NULL,
    selfie_filename TEXT NULL,
    status TEXT NOT NULL DEFAULT 'pending_review'
        CHECK (status IN ('pending_review', 'approved', 'rejected')),
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    reviewed_at DATETIME NULL,
    reviewed_by INTEGER NULL,
    FOREIGN KEY (excuse_id) REFERENCES excuses(id) ON DELETE CASCADE,
    FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
);

-- 3. SUPPORTING NOTIFICATIONS TABLE (For Notification.jsx)
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    excuse_id INTEGER NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (excuse_id) REFERENCES excuses(id) ON DELETE CASCADE
);