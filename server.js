const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const initSqlJs = require("sql.js");
const registerAuthRoutes = require("./routes/auth");
const registerStudentRoutes = require("./routes/students");
const registerApprovalRoutes = require("./routes/approvals");
const registerTeacherRoutes = require("./routes/teacher");
const registerNotificationRoutes = require("./routes/notifications");

const app = express();
const PORT = 5001;

const DB_PATH = path.join(__dirname, "database.sqlite");
const UPLOADS_DIR = path.join(__dirname, "uploads");
const PRIVATE_UPLOADS_DIR = path.join(__dirname, "private_uploads");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(PRIVATE_UPLOADS_DIR)) {
  fs.mkdirSync(PRIVATE_UPLOADS_DIR, { recursive: true });
}

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(UPLOADS_DIR));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `excuse_${Date.now()}_${Math.round(Math.random() * 1e6)}${ext}`);
  },
});
const upload = multer({ storage });
const evidenceMimeExtensions = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const privateEvidenceStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, PRIVATE_UPLOADS_DIR),
  filename: (req, file, cb) => {
    cb(null, `${crypto.randomBytes(16).toString("hex")}${evidenceMimeExtensions[file.mimetype]}`);
  },
});
const parentEvidenceUpload = multer({
  storage: privateEvidenceStorage,
  limits: { fileSize: 5 * 1024 * 1024, files: 2 },
  fileFilter: (req, file, cb) => {
    if (!evidenceMimeExtensions[file.mimetype]) {
      return cb(new Error("Upload a JPEG, PNG, or WebP image."));
    }
    cb(null, true);
  },
}).fields([
  { name: "id_image", maxCount: 1 },
  { name: "selfie", maxCount: 1 },
]);

function privateEvidencePath(filename) {
  if (!/^[a-f0-9]{32}\.(jpg|png|webp)$/.test(filename || "")) return null;
  return path.join(PRIVATE_UPLOADS_DIR, filename);
}

