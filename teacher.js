module.exports = function registerRoutes(ctx) {
  const { app, db, queryAll, queryOne, runWrite, saveDatabase, hashAccessToken,
    requireStaff, requireAdmin, createNotification, createRoleNotifications,
    upload, parseParentEvidence, privateEvidencePath, removePrivateEvidenceFile,
    cleanupUploadedEvidence, hasValidImageSignature, fs, path, crypto, bcrypt } = ctx;

app.get("/api/teacher/excuses", (req, res) => {
  try {
    const { teacher_id } = req.query;
    if (!teacher_id) {
      return res.status(400).json({
        success: false,
        message: "teacher_id is required.",
      });
    }

    const teacher = queryOne(
      "SELECT id FROM users WHERE id = ? AND role = 'teacher' AND status = 'active'",
      [teacher_id]
    );
    if (!teacher) {
      return res.status(403).json({
        success: false,
        message: "An active teacher account is required.",
      });
    }

    const letters = queryAll(
      `SELECT e.*, u.full_name AS student_account_name
       FROM excuses e
       JOIN users u ON e.user_id = u.id
       WHERE e.assigned_teacher_id = ? AND e.status = 'approved'
       ORDER BY e.teacher_received_at IS NOT NULL, e.updated_at DESC`,
      [teacher_id]
    );
    res.json({ success: true, message: "Assigned letters fetched.", data: letters });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post("/api/teacher/receive", (req, res) => {
  try {
    const { qr_token = "", teacher_id } = req.body;
    if (!String(qr_token).trim() || !teacher_id) {
      return res.status(400).json({
        success: false,
        message: "A teacher account and receipt QR token are required.",
      });
    }

    const teacher = queryOne(
      "SELECT id, full_name FROM users WHERE id = ? AND role = 'teacher' AND status = 'active'",
      [teacher_id]
    );
    if (!teacher) {
      return res.status(403).json({
        success: false,
        message: "Sign in with an active teacher account to confirm receipt.",
      });
    }

    const excuse = queryOne(
      "SELECT * FROM excuses WHERE teacher_qr_token = ?",
      [String(qr_token).trim()]
    );
    if (!excuse) {
      return res.status(404).json({
        success: false,
        message: "This teacher receipt QR code is invalid.",
      });
    }
    if (Number(excuse.assigned_teacher_id) !== Number(teacher_id)) {
      return res.status(403).json({
        success: false,
        message: "This receipt QR is assigned to a different teacher.",
      });
    }
    if (excuse.status !== "approved") {
      return res.status(409).json({
        success: false,
        message: "This letter is not approved for teacher receipt yet.",
      });
    }
    if (excuse.teacher_received_at) {
      return res.json({
        success: true,
        message: "Receipt for this letter was already confirmed.",
        data: excuse,
      });
    }

    const update = runWrite(
      `UPDATE excuses
       SET teacher_received_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status = 'approved' AND teacher_received_at IS NULL`,
      [excuse.id]
    );
    if (update.changes === 0) {
      return res.status(409).json({
        success: false,
        message: "This letter has already been received or is no longer awaiting receipt.",
      });
    }

    const receiptMessage = `${teacher.full_name} confirmed receiving the approved excuse letter for ${excuse.student_name} (#${excuse.id}).`;
    createRoleNotifications(
      ["guidance", "admin"],
      excuse.id,
      "Teacher confirmed letter receipt",
      receiptMessage
    );
    createNotification(
      excuse.user_id,
      excuse.id,
      "Teacher received your excuse letter",
      receiptMessage
    );

    const updated = queryOne("SELECT * FROM excuses WHERE id = ?", [excuse.id]);
    res.json({
      success: true,
      message: "Receipt confirmed. Guidance and administration have been notified.",
      data: updated,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});
};
