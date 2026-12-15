module.exports = function registerRoutes(ctx) {
  const { app, db, queryAll, queryOne, runWrite, saveDatabase, hashAccessToken,
    requireStaff, requireAdmin, createNotification, createRoleNotifications,
    upload, parseParentEvidence, privateEvidencePath, removePrivateEvidenceFile,
    cleanupUploadedEvidence, hasValidImageSignature, fs, path, crypto, bcrypt } = ctx;

app.get("/", (req, res) => {
  res.json({ success: true, message: "Excuse Letter Backend is running!" });
});

app.post("/api/auth/register", (req, res) => {
  try {
    const {
      full_name = "",
      email = "",
      password = "",
      student_id = "",
      role = "student",
      course_grade = "",
      contact_number = "",
    } = req.body;

    if (!full_name.trim() || !email.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name, email, and password are required.",
      });
    }

    const existing = queryOne("SELECT id FROM users WHERE email = ?", [email.trim()]);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered.",
      });
    }

    const allowedRoles = ["student", "teacher", "guidance", "admin"];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Select a student, teacher, guidance, or admin account role.",
      });
    }
    const registrationStatus = role === "student" ? "approved" : "pending";
    const accountStatus = registrationStatus === "approved" ? "active" : "inactive";
    const hashed = bcrypt.hashSync(password, 10);

    const result = runWrite(
      `INSERT INTO users
        (student_id, full_name, email, password, role, course_grade, contact_number,
         status, registration_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        student_id.trim() || null,
        full_name.trim(),
        email.trim(),
        hashed,
        role,
        course_grade.trim() || null,
        contact_number.trim() || null,
        accountStatus,
        registrationStatus,
      ]
    );

    const newUser = queryOne(
      `SELECT id, student_id, full_name, email, role, course_grade, contact_number,
              status, registration_status, created_at
       FROM users WHERE id = ?`,
      [result.lastInsertRowid]
    );

    if (registrationStatus === "pending") {
      createRoleNotifications(
        ["admin"],
        null,
        "Staff registration awaiting approval",
        `${newUser.full_name} submitted a ${role} account request.`
      );
    }

    res.status(201).json({
      success: true,
      message: registrationStatus === "pending"
        ? "Staff account request submitted. An admin must approve it before you can sign in."
        : "Registration successful.",
      data: newUser,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post("/api/auth/login", (req, res) => {
  try {
    const { email = "", password = "" } = req.body;

    if (!email.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const user = queryOne("SELECT * FROM users WHERE email = ?", [email.trim()]);
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.role === "guard") {
      return res.status(403).json({
        success: false,
        message: "The Gate Guard role is no longer available. Contact the administrator.",
      });
    }

    if (user.registration_status === "pending") {
      return res.status(403).json({
        success: false,
        message: "Your staff account is waiting for admin approval.",
      });
    }
    if (user.registration_status === "rejected") {
      return res.status(403).json({
        success: false,
        message: "Your staff account request was rejected. Contact an administrator.",
      });
    }

    if (user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact the administrator.",
      });
    }

    delete user.password;
    const accessToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
    runWrite(
      "INSERT INTO api_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
      [hashAccessToken(accessToken), user.id, expiresAt]
    );
    res.json({
      success: true,
      message: "Login successful.",
      data: user,
      access_token: accessToken,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post("/api/auth/logout", (req, res) => {
  const match = /^Bearer ([a-f0-9]{64})$/.exec(req.get("authorization") || "");
  if (match) {
    runWrite("DELETE FROM api_sessions WHERE token_hash = ?", [hashAccessToken(match[1])]);
  }
  res.json({ success: true, message: "Logged out successfully." });
});

app.get("/api/users", requireAdmin, (req, res) => {
  try {
    const users = queryAll(
      `SELECT id, student_id, full_name, email, role, course_grade, contact_number,
              status, registration_status, created_at
       FROM users ORDER BY created_at DESC`
    );
    res.json({ success: true, message: "Users fetched.", data: users });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get("/api/teachers", (req, res) => {
  try {
    const teachers = queryAll(
      "SELECT id, full_name FROM users WHERE role = 'teacher' AND status = 'active' ORDER BY full_name"
    );
    res.json({ success: true, message: "Teachers fetched.", data: teachers });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put("/api/users/:id", requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const { role, status, full_name, course_grade } = req.body;
    const allowedRoles = ["student", "guidance", "admin", "teacher"];
    const targetUser = queryOne(
      "SELECT registration_status FROM users WHERE id = ?",
      [id]
    );
    if (!targetUser) {
      return res.status(404).json({ success: false, message: "User account not found." });
    }
    if (targetUser.registration_status !== "approved") {
      return res.status(409).json({
        success: false,
        message: "Review this staff registration from the Staff Requests tab first.",
      });
    }

    if (role != null && !allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "The selected account role is not available.",
      });
    }

    runWrite(
      `UPDATE users SET
        role = COALESCE(?, role),
        status = COALESCE(?, status),
        full_name = COALESCE(?, full_name),
        course_grade = COALESCE(?, course_grade)
       WHERE id = ?`,
      [role ?? null, status ?? null, full_name ?? null, course_grade ?? null, id]
    );

    res.json({ success: true, message: "User account updated." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete("/api/users/:id", requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    runWrite("DELETE FROM users WHERE id = ?", [id]);
    res.json({ success: true, message: "User deleted." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});
};