function removePrivateEvidenceFile(filename) {
  const filePath = privateEvidencePath(filename);
  if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

function cleanupUploadedEvidence(files = {}) {
  Object.keys(files).forEach((field) => {
    files[field].forEach((file) => removePrivateEvidenceFile(file.filename));
  });
}

function hasValidImageSignature(file) {
  const bytes = fs.readFileSync(file.path);
  if (file.mimetype === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (file.mimetype === "image/png") {
    return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (file.mimetype === "image/webp") {
    return bytes.length >= 12 &&
      bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP";
  }
  return false;
}

function parseParentEvidence(req, res, next) {
  parentEvidenceUpload(req, res, (error) => {
    if (error) {
      cleanupUploadedEvidence(req.files);
      return res.status(400).json({
        success: false,
        message: error.message || "Could not upload the ID and selfie images.",
      });
    }
    next();
  });
}

let db = null;

function saveDatabase() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function cleanParams(params = []) {
  return params.map((p) => (p === undefined ? null : p));
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  const clean = cleanParams(params);
  if (clean.length > 0) stmt.bind(clean);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function runWrite(sql, params = []) {
  const stmt = db.prepare(sql);
  const clean = cleanParams(params);
  if (clean.length > 0) stmt.run(clean);
  else stmt.run();
  stmt.free();

  const meta = queryOne("SELECT last_insert_rowid() AS id, changes() AS changes");
  saveDatabase();
  return {
    lastInsertRowid: meta ? meta.id : null,
    changes: meta ? meta.changes : 0,
  };
}

function hashAccessToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function requireStaff(req, res, next) {
  const match = /^Bearer ([a-f0-9]{64})$/.exec(req.get("authorization") || "");
  if (!match) {
    return res.status(401).json({ success: false, message: "Staff sign-in is required." });
  }

  const session = queryOne(
    `SELECT s.user_id, s.expires_at, u.role, u.status
     FROM api_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    [hashAccessToken(match[1])]
  );
  if (!session) {
    return res.status(401).json({ success: false, message: "Staff sign-in is required." });
  }
  const expiresAt = Date.parse(session.expires_at);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now() || session.status !== "active") {
    runWrite("DELETE FROM api_sessions WHERE token_hash = ?", [hashAccessToken(match[1])]);
    return res.status(401).json({ success: false, message: "Staff session expired. Sign in again." });
  }
  if (!["admin", "guidance"].includes(session.role)) {
    return res.status(403).json({ success: false, message: "Guidance staff access is required." });
  }

  req.staffUser = { id: session.user_id, role: session.role };
  next();
}

function requireAdmin(req, res, next) {
  requireStaff(req, res, () => {
    if (req.staffUser.role !== "admin") {
      return res.status(403).json({ success: false, message: "Admin access is required." });
    }
    next();
  });
}

function createNotification(userId, excuseId, title, message) {
  if (!userId) return;
  runWrite(
    "INSERT INTO notifications (user_id, excuse_id, title, message) VALUES (?, ?, ?, ?)",
    [userId, excuseId, title, message]
  );
}

function createRoleNotifications(roles, excuseId, title, message) {
  const placeholders = roles.map(() => "?").join(", ");
  const recipients = queryAll(
    `SELECT id FROM users WHERE role IN (${placeholders}) AND status = 'active'`,
    roles
  );
  recipients.forEach((recipient) =>
    createNotification(recipient.id, excuseId, title, message)
  );
}

function ensureColumn(table, column, definition) {
  const columns = queryAll(`PRAGMA table_info(${table})`);
  if (!columns.some((item) => item.name === column)) {
    db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function migrateTeacherRole() {
  const usersTable = queryOne(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'"
  );
  if (!usersTable || usersTable.sql.includes("'teacher'")) return;

  db.run("PRAGMA foreign_keys = OFF");
  db.run("BEGIN TRANSACTION");
  try {
    db.run(`
      CREATE TABLE users_with_teacher (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id TEXT NULL,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'student'
          CHECK (role IN ('student', 'guidance', 'admin', 'guard', 'teacher')),
        course_grade TEXT NULL,
        contact_number TEXT NULL,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
        registration_status TEXT NOT NULL DEFAULT 'approved'
          CHECK (registration_status IN ('approved', 'pending', 'rejected')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    db.run(`
      INSERT INTO users_with_teacher
        (id, student_id, full_name, email, password, role, course_grade, contact_number, status, created_at)
      SELECT id, student_id, full_name, email, password, role, course_grade, contact_number, status, created_at
      FROM users
    `);
    db.run("DROP TABLE users");
    db.run("ALTER TABLE users_with_teacher RENAME TO users");
    db.run("COMMIT");
  } catch (error) {
    db.run("ROLLBACK");
    throw error;
  } finally {
    db.run("PRAGMA foreign_keys = ON");
  }
}

async function initDatabase() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run("PRAGMA foreign_keys = ON;");

  db.run(`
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
      parent_qr_token TEXT NULL,
      parent_verified_at DATETIME NULL,
      teacher_qr_token TEXT NULL,
      teacher_received_at DATETIME NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (assigned_teacher_id) REFERENCES users(id) ON DELETE SET NULL
    );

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
  `);

  migrateTeacherRole();
  ensureColumn(
    "users",
    "registration_status",
    "TEXT NOT NULL DEFAULT 'approved' CHECK (registration_status IN ('approved', 'pending', 'rejected'))"
  );
  ensureColumn("excuses", "assigned_teacher_id", "INTEGER NULL REFERENCES users(id) ON DELETE SET NULL");
  ensureColumn("excuses", "parent_qr_token", "TEXT NULL");
  ensureColumn("excuses", "parent_verified_at", "DATETIME NULL");
  ensureColumn("excuses", "teacher_qr_token", "TEXT NULL");
  ensureColumn("excuses", "teacher_received_at", "DATETIME NULL");
  db.run("CREATE UNIQUE INDEX IF NOT EXISTS idx_excuses_parent_qr_token ON excuses(parent_qr_token)");
  db.run("CREATE UNIQUE INDEX IF NOT EXISTS idx_excuses_teacher_qr_token ON excuses(teacher_qr_token)");

  const userCount = queryOne("SELECT COUNT(*) AS total FROM users");
  if (!userCount || userCount.total === 0) {
    const demoPass = bcrypt.hashSync("123456", 10);
    const demoUsers = [
      ["ADM-001", "System Admin", "admin@school.edu", demoPass, "admin", "Administration", "09170000001"],
      ["GUI-001", "Guidance Counselor", "guidance@school.edu", demoPass, "guidance", "Guidance Office", "09170000002"],
      ["TCH-001", "Sample Teacher", "teacher@school.edu", demoPass, "teacher", "Faculty", "09170000005"],
      ["2024-00101", "Juan Dela Cruz", "student@school.edu", demoPass, "student", "BSIT 3A", "09170000004"],
    ];

    for (const u of demoUsers) {
      db.run(
        "INSERT INTO users (student_id, full_name, email, password, role, course_grade, contact_number) VALUES (?, ?, ?, ?, ?, ?, ?)",
        u
      );
    }
    console.log("Demo accounts seeded (password for all: 123456).");
  }

  const demoStudent = queryOne(
    "SELECT id FROM users WHERE email = ? AND role = 'student'",
    ["student@school.edu"]
  );
  const demoTeacher = queryOne(
    "SELECT id FROM users WHERE email = ?",
    ["teacher@school.edu"]
  );
  if (demoStudent && !demoTeacher) {
    db.run(
      "INSERT INTO users (student_id, full_name, email, password, role, course_grade, contact_number) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        "TCH-001",
        "Sample Teacher",
        "teacher@school.edu",
        bcrypt.hashSync("123456", 10),
        "teacher",
        "Faculty",
        "09170000005",
      ]
    );
    console.log("Sample teacher account added (password: 123456).");
  }

  saveDatabase();
}

initDatabase()
  .then(() => {
    const context = {
      app,
      db,
      queryAll,
      queryOne,
      runWrite,
      saveDatabase,
      hashAccessToken,
      requireStaff,
      requireAdmin,
      createNotification,
      createRoleNotifications,
      upload,
      parseParentEvidence,
      privateEvidencePath,
      removePrivateEvidenceFile,
      cleanupUploadedEvidence,
      hasValidImageSignature,
      fs,
      path,
      crypto,
      bcrypt,
    };

    registerAuthRoutes(context);
    registerStudentRoutes(context);
    registerApprovalRoutes(context);
    registerTeacherRoutes(context);
    registerNotificationRoutes(context);

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
      console.log(`Embedded database stored at: ${DB_PATH}`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
  });
