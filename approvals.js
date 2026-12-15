module.exports = function registerRoutes(ctx) {
  const { app, db, queryAll, queryOne, runWrite, saveDatabase, hashAccessToken,
    requireStaff, requireAdmin, createNotification, createRoleNotifications,
    upload, parseParentEvidence, privateEvidencePath, removePrivateEvidenceFile,
    cleanupUploadedEvidence, hasValidImageSignature, fs, path, crypto, bcrypt } = ctx;

app.get("/api/admin/staff-registrations", requireAdmin, (req, res) => {
  try {
    const registrations = queryAll(
      `SELECT id, student_id, full_name, email, role, created_at
       FROM users
       WHERE registration_status = 'pending'
         AND role IN ('teacher', 'guidance', 'admin')
       ORDER BY created_at ASC`
    );
    res.json({
      success: true,
      message: "Pending staff registrations fetched.",
      data: registrations,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post("/api/admin/staff-registrations/:id/review", requireAdmin, (req, res) => {
  try {
    const { decision } = req.body;
    if (!["approve", "reject"].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Choose whether to approve or reject this staff registration.",
      });
    }

    const nextRegistrationStatus = decision === "approve" ? "approved" : "rejected";
    const nextAccountStatus = decision === "approve" ? "active" : "inactive";
    const result = runWrite(
      `UPDATE users
       SET registration_status = ?, status = ?
       WHERE id = ? AND registration_status = 'pending'
         AND role IN ('teacher', 'guidance', 'admin')`,
      [nextRegistrationStatus, nextAccountStatus, req.params.id]
    );
    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: "Pending staff registration not found.",
      });
    }

    res.json({
      success: true,
      message: decision === "approve"
        ? "Staff account approved and activated."
        : "Staff account request rejected.",
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get(
  "/api/approval/excuses/:id/parent-evidence/:kind",
  requireStaff,
  (req, res) => {
    const field = {
      id_image: "id_image_filename",
      selfie: "selfie_filename",
    }[req.params.kind];
    if (!field) {
      return res.status(400).json({ success: false, message: "Unknown evidence image type." });
    }

    const evidence = queryOne(
      `SELECT ${field} AS filename FROM parent_verification_evidence
       WHERE excuse_id = ? AND status = 'pending_review'`,
      [req.params.id]
    );
    const filePath = evidence && privateEvidencePath(evidence.filename);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: "Evidence image is unavailable." });
    }

    const contentType = {
      ".jpg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
    }[path.extname(filePath)];
    res.set({
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.type(contentType).sendFile(filePath, (error) => {
      if (error && !res.headersSent) {
        res.status(error.statusCode || 500).json({
          success: false,
          message: "Could not read the evidence image.",
        });
      }
    });
  }
);

app.post(
  "/api/approval/excuses/:id/parent-evidence/review",
  requireStaff,
  (req, res) => {
    const { decision } = req.body;
    if (!["approve", "reject"].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Choose whether to approve or reject the ID evidence.",
      });
    }

    const excuse = queryOne("SELECT * FROM excuses WHERE id = ?", [req.params.id]);
    const evidence = queryOne(
      "SELECT * FROM parent_verification_evidence WHERE excuse_id = ?",
      [req.params.id]
    );
    if (!excuse || !evidence || evidence.status !== "pending_review" ||
        !evidence.id_image_filename || !evidence.selfie_filename) {
      return res.status(409).json({
        success: false,
        message: "There is no pending ID evidence to review.",
      });
    }
    if (excuse.status !== "pending" || excuse.parent_verified_at) {
      return res.status(409).json({
        success: false,
        message: "This letter is no longer waiting for parent verification.",
      });
    }

    const nextEvidenceStatus = decision === "approve" ? "approved" : "rejected";
    let transactionOpen = false;
    try {
      db.run("BEGIN TRANSACTION");
      transactionOpen = true;
      db.run(
        `UPDATE parent_verification_evidence
         SET status = ?, id_image_filename = NULL, selfie_filename = NULL,
             reviewed_at = CURRENT_TIMESTAMP, reviewed_by = ?
         WHERE excuse_id = ? AND status = 'pending_review'`,
        [nextEvidenceStatus, req.staffUser.id, excuse.id]
      );
      if (db.getRowsModified() !== 1) {
        throw new Error("The ID evidence was already reviewed.");
      }
      if (decision === "approve") {
        db.run(
          `UPDATE excuses SET parent_verified_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND status = 'pending' AND parent_verified_at IS NULL`,
          [excuse.id]
        );
        if (db.getRowsModified() !== 1) {
          throw new Error("The letter is no longer waiting for parent verification.");
        }
      }
      db.run("COMMIT");
      transactionOpen = false;
      saveDatabase();
    } catch (error) {
      if (transactionOpen) {
        try {
          db.run("ROLLBACK");
        } catch (rollbackError) {
          console.error("Could not roll back parent evidence review:", rollbackError);
        }
      }
      return res.status(409).json({ success: false, message: error.message });
    }

    try {
      removePrivateEvidenceFile(evidence.id_image_filename);
      removePrivateEvidenceFile(evidence.selfie_filename);
    } catch (cleanupError) {
      console.error("Could not delete reviewed parent evidence images:", cleanupError);
      return res.status(500).json({
        success: false,
        message: "The review was recorded, but image cleanup failed. Contact an administrator.",
      });
    }

    const approved = decision === "approve";
    createNotification(
      excuse.user_id,
      excuse.id,
      approved ? "Parent verification complete" : "Parent ID evidence needs resubmission",
      approved
        ? `A guidance staff member verified the parent ID for excuse letter #${excuse.id}. It is now ready for guidance review.`
        : `The ID evidence for excuse letter #${excuse.id} was not accepted. Ask the parent to scan the QR code again and submit clear images.`
    );
    if (approved) {
      createRoleNotifications(
        ["guidance"],
        excuse.id,
        "Parent verification complete",
        `Excuse letter #${excuse.id} for ${excuse.student_name} is ready for your decision.`
      );
    }

    res.json({
      success: true,
      message: approved
        ? "ID evidence approved. Parent verification is complete."
        : "ID evidence rejected. The parent can submit new images using the QR code.",
    });
  }
);

app.get("/api/approval/dashboard", requireAdmin, (req, res) => {
  try {
    const excuses = queryOne(`
      SELECT
        COUNT(*) AS total_excuses,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending,
        COALESCE(SUM(CASE WHEN status = 'guidance_approved' THEN 1 ELSE 0 END), 0) AS guidance_approved,
        COALESCE(SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END), 0) AS approved,
        COALESCE(SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END), 0) AS rejected
      FROM excuses
    `);

    const users = queryOne(`
      SELECT
        COUNT(*) AS total_users,
        COALESCE(SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END), 0) AS total_students
      FROM users
    `);

    res.json({
      success: true,
      message: "Admin dashboard summary fetched.",
      data: { excuses, users },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get("/api/approval/excuses", requireStaff, (req, res) => {
  try {
    const { status = "all" } = req.query;
    let sql = `SELECT e.*, u.email, u.contact_number, r.full_name AS reviewer_name,
                      t.full_name AS assigned_teacher_name,
                      pe.status AS parent_evidence_status,
                      pe.submitted_at AS parent_evidence_submitted_at
               FROM excuses e
               JOIN users u ON e.user_id = u.id
               LEFT JOIN users r ON e.reviewed_by = r.id
               LEFT JOIN users t ON e.assigned_teacher_id = t.id
               LEFT JOIN parent_verification_evidence pe ON pe.excuse_id = e.id`;
    const params = [];

    if (status && status !== "all") {
      sql += " WHERE e.status = ?";
      params.push(status);
    }

    sql += " ORDER BY e.created_at DESC";
    const rows = queryAll(sql, params);
    res.json({ success: true, message: "Excuses fetched.", data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post("/api/approval/status", requireStaff, (req, res) => {
  try {
    const { excuse_id, status, remarks = "" } = req.body;
    const allowed = ["pending", "guidance_approved", "approved", "rejected"];

    if (!excuse_id || !allowed.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Valid excuse_id and status are required.",
      });
    }

    const excuse = queryOne("SELECT * FROM excuses WHERE id = ?", [excuse_id]);
    if (!excuse) {
      return res.status(404).json({ success: false, message: "Excuse letter not found." });
    }

    if (
      excuse.parent_qr_token &&
      !excuse.parent_verified_at &&
      ["guidance_approved", "approved", "rejected"].includes(status)
    ) {
      return res.status(409).json({
        success: false,
        message: "A parent must verify this letter before guidance can decide.",
      });
    }

    let teacherQrToken = excuse.teacher_qr_token;
    if (status === "approved" && excuse.assigned_teacher_id && !teacherQrToken) {
      teacherQrToken = crypto.randomBytes(24).toString("hex");
    } else if (status === "rejected") {
      teacherQrToken = null;
    }

    runWrite(
      `UPDATE excuses
       SET status = ?, reviewed_by = ?, remarks = ?, teacher_qr_token = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [status, req.staffUser.id, remarks.trim() || null, teacherQrToken, excuse_id]
    );

    const statusLabel = status.replace("_", " ").toUpperCase();
    let msg = `Your excuse letter (#${excuse_id}) status changed to ${statusLabel}.`;
    if (remarks.trim()) msg += ` Remarks: ${remarks.trim()}`;

    if (status === "approved" && excuse.assigned_teacher_id) {
      const teacher = queryOne(
        "SELECT full_name FROM users WHERE id = ?",
        [excuse.assigned_teacher_id]
      );
      msg = `Your excuse letter (#${excuse_id}) was approved by guidance and sent to ${
        teacher ? teacher.full_name : "the assigned instructor"
      }.`;
      createNotification(
        excuse.assigned_teacher_id,
        excuse_id,
        "Approved excuse letter assigned",
        `Please review the approved excuse letter for ${excuse.student_name} and scan the student's teacher receipt QR after receiving it.`
      );
    }
    createNotification(excuse.user_id, excuse_id, `Excuse Status: ${statusLabel}`, msg);

    const updated = queryOne("SELECT * FROM excuses WHERE id = ?", [excuse_id]);
    res.json({
      success: true,
      message: `Excuse letter updated to ${status}.`,
      data: updated,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});
};
