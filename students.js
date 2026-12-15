module.exports = function registerRoutes(ctx) {
  const { app, db, queryAll, queryOne, runWrite, saveDatabase, hashAccessToken,
    requireStaff, requireAdmin, createNotification, createRoleNotifications,
    upload, parseParentEvidence, privateEvidencePath, removePrivateEvidenceFile,
    cleanupUploadedEvidence, hasValidImageSignature, fs, path, crypto, bcrypt } = ctx;

app.post("/api/student/excuses", upload.single("attachment"), (req, res) => {
  try {
    const {
      user_id,
      assigned_teacher_id,
      student_name = "",
      student_number = "",
      course_section = "",
      subject = "",
      absence_start_date = "",
      absence_end_date = "",
      reason_category = "Medical",
      reason_details = "",
      letter_content = "",
    } = req.body;

    if (!user_id || !assigned_teacher_id || !student_name.trim() || !student_number.trim() || !absence_start_date || !reason_details.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please select an instructor and fill in all required excuse letter fields.",
      });
    }

    const teacher = queryOne(
      "SELECT id FROM users WHERE id = ? AND role = 'teacher' AND status = 'active'",
      [assigned_teacher_id]
    );
    if (!teacher) {
      return res.status(400).json({
        success: false,
        message: "Select an active teacher or instructor from the list.",
      });
    }

    const attachmentPath = req.file ? `uploads/${req.file.filename}` : null;
    const endDate = absence_end_date || absence_start_date;
    const parentQrToken = crypto.randomBytes(24).toString("hex");

    const result = runWrite(
      `INSERT INTO excuses
        (user_id, student_name, student_number, course_section, subject, absence_start_date, absence_end_date, reason_category, reason_details, letter_content, attachment_path, assigned_teacher_id, parent_qr_token, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        user_id,
        student_name.trim(),
        student_number.trim(),
        course_section.trim(),
        subject.trim() || null,
        absence_start_date,
        endDate,
        reason_category.trim(),
        reason_details.trim(),
        letter_content || null,
        attachmentPath,
        assigned_teacher_id,
        parentQrToken,
      ]
    );

    const excuseId = result.lastInsertRowid;

    createNotification(
      user_id,
      excuseId,
      "Excuse Letter Submitted",
      `Your excuse letter (#${excuseId}) was submitted. Share the parent verification link from its status page with your parent or guardian.`
    );
    createRoleNotifications(
      ["guidance"],
      excuseId,
      "Parent verification request ready",
      `Excuse letter #${excuseId} for ${student_name.trim()} is ready for remote parent verification.`
    );

    const created = queryOne("SELECT * FROM excuses WHERE id = ?", [excuseId]);
    res.status(201).json({
      success: true,
      message: "Excuse letter submitted successfully.",
      data: created,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get("/api/student/excuses", (req, res) => {
  try {
    const { user_id, status = "all" } = req.query;
    if (!user_id) {
      return res.status(400).json({ success: false, message: "user_id is required." });
    }

    let sql = `SELECT e.*, u.full_name AS reviewer_name
               , t.full_name AS assigned_teacher_name
               FROM excuses e
               LEFT JOIN users u ON e.reviewed_by = u.id
               LEFT JOIN users t ON e.assigned_teacher_id = t.id
               WHERE e.user_id = ?`;
    const params = [user_id];

    if (status === "pending") {
      sql += " AND e.status = 'pending'";
    } else if (status && status !== "all") {
      sql += " AND e.status = ?";
      params.push(status);
    }

    sql += " ORDER BY e.created_at DESC";
    const rows = queryAll(sql, params);
    res.json({ success: true, message: "Student excuses fetched.", data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get("/api/public/parent-verification/:token", (req, res) => {
  try {
    const excuse = queryOne(
      `SELECT e.id, e.student_name, e.student_number, e.course_section,
              e.absence_start_date, e.absence_end_date, e.reason_category,
              e.reason_details, e.status, e.parent_verified_at,
              pe.status AS parent_evidence_status,
              pe.submitted_at AS parent_evidence_submitted_at,
              t.full_name AS assigned_teacher_name
       FROM excuses e
       LEFT JOIN parent_verification_evidence pe ON pe.excuse_id = e.id
       LEFT JOIN users t ON e.assigned_teacher_id = t.id
       WHERE e.parent_qr_token = ?`,
      [req.params.token]
    );

    if (!excuse) {
      return res.status(404).json({
        success: false,
        message: "Parent verification link is invalid or has expired.",
      });
    }

    res.json({ success: true, message: "Excuse letter loaded.", data: excuse });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post(
  "/api/public/parent-verification/:token/confirm",
  parseParentEvidence,
  (req, res) => {
    const files = req.files || {};
    const idImage = files.id_image && files.id_image[0];
    const selfie = files.selfie && files.selfie[0];
    if (!idImage || !selfie) {
      cleanupUploadedEvidence(files);
      return res.status(400).json({
        success: false,
        message: "Upload both a government-issued photo ID and a selfie holding that ID.",
      });
    }

    let validImages;
    try {
      validImages = hasValidImageSignature(idImage) && hasValidImageSignature(selfie);
    } catch {
      cleanupUploadedEvidence(files);
      return res.status(400).json({
        success: false,
        message: "Could not read the uploaded images. Please try again.",
      });
    }
    if (!validImages) {
      cleanupUploadedEvidence(files);
      return res.status(400).json({
        success: false,
        message: "Both uploads must be valid JPEG, PNG, or WebP images.",
      });
    }

    let evidenceSaved = false;
    try {
      const excuse = queryOne(
        "SELECT * FROM excuses WHERE parent_qr_token = ?",
        [req.params.token]
      );

      if (!excuse) {
        cleanupUploadedEvidence(files);
        return res.status(404).json({
          success: false,
          message: "Parent verification link is invalid or has expired.",
        });
      }

      const previousEvidence = queryOne(
        "SELECT * FROM parent_verification_evidence WHERE excuse_id = ?",
        [excuse.id]
      );
      if (excuse.parent_verified_at || previousEvidence?.status === "approved") {
        cleanupUploadedEvidence(files);
        return res.json({
          success: true,
          message: "Parent verification is already complete.",
          data: {
            parent_evidence_status: "approved",
            parent_verified_at: excuse.parent_verified_at,
          },
        });
      }
      if (previousEvidence?.status === "pending_review") {
        cleanupUploadedEvidence(files);
        return res.status(409).json({
          success: false,
          message: "The submitted ID and selfie are already waiting for guidance review.",
        });
      }
      if (excuse.status !== "pending") {
        cleanupUploadedEvidence(files);
        return res.status(409).json({
          success: false,
          message: "This letter is no longer waiting for parent verification.",
        });
      }

      if (previousEvidence) {
        removePrivateEvidenceFile(previousEvidence.id_image_filename);
        removePrivateEvidenceFile(previousEvidence.selfie_filename);
      }
      runWrite(
        `INSERT OR REPLACE INTO parent_verification_evidence
          (excuse_id, id_image_filename, selfie_filename, status, submitted_at,
           reviewed_at, reviewed_by)
         VALUES (?, ?, ?, 'pending_review', CURRENT_TIMESTAMP, NULL, NULL)`,
        [excuse.id, idImage.filename, selfie.filename]
      );
      evidenceSaved = true;
      createNotification(
        excuse.user_id,
        excuse.id,
        "Parent ID verification submitted",
        `A parent submitted ID evidence for excuse letter #${excuse.id}. Guidance must review it before the letter can proceed.`
      );
      createRoleNotifications(
        ["guidance", "admin"],
        excuse.id,
        "Parent ID verification needs review",
        `Review the government-issued ID and selfie submitted for ${excuse.student_name}.`
      );

      res.json({
        success: true,
        message: "ID and selfie submitted. Guidance must review them before verification is complete.",
        data: { parent_evidence_status: "pending_review" },
      });
    } catch (err) {
      if (!evidenceSaved) {
        cleanupUploadedEvidence(files);
      } else {
        console.error("Parent evidence was saved but follow-up processing failed:", err);
      }
      res.status(500).json({
        success: false,
        message: evidenceSaved
          ? "Images were received, but follow-up processing failed. Reload the page to check their review status."
          : err.message,
      });
    }
  }
);

app.get("/api/student/dashboard", (req, res) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      return res.status(400).json({ success: false, message: "user_id is required." });
    }

    const stats = queryOne(
      `SELECT
        COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending,
        COALESCE(SUM(CASE WHEN status = 'guidance_approved' THEN 1 ELSE 0 END), 0) AS guidance_approved,
        COALESCE(SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END), 0) AS approved,
        COALESCE(SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END), 0) AS rejected
       FROM excuses WHERE user_id = ?`,
      [user_id]
    );

    const recent_excuses = queryAll(
      "SELECT * FROM excuses WHERE user_id = ? ORDER BY created_at DESC LIMIT 5",
      [user_id]
    );

    res.json({
      success: true,
      message: "Student dashboard loaded.",
      data: { stats, recent_excuses },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get("/api/student/excuses/:id", (req, res) => {
  try {
    const { id } = req.params;
    const excuse = queryOne(
      `SELECT e.*, u.email, u.contact_number, r.full_name AS reviewer_name,
              t.full_name AS assigned_teacher_name,
              pe.status AS parent_evidence_status
       FROM excuses e
       JOIN users u ON e.user_id = u.id
       LEFT JOIN users r ON e.reviewed_by = r.id
       LEFT JOIN users t ON e.assigned_teacher_id = t.id
       LEFT JOIN parent_verification_evidence pe ON pe.excuse_id = e.id
       WHERE e.id = ?`,
      [id]
    );

    if (!excuse) {
      return res.status(404).json({ success: false, message: "Excuse letter not found." });
    }

    res.json({ success: true, message: "Excuse detail fetched.", data: excuse });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get(["/api/student/submissions", "/api/student/admissions"], (req, res) => {
  try {
    const { status = "all", search = "" } = req.query;
    let sql = "SELECT e.*, u.email FROM excuses e JOIN users u ON e.user_id = u.id WHERE 1=1";
    const params = [];

    if (status && status !== "all") {
      sql += " AND e.status = ?";
      params.push(status);
    }

    if (search.trim()) {
      sql += " AND (e.student_name LIKE ? OR e.student_number LIKE ? OR e.course_section LIKE ?)";
      const like = `%${search.trim()}%`;
      params.push(like, like, like);
    }

    sql += " ORDER BY e.created_at DESC";
    const rows = queryAll(sql, params);
    res.json({ success: true, message: "Student submissions fetched.", data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete("/api/student/excuses/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.query;

    if (!user_id) {
      return res.status(400).json({ success: false, message: "user_id is required." });
    }

    const evidence = queryOne(
      "SELECT id_image_filename, selfie_filename FROM parent_verification_evidence WHERE excuse_id = ?",
      [id]
    );
    const result = runWrite(
      "DELETE FROM excuses WHERE id = ? AND user_id = ? AND status = 'pending'",
      [id, user_id]
    );

    if (result.changes === 0) {
      return res.status(400).json({
        success: false,
        message: "Only your own pending excuse letters can be deleted.",
      });
    }

    try {
      if (evidence) {
        removePrivateEvidenceFile(evidence.id_image_filename);
        removePrivateEvidenceFile(evidence.selfie_filename);
      }
    } catch (cleanupError) {
      console.error("Could not delete cancelled parent evidence images:", cleanupError);
      return res.status(500).json({
        success: false,
        message: "The letter was cancelled, but evidence cleanup failed. Contact an administrator.",
      });
    }

    res.json({ success: true, message: "Pending excuse letter cancelled." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});
};
